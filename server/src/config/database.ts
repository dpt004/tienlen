import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { INITIAL_COINS } from '../../../shared/types';

// Built-in Node.js SQLite (for local/dev without external DB)
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { DatabaseSync } = require('node:sqlite') as {
  DatabaseSync: new (path: string) => {
    exec: (sql: string) => void;
    prepare: (sql: string) => {
      run: (...args: any[]) => { lastInsertRowid: number | bigint; changes: number };
      get: (...args: any[]) => any;
      all: (...args: any[]) => any[];
    };
  };
};

export interface DbUser {
  id: number;
  username: string;
  email: string;
  password_hash: string;
  avatar_url: string | null;
  coins: number;
  total_games: number;
  total_wins: number;
  last_daily_bonus: string | null;
  last_bailout: string | null;
  created_at: string;
}

export interface SafeUser {
  id: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  coins: number;
  totalGames: number;
  totalWins: number;
  lastDailyBonus: string | null;
  lastBailout: string | null;
  createdAt: string;
}

const usePostgres = Boolean(process.env.DATABASE_URL);
let pgPool: Pool | null = null;
let sqliteDb: ReturnType<typeof DatabaseSync.prototype.constructor> | null = null;

if (usePostgres) {
  pgPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
  });
} else {
  const dbPath = path.resolve(process.cwd(), process.env.DB_PATH || './data/tienlen.db');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  sqliteDb = new DatabaseSync(dbPath);
}

export async function initDatabase(): Promise<void> {
  if (usePostgres && pgPool) {
    await pgPool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        avatar_url TEXT,
        coins INTEGER NOT NULL DEFAULT ${INITIAL_COINS},
        total_games INTEGER NOT NULL DEFAULT 0,
        total_wins INTEGER NOT NULL DEFAULT 0,
        last_daily_bonus TEXT,
        last_bailout TEXT,
        created_at TEXT NOT NULL
      );
      ALTER TABLE users ADD COLUMN IF NOT EXISTS last_bailout TEXT;

      CREATE TABLE IF NOT EXISTS transactions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id),
        amount INTEGER NOT NULL,
        type TEXT NOT NULL,
        description TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS game_history (
        id SERIAL PRIMARY KEY,
        room_code TEXT NOT NULL,
        players TEXT NOT NULL,
        result TEXT NOT NULL,
        bet_amount INTEGER NOT NULL,
        played_at TEXT NOT NULL
      );
    `);
    console.log('🐘 Connected to PostgreSQL database');
    return;
  }

  sqliteDb.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      avatar_url TEXT,
      coins INTEGER NOT NULL DEFAULT ${INITIAL_COINS},
      total_games INTEGER NOT NULL DEFAULT 0,
      total_wins INTEGER NOT NULL DEFAULT 0,
      last_daily_bonus TEXT,
      last_bailout TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      amount INTEGER NOT NULL,
      type TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS game_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_code TEXT NOT NULL,
      players TEXT NOT NULL,
      result TEXT NOT NULL,
      bet_amount INTEGER NOT NULL,
      played_at TEXT NOT NULL
    );
  `);
  try {
    sqliteDb.exec('ALTER TABLE users ADD COLUMN last_bailout TEXT');
  } catch {
    // Column already exists
  }
  console.log('💾 Connected to local SQLite database');
}

export function toSafeUser(u: DbUser): SafeUser {
  return {
    id: String(u.id),
    username: u.username,
    email: u.email,
    avatarUrl: u.avatar_url,
    coins: u.coins,
    totalGames: u.total_games,
    totalWins: u.total_wins,
    lastDailyBonus: u.last_daily_bonus,
    lastBailout: u.last_bailout ?? null,
    createdAt: u.created_at,
  };
}

export async function getUserById(id: string | number): Promise<DbUser | undefined> {
  if (usePostgres && pgPool) {
    const res = await pgPool.query('SELECT * FROM users WHERE id = $1', [Number(id)]);
    return res.rows[0] as DbUser | undefined;
  }
  return sqliteDb.prepare('SELECT * FROM users WHERE id = ?').get(Number(id)) as DbUser | undefined;
}

export async function getUserByEmail(email: string): Promise<DbUser | undefined> {
  if (usePostgres && pgPool) {
    const res = await pgPool.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email]);
    return res.rows[0] as DbUser | undefined;
  }
  return sqliteDb
    .prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)')
    .get(email) as DbUser | undefined;
}

export async function getUserByUsername(username: string): Promise<DbUser | undefined> {
  if (usePostgres && pgPool) {
    const res = await pgPool.query('SELECT * FROM users WHERE LOWER(username) = LOWER($1)', [
      username,
    ]);
    return res.rows[0] as DbUser | undefined;
  }
  return sqliteDb
    .prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?)')
    .get(username) as DbUser | undefined;
}

