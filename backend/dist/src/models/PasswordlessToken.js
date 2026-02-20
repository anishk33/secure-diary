import crypto from 'crypto';
export class PasswordlessTokenModel {
    db;
    constructor(db) {
        this.db = db;
    }
    async create(userId, expiresInMinutes = 10) {
        // Generate 6-digit code
        const code = crypto.randomInt(100000, 999999).toString();
        const expiresAt = new Date();
        expiresAt.setMinutes(expiresAt.getMinutes() + expiresInMinutes);
        // Invalidate any existing codes for this user
        await this.db.query('UPDATE passwordless_tokens SET used = true WHERE user_id = $1 AND used = false', [userId]);
        await this.db.query(`INSERT INTO passwordless_tokens (user_id, code, expires_at, used, created_at)
       VALUES ($1, $2, $3, false, NOW())`, [userId, code, expiresAt]);
        return code;
    }
    async findByCode(code) {
        const result = await this.db.query(`SELECT * FROM passwordless_tokens 
       WHERE code = $1 AND used = false AND expires_at > NOW()
       ORDER BY created_at DESC
       LIMIT 1`, [code]);
        return result.rows[0] || null;
    }
    async markAsUsed(code) {
        await this.db.query('UPDATE passwordless_tokens SET used = true WHERE code = $1', [code]);
    }
    async deleteExpired() {
        await this.db.query('DELETE FROM passwordless_tokens WHERE expires_at < NOW() OR used = true');
    }
}
