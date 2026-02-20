import { Router, Request, Response } from 'express';
import { body, validationResult, query } from 'express-validator';
import { EntryModel } from '../models/Entry';
import { AttachmentModel } from '../models/Attachment';
import { SyncTokenModel } from '../models/SyncToken';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import db from '../utils/db';

const router = Router();
const entryModel = new EntryModel(db);
const attachmentModel = new AttachmentModel(db);
const syncTokenModel = new SyncTokenModel(db);

// GET /sync/changes
router.get(
  '/changes',
  authenticateToken,
  [query('since').optional().isString()],
  async (req: AuthRequest, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const sinceToken = req.query.since as string | undefined;
      let sinceDate: Date | undefined;

      if (sinceToken) {
        // Verify token belongs to user
        const token = await syncTokenModel.findByToken(sinceToken);
        if (!token || token.user_id !== req.user!.userId) {
          return res.status(400).json({ error: 'Invalid sync token' });
        }
        sinceDate = token.last_sync_at;
      }

      const entries = await entryModel.findByUserId(req.user!.userId, {
        limit: 1000,
        since: sinceDate,
        includeDeleted: true,
      });

      const attachments = await attachmentModel.findByUserId(req.user!.userId, sinceDate);

      const entryChanges = entries.map((entry) => ({
        id: entry.id,
        type: 'entry' as const,
        action: entry.deleted ? ('delete' as const) : ('update' as const),
        timestamp: entry.updated_at,
      }));

      const attachmentChanges = attachments.map((att) => ({
        id: att.id,
        entryId: att.entry_id,
        type: 'attachment' as const,
        action: 'update' as const, // Attachments are strictly added/replaced for now
        timestamp: att.created_at,
        mimeType: att.mime_type,
      }));

      const changes = [...entryChanges, ...attachmentChanges];

      // Generate new sync token if one wasn't provided or we want to rotate
      // For now, if no sinceToken, create a new one. If sinceToken exists, we keep it and update its timestamp.
      let syncToken = sinceToken;
      if (!syncToken) {
        syncToken = await syncTokenModel.create(req.user!.userId, req.query.device as string);
      } else {
        await syncTokenModel.updateLastSync(syncToken);
      }

      res.json({
        changes,
        syncToken,
      });
    } catch (error) {
      console.error('Sync changes error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// POST /sync/ack
router.post(
  '/ack',
  authenticateToken,
  [body('entryIds').isArray(), body('syncToken').optional().isString()],
  async (req: AuthRequest, res: Response) => {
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
    } catch (error) {
      console.error('Sync ack error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

export default router;