export async function createUser(
  username: string,
  email: string,
  passwordHash: string
): Promise<DbUser> {
  const now = new Date().toISOString();
  if (usePostgres && pgPool) {
    const res = await pgPool.query(
      `INSERT INTO users (username, email, password_hash, coins, created_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [username, email, passwordHash, INITIAL_COINS, now]
    );
    const created = res.rows[0] as DbUser;
    await pgPool.query(
      `INSERT INTO transactions (user_id, amount, type, description, created_at)
       VALUES ($1, $2, 'welcome', 'Quà chào mừng người chơi mới', $3)`,
      [created.id, INITIAL_COINS, now]
    );
    return created;
  }

  const res = sqliteDb
    .prepare(
      `INSERT INTO users (username, email, password_hash, coins, created_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(username, email, passwordHash, INITIAL_COINS, now);

  const userId = Number(res.lastInsertRowid);
  sqliteDb
    .prepare(
      `INSERT INTO transactions (user_id, amount, type, description, created_at)
       VALUES (?, ?, 'welcome', 'Quà chào mừng người chơi mới', ?)`
    )
    .run(userId, INITIAL_COINS, now);

  return (await getUserById(userId))!;
}

export async function updateCoins(
  userId: string | number,
  amount: number,
  type: string,
  description: string
): Promise<number> {
  const id = Number(userId);
  const user = await getUserById(id);
  if (!user) throw new Error('Không tìm thấy người dùng');

  const newBalance = Math.max(0, user.coins + amount);
  const actualDelta = newBalance - user.coins;
  const now = new Date().toISOString();

  if (usePostgres && pgPool) {
    await pgPool.query('UPDATE users SET coins = $1 WHERE id = $2', [newBalance, id]);
    await pgPool.query(
      `INSERT INTO transactions (user_id, amount, type, description, created_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, actualDelta, type, description, now]
    );
    return newBalance;
  }

  sqliteDb.prepare('UPDATE users SET coins = ? WHERE id = ?').run(newBalance, id);
  sqliteDb
    .prepare(
      `INSERT INTO transactions (user_id, amount, type, description, created_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(id, actualDelta, type, description, now);

  return newBalance;
}

export async function setDailyBonusClaimed(
  userId: string | number,
  dateStr: string
): Promise<void> {
  if (usePostgres && pgPool) {
    await pgPool.query('UPDATE users SET last_daily_bonus = $1 WHERE id = $2', [
      dateStr,
      Number(userId),
    ]);
    return;
  }
  sqliteDb
    .prepare('UPDATE users SET last_daily_bonus = ? WHERE id = ?')
    .run(dateStr, Number(userId));
}

export async function setBailoutClaimed(
  userId: string | number,
  dateStr: string
): Promise<void> {
  if (usePostgres && pgPool) {
    await pgPool.query('UPDATE users SET last_bailout = $1 WHERE id = $2', [
      dateStr,
      Number(userId),
    ]);
    return;
  }
  sqliteDb
    .prepare('UPDATE users SET last_bailout = ? WHERE id = ?')
    .run(dateStr, Number(userId));
}

export async function getTransactions(
  userId: string | number,
  limit = 30,
  offset = 0
): Promise<any[]> {
  if (usePostgres && pgPool) {
    const res = await pgPool.query(
      `SELECT id, amount, type, description, created_at as "createdAt"
       FROM transactions
       WHERE user_id = $1
       ORDER BY id DESC
       LIMIT $2 OFFSET $3`,
      [Number(userId), limit, offset]
    );
    return res.rows;
  }

  return sqliteDb
    .prepare(
      `SELECT id, amount, type, description, created_at as createdAt
       FROM transactions
       WHERE user_id = ?
       ORDER BY id DESC
       LIMIT ? OFFSET ?`
    )
    .all(Number(userId), limit, offset);
}

export async function updateUserStats(userId: string | number, won: boolean): Promise<void> {
  if (usePostgres && pgPool) {
    await pgPool.query(
      `UPDATE users
       SET total_games = total_games + 1,
           total_wins = total_wins + $1
       WHERE id = $2`,
      [won ? 1 : 0, Number(userId)]
    );
    return;
  }

  sqliteDb
    .prepare(
      `UPDATE users
       SET total_games = total_games + 1,
           total_wins = total_wins + ?
       WHERE id = ?`
    )
    .run(won ? 1 : 0, Number(userId));
}

export async function addGameHistory(
  roomCode: string,
  players: unknown,
  result: unknown,
  betAmount: number
): Promise<void> {
  const playersJson = JSON.stringify(players);
  const resultJson = JSON.stringify(result);
  const now = new Date().toISOString();

  if (usePostgres && pgPool) {
    await pgPool.query(
      `INSERT INTO game_history (room_code, players, result, bet_amount, played_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [roomCode, playersJson, resultJson, betAmount, now]
    );
    return;
  }

  sqliteDb
    .prepare(
      `INSERT INTO game_history (room_code, players, result, bet_amount, played_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(roomCode, playersJson, resultJson, betAmount, now);
}

export async function getLeaderboard(limit = 20): Promise<any[]> {
  let rows: any[];
  if (usePostgres && pgPool) {
    const res = await pgPool.query(
      `SELECT id, username, avatar_url as "avatarUrl", coins,
              total_games as "totalGames", total_wins as "totalWins"
       FROM users
       ORDER BY total_wins DESC, coins DESC
       LIMIT $1`,
      [limit]
    );
    rows = res.rows;
  } else {
    rows = sqliteDb
      .prepare(
        `SELECT id, username, avatar_url as avatarUrl, coins,
                total_games as totalGames, total_wins as totalWins
         FROM users
         ORDER BY total_wins DESC, coins DESC
         LIMIT ?`
      )
      .all(limit);
  }

  return rows.map((row) => ({
    ...row,
    id: String(row.id),
    winRate: row.totalGames > 0 ? Math.round((row.totalWins / row.totalGames) * 100) : 0,
  }));
}
