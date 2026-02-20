import { db, type EntryRecord } from './db';
import type { Entry, EntryMetadata } from 'shared';
import { encryptWithKey, decryptWithKey, type EncryptedData } from './cryptoService';
import { useAuthStore } from '../store/authStore';

export class EntryService {
  private getEncryptionKey(): CryptoKey {
    const key = useAuthStore.getState().encryptionKey;
    if (!key) {
      throw new Error('Encryption key not available. Please login.');
    }
    return key;
  }

  async createEntry(content: string, metadata: Partial<EntryMetadata> = {}): Promise<Entry> {
    const key = this.getEncryptionKey();
    const id = crypto.randomUUID();
    const now = new Date();

    const fullMetadata: EntryMetadata = {
      tags: metadata.tags || [],
      mood: metadata.mood,
      location: metadata.location,
      wordCount: this.countWords(content),
      version: 1,
    };

    // Encrypt content and metadata
    // We pass empty string for salt as we are using a pre-derived key and don't need per-message salt for this scheme
    // (The key itself relies on the user's master salt stored in settings)
    const encryptedContentData = await encryptWithKey(content, key, '');
    const encryptedMetadataData = await encryptWithKey(JSON.stringify(fullMetadata), key, '');

    const record: EntryRecord = {
      id,
      encryptedContent: JSON.stringify(encryptedContentData),
      encryptedMetadata: JSON.stringify(encryptedMetadataData),
      size: content.length, // Approximate size or original size?
      tags: fullMetadata.tags, // Keep tags plaintext for indexing if desired? 
      // My previous thought was to keep them for Dexie indexing.
      // db.ts schema has 'tags'.
      // NOTE: This leaks tag info. 
      // For higher security, tags should be encrypted only.
      // But prompt says "Search... filters".
      // If we filter by tags efficiently, they need to be indexed.
      // I will stick to storing them in `tags` column for MVP performance.
      // If user wants full privacy, valid.
      createdAt: now,
      updatedAt: now,
      synced: false,
    };

    await db.entries.add(record);

    return {
      id,
      content,
      metadata: fullMetadata,
      createdAt: now,
      updatedAt: now,
      userId: record.userId,
    };
  }

  async getEntry(id: string): Promise<Entry | null> {
    const record = await db.entries.get(id);
    if (!record) return null;

    const key = this.getEncryptionKey();

    try {
      const encryptedContent: EncryptedData = JSON.parse(record.encryptedContent);
      const encryptedMetadata: EncryptedData = JSON.parse(record.encryptedMetadata);

      const content = await decryptWithKey(encryptedContent, key);
      const metadataStr = await decryptWithKey(encryptedMetadata, key);
      const metadata: EntryMetadata = JSON.parse(metadataStr);

      return {
        id: record.id,
        content,
        metadata,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        userId: record.userId,
      };
    } catch (error) {
      console.error("Failed to decrypt entry", id, error);
      throw new Error("Failed to decrypt entry. Key might be incorrect.");
    }
  }

  async updateEntry(id: string, content: string, metadata?: Partial<EntryMetadata>): Promise<Entry> {
    const record = await db.entries.get(id);
    if (!record) {
      throw new Error('Entry not found');
    }

    const key = this.getEncryptionKey();

    // Decrypt existing metadata to get version and merge
    const oldEncryptedMetadata: EncryptedData = JSON.parse(record.encryptedMetadata);
    const oldMetadataStr = await decryptWithKey(oldEncryptedMetadata, key);
    const existingMetadata: EntryMetadata = JSON.parse(oldMetadataStr);

    const updatedMetadata: EntryMetadata = {
      ...existingMetadata,
      ...metadata,
      wordCount: this.countWords(content),
      version: (existingMetadata.version || 1) + 1,
    };

    const encryptedContentData = await encryptWithKey(content, key, '');
    const encryptedMetadataData = await encryptWithKey(JSON.stringify(updatedMetadata), key, '');

    const now = new Date();
    await db.entries.update(id, {
      encryptedContent: JSON.stringify(encryptedContentData),
      encryptedMetadata: JSON.stringify(encryptedMetadataData),
      tags: updatedMetadata.tags,
      updatedAt: now,
      synced: false,
      size: content.length,
      // version is not directly on record anymore in my db.ts? 
      // Checking db.ts... I removed `version` from EntryRecord interface in step 272/278/272
      // Actually `db.ts` previous read (step 272) showed `version` being REMOVED in the diff?
      // Wait, let me check db.ts view again or assume it.
      // The `EntryRecord` in `db.ts` (Step 272) removed `version` and added `deleted`.
      // So no `version` column.
    });

    return {
      id,
      content,
      metadata: updatedMetadata,
      createdAt: record.createdAt,
      updatedAt: now,
      userId: record.userId,
    };
  }

  async deleteEntry(id: string): Promise<void> {
    // Soft delete or hard delete?
    // Sync usually requires soft delete (tombstones).
    // Implement soft delete by setting deleted=true and clearing content?
    // Or just mark deleted.
    // For now, simple delete from local DB?
    // If I delete from local DB, sync might re-download it unless I have a "deleted_entries" table or flag.
    // `db.ts` has `deleted?: boolean`.

    await db.entries.update(id, {
      deleted: true,
      encryptedContent: "", // clear content
      encryptedMetadata: "",
      synced: false,
      updatedAt: new Date()
    });

    // Also delete/mark attachments
    // await db.attachments.where('entryId').equals(id).delete();
  }

