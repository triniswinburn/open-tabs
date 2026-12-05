// Deletes Firebase rooms that were never cleaned up (older than 24 hours, or missing their `created` time).
// The database rules do not let browsers list rooms, so this runs with a service account.
//
// Usage:  FIREBASE_URL=... FIREBASE_SERVICE_ACCOUNT='{...json...}' node scripts/cleanup-rooms.mjs
// Test:   add --dry-run to list what would be deleted without deleting anything.
import crypto from "node:crypto";

const DRY = process.argv.includes("--dry-run");
const TTL = +(process.env.ROOM_TTL_HOURS || 24) * 3600 * 1000;
const ROOM_CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/;

const base = (process.env.FIREBASE_URL || "").replace(/\/+$/, "");
if (!base) throw new Error("FIREBASE_URL is not set");
let account;
try { account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || ""); }
catch { throw new Error("FIREBASE_SERVICE_ACCOUNT is missing or is not valid JSON"); }

const b64 = x => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");

async function accessToken(){
  const now = Math.floor(Date.now() / 1000);
  const head = b64({alg: "RS256", typ: "JWT"});
  const claim = b64({iss: account.client_email, scope: "https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600});
  const sig = crypto.createSign("RSA-SHA256").update(`${head}.${claim}`).sign(account.private_key, "base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {"content-type": "application/x-www-form-urlencoded"},
    body: new URLSearchParams({grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${claim}.${sig}`})
  });
  if (!r.ok) throw new Error(`Token request failed (${r.status}): ${(await r.text()).slice(0, 300)}`);
  return (await r.json()).access_token;
}

const token = await accessToken();
const api = (path, opts = {}) => fetch(`${base}/${path}${path.includes("?") ? "&" : "?"}access_token=${token}`, opts);

const list = await api("rooms.json?shallow=true");
if (!list.ok) throw new Error(`Could not list rooms (${list.status}): ${(await list.text()).slice(0, 300)}`);
const codes = Object.keys((await list.json()) || {});

let removed = 0, kept = 0, failed = 0;
for (const code of codes){
  if (!ROOM_CODE.test(code)) { console.warn(`Skipping unexpected key "${code}"`); continue; }
  const r = await api(`rooms/${code}/created.json`);
  if (!r.ok) { console.warn(`Could not read ${code} (${r.status})`); failed++; continue; }
  const created = await r.json();
  const old = typeof created !== "number" || Date.now() - created > TTL;
  if (!old) { kept++; continue; }
  const why = typeof created === "number" ? `created ${new Date(created).toISOString()}` : "no created time";
  if (DRY) { console.log(`Would delete ${code} (${why})`); removed++; continue; }
  const d = await api(`rooms/${code}.json`, {method: "DELETE"});
  if (d.ok) { console.log(`Deleted ${code} (${why})`); removed++; }
  else { console.warn(`Could not delete ${code} (${d.status})`); failed++; }
}
console.log(`${DRY ? "Dry run: " : ""}${codes.length} rooms found, ${removed} ${DRY ? "to delete" : "deleted"}, ${kept} kept, ${failed} failed.`);
if (failed) process.exit(1);
