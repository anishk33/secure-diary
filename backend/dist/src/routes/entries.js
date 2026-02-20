import { Router } from 'express';
import { body, validationResult, query } from 'express-validator';
import { EntryModel } from '../models/Entry';
import { authenticateToken } from '../middleware/auth';
import db from '../utils/db';
const router = Router();
const entryModel = new EntryModel(db);
// GET /entries
router.get('/', authenticateToken, [
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('offset').optional().isInt({ min: 0 }),
    query('since').optional().isISO8601(),
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const limit = parseInt(req.query.limit) || 50;
        const offset = parseInt(req.query.offset) || 0;
        const since = req.query.since ? new Date(req.query.since) : undefined;
        const entries = await entryModel.findByUserId(req.user.userId, {
            limit,
            offset,
            since,
        });
        const total = await entryModel.count(req.user.userId);
        res.json({
            entries: entries.map((entry) => ({
                id: entry.id,
                encryptedContent: entry.encrypted_content,
                encryptedMetadata: entry.encrypted_metadata,
                size: entry.size,
                createdAt: entry.created_at,
                updatedAt: entry.updated_at,
            })),
            total,
            limit,
            offset,
        });
    }
    catch (error) {
        console.error('List entries error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// POST /entries
router.post('/', authenticateToken, [
    body('encryptedContent').notEmpty().isString(),
    body('encryptedMetadata').notEmpty().isString(),
    body('size').isInt({ min: 0 }),
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const { encryptedContent, encryptedMetadata, size } = req.body;
        const entry = await entryModel.create({
            userId: req.user.userId,
            encryptedContent,
            encryptedMetadata,
            size: parseInt(String(size), 10),
        });
        res.status(201).json({
            id: entry.id,
            createdAt: entry.created_at,
        });
    }
    catch (error) {
        console.error('Create entry error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// GET /entries/:id
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const entry = await entryModel.findById(id, req.user.userId);
        if (!entry) {
            return res.status(404).json({ error: 'Entry not found' });
        }
        res.json({
            id: entry.id,
            encryptedContent: entry.encrypted_content,
            encryptedMetadata: entry.encrypted_metadata,
            size: entry.size,
            createdAt: entry.created_at,
            updatedAt: entry.updated_at,
        });
    }
    catch (error) {
        console.error('Get entry error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// PUT /entries/:id
router.put('/:id', authenticateToken, [
    body('encryptedContent').notEmpty().isString(),
    body('encryptedMetadata').notEmpty().isString(),
    body('size').isInt({ min: 0 }),
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const { encryptedContent, encryptedMetadata, size } = req.body;
        const entry = await entryModel.update(id, req.user.userId, {
            encryptedContent,
            encryptedMetadata,
            size: parseInt(String(size), 10),
        });
        if (!entry) {
            return res.status(404).json({ error: 'Entry not found' });
        }
        res.json({
            id: entry.id,
            updatedAt: entry.updated_at,
        });
    }
    catch (error) {
        console.error('Update entry error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// DELETE /entries/:id
router.delete('/:id', authenticateToken, async (req, res) => {
    try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const deleted = await entryModel.delete(id, req.user.userId);
        if (!deleted) {
            return res.status(404).json({ error: 'Entry not found' });
        }
        res.status(204).send();
    }
    catch (error) {
        console.error('Delete entry error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
export default router;
