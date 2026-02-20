import { Pool } from 'pg';

export interface AttachmentRow {
  id: string;
  entry_id: string;
  encrypted_blob_path: string;
  size: number;
  mime_type: string;
  created_at: Date;
}

export interface CreateAttachmentData {
  entryId: string;
  encryptedBlobPath: string;
  size: number;
  mimeType: string;
}

export class AttachmentModel {
  constructor(private db: Pool) { }

  async create(data: CreateAttachmentData): Promise<AttachmentRow> {
    const result = await this.db.query<AttachmentRow>(
      `INSERT INTO attachments (entry_id, encrypted_blob_path, size, mime_type, created_at)
       VALUES ($1, $2, $3, $4, NOW())
       RETURNING *`,
      [data.entryId, data.encryptedBlobPath, data.size, data.mimeType]
    );

    return result.rows[0];
  }

  async findById(id: string): Promise<AttachmentRow | null> {
    const result = await this.db.query<AttachmentRow>(
      'SELECT * FROM attachments WHERE id = $1',
      [id]
    );
    return result.rows[0] || null;
  }

  async findByEntryId(entryId: string): Promise<AttachmentRow[]> {
    const result = await this.db.query<AttachmentRow>(
      'SELECT * FROM attachments WHERE entry_id = $1 ORDER BY created_at DESC',
      [entryId]
    );
    return result.rows;
  }

  async findByUserId(userId: string, since?: Date): Promise<AttachmentRow[]> {
    let query = `
      SELECT a.* 
      FROM attachments a
      JOIN entries e ON a.entry_id = e.id
      WHERE e.user_id = $1
    `;
    const params: any[] = [userId];

    if (since) {
      query += ' AND a.created_at > $2';
      params.push(since);
    }

    query += ' ORDER BY a.created_at DESC';

    const result = await this.db.query<AttachmentRow>(query, params);
    return result.rows;
  }


  async delete(id: string): Promise<boolean> {
    const result = await this.db.query('DELETE FROM attachments WHERE id = $1', [id]);
    return (result.rowCount || 0) > 0;
  }
}
