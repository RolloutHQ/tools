# Rollout Tools

A demo of Rollout's embedded integrations, served at https://rollout.com/tools. A signed-in visitor
builds automations between their apps (Gmail and the rest) with the `@rollout/connect-react`
components, against the `rollout-tools` environment (https://rollout-tools.rolloutapp.com).

It is a static React app (Vite, Mantine) plus a Cloudflare Worker that serves it, signs visitors in
with Google and hands the page short-lived Rollout consumer tokens.

## How it works

- **Sign-in.** Google Identity Services' "Sign in with Google" button, with the Google OAuth client in
  `GOOGLE_CLIENT_ID` and only the basic `openid email profile` scopes. The Worker verifies the ID
  token (RS256 against Google's keys, audience, issuer, expiry, verified email, and a nonce bound to
  the browser by a cookie). No client secret is involved.
- **Sessions.** A random 32-byte id in the `__Secure-rt_session` cookie (`Secure`, `HttpOnly`,
  `SameSite=Lax`, no `Domain`, `Path=/tools`, so rollout.com's other paths, some of which are proxied
  to third parties, never receive it). D1 stores only its SHA-256, with the user. A session ends 7 days after
  sign-in or after 24 hours without a request, whichever comes first.
- **Sign-out.** "Sign out" deletes the session server-side. "Sign out everywhere" deletes every
  session of the user.
- **Rollout tokens.** `GET /tools/api/rollout-token` returns an HS512 JWT
  (`iss: "tools"`, `sub: "google:<Google account id>"`, one-hour expiry) signed with the
  `rollout-tools` environment's consumer signing secret. The consumer is always the signed-in user;
  nothing in the request can name another.
- **Requests that change state** (`POST`) must carry `X-Requested-With: rollout-tools`, which a
  cross-site page can't send without a CORS preflight the Worker never grants. The Origin header is
  not used for access decisions.
- **Headers on every response:** a Content-Security-Policy that allows only this app, the Rollout
  API (its calls, app icons and the trigger and action form scripts under `/api/connect-react/`)
  and Google's sign-in; `frame-ancestors 'none'` and `X-Frame-Options: DENY`; `nosniff`; a
  referrer policy; `Cross-Origin-Opener-Policy: same-origin-allow-popups` (Google's and the Gmail
  connect popups report back to the page); HSTS. API responses are `no-store`. No version banners.
- **Logs** hold an event name and at most an error's type: never a token, cookie, ID token, email
  or secret.

### Routes

| Path | |
|---|---|
| `/tools/workflows` | The app |
| `/`, `/tools`, `/tools/perplexity-sms*`, `/tools/sign-in*`, `/tools/sign-up*` | Redirect to `/tools/workflows` |
| `/tools/rollout-token` | `410 Gone` (the old app's endpoint) |
| `GET /tools/api/session` | `{ signedIn, name, googleClientId, rolloutApiBaseUrl }` |
| `POST /tools/api/auth/nonce` | A sign-in nonce, also set in a 10-minute cookie |
| `POST /tools/api/auth/google` | `{ credential }` from Google; starts a session |
| `GET /tools/api/rollout-token` | `{ token }` for the signed-in user |
| `POST /tools/api/logout`, `POST /tools/api/logout-all` | End this session, or all of the user's |

## Local development

Needs Node 22 or later.

```sh
npm install
npm run db:migrate:local
```

Create `.dev.vars` (git-ignored):

```sh
ROLLOUT_API_BASE_URL=http://localhost:4000/api          # a local rollout app
ROLLOUT_CONSUMER_SIGNING_SECRET=<that environment's consumer signing secret>
```

Then `npm run dev` builds the app and serves it with the Worker on http://localhost:8787/tools/workflows.

Google sign-in only works on origins registered on the OAuth client, so locally the button can't
complete. To test sign-in end to end, `.dev.vars` can point the Worker at a JWKS and issuer of your
own (`TEST_ONLY_GOOGLE_JWKS_URL`, `TEST_ONLY_GOOGLE_ISSUER`) and you sign test ID tokens with that
key. Never set those two anywhere but `.dev.vars`.

`npm run typecheck` checks the app and the Worker.

## Deploy

Once, in the Cloudflare account that holds the `rollout.com` zone:

1. `npx wrangler login`
2. `npx wrangler d1 create rollout-tools`, and put the printed `database_id` in `wrangler.jsonc`.
3. `npm run db:migrate:remote`
4. `npx wrangler secret put ROLLOUT_CONSUMER_SIGNING_SECRET`: the `rollout-tools` environment's
   consumer signing secret.
5. In Google Cloud (project `playbook-312620`), on the OAuth client in `GOOGLE_CLIENT_ID`, add the
   Authorized JavaScript origins `https://rollout.com` and the Worker's workers.dev origin
   (`https://rollout-tools.<subdomain>.workers.dev`).

Then, and for every change: `npm run deploy`. It serves on the workers.dev address only.

### Cutover to rollout.com/tools

Uncomment the `routes` entry in `wrangler.jsonc` (`rollout.com/tools*` on the `rollout.com` zone)
and deploy. The Worker then answers every `rollout.com/tools*` request before it reaches the
previous host. To roll back, remove the route and deploy again.
