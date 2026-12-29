import { SignJWT } from 'jose';
import type { Env } from './env';
import { verifyGoogleIdToken } from './google';
import { errorType, log } from './log';
import {
  NONCE_COOKIE,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  clearCookie,
  cookie,
  createSession,
  deleteSession,
  deleteUserSessions,
  getSession,
  newNonce,
  readCookie,
  upsertUser,
} from './session';

const NONCE_MAX_AGE_SECONDS = 10 * 60;
const ROLLOUT_TOKEN_LIFETIME_SECONDS = 3600;

function json(body: unknown, status = 200, setCookies: string[] = []) {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8' });
  for (const c of setCookies) headers.append('set-cookie', c);
  return new Response(JSON.stringify(body), { status, headers });
}

function config(env: Env) {
  return { googleClientId: env.GOOGLE_CLIENT_ID, rolloutApiBaseUrl: env.ROLLOUT_API_BASE_URL };
}

async function rolloutToken(env: Env, consumerKey: string) {
  const secret = env.ROLLOUT_CONSUMER_SIGNING_SECRET;
  if (!secret) throw Object.assign(new Error('Signing secret not set'), { code: 'secret_missing' });
  const iat = Math.floor(Date.now() / 1000);
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS512', typ: 'JWT' })
    .setIssuer('tools')
    .setSubject(consumerKey)
    .setIssuedAt(iat)
    .setExpirationTime(iat + ROLLOUT_TOKEN_LIFETIME_SECONDS)
    .sign(new TextEncoder().encode(secret));
}

/** Routes /tools/api/*. */
export async function handleApi(request: Request, env: Env, path: string): Promise<Response> {
  const route = `${request.method} ${path}`;

  // Every state-changing request must carry this header. A cross-site form or
  // fetch can't add it without a CORS preflight, which this API never grants.
  if (request.method === 'POST' && request.headers.get('x-requested-with') !== 'rollout-tools') {
    return json({ error: 'Missing X-Requested-With header' }, 403);
  }

  switch (route) {
    case 'GET /tools/api/session': {
      const session = await getSession(request, env);
      return json(
        session
          ? { signedIn: true, name: session.name, ...config(env) }
          : { signedIn: false, ...config(env) },
        200,
        session || !readCookie(request, SESSION_COOKIE) ? [] : [clearCookie(SESSION_COOKIE)]
      );
    }

    case 'POST /tools/api/auth/nonce': {
      // Bound to this browser by a cookie; Google echoes it in the ID token.
      const nonce = newNonce();
      return json({ nonce }, 200, [cookie(NONCE_COOKIE, nonce, NONCE_MAX_AGE_SECONDS)]);
    }

    case 'POST /tools/api/auth/google': {
      const body = (await request.json().catch(() => null)) as { credential?: unknown } | null;
      if (!body || typeof body.credential !== 'string' || body.credential.length > 8192) {
        return json({ error: 'Missing credential' }, 400);
      }
      let identity;
      try {
        identity = await verifyGoogleIdToken(body.credential, env);
      } catch (err) {
        log('sign_in_refused', { reason: errorType(err) });
        return json({ error: 'Sign-in failed' }, 401);
      }
      const expectedNonce = readCookie(request, NONCE_COOKIE);
      if (!expectedNonce || identity.nonce !== expectedNonce) {
        log('sign_in_refused', { reason: 'nonce_mismatch' });
        return json({ error: 'Sign-in failed' }, 401, [clearCookie(NONCE_COOKIE)]);
      }

      const userId = `google:${identity.sub}`;
      await upsertUser(env, { id: userId, email: identity.email, name: identity.name });
      const sessionId = await createSession(env, userId);
      log('signed_in');
      return json({ signedIn: true, name: identity.name, ...config(env) }, 200, [
        clearCookie(NONCE_COOKIE),
        cookie(SESSION_COOKIE, sessionId, SESSION_MAX_AGE_SECONDS),
      ]);
    }

    case 'GET /tools/api/rollout-token': {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not signed in' }, 401);
      try {
        // The consumer is always the signed-in user; nothing in the request names it.
        return json({ token: await rolloutToken(env, session.userId) });
      } catch (err) {
        log('rollout_token_failed', { reason: errorType(err) });
        return json({ error: 'Could not create a token' }, 500);
      }
    }

    case 'POST /tools/api/logout': {
      const session = await getSession(request, env);
      if (session) await deleteSession(env, session.idHash);
      log('signed_out');
      return json({ signedIn: false, ...config(env) }, 200, [clearCookie(SESSION_COOKIE)]);
    }

    case 'POST /tools/api/logout-all': {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not signed in' }, 401, [clearCookie(SESSION_COOKIE)]);
      await deleteUserSessions(env, session.userId);
      log('signed_out_everywhere');
      return json({ signedIn: false, ...config(env) }, 200, [clearCookie(SESSION_COOKIE)]);
    }

    default:
      return json({ error: 'Not found' }, 404);
  }
}
