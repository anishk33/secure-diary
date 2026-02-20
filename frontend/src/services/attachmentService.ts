import { db, type AttachmentRecord } from './db';
import { encryptBinaryWithKey, decryptBinaryWithKey } from './cryptoService';
import { useAuthStore } from '@/store/authStore';

export class AttachmentService {
    private getEncryptionKey() {
        const key = useAuthStore.getState().encryptionKey;
        if (!key) throw new Error('Not authenticated - encryption key missing');
        return key;
    }

    async saveAttachment(entryId: string, file: File): Promise<string> {
        const key = this.getEncryptionKey();

        const buffer = await file.arrayBuffer();
        const encrypted = await encryptBinaryWithKey(buffer, key);

        const id = crypto.randomUUID();

        // We store it as a Blob locally in IndexedDB but we keep the EncryptedData structure
        const record: AttachmentRecord = {
            id,
            entryId,
            encryptedBlob: new Blob([new Uint8Array(await (async () => {
                // Create a composite object or just store the base64 string as a blob for consistency
                // Actually, let's store it as binary for efficiency if possible
                // But for now, let's store the full EncryptedData as a JSON blob or similar
                return new TextEncoder().encode(JSON.stringify(encrypted));
            })())]),
            mimeType: file.type,
            size: file.size,
            createdAt: new Date(),
            synced: false,
        };

        await db.attachments.add(record);
        return id;
    }

    async getAttachment(attachmentId: string): Promise<{ blob: Blob, mimeType: string } | null> {
        const key = this.getEncryptionKey();
        const record = await db.attachments.get(attachmentId);
        if (!record) return null;

        const encryptedStr = await record.encryptedBlob.text();
        const encrypted = JSON.parse(encryptedStr);

        const decryptedBuffer = await decryptBinaryWithKey(encrypted, key);
        return {
            blob: new Blob([decryptedBuffer], { type: record.mimeType }),
            mimeType: record.mimeType
        };
    }

    async listAttachments(entryId: string): Promise<AttachmentRecord[]> {
        return await db.attachments.where('entryId').equals(entryId).toArray();
    }

    async deleteAttachment(attachmentId: string): Promise<void> {
        await db.attachments.delete(attachmentId);
        // TODO: also mark for deletion on server during sync
    }
}

export const attachmentService = new AttachmentService();
