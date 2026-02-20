import db from '../utils/db';
import * as migration001 from '../../migrations/001_create_users';
import * as migration002 from '../../migrations/002_create_entries';
import * as migration003 from '../../migrations/003_soft_delete_entries';

async function runMigrations() {
  try {
    console.log('Running migrations...');

    await migration001.up(db);
    await migration002.up(db);
    await migration003.up(db);

    console.log('Migrations completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('Migration error:', error);
    process.exit(1);
  }
}

runMigrations();
