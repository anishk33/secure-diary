import { Pool } from 'pg';
import crypto from 'crypto';

export interface SyncTokenRow {
  id: string;
  user_id: string;
  token: string;
  device_name: string | null;
  last_sync_at: Date;
  created_at: Date;
}

export class SyncTokenModel {
  constructor(private db: Pool) { }

  async create(userId: string, deviceName?: string): Promise<string> {
    const token = crypto.randomBytes(32).toString('hex');

    const result = await this.db.query<SyncTokenRow>(
      `INSERT INTO sync_tokens (user_id, token, device_name, last_sync_at, created_at)
       VALUES ($1, $2, $3, NOW(), NOW())
       RETURNING *`,
      [userId, token, deviceName || null]
    );

    return result.rows[0].token;
  }

  async findByToken(token: string): Promise<SyncTokenRow | null> {
    const result = await this.db.query<SyncTokenRow>(
      'SELECT * FROM sync_tokens WHERE token = $1',
      [token]
    );
    return result.rows[0] || null;
  }

  async updateLastSync(token: string): Promise<void> {
    await this.db.query(
      'UPDATE sync_tokens SET last_sync_at = NOW() WHERE token = $1',
      [token]
    );
  }
}
