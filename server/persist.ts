/**
 * Durable storage. SQLite stays the fast local working copy; when DATABASE_URL is set,
 * every order and setting write is mirrored to Postgres, and on boot Postgres is
 * restored into SQLite. The product catalog is rebuilt from RMF, so it isn't mirrored.
 */
import pg from "pg";
import { sqlite } from "./db";

// On Render, the External URL (dpg-xxx-a.<region>-postgres.render.com) is firewalled from
// services; rewrite it to the Internal hostname (dpg-xxx-a), which needs no SSL.
const url = process.env.DATABASE_URL?.trim().replace(/@(dpg-[a-z0-9]+-a)\.[a-z]+-postgres\.render\.com(:\d+)?\//, "@$1:5432/");
const mkPool = (ssl: boolean) => new pg.Pool({
  connectionString: url!.replace(/[?&]sslmode=[^&]*/g, ""), max: 4, connectionTimeoutMillis: 15000,
  ssl: ssl ? { rejectUnauthorized: false } : undefined,
});
let pool: pg.Pool | null = null;

/** Try plain then SSL connections (Render internal vs external hosts differ); retry briefly. */
async function connect() {
  const sk = process.env.STRIPE_SECRET_KEY || "";
  console.log(`[persist] stripe key type: ${sk ? (sk.match(/^(sk|rk|pk)_(live|test)_/)?.[0] || "unrecognized format (" + sk.length + " chars)") : "missing"}`);
  let last: any;
  try { const u = new URL(url!); console.log(`[persist] target host=${u.hostname} port=${u.port || 5432} db=${u.pathname.slice(1)} user=${u.username} params=${[...u.searchParams.keys()].join(",")}`); }
  catch { console.error(`[persist] DATABASE_URL is not a valid URL (starts with: ${url!.slice(0, 12).replace(/:[^@]*@/, ":***@")})`); }
  for (let round = 0; round < 3; round++) {
    for (const ssl of [false, true]) {
      const p = mkPool(ssl);
      try { await p.query("SELECT 1"); console.log(`[persist] connected to Postgres (ssl=${ssl})`); return p; }
      catch (e: any) { last = e; console.error(`[persist] connect ssl=${ssl} failed: ${e.message}`); await p.end().catch(() => {}); }
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw last;
}

const ORDER_COLS = [
  "id", "number", "email", "name", "phone", "address1", "address2", "city", "state", "zip", "country", "items",
  "subtotal", "shipping", "total", "est_cost", "status", "payment_mode", "stripe_session", "rmf_cart_url",
  "rmf_order", "tracking", "carrier", "issues", "log", "created_at", "updated_at", "parts",
];

export const durable = () => !!pool;
export const pgPool = () => pool;

export async function initPersistence() {
  if (!url) { console.warn("[persist] DATABASE_URL not set; orders live only in local SQLite"); return; }
  pool = await connect();
  pool.on("error", (e) => console.error("[persist] idle connection dropped:", e.message)); // a database restart must not take the site down
  await pool.query(`CREATE TABLE IF NOT EXISTS vx_orders (id INTEGER PRIMARY KEY, number TEXT UNIQUE, data JSONB NOT NULL, updated_at TIMESTAMPTZ DEFAULT now())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS vx_settings (key TEXT PRIMARY KEY, value TEXT)`);
  await pool.query(`CREATE TABLE IF NOT EXISTS vx_images (id TEXT PRIMARY KEY, data BYTEA NOT NULL)`);
  const s = await pool.query("SELECT key, value FROM vx_settings");
  const putS = sqlite.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
  for (const r of s.rows) putS.run(r.key, r.value);
  const o = await pool.query("SELECT data FROM vx_orders ORDER BY id");
  const putO = sqlite.prepare(`INSERT OR REPLACE INTO orders (${ORDER_COLS.join(",")}) VALUES (${ORDER_COLS.map((c) => "@" + c).join(",")})`);
  sqlite.transaction(() => { for (const r of o.rows) putO.run(Object.fromEntries(ORDER_COLS.map((c) => [c, r.data[c] ?? null]))); })();
  console.log(`[persist] restored ${o.rows.length} orders, ${s.rows.length} settings from Postgres`);
}

/** Retry a write a few times; failures are logged loudly so nothing is lost silently. */
async function retry(label: string, fn: () => Promise<any>) {
  for (let i = 0; i < 5; i++) {
    try { return await fn(); } catch (e: any) {
      console.error(`[persist] ${label} failed (attempt ${i + 1}): ${e.message}`);
      await new Promise((r) => setTimeout(r, 500 * 2 ** i));
    }
  }
}

export function persistOrder(id: number) {
  if (!pool) return Promise.resolve();
  const db = pool;
  const row = sqlite.prepare("SELECT * FROM orders WHERE id=?").get(id) as any;
  if (!row) return Promise.resolve();
  return retry(`order ${row.number}`, () => db.query(
    "INSERT INTO vx_orders (id, number, data, updated_at) VALUES ($1,$2,$3,now()) ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data, number=EXCLUDED.number, updated_at=now()",
    [row.id, row.number, row],
  ));
}

export function persistSetting(key: string, value: string) {
  if (!pool) return Promise.resolve();
  const db = pool;
  return retry(`setting ${key}`, () => db.query(
    "INSERT INTO vx_settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [key, value],
  ));
}

/** Off-Duty photos. The local copy is lost on every deploy, so originals live in Postgres; resized copies are only local. */
export async function saveImage(id: string, data: Buffer, durableCopy = true) {
  if (pool && durableCopy) await pool.query("INSERT INTO vx_images (id, data) VALUES ($1,$2) ON CONFLICT (id) DO NOTHING", [id, data]);
  sqlite.prepare("INSERT OR REPLACE INTO images (id, data) VALUES (?,?)").run(id, data);
}
export async function loadImage(id: string): Promise<Buffer | null> {
  const r = sqlite.prepare("SELECT data FROM images WHERE id=?").get(id) as any;
  if (r) return r.data;
  if (!pool || id.includes("@")) return null;
  const p = (await pool.query("SELECT data FROM vx_images WHERE id=$1", [id])).rows[0];
  if (p) sqlite.prepare("INSERT OR REPLACE INTO images (id, data) VALUES (?,?)").run(id, p.data);
  return p?.data || null;
}
