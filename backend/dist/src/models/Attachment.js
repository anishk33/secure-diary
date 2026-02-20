export class AttachmentModel {
    db;
    constructor(db) {
        this.db = db;
    }
    async create(data) {
        const result = await this.db.query(`INSERT INTO attachments (entry_id, encrypted_blob_path, size, mime_type, created_at)
       VALUES ($1, $2, $3, $4, NOW())
       RETURNING *`, [data.entryId, data.encryptedBlobPath, data.size, data.mimeType]);
        return result.rows[0];
    }
    async findById(id) {
        const result = await this.db.query('SELECT * FROM attachments WHERE id = $1', [id]);
        return result.rows[0] || null;
    }
    async findByEntryId(entryId) {
        const result = await this.db.query('SELECT * FROM attachments WHERE entry_id = $1 ORDER BY created_at DESC', [entryId]);
        return result.rows;
    }
    async delete(id) {
        const result = await this.db.query('DELETE FROM attachments WHERE id = $1', [id]);
        return (result.rowCount || 0) > 0;
    }
}
