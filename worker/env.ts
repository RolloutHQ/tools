export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  /** Public: the Google OAuth client users sign in with. */
  GOOGLE_CLIENT_ID: string;
  /** The rollout-tools environment's API, e.g. https://rollout-tools.rolloutapp.com/api */
  ROLLOUT_API_BASE_URL: string;
  /** Secret: signs consumer tokens for the rollout-tools environment. */
  ROLLOUT_CONSUMER_SIGNING_SECRET: string;
  /**
   * Local testing only, set in .dev.vars: a JWKS URL and an issuer to accept
   * instead of Google's, so tests can sign their own ID tokens. Never set them
   * in wrangler.jsonc or in production.
   */
  TEST_ONLY_GOOGLE_JWKS_URL?: string;
  TEST_ONLY_GOOGLE_ISSUER?: string;
}
