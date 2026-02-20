import { Pool } from 'pg';
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { AccountType } from 'shared';

export interface UserRow {
  id: string;
  email_hash: string;
  password_hash: string | null;
  account_type: AccountType;
  failed_login_attempts: number;
  locked_until: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateUserData {
  email: string;
  password: string;
  accountType: AccountType;
}

export class UserModel {
  constructor(private db: Pool) { }

  async create(data: CreateUserData): Promise<UserRow> {
    const emailHash = await this.hashEmail(data.email);
    const passwordHash = data.accountType === 'cloud'
      ? await bcrypt.hash(data.password, 12)
      : null;

    const result = await this.db.query<UserRow>(
      `INSERT INTO users (email_hash, password_hash, account_type, failed_login_attempts, locked_until, created_at, updated_at)
       VALUES ($1, $2, $3, 0, NULL, NOW(), NOW())
       RETURNING *`,
      [emailHash, passwordHash, data.accountType]
    );

    return result.rows[0];
  }

  async findByEmailHash(emailHash: string): Promise<UserRow | null> {
    const result = await this.db.query<UserRow>(
      'SELECT * FROM users WHERE email_hash = $1',
      [emailHash]
    );
    return result.rows[0] || null;
  }

  async findById(id: string): Promise<UserRow | null> {
    const result = await this.db.query<UserRow>(
      'SELECT * FROM users WHERE id = $1',
      [id]
    );
    return result.rows[0] || null;
  }

  async verifyPassword(user: UserRow, password: string): Promise<boolean> {
    if (!user.password_hash) {
      return false;
    }
    return bcrypt.compare(password, user.password_hash);
  }

  async incrementFailedAttempts(userId: string): Promise<void> {
    await this.db.query(
      `UPDATE users 
       SET failed_login_attempts = failed_login_attempts + 1,
           locked_until = CASE 
             WHEN failed_login_attempts + 1 >= 5 THEN NOW() + INTERVAL '30 minutes'
             ELSE locked_until
           END,
           updated_at = NOW()
       WHERE id = $1`,
      [userId]
    );
  }

  async resetFailedAttempts(userId: string): Promise<void> {
    await this.db.query(
      `UPDATE users 
       SET failed_login_attempts = 0, locked_until = NULL, updated_at = NOW()
       WHERE id = $1`,
      [userId]
    );
  }

  async updatePassword(userId: string, newPassword: string): Promise<void> {
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.db.query(
      `UPDATE users 
       SET password_hash = $1, updated_at = NOW()
       WHERE id = $2`,
      [passwordHash, userId]
    );
  }

  async delete(userId: string): Promise<void> {
    await this.db.query('DELETE FROM users WHERE id = $1', [userId]);
  }

  private async hashEmail(email: string): Promise<string> {
    // Use crypto to hash email for privacy
    const hash = crypto.createHash('sha256').update(email.toLowerCase().trim()).digest('hex');
    return hash;
  }
}
