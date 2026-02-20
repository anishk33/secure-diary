import { Pool } from 'pg';

export async function up(pool: Pool): Promise<void> {
    await pool.query(`
    ALTER TABLE entries ADD COLUMN IF NOT EXISTS deleted BOOLEAN NOT NULL DEFAULT FALSE;
    CREATE INDEX IF NOT EXISTS idx_entries_deleted ON entries(deleted);
  `);
}

export async function down(pool: Pool): Promise<void> {
    await pool.query(`
    ALTER TABLE entries DROP COLUMN IF EXISTS deleted;
  `);
}
