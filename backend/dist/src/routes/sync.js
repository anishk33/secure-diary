import { Router } from 'express';
import { body, validationResult, query } from 'express-validator';
import { EntryModel } from '../models/Entry';
import { SyncTokenModel } from '../models/SyncToken';
import { authenticateToken } from '../middleware/auth';
import db from '../utils/db';
const router = Router();
const entryModel = new EntryModel(db);
const syncTokenModel = new SyncTokenModel(db);
// GET /sync/changes
router.get('/changes', authenticateToken, [query('since').optional().isString()], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const sinceToken = req.query.since;
        let sinceDate;
        if (sinceToken) {
            // Verify token belongs to user
            const token = await syncTokenModel.findByToken(sinceToken);
            if (!token || token.user_id !== req.user.userId) {
                return res.status(400).json({ error: 'Invalid sync token' });
            }
            sinceDate = token.last_sync_at;
        }
        const entries = await entryModel.findByUserId(req.user.userId, {
            limit: 1000,
            since: sinceDate,
        });
        const changes = entries.map((entry) => ({
            entryId: entry.id,
            action: 'update',
            timestamp: entry.updated_at,
        }));
        // Generate new sync token
        const newToken = await syncTokenModel.createOrUpdate(req.user.userId);
        res.json({
            changes,
            syncToken: newToken,
        });
    }
    catch (error) {
        console.error('Sync changes error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// POST /sync/ack
router.post('/ack', authenticateToken, [body('entryIds').isArray(), body('syncToken').optional().isString()], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const { syncToken } = req.body;
        if (syncToken) {
            await syncTokenModel.updateLastSync(syncToken);
        }
        res.json({ message: 'Sync acknowledged' });
    }
    catch (error) {
        console.error('Sync ack error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
export default router;
