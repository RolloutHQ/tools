import { handleApi } from './api';
import type { Env } from './env';
import { withSecurityHeaders } from './headers';
import { errorType, log } from './log';

const APP_PATH = '/tools/workflows';
// Pages of the old app that now go to the Workflows page.
const OLD_PAGES = /^\/tools\/(perplexity-sms|sign-in|sign-up)(\/|$)/;
// Hosts that served the old app. Their requests go to the app on rollout.com.
const OLD_HOSTS = new Set(['tools.rollout.com', 'www.rollout.com']);

function redirect(location: string) {
  return new Response(null, { status: 302, headers: { location } });
}

function text(body: string, status: number) {
  return new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}

async function route(request: Request, env: Env, path: string): Promise<Response> {
  if (path.startsWith('/tools/api/')) return handleApi(request, env, path);

  if (path === '/' || path === '/tools' || path === '/tools/') return redirect(APP_PATH);
  if (OLD_PAGES.test(path)) return redirect(APP_PATH);
  // The old app's token endpoint, retired: tokens come from /tools/api/rollout-token.
  if (path === '/tools/rollout-token') return text('Gone', 410);

  if (request.method !== 'GET' && request.method !== 'HEAD') return text('Method not allowed', 405);

  if (path === APP_PATH || path === `${APP_PATH}/`) {
    const html = await env.ASSETS.fetch(new Request(new URL('/tools/index.html', request.url)));
    const res = new Response(html.body, html);
    res.headers.set('cache-control', 'no-cache');
    return res;
  }

  if (path.startsWith('/tools/') && path !== '/tools/index.html') {
    const asset = await env.ASSETS.fetch(request);
    if (asset.status === 404) return text('Not found', 404);
    if (path.startsWith('/tools/assets/')) {
      // Vite puts a content hash in every file name under assets/.
      const res = new Response(asset.body, asset);
      res.headers.set('cache-control', 'public, max-age=31536000, immutable');
      return res;
    }
    return asset;
  }

  return text('Not found', 404);
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    let res: Response;
    try {
      res = OLD_HOSTS.has(url.hostname)
        ? new Response(null, { status: 301, headers: { location: `https://rollout.com${APP_PATH}` } })
        : await route(request, env, path);
    } catch (err) {
      log('request_failed', { reason: errorType(err) });
      res = text('Something went wrong', 500);
    }
    return withSecurityHeaders(res, env, path.startsWith('/tools/api/'));
  },
} satisfies ExportedHandler<Env>;
