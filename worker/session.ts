import type { Env } from './env';

export const SESSION_COOKIE = '__Secure-rt_session';
export const NONCE_COOKIE = '__Secure-rt_nonce';

/** A session ends 7 days after sign-in, or after 24 hours without a request. */
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 3600;
export const SESSION_IDLE_SECONDS = 24 * 3600;
/** last_seen_at is written at most this often. */
const TOUCH_INTERVAL_SECONDS = 5 * 60;

export type Session = { idHash: string; userId: string; name: string };

const now = () => Math.floor(Date.now() / 1000);

function randomToken(bytes: number) {
  const buf = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...buf))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get('cookie');
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return undefined;
}

export function cookie(name: string, value: string, maxAgeSeconds: number) {
  return `${name}=${value}; Path=/tools; Max-Age=${maxAgeSeconds}; Secure; HttpOnly; SameSite=Lax`;
}

export function clearCookie(name: string) {
  return `${name}=; Path=/tools; Max-Age=0; Secure; HttpOnly; SameSite=Lax`;
}

export function newNonce() {
  return randomToken(24);
}

export async function upsertUser(env: Env, user: { id: string; email: string; name: string }) {
  const t = now();
  await env.DB.prepare(
    `INSERT INTO users (id, email, name, created_at, last_login_at) VALUES (?1, ?2, ?3, ?4, ?4)
     ON CONFLICT (id) DO UPDATE SET email = ?2, name = ?3, last_login_at = ?4`
  )
    .bind(user.id, user.email, user.name, t)
    .run();
}

/** Creates a session and returns the id to put in the cookie. */
export async function createSession(env: Env, userId: string): Promise<string> {
  const t = now();
  const id = randomToken(32);
  await env.DB.batch([
    // Expired sessions are removed as new ones are made.
    env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?1 OR last_seen_at <= ?2').bind(
      t,
      t - SESSION_IDLE_SECONDS
    ),
    env.DB.prepare(
      'INSERT INTO sessions (id_hash, user_id, created_at, expires_at, last_seen_at) VALUES (?1, ?2, ?3, ?4, ?3)'
    ).bind(await sha256(id), userId, t, t + SESSION_MAX_AGE_SECONDS),
  ]);
  return id;
}

/** The request's live session, or null. An expired session is deleted. */
export async function getSession(request: Request, env: Env): Promise<Session | null> {
  const id = readCookie(request, SESSION_COOKIE);
  if (!id) return null;
  const idHash = await sha256(id);

  const row = await env.DB.prepare(
    `SELECT s.user_id, s.expires_at, s.last_seen_at, u.name
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id_hash = ?1`
  )
    .bind(idHash)
    .first<{ user_id: string; expires_at: number; last_seen_at: number; name: string }>();
  if (!row) return null;

  const t = now();
  if (row.expires_at <= t || row.last_seen_at <= t - SESSION_IDLE_SECONDS) {
    await env.DB.prepare('DELETE FROM sessions WHERE id_hash = ?1').bind(idHash).run();
    return null;
  }
  if (t - row.last_seen_at >= TOUCH_INTERVAL_SECONDS) {
    await env.DB.prepare('UPDATE sessions SET last_seen_at = ?2 WHERE id_hash = ?1')
      .bind(idHash, t)
      .run();
  }
  return { idHash, userId: row.user_id, name: row.name };
}

export async function deleteSession(env: Env, idHash: string) {
  await env.DB.prepare('DELETE FROM sessions WHERE id_hash = ?1').bind(idHash).run();
}

export async function deleteUserSessions(env: Env, userId: string) {
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(userId).run();
}
