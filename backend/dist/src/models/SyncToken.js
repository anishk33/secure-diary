import crypto from 'crypto';
export class SyncTokenModel {
    db;
    constructor(db) {
        this.db = db;
    }
    async createOrUpdate(userId) {
        // Generate a new token
        const token = crypto.randomBytes(32).toString('hex');
        // Try to update existing token, or create new one
        const result = await this.db.query(`INSERT INTO sync_tokens (user_id, token, last_sync_at, created_at)
       VALUES ($1, $2, NOW(), NOW())
       ON CONFLICT (user_id) DO UPDATE
       SET token = EXCLUDED.token, last_sync_at = NOW()
       RETURNING *`, [userId, token]);
        return result.rows[0].token;
    }
    async findByToken(token) {
        const result = await this.db.query('SELECT * FROM sync_tokens WHERE token = $1', [token]);
        return result.rows[0] || null;
    }
    async updateLastSync(token) {
        await this.db.query('UPDATE sync_tokens SET last_sync_at = NOW() WHERE token = $1', [token]);
    }
}
