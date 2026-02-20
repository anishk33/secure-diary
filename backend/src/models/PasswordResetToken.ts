import { Pool } from 'pg';
import crypto from 'crypto';

export interface PasswordResetTokenRow {
  id: string;
  user_id: string;
  token: string;
  expires_at: Date;
  used: boolean;
  created_at: Date;
}

export class PasswordResetTokenModel {
  constructor(private db: Pool) {}

  async create(userId: string, expiresInMinutes: number = 60): Promise<string> {
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + expiresInMinutes);

    await this.db.query(
      `INSERT INTO password_reset_tokens (user_id, token, expires_at, used, created_at)
       VALUES ($1, $2, $3, false, NOW())`,
      [userId, token, expiresAt]
    );

    return token;
  }

  async findByToken(token: string): Promise<PasswordResetTokenRow | null> {
    const result = await this.db.query<PasswordResetTokenRow>(
      `SELECT * FROM password_reset_tokens 
       WHERE token = $1 AND used = false AND expires_at > NOW()`,
      [token]
    );
    return result.rows[0] || null;
  }

  async markAsUsed(token: string): Promise<void> {
    await this.db.query(
      'UPDATE password_reset_tokens SET used = true WHERE token = $1',
      [token]
    );
  }

  async deleteExpired(): Promise<void> {
    await this.db.query(
      'DELETE FROM password_reset_tokens WHERE expires_at < NOW() OR used = true'
    );
  }
}
