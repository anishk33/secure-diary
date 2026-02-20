import axios from 'axios';
import { entryService } from './entryService';
import { db, type SyncQueueRecord, type AttachmentRecord } from './db';
import { encryptWithKey, decryptWithKey } from './cryptoService';
import type { Entry, EncryptedEntry } from 'shared';
import { authService } from './authService';
import { useAuthStore } from '@/store/authStore';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

interface SyncChange {
  id: string;
  entryId?: string;
  type: 'entry' | 'attachment';
  action: 'create' | 'update' | 'delete';
  timestamp: Date;
  mimeType?: string;
}



interface SyncResponse {
  changes: SyncChange[];
  syncToken: string;
}

export class SyncService {
  private syncInProgress = false;

  private async getSyncToken(): Promise<string | null> {
    const setting = await db.settings.get('lastSyncToken');
    return setting ? (setting.value as string) : null;
  }

  private async saveSyncToken(token: string): Promise<void> {
    await db.settings.put({ key: 'lastSyncToken', value: token });
  }

  async sync(): Promise<{ synced: number; conflicts: number }> {
    if (this.syncInProgress) {
      throw new Error('Sync already in progress');
    }

    this.syncInProgress = true;
    let synced = 0;
    let conflicts = 0;

    try {
      const tokens = authService.getTokens();
      if (!tokens?.token) {
        throw new Error('Not authenticated');
      }

      // Use key from store
      const encryptionKey = useAuthStore.getState().encryptionKey;
      if (!encryptionKey) {
        throw new Error('Encryption key not available. Please unlock your diary.');
      }

      // 1. Get remote changes
      const remoteChanges = await this.getRemoteChanges();

      // 2. Process remote changes (download and decrypt)
      for (const change of remoteChanges.changes) {
        try {
          if (change.type === 'entry') {
            if (change.action === 'delete') {
              await entryService.deleteEntry(change.id);
            } else {
              const encryptedEntry = await this.fetchEncryptedEntry(change.id);
              if (encryptedEntry) {
                const entry = await this.decryptEntry(encryptedEntry, encryptionKey);
                await this.applyRemoteEntry(entry, change.id);
              }
            }
          } else if (change.type === 'attachment') {
            if (change.entryId) {
              await this.downloadAttachment(change.id, change.entryId, change.mimeType);
            }
          }
          synced++;
        } catch (error) {
          console.error(`Conflict or error syncing ${change.type} ${change.id}:`, error);
          conflicts++;
        }
      }

      // 3. Upload local changes
      const localChanges = await this.getLocalChanges();
      for (const change of localChanges) {
        try {
          if (change.action === 'delete') {
            await this.deleteRemoteEntry(change.entryId);
            await this.markAsSynced(change.id as number);
            synced++;
            continue;
          }

          const entry = await entryService.getEntry(change.entryId);
          if (!entry) {
            await this.markAsSynced(change.id as number);
            continue;
          }

          const encrypted = await this.encryptEntry(entry, encryptionKey);
          await this.uploadEntry(encrypted, change.action);

          // Upload attachments if any
          const entryAttachments = await db.attachments.where('entryId').equals(change.entryId).toArray();
          for (const att of entryAttachments) {
            if (!att.synced) {
              await this.uploadAttachment(att.id, change.entryId);
              await db.attachments.update(att.id, { synced: true });
            }
          }

          await this.markAsSynced(change.id as number);
          synced++;
        } catch (error) {
          console.error(`Error uploading entry ${change.entryId}:`, error);
          conflicts++;
        }
      }

      // 4. Update sync token
      await this.saveSyncToken(remoteChanges.syncToken);

      return { synced, conflicts };
    } finally {
      this.syncInProgress = false;
    }
  }

  private async getRemoteChanges(): Promise<SyncResponse> {
    const tokens = authService.getTokens();
    const lastToken = await this.getSyncToken();
    const response = await axios.get<SyncResponse>(`${API_BASE_URL}/sync/changes`, {
      params: { since: lastToken },
      headers: {
        Authorization: `Bearer ${tokens?.token}`,
      },
    });
    return response.data;
  }

  private async fetchEncryptedEntry(id: string): Promise<EncryptedEntry | null> {
    try {
      const tokens = authService.getTokens();
      const response = await axios.get<EncryptedEntry>(`${API_BASE_URL}/entries/${id}`, {
        headers: {
          Authorization: `Bearer ${tokens?.token}`,
        },
      });
      return response.data;
    } catch {
      return null;
    }
  }

