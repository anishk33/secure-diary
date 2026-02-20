import Dexie, { type Table } from 'dexie';

export interface EntryRecord {
  id: string; // UUID
  encryptedContent: string; // Base64
  encryptedMetadata: string; // Base64
  size: number;
  tags: string[]; // We might want to encrypt tags too, but for now keeping them for listing? Spec says "encrypted or hashed".
  // Let's assume tags are encrypted inside encryptedMetadata for privacy,
  // or we store hashed tags for search.
  // For MVP, if we want to search by tag, we need to know the tag.
  // Let's stick to spec: "Storage of tags/metadata: either encrypted or hashed".
  // I'll leave 'tags' here but they might be hashed or just omitted and inside metadata.
  createdAt: Date;
  updatedAt: Date;
  userId?: string;
  synced: boolean;
  deleted?: boolean;
}

export interface AttachmentRecord {
  id: string;
  entryId: string;
  encryptedBlob: Blob; // Encrypted binary
  mimeType: string;
  size: number;
  createdAt: Date;
  synced: boolean;
}

export interface SyncQueueRecord {
  id?: number; // Auto increment
  entryId: string;
  action: 'create' | 'update' | 'delete';
  payload?: string; // Changed from any to string (JSON)
  timestamp: Date;
  retries: number;
}

export interface SettingRecord {
  key: string;
  value: string | number | boolean | object | Uint8Array | null; // Added Uint8Array
}

class SecureDiaryDB extends Dexie {
  entries!: Table<EntryRecord>;
  attachments!: Table<AttachmentRecord>;
  syncQueue!: Table<SyncQueueRecord>;
  settings!: Table<SettingRecord>;

  constructor() {
    super('SecureDiaryDB');

    this.version(1).stores({
      entries: 'id, createdAt, updatedAt, tags, synced, userId, deleted',
      attachments: 'id, entryId, createdAt, synced',
      syncQueue: '++id, entryId, timestamp, retries',
      settings: 'key'
    });
  }
}

export const db = new SecureDiaryDB();

// Initialize database
export async function initDB(): Promise<void> {
  try {
    await db.open();
    console.log('Database initialized');
  } catch (error) {
    console.error('Failed to initialize database:', error);
    throw error;
  }
}
