import { Router } from 'express';
import multer from 'multer';
import { body, validationResult } from 'express-validator';
import { AttachmentModel } from '../models/Attachment';
import { EntryModel } from '../models/Entry';
import { authenticateToken } from '../middleware/auth';
import { storageService } from '../services/storageService';
import db from '../utils/db';
import crypto from 'crypto';
const router = Router();
const attachmentModel = new AttachmentModel(db);
const entryModel = new EntryModel(db);
// Configure multer for file uploads (max 10MB)
const upload = multer({
    limits: { fileSize: 10 * 1024 * 1024 },
    storage: multer.memoryStorage(),
});
// POST /attachments
router.post('/', authenticateToken, upload.single('encryptedBlob'), [
    body('entryId').isUUID(),
    body('mimeType').notEmpty().isString(),
    body('size').isInt({ min: 0 }),
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const file = req.file;
        if (!file) {
            return res.status(400).json({ error: 'File is required' });
        }
        const entryId = Array.isArray(req.body.entryId) ? req.body.entryId[0] : req.body.entryId;
        const mimeType = Array.isArray(req.body.mimeType) ? req.body.mimeType[0] : req.body.mimeType;
        const size = Array.isArray(req.body.size) ? req.body.size[0] : req.body.size;
        // Verify entry belongs to user
        const entry = await entryModel.findById(entryId, req.user.userId);
        if (!entry) {
            return res.status(404).json({ error: 'Entry not found' });
        }
        // Validate file type (images only)
        const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        if (!allowedMimeTypes.includes(mimeType)) {
            return res.status(400).json({ error: 'Only image files are allowed' });
        }
        // Validate size
        if (size > 10 * 1024 * 1024) {
            return res.status(400).json({ error: 'File size exceeds 10MB limit' });
        }
        const attachmentId = crypto.randomUUID();
        const blobPath = await storageService.uploadEncryptedBlob(file.buffer, entryId, attachmentId);
        const attachment = await attachmentModel.create({
            entryId,
            encryptedBlobPath: blobPath,
            size: parseInt(String(size), 10),
            mimeType,
        });
        res.status(201).json({
            id: attachment.id,
            entryId: attachment.entry_id,
            size: attachment.size,
            mimeType: attachment.mime_type,
            createdAt: attachment.created_at,
        });
    }
    catch (error) {
        console.error('Upload attachment error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// GET /attachments/:id
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const attachment = await attachmentModel.findById(id);
        if (!attachment) {
            return res.status(404).json({ error: 'Attachment not found' });
        }
        // Verify entry belongs to user
        const entry = await entryModel.findById(attachment.entry_id, req.user.userId);
        if (!entry) {
            return res.status(403).json({ error: 'Access denied' });
        }
        const blob = await storageService.getEncryptedBlob(attachment.encrypted_blob_path);
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${attachment.id}"`);
        res.send(blob);
    }
    catch (error) {
        console.error('Get attachment error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
export default router;
