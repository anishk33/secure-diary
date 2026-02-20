import bcrypt from 'bcrypt';
export class UserModel {
    db;
    constructor(db) {
        this.db = db;
    }
    async create(data) {
        const emailHash = await this.hashEmail(data.email);
        const passwordHash = data.accountType === 'cloud'
            ? await bcrypt.hash(data.password, 12)
            : null;
        const result = await this.db.query(`INSERT INTO users (email_hash, password_hash, account_type, failed_login_attempts, locked_until, created_at, updated_at)
       VALUES ($1, $2, $3, 0, NULL, NOW(), NOW())
       RETURNING *`, [emailHash, passwordHash, data.accountType]);
        return result.rows[0];
    }
    async findByEmailHash(emailHash) {
        const result = await this.db.query('SELECT * FROM users WHERE email_hash = $1', [emailHash]);
        return result.rows[0] || null;
    }
    async findById(id) {
        const result = await this.db.query('SELECT * FROM users WHERE id = $1', [id]);
        return result.rows[0] || null;
    }
    async verifyPassword(user, password) {
        if (!user.password_hash) {
            return false;
        }
        return bcrypt.compare(password, user.password_hash);
    }
    async incrementFailedAttempts(userId) {
        await this.db.query(`UPDATE users 
       SET failed_login_attempts = failed_login_attempts + 1,
           locked_until = CASE 
             WHEN failed_login_attempts + 1 >= 5 THEN NOW() + INTERVAL '30 minutes'
             ELSE locked_until
           END,
           updated_at = NOW()
       WHERE id = $1`, [userId]);
    }
    async resetFailedAttempts(userId) {
        await this.db.query(`UPDATE users 
       SET failed_login_attempts = 0, locked_until = NULL, updated_at = NOW()
       WHERE id = $1`, [userId]);
    }
    async updatePassword(userId, newPassword) {
        const passwordHash = await bcrypt.hash(newPassword, 12);
        await this.db.query(`UPDATE users 
       SET password_hash = $1, updated_at = NOW()
       WHERE id = $2`, [passwordHash, userId]);
    }
    async delete(userId) {
        await this.db.query('DELETE FROM users WHERE id = $1', [userId]);
    }
    async hashEmail(email) {
        // Use crypto to hash email for privacy
        const encoder = new TextEncoder();
        const data = encoder.encode(email.toLowerCase().trim());
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }
}
