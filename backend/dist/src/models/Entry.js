export class EntryModel {
    db;
    constructor(db) {
        this.db = db;
    }
    async create(data) {
        const result = await this.db.query(`INSERT INTO entries (user_id, encrypted_content, encrypted_metadata, size, created_at, updated_at)
       VALUES ($1, $2, $3, $4, NOW(), NOW())
       RETURNING *`, [data.userId, data.encryptedContent, data.encryptedMetadata, data.size]);
        return result.rows[0];
    }
    async findById(id, userId) {
        const result = await this.db.query('SELECT * FROM entries WHERE id = $1 AND user_id = $2', [id, userId]);
        return result.rows[0] || null;
    }
    async findByUserId(userId, options = {}) {
        const { limit = 50, offset = 0, since } = options;
        let query = 'SELECT * FROM entries WHERE user_id = $1';
        const params = [userId];
        let paramIndex = 2;
        if (since) {
            query += ` AND updated_at > $${paramIndex}`;
            params.push(since);
            paramIndex++;
        }
        query += ` ORDER BY updated_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        params.push(limit, offset);
        const result = await this.db.query(query, params);
        return result.rows;
    }
    async update(id, userId, data) {
        const result = await this.db.query(`UPDATE entries 
       SET encrypted_content = $1, encrypted_metadata = $2, size = $3, updated_at = NOW()
       WHERE id = $4 AND user_id = $5
       RETURNING *`, [data.encryptedContent, data.encryptedMetadata, data.size, id, userId]);
        return result.rows[0] || null;
    }
    async delete(id, userId) {
        const result = await this.db.query('DELETE FROM entries WHERE id = $1 AND user_id = $2', [id, userId]);
        return (result.rowCount || 0) > 0;
    }
    async count(userId) {
        const result = await this.db.query('SELECT COUNT(*) as count FROM entries WHERE user_id = $1', [userId]);
        return parseInt(result.rows[0].count, 10);
    }
}
