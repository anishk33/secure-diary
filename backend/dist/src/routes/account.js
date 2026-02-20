import { Router } from 'express';
import { EntryModel } from '../models/Entry';
import { AttachmentModel } from '../models/Attachment';
import { UserModel } from '../models/User';
import { authenticateToken } from '../middleware/auth';
import { storageService } from '../services/storageService';
import db from '../utils/db';
const router = Router();
const entryModel = new EntryModel(db);
const attachmentModel = new AttachmentModel(db);
const userModel = new UserModel(db);
// DELETE /account (GDPR deletion)
router.delete('/', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId;
        // Get all entries for this user
        const entries = await entryModel.findByUserId(userId, { limit: 10000 });
        // Delete all attachments and their blobs
        for (const entry of entries) {
            const attachments = await attachmentModel.findByEntryId(entry.id);
            const blobKeys = attachments.map((att) => att.encrypted_blob_path);
            if (blobKeys.length > 0) {
                await storageService.deleteBlobs(blobKeys);
            }
        }
        // Delete user (cascades to entries and attachments)
        await userModel.delete(userId);
        res.status(204).send();
    }
    catch (error) {
        console.error('Account deletion error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
export default router;