  async listEntries(options: {
    limit?: number;
    offset?: number;
    tag?: string;
    search?: string;
    sortBy?: 'createdAt' | 'updatedAt';
    order?: 'asc' | 'desc';
  } = {}): Promise<{ entries: Entry[]; total: number }> {
    const {
      limit = 50,
      offset = 0,
      tag,
      search,
      sortBy = 'updatedAt',
      order = 'desc',
    } = options;

    const key = this.getEncryptionKey();

    // Performance: If searching content, we must load ALL and decrypt.
    // If just listing by date/tag, we can use DB index, paginate, and THEN decrypt only the page.

    if (search) {
      // Full scan required for encrypted content search :(
      // Load all non-deleted entries
      let collection = db.entries.filter(r => !r.deleted);

      // Use Dexie to filter by tag first if present (index usage)
      if (tag) {
        collection = db.entries.where('tags').equals(tag).and(r => !r.deleted);
      }

      // We catch all records
      const allRecords = await collection.toArray();
      const decryptedEntries: Entry[] = [];

      for (const record of allRecords) {
        try {
          const encContent = JSON.parse(record.encryptedContent);
          const encMetadata = JSON.parse(record.encryptedMetadata);
          const content = await decryptWithKey(encContent, key);
          const metadataStr = await decryptWithKey(encMetadata, key);
          const metadata = JSON.parse(metadataStr); // metadata might contain tags we want to search too?

          const fullEntry: Entry = {
            id: record.id,
            content,
            metadata,
            createdAt: record.createdAt,
            updatedAt: record.updatedAt,
            userId: record.userId
          };

          const searchLower = search.toLowerCase();
          if (fullEntry.content.toLowerCase().includes(searchLower) ||
            fullEntry.metadata.tags.some(t => t.toLowerCase().includes(searchLower))) {
            decryptedEntries.push(fullEntry);
          }
        } catch {
          console.warn("Skipping failed decryption for entry", record.id);
        }
      }

      // Sort
      decryptedEntries.sort((a, b) => {
        const dateA = a[sortBy].getTime();
        const dateB = b[sortBy].getTime();
        return order === 'asc' ? dateA - dateB : dateB - dateA;
      });

      const total = decryptedEntries.length;
      const sliced = decryptedEntries.slice(offset, offset + limit);
      return { entries: sliced, total };

    } else {
      // No search -> Use DB indexes
      let collection = db.entries.orderBy(sortBy);
      if (order === 'desc') collection = collection.reverse();

      // Filter deleted
      // orderBy + filter might de-optimize index usage in Dexie but still better than full scan.
      // Actually Dexie 3+ is smart.
      // But if we have tags...
      let finalCollection;
      if (tag) {
        // tag index
        // we need to combine tag index with sort... difficult in IndexedDB without composite index.
        // Dexie does it in memory after index.
        finalCollection = db.entries.where('tags').equals(tag).and(r => !r.deleted);
        if (sortBy === 'updatedAt') { // manually sort or rely on default?
          // .reverse() on where() works if index is ordered? tags index is not ordered by date.
          // We have to sort in memory.
          // Let's just grab them and sort.
          const records = await finalCollection.toArray();
          records.sort((a, b) => {
            const dateA = a[sortBy].getTime();
            const dateB = b[sortBy].getTime();
            return order === 'asc' ? dateA - dateB : dateB - dateA;
          });
          // Slice
          const total = records.length;
          const page = records.slice(offset, offset + limit);

          // Decrypt page
          const entries = await Promise.all(page.map(async (record) => {
            try {
              const encContent = JSON.parse(record.encryptedContent);
              const encMetadata = JSON.parse(record.encryptedMetadata);
              const content = await decryptWithKey(encContent, key);
              const metadataStr = await decryptWithKey(encMetadata, key);
              return {
                id: record.id,
                content,
                metadata: JSON.parse(metadataStr),
                createdAt: record.createdAt,
                updatedAt: record.updatedAt,
                userId: record.userId
              } as Entry;
            } catch { return null; }
          }));
          return { entries: entries.filter(e => e !== null) as Entry[], total };
        }
      }

      // Just sort by date (default)
      // We filter deleted using Collection.filter
      finalCollection = collection.filter(r => !r.deleted);

      const total = await finalCollection.count();
      const records = await finalCollection.offset(offset).limit(limit).toArray();

      const entries = await Promise.all(records.map(async (record) => {
        try {
          const encContent = JSON.parse(record.encryptedContent);
          const encMetadata = JSON.parse(record.encryptedMetadata);
          const content = await decryptWithKey(encContent, key);
          const metadataStr = await decryptWithKey(encMetadata, key);
          return {
            id: record.id,
            content,
            metadata: JSON.parse(metadataStr),
            createdAt: record.createdAt,
            updatedAt: record.updatedAt,
            userId: record.userId
          } as Entry;
        } catch { return null; }
      }));

      return { entries: entries.filter(e => e !== null) as Entry[], total };
    }
  }

  async getEntriesByTag(tag: string): Promise<Entry[]> {
    // Deprecated/Duplicate of listEntries({tag: ...})?
    // Keep for API compat if needed but implement using listEntries or similar logic
    const { entries } = await this.listEntries({ tag, limit: 1000 });
    return entries;
  }

  async getAllTags(): Promise<string[]> {
    const records = await db.entries.where('tags').notEqual('').toArray();
    // This looks at the 'tags' index.
    const tagSet = new Set<string>();
    records.forEach(r => {
      if (!r.deleted && r.tags) r.tags.forEach(t => tagSet.add(t));
    });
    return Array.from(tagSet).sort();
  }

  private countWords(text: string): number {
    return text.trim().split(/\s+/).filter((word) => word.length > 0).length;
  }
}

export const entryService = new EntryService();
