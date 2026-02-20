import { Pool } from 'pg';
import crypto from 'crypto';

export interface PasswordlessTokenRow {
  id: string;
  user_id: string;
  code: string;
  expires_at: Date;
  used: boolean;
  created_at: Date;
}

export class PasswordlessTokenModel {
  constructor(private db: Pool) {}

  async create(userId: string, expiresInMinutes: number = 10): Promise<string> {
    // Generate 6-digit code
    const code = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + expiresInMinutes);

    // Invalidate any existing codes for this user
    await this.db.query(
      'UPDATE passwordless_tokens SET used = true WHERE user_id = $1 AND used = false',
      [userId]
    );

    await this.db.query(
      `INSERT INTO passwordless_tokens (user_id, code, expires_at, used, created_at)
       VALUES ($1, $2, $3, false, NOW())`,
      [userId, code, expiresAt]
    );

    return code;
  }

  async findByCode(code: string): Promise<PasswordlessTokenRow | null> {
    const result = await this.db.query<PasswordlessTokenRow>(
      `SELECT * FROM passwordless_tokens 
       WHERE code = $1 AND used = false AND expires_at > NOW()
       ORDER BY created_at DESC
       LIMIT 1`,
      [code]
    );
    return result.rows[0] || null;
  }

  async markAsUsed(code: string): Promise<void> {
    await this.db.query(
      'UPDATE passwordless_tokens SET used = true WHERE code = $1',
      [code]
    );
  }

  async deleteExpired(): Promise<void> {
    await this.db.query(
      'DELETE FROM passwordless_tokens WHERE expires_at < NOW() OR used = true'
    );
  }
}
