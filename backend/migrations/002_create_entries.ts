import { Pool } from 'pg';

export async function up(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS entries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      encrypted_content TEXT NOT NULL,
      encrypted_metadata TEXT NOT NULL,
      size INTEGER NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_entries_user_id ON entries(user_id);
    CREATE INDEX IF NOT EXISTS idx_entries_created_at ON entries(created_at);
    CREATE INDEX IF NOT EXISTS idx_entries_updated_at ON entries(updated_at);
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS attachments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      entry_id UUID NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
      encrypted_blob_path VARCHAR(500) NOT NULL,
      size INTEGER NOT NULL,
      mime_type VARCHAR(100) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_attachments_entry_id ON attachments(entry_id);
    CREATE INDEX IF NOT EXISTS idx_attachments_created_at ON attachments(created_at);
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS sync_tokens (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token VARCHAR(64) NOT NULL UNIQUE,
      device_name VARCHAR(100),
      last_sync_at TIMESTAMP NOT NULL DEFAULT NOW(),
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_sync_tokens_user_id ON sync_tokens(user_id);
    CREATE INDEX IF NOT EXISTS idx_sync_tokens_token ON sync_tokens(token);
  `);
}

export async function down(pool: Pool): Promise<void> {
  await pool.query('DROP TABLE IF EXISTS sync_tokens');
  await pool.query('DROP TABLE IF EXISTS attachments');
  await pool.query('DROP TABLE IF EXISTS entries');
}
