import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

// Mock in-memory storage
const storage: { [table: string]: any[] } = {
  users: [],
  entries: [],
  attachments: [],
  sync_tokens: [],
};

class MockPool {
  async query<T extends QueryResultRow>(text: string, params?: any[]): Promise<QueryResult<T>> {
    console.log(`[MOCK DB] Query: ${text}`, params);

    // Minimal SQL parser logic for common operations
    const normalized = text.toLowerCase().trim().replace(/\s+/g, ' ');

    // USERS
    if (normalized.includes('insert into users')) {
      const user = {
        id: crypto.randomUUID(),
        email_hash: params?.[0],
        password_hash: params?.[1],
        account_type: params?.[2],
        failed_login_attempts: 0,
        locked_until: null,
        created_at: new Date(),
        updated_at: new Date()
      };
      storage.users.push(user);
      return { rows: [user as unknown as T], rowCount: 1, command: 'INSERT', oid: 0, fields: [] };
    }

    if (normalized.includes('select * from users where email_hash')) {
      const user = storage.users.find(u => u.email_hash === params?.[0]);
      return { rows: (user ? [user] : []) as unknown as T[], rowCount: user ? 1 : 0, command: 'SELECT', oid: 0, fields: [] };
    }

    if (normalized.includes('select * from users where id')) {
      const user = storage.users.find(u => u.id === params?.[0]);
      return { rows: (user ? [user] : []) as unknown as T[], rowCount: user ? 1 : 0, command: 'SELECT', oid: 0, fields: [] };
    }

    // ENTRIES
    if (normalized.includes('insert into entries')) {
      const entry = {
        id: crypto.randomUUID(),
        user_id: params?.[0],
        encrypted_content: params?.[1],
        encrypted_metadata: params?.[2],
        size: params?.[3],
        deleted: false,
        created_at: new Date(),
        updated_at: new Date()
      };
      storage.entries.push(entry);
      return { rows: [entry as unknown as T], rowCount: 1, command: 'INSERT', oid: 0, fields: [] };
    }

    if (normalized.startsWith('update entries')) {
      let result: any[] = [];
      if (normalized.includes('deleted = true') || normalized.includes('deleted = $')) {
        const id = params?.[0];
        const userId = params?.[1];
        const index = storage.entries.findIndex(e => e.id === id && e.user_id === userId);
        if (index !== -1) {
          storage.entries[index].deleted = true;
          storage.entries[index].updated_at = new Date();
          result = [storage.entries[index]];
        }
      } else if (normalized.includes('encrypted_content')) {
        const id = params?.[3];
        const userId = params?.[4];
        const index = storage.entries.findIndex(e => e.id === id && e.user_id === userId);
        if (index !== -1) {
          storage.entries[index].encrypted_content = params?.[0];
          storage.entries[index].encrypted_metadata = params?.[1];
          storage.entries[index].size = params?.[2];
          storage.entries[index].updated_at = new Date();
          result = [storage.entries[index]];
        }
      }
      return { rows: result as unknown as T[], rowCount: result.length, command: 'UPDATE', oid: 0, fields: [] };
    }

    if (normalized.includes('select count(*)')) {
      const userId = params?.[0];
      const count = storage.entries.filter(e => e.user_id === userId && !e.deleted).length;
      return { rows: [{ count: count.toString() }] as unknown as T[], rowCount: 1, command: 'SELECT', oid: 0, fields: [] };
    }

    if (normalized.startsWith('select * from entries')) {
      const userId = params?.[0];
      let entries = storage.entries.filter(e => e.user_id === userId);

      if (normalized.includes('updated_at >')) {
        const since = params?.[1];
        if (since) {
          entries = entries.filter(e => e.updated_at > since);
        }
      }

      if (!normalized.includes('include_deleted')) {
        // By default we filter deleted unless specified or it's a sync pull
        if (!normalized.includes('deleted = true')) {
          entries = entries.filter(e => !e.deleted);
        }
      }

      if (normalized.includes('where id =')) {
        const id = params?.[0];
        const userId_inner = params?.[1];
        const entry = storage.entries.find(e => e.id === id && e.user_id === userId_inner);
        return { rows: (entry ? [entry] : []) as unknown as T[], rowCount: entry ? 1 : 0, command: 'SELECT', oid: 0, fields: [] };
      }

      return { rows: entries as unknown as T[], rowCount: entries.length, command: 'SELECT', oid: 0, fields: [] };
    }

    // ATTACHMENTS
    if (normalized.includes('insert into attachments')) {
      const attachment = {
        id: params?.[0],
        entry_id: params?.[1],
        user_id: params?.[2],
        filename: params?.[3],
        mimetype: params?.[4],
        size: params?.[5],
        storage_key: params?.[6],
        created_at: new Date()
      };
      storage.attachments.push(attachment);
      return { rows: [attachment as unknown as T], rowCount: 1, command: 'INSERT', oid: 0, fields: [] };
    }

    if (normalized.includes('select * from attachments')) {
      const entryId = params?.[0];
      const attachments = storage.attachments.filter(a => a.entry_id === entryId);
      return { rows: attachments as unknown as T[], rowCount: attachments.length, command: 'SELECT', oid: 0, fields: [] };
    }

    // SYNC TOKENS
    if (normalized.includes('select * from sync_tokens')) {
      return { rows: [], rowCount: 0, command: 'SELECT', oid: 0, fields: [] };
    }

    if (normalized.includes('insert into sync_tokens')) {
      const token = { token: params?.[0], user_id: params?.[1], last_sync_at: new Date() };
      storage.sync_tokens.push(token);
      return { rows: [token as unknown as T], rowCount: 1, command: 'INSERT', oid: 0, fields: [] };
    }

    return { rows: [] as T[], rowCount: 0, command: 'OTHER', oid: 0, fields: [] };
  }

  on(event: string, callback: (err: Error) => void) { }
  async connect(): Promise<PoolClient> { return {} as PoolClient; }
  async end() { }
}

const pool = new MockPool() as unknown as Pool;

export default pool;
