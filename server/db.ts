import Database from "better-sqlite3";
import { persistSetting } from "./persist";

export const sqlite = new Database(process.env.DB_PATH || "data.db");
sqlite.pragma("journal_mode = WAL");

sqlite.exec(`
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,           -- RMF Shopify product id
  handle TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  product_type TEXT,
  category TEXT,
  audience TEXT,
  fabric TEXT,
  options TEXT,                     -- JSON [{name, values}]
  variants TEXT,                    -- JSON [{id, title, options[], cost, price, available, sku}]
  images TEXT,                      -- JSON [src]
  min_price REAL,
  min_cost REAL,
  available INTEGER,
  rmf_rank INTEGER,                 -- position in RMF best-seller list (null if not listed)
  is_new INTEGER DEFAULT 0,
  rmf_created TEXT,
  synced_at TEXT
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number TEXT UNIQUE,
  email TEXT, name TEXT, phone TEXT,
  address1 TEXT, address2 TEXT, city TEXT, state TEXT, zip TEXT, country TEXT DEFAULT 'US',
  items TEXT,                       -- JSON [{productId, variantId, title, variantTitle, image, qty, price, cost}]
  subtotal REAL, shipping REAL, total REAL, est_cost REAL,
  status TEXT,                      -- pending_payment | paid | placed | shipped | delivered | cancelled
  payment_mode TEXT, stripe_session TEXT,
  rmf_cart_url TEXT, rmf_order TEXT, tracking TEXT, carrier TEXT,
  issues TEXT,                      -- JSON [string] from pre-fulfillment check
  log TEXT,                         -- JSON [{at, msg}]
  created_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
`);

export function getSetting(key: string, fallback: string) {
  const r = sqlite.prepare("SELECT value FROM settings WHERE key=?").get(key) as any;
  return r ? r.value : fallback;
}
export function setSetting(key: string, value: string) {
  sqlite.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(key, value);
  return persistSetting(key, value);
}

try { sqlite.exec("ALTER TABLE products ADD COLUMN img_ok INTEGER DEFAULT 1"); } catch {}
try { sqlite.exec("ALTER TABLE products ADD COLUMN choices TEXT DEFAULT '[]'"); } catch {}
try { sqlite.exec("ALTER TABLE products ADD COLUMN details TEXT"); } catch {}
try { sqlite.exec("ALTER TABLE orders ADD COLUMN parts TEXT"); } catch {} // JSON, only for orders with Off-Duty items
sqlite.exec("CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, data BLOB)");
