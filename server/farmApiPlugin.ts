import crypto from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Plugin, ViteDevServer, PreviewServer } from 'vite';

export interface UserProfile {
  id: number;
  username: string;
  gender: 'male' | 'female';
  farmName: string;
}

interface UserRow {
  id: number;
  username: string;
  password_hash: string;
  gender: string;
  farm_name: string;
}

interface SaveRow {
  save_json: string;
  updated_at: string;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > 2_000_000) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function getBearerToken(req: IncomingMessage): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function openFarmDb(rootDir: string): DatabaseSync {
  const dataDir = path.join(rootDir, 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'farm.sqlite');
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      gender TEXT NOT NULL DEFAULT 'male',
      farm_name TEXT NOT NULL DEFAULT 'Meadowvale Farm',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saves (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      save_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  return db;
}

function attachApiMiddleware(server: ViteDevServer | PreviewServer, db: DatabaseSync): void {
  const stmtFindUserByLower = db.prepare(
    'SELECT id, username, password_hash, gender, farm_name FROM users WHERE LOWER(username) = LOWER(?)',
  );
  const stmtInsertUser = db.prepare(
    'INSERT INTO users (username, password_hash, gender, farm_name, created_at) VALUES (?, ?, ?, ?, ?)',
  );
  const stmtInsertSession = db.prepare(
    'INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)',
  );
  const stmtDeleteSession = db.prepare('DELETE FROM sessions WHERE token = ?');
  const stmtFindSessionUser = db.prepare(`
    SELECT u.id, u.username, u.password_hash, u.gender, u.farm_name
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ?
  `);
  const stmtUpdateProfile = db.prepare(
    'UPDATE users SET gender = ?, farm_name = ? WHERE id = ?',
  );
  const stmtGetSave = db.prepare('SELECT save_json, updated_at FROM saves WHERE user_id = ?');
  const stmtUpsertSave = db.prepare(`
    INSERT INTO saves (user_id, save_json, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      save_json = excluded.save_json,
      updated_at = excluded.updated_at
  `);

  const toProfile = (row: UserRow): UserProfile => ({
    id: row.id,
    username: row.username,
    gender: row.gender === 'female' ? 'female' : 'male',
    farmName: row.farm_name,
  });

  const getUserSave = (userId: number): { save: unknown; savedAt: string | null } => {
    const row = stmtGetSave.get(userId) as SaveRow | undefined;
    if (!row) return { save: null, savedAt: null };
    try {
      return { save: JSON.parse(row.save_json), savedAt: row.updated_at };
    } catch {
      return { save: null, savedAt: null };
    }
  };

  server.middlewares.use(async (req, res, next) => {
    const urlPath = (req.url ?? '').split('?')[0];
    if (!urlPath.startsWith('/api/')) {
      next();
      return;
    }

    const method = (req.method ?? 'GET').toUpperCase();

    try {
      if (urlPath === '/api/health' && method === 'GET') {
        sendJson(res, 200, { ok: true });
        return;
      }

      if (urlPath === '/api/register' && method === 'POST') {
        const body = await readJsonBody(req);
        const username = String(body.username ?? '').trim();
        const password = String(body.password ?? '');
        const gender = body.gender === 'female' ? 'female' : 'male';
        const farmNameRaw = String(body.farmName ?? '').trim();
        const farmName = farmNameRaw.slice(0, 32) || 'Meadowvale Farm';

        if (username.length < 2 || username.length > 24) {
          sendJson(res, 400, { error: 'Username must be 2–24 characters.' });
          return;
        }
        if (password.length < 4) {
          sendJson(res, 400, { error: 'Password must be at least 4 characters.' });
          return;
        }

        const existing = stmtFindUserByLower.get(username) as UserRow | undefined;
        if (existing) {
          sendJson(res, 409, { error: 'That username is already taken.' });
          return;
        }

        const now = new Date().toISOString();
        const hash = hashPassword(password);
        const info = stmtInsertUser.run(username, hash, gender, farmName, now);
        const userId = Number(info.lastInsertRowid);

        const token = crypto.randomBytes(32).toString('hex');
        stmtInsertSession.run(token, userId, now);

        sendJson(res, 201, {
          token,
          user: { id: userId, username, gender, farmName },
          save: null,
          savedAt: null,
        });
        return;
      }

      if (urlPath === '/api/login' && method === 'POST') {
        const body = await readJsonBody(req);
        const username = String(body.username ?? '').trim();
        const password = String(body.password ?? '');

        if (!username || !password) {
          sendJson(res, 400, { error: 'Enter both username and password.' });
          return;
        }

        const row = stmtFindUserByLower.get(username) as UserRow | undefined;
        if (!row || !verifyPassword(password, row.password_hash)) {
          sendJson(res, 401, { error: 'Invalid username or password.' });
          return;
        }

        const token = crypto.randomBytes(32).toString('hex');
        stmtInsertSession.run(token, row.id, new Date().toISOString());
        const { save, savedAt } = getUserSave(row.id);

        sendJson(res, 200, {
          token,
          user: toProfile(row),
          save,
          savedAt,
        });
        return;
      }

      if (urlPath === '/api/logout' && method === 'POST') {
        const token = getBearerToken(req);
        if (token) {
          stmtDeleteSession.run(token);
        }
        sendJson(res, 200, { ok: true });
        return;
      }

      // Authenticated endpoints below
      const token = getBearerToken(req);
      if (!token) {
        sendJson(res, 401, { error: 'Not authenticated.' });
        return;
      }
      const userRow = stmtFindSessionUser.get(token) as UserRow | undefined;
      if (!userRow) {
        sendJson(res, 401, { error: 'Session expired. Please log in again.' });
        return;
      }

      if (urlPath === '/api/me' && method === 'GET') {
        const { save, savedAt } = getUserSave(userRow.id);
        sendJson(res, 200, {
          user: toProfile(userRow),
          save,
          savedAt,
        });
        return;
      }

      if (urlPath === '/api/profile' && method === 'PUT') {
        const body = await readJsonBody(req);
        const gender = body.gender === 'female' ? 'female' : 'male';
        const farmName = String(body.farmName ?? '').trim().slice(0, 32) || userRow.farm_name;
        stmtUpdateProfile.run(gender, farmName, userRow.id);
        sendJson(res, 200, {
          user: { id: userRow.id, username: userRow.username, gender, farmName },
        });
        return;
      }

      if (urlPath === '/api/save' && method === 'PUT') {
        const body = await readJsonBody(req);
        if (!body.save || typeof body.save !== 'object') {
          sendJson(res, 400, { error: 'Missing save data.' });
          return;
        }
        const now = new Date().toISOString();
        stmtUpsertSave.run(userRow.id, JSON.stringify(body.save), now);
        sendJson(res, 200, { ok: true, savedAt: now });
        return;
      }

      sendJson(res, 404, { error: 'Unknown API endpoint.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Internal server error';
      sendJson(res, 500, { error: msg });
    }
  });
}

export function farmApiPlugin(): Plugin {
  let db: DatabaseSync | null = null;
  let rootDir = process.cwd();

  const ensureDb = (): DatabaseSync => {
    if (!db) {
      db = openFarmDb(rootDir);
    }
    return db;
  };

  return {
    name: 'hd2d-farm-sqlite-api',
    configResolved(config) {
      rootDir = config.root;
    },
    configureServer(server) {
      attachApiMiddleware(server, ensureDb());
      server.httpServer?.once('close', () => {
        db?.close();
        db = null;
      });
    },
    configurePreviewServer(server) {
      attachApiMiddleware(server, ensureDb());
      server.httpServer?.once('close', () => {
        db?.close();
        db = null;
      });
    },
  };
}
