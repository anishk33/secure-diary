import { Pool } from 'pg';

export interface EntryRow {
  id: string;
  user_id: string;
  encrypted_content: string;
  encrypted_metadata: string;
  size: number;
  deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateEntryData {
  userId: string;
  encryptedContent: string;
  encryptedMetadata: string;
  size: number;
}

export interface UpdateEntryData {
  encryptedContent: string;
  encryptedMetadata: string;
  size: number;
}

export class EntryModel {
  constructor(private db: Pool) { }

  async create(data: CreateEntryData): Promise<EntryRow> {
    const result = await this.db.query<EntryRow>(
      `INSERT INTO entries (user_id, encrypted_content, encrypted_metadata, size, deleted, created_at, updated_at)
       VALUES ($1, $2, $3, $4, FALSE, NOW(), NOW())
       RETURNING *`,

      [data.userId, data.encryptedContent, data.encryptedMetadata, data.size]
    );

    return result.rows[0];
  }

  async findById(id: string, userId: string): Promise<EntryRow | null> {
    const result = await this.db.query<EntryRow>(
      'SELECT * FROM entries WHERE id = $1 AND user_id = $2',
      [id, userId]
    );
    return result.rows[0] || null;
  }

  async findByUserId(
    userId: string,
    options: {
      limit?: number;
      offset?: number;
      since?: Date;
      includeDeleted?: boolean;
    } = {}
  ): Promise<EntryRow[]> {
    const { limit = 50, offset = 0, since } = options;

    let query = 'SELECT * FROM entries WHERE user_id = $1';
    const params: any[] = [userId];
    let paramIndex = 2;

    if (since) {
      query += ` AND updated_at > $${paramIndex}`;
      params.push(since);
      paramIndex++;
    }

    if (!options.includeDeleted) {
      query += ' AND deleted = FALSE';
    }

    query += ` ORDER BY updated_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const result = await this.db.query<EntryRow>(query, params);
    return result.rows;
  }

  async update(id: string, userId: string, data: UpdateEntryData): Promise<EntryRow | null> {
    const result = await this.db.query<EntryRow>(
      `UPDATE entries 
       SET encrypted_content = $1, encrypted_metadata = $2, size = $3, updated_at = NOW()
       WHERE id = $4 AND user_id = $5
       RETURNING *`,
      [data.encryptedContent, data.encryptedMetadata, data.size, id, userId]
    );

    return result.rows[0] || null;
  }

  async delete(id: string, userId: string): Promise<boolean> {
    const result = await this.db.query(
      'UPDATE entries SET deleted = TRUE, updated_at = NOW() WHERE id = $1 AND user_id = $2',
      [id, userId]
    );
    return (result.rowCount || 0) > 0;
  }

  async count(userId: string): Promise<number> {
    const result = await this.db.query<{ count: string }>(
      'SELECT COUNT(*) as count FROM entries WHERE user_id = $1 AND deleted = FALSE',
      [userId]
    );
    return parseInt(result.rows[0].count, 10);
  }
}