  private async uploadEntry(encrypted: EncryptedEntry, action: 'create' | 'update'): Promise<void> {
    const tokens = authService.getTokens();
    const url = action === 'create'
      ? `${API_BASE_URL}/entries`
      : `${API_BASE_URL}/entries/${encrypted.id}`;

    const method = action === 'create' ? 'post' : 'put';
    const payload = {
      encryptedContent: encrypted.encryptedContent,
      encryptedMetadata: encrypted.encryptedMetadata,
      size: encrypted.size,
    };

    await axios[method](url, payload, {
      headers: {
        Authorization: `Bearer ${tokens?.token}`,
      },
    });
  }

  private async uploadAttachment(attachmentId: string, entryId: string): Promise<void> {
    const tokens = authService.getTokens();
    const record = await db.attachments.get(attachmentId);
    if (!record) return;

    const formData = new FormData();
    formData.append('entryId', entryId);
    formData.append('mimeType', record.mimeType);
    formData.append('size', record.size.toString());
    formData.append('encryptedBlob', record.encryptedBlob);

    await axios.post(`${API_BASE_URL}/attachments`, formData, {
      headers: {
        Authorization: `Bearer ${tokens?.token}`,
        'Content-Type': 'multipart/form-data',
      },
    });
  }

  private async downloadAttachment(attachmentId: string, entryId: string, mimeType?: string): Promise<void> {
    const tokens = authService.getTokens();
    const response = await axios.get(`${API_BASE_URL}/attachments/${attachmentId}`, {
      headers: {
        Authorization: `Bearer ${tokens?.token}`,
      },
      responseType: 'arraybuffer'
    });

    const encryptionKey = useAuthStore.getState().encryptionKey;
    if (!encryptionKey) return;

    // For now, assume it's an image. In a real app we'd get metadata from the server first or in the sync change.
    // But since our attachments are encrypted blobs, the server doesn't know the exact mime type besides what we sent.
    // Wait, the backend DOES store mime_type in the database and returns it in /attachments/:id? No, it returns raw blob.

    const record: AttachmentRecord = {
      id: attachmentId,
      entryId,
      encryptedBlob: new Blob([response.data]),
      mimeType: mimeType || 'image/jpeg', // Default or fetch from somewhere
      size: response.data.byteLength,
      createdAt: new Date(),
      synced: true,
    };

    await db.attachments.put(record);
  }



  private async deleteRemoteEntry(entryId: string): Promise<void> {
    const tokens = authService.getTokens();
    await axios.delete(`${API_BASE_URL}/entries/${entryId}`, {
      headers: {
        Authorization: `Bearer ${tokens?.token}`,
      },
    });
  }

  private async encryptEntry(entry: Entry, key: CryptoKey): Promise<EncryptedEntry> {
    const contentEncrypted = await encryptWithKey(entry.content, key);
    const metadataEncrypted = await encryptWithKey(JSON.stringify(entry.metadata), key);

    return {
      id: entry.id,
      encryptedContent: JSON.stringify(contentEncrypted),
      encryptedMetadata: JSON.stringify(metadataEncrypted),
      size: JSON.stringify(contentEncrypted).length + JSON.stringify(metadataEncrypted).length,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
    };
  }

  private async decryptEntry(encrypted: EncryptedEntry, key: CryptoKey): Promise<Entry> {
    const contentEnvelope = JSON.parse(encrypted.encryptedContent);
    const metadataEnvelope = JSON.parse(encrypted.encryptedMetadata);

    const content = await decryptWithKey(contentEnvelope, key);
    const metadata = JSON.parse(await decryptWithKey(metadataEnvelope, key));

    return {
      id: encrypted.id,
      content,
      metadata,
      createdAt: encrypted.createdAt,
      updatedAt: encrypted.updatedAt,
    };
  }

  private async applyRemoteEntry(entry: Entry, remoteId: string): Promise<void> {
    const local = await entryService.getEntry(remoteId);

    if (!local) {
      // New entry
      await entryService.createEntry(entry.content, entry.metadata);
    } else {
      // Conflict resolution: last-write-wins
      if (entry.updatedAt > local.updatedAt) {
        await entryService.updateEntry(remoteId, entry.content, entry.metadata);
      }
      // Otherwise, keep local version
    }
  }

  private async getLocalChanges(): Promise<SyncQueueRecord[]> {
    return await db.syncQueue.where('retries').below(3).toArray();
  }

  private async markAsSynced(queueId: number): Promise<void> {
    await db.syncQueue.delete(queueId);
  }

  async queueChange(entryId: string, action: 'create' | 'update' | 'delete'): Promise<void> {
    const queueItem: SyncQueueRecord = {
      // id auto-incremented
      entryId,
      action,
      payload: JSON.stringify({ entryId, action }),
      timestamp: new Date(),
      retries: 0,
    };

    await db.syncQueue.add(queueItem);
  }

  isOnline(): boolean {
    return navigator.onLine;
  }

  async enableSync(): Promise<void> {
    // Enable sync for account
  }

  async disableSync(): Promise<void> {
    // Disable sync
  }
}

export const syncService = new SyncService();
