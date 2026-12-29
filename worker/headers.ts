import type { Env } from './env';

function contentSecurityPolicy(env: Env) {
  // The Rollout API the embedded automations UI calls, and serves app icons and
  // each trigger's and action's form script from (under /connect-react/).
  const api = new URL(env.ROLLOUT_API_BASE_URL);
  const rollout = api.origin;
  const connectReactScripts = `${rollout}${api.pathname.replace(/\/$/, '')}/connect-react/`;
  // Google Identity Services: the sign-in button's script, style, iframe and calls.
  const gsi = 'https://accounts.google.com/gsi/';
  return [
    "default-src 'self'",
    `script-src 'self' ${gsi}client ${connectReactScripts}`,
    `style-src 'self' 'unsafe-inline' ${gsi}style`,
    `frame-src ${gsi}`,
    `connect-src 'self' ${rollout} ${gsi}`,
    `img-src 'self' data: https: ${rollout}`,
    "font-src 'self' data:",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "object-src 'none'",
  ].join('; ');
}

/** Sets the security headers on a response, HTML, assets and API alike. */
export function withSecurityHeaders(res: Response, env: Env, isApi: boolean): Response {
  const out = new Response(res.body, res);
  const h = out.headers;
  h.set('content-security-policy', contentSecurityPolicy(env));
  h.set('x-content-type-options', 'nosniff');
  h.set('x-frame-options', 'DENY');
  h.set('referrer-policy', 'strict-origin-when-cross-origin');
  // Google's sign-in popup and the Gmail connect popup report back to this page.
  h.set('cross-origin-opener-policy', 'same-origin-allow-popups');
  h.set('permissions-policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  h.set('strict-transport-security', 'max-age=31536000; includeSubDomains');
  h.delete('x-powered-by');
  h.delete('server');
  if (isApi) h.set('cache-control', 'no-store');
  return out;
}
