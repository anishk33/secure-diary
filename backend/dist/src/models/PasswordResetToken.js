import crypto from 'crypto';
export class PasswordResetTokenModel {
    db;
    constructor(db) {
        this.db = db;
    }
    async create(userId, expiresInMinutes = 60) {
        const token = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date();
        expiresAt.setMinutes(expiresAt.getMinutes() + expiresInMinutes);
        await this.db.query(`INSERT INTO password_reset_tokens (user_id, token, expires_at, used, created_at)
       VALUES ($1, $2, $3, false, NOW())`, [userId, token, expiresAt]);
        return token;
    }
    async findByToken(token) {
        const result = await this.db.query(`SELECT * FROM password_reset_tokens 
       WHERE token = $1 AND used = false AND expires_at > NOW()`, [token]);
        return result.rows[0] || null;
    }
    async markAsUsed(token) {
        await this.db.query('UPDATE password_reset_tokens SET used = true WHERE token = $1', [token]);
    }
    async deleteExpired() {
        await this.db.query('DELETE FROM password_reset_tokens WHERE expires_at < NOW() OR used = true');
    }
}
