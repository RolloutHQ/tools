import { createLocalJWKSet, jwtVerify, type JSONWebKeySet } from 'jose';
import type { Env } from './env';

const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];

// Google's keys, cached in the isolate for as long as Google's Cache-Control
// allows. A token signed with a key we don't have yet fetches them again, at
// most once every 30 seconds.
let cached: { url: string; keys: ReturnType<typeof createLocalJWKSet>; expiresAt: number } | null =
  null;
let lastFetchAt = 0;

async function loadKeys(url: string, force: boolean) {
  const now = Date.now();
  if (cached && cached.url === url && !force && now < cached.expiresAt) return cached.keys;
  if (cached && cached.url === url && force && now - lastFetchAt < 30_000) return cached.keys;

  lastFetchAt = now;
  const res = await fetch(url);
  if (!res.ok) throw Object.assign(new Error('JWKS fetch failed'), { code: 'jwks_fetch_failed' });
  const jwks = (await res.json()) as JSONWebKeySet;
  const maxAge = /max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1];
  const ttlMs = Math.min(Number(maxAge ?? 300), 24 * 3600) * 1000;
  cached = { url, keys: createLocalJWKSet(jwks), expiresAt: now + ttlMs };
  return cached.keys;
}

export type GoogleIdentity = {
  sub: string;
  email: string;
  name: string;
  nonce: string | undefined;
};

/** Verifies a Google Identity Services ID token. Throws when it isn't valid. */
export async function verifyGoogleIdToken(idToken: string, env: Env): Promise<GoogleIdentity> {
  const url = env.TEST_ONLY_GOOGLE_JWKS_URL || GOOGLE_JWKS_URL;
  const issuer = env.TEST_ONLY_GOOGLE_ISSUER ? [env.TEST_ONLY_GOOGLE_ISSUER] : GOOGLE_ISSUERS;
  const options = {
    algorithms: ['RS256'],
    audience: env.GOOGLE_CLIENT_ID,
    issuer,
    clockTolerance: 30,
    requiredClaims: ['sub', 'exp', 'iat'],
  };

  let payload;
  try {
    ({ payload } = await jwtVerify(idToken, await loadKeys(url, false), options));
  } catch (err) {
    if ((err as { code?: string }).code !== 'ERR_JWKS_NO_MATCHING_KEY') throw err;
    ({ payload } = await jwtVerify(idToken, await loadKeys(url, true), options));
  }

  if (payload.email_verified !== true || typeof payload.email !== 'string') {
    throw Object.assign(new Error('Email not verified'), { code: 'email_not_verified' });
  }

  const name =
    typeof payload.name === 'string' && payload.name
      ? payload.name
      : typeof payload.given_name === 'string' && payload.given_name
        ? payload.given_name
        : payload.email;

  return {
    sub: payload.sub as string,
    email: payload.email,
    name,
    nonce: typeof payload.nonce === 'string' ? payload.nonce : undefined,
  };
}
