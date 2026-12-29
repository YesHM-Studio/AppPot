import Database from 'better-sqlite3';
import { DB_FILE } from '../config.js';

const db = new Database(DB_FILE);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 4000');

db.exec(`
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    login_id TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    email TEXT,
    role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('member','admin')),
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended','withdrawn')),
    token_ver INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS listings (
    id TEXT PRIMARY KEY,
    no INTEGER UNIQUE,
    seller_id TEXT NOT NULL REFERENCES users(id),
    kind TEXT NOT NULL DEFAULT 'web' CHECK(kind IN ('web','app','etc')),
    category TEXT NOT NULL DEFAULT '기타',
    title TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    price INTEGER,
    negotiable INTEGER NOT NULL DEFAULT 0,
    started_ym TEXT,
    revenue INTEGER,
    cost INTEGER,
    visitors INTEGER,
    tech TEXT NOT NULL DEFAULT '',
    demo_url TEXT NOT NULL DEFAULT '',
    includes TEXT NOT NULL DEFAULT '[]',
    domain_mode TEXT NOT NULL DEFAULT 'none' CHECK(domain_mode IN ('include','exclude','none')),
    support_days INTEGER NOT NULL DEFAULT 0,
    reason TEXT NOT NULL DEFAULT '',
    caution TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending','live','reserved','sold','hidden','rejected','deleted')),
    review_note TEXT NOT NULL DEFAULT '',
    owner_ok INTEGER NOT NULL DEFAULT 0,
    views INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    published_at TEXT,
    sold_at TEXT
  );
  CREATE INDEX IF NOT EXISTS ix_listings_status ON listings(status, published_at);
  CREATE INDEX IF NOT EXISTS ix_listings_seller ON listings(seller_id);

  CREATE TABLE IF NOT EXISTS images (
    id TEXT PRIMARY KEY,
    listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    file TEXT NOT NULL,
    sort INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS ix_images_listing ON images(listing_id, sort);

  CREATE TABLE IF NOT EXISTS favorites (
    user_id TEXT NOT NULL REFERENCES users(id),
    listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, listing_id)
  );

  CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY,
    listing_id TEXT NOT NULL REFERENCES listings(id),
    buyer_id TEXT NOT NULL REFERENCES users(id),
    seller_id TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL,
    last_at TEXT NOT NULL,
    buyer_read_at TEXT NOT NULL DEFAULT '',
    seller_read_at TEXT NOT NULL DEFAULT '',
    UNIQUE(listing_id, buyer_id)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    sender_id TEXT NOT NULL REFERENCES users(id),
    body TEXT NOT NULL DEFAULT '',
    file TEXT,
    file_name TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS ix_messages_room ON messages(room_id, created_at);

  CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    reporter_id TEXT NOT NULL REFERENCES users(id),
    reason TEXT NOT NULL,
    detail TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','done')),
    created_at TEXT NOT NULL,
    UNIQUE(listing_id, reporter_id)
  );
`);

export const now = () => new Date().toISOString();
export default db;
