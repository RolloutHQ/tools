// Calls to this app's own Worker API. Every POST carries X-Requested-With,
// which the Worker requires on state-changing requests.

export type Session = {
  signedIn: boolean;
  name?: string;
  googleClientId: string;
  rolloutApiBaseUrl: string;
};

export class NotSignedInError extends Error {}

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/tools/api/${path}`, {
    method,
    credentials: 'same-origin',
    headers: {
      ...(method === 'POST' ? { 'X-Requested-With': 'rollout-tools' } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 401) throw new NotSignedInError();
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return (await res.json()) as T;
}

export const getSession = () => call<Session>('GET', 'session');
export const getNonce = () => call<{ nonce: string }>('POST', 'auth/nonce');
export const signInWithGoogle = (credential: string) =>
  call<Session>('POST', 'auth/google', { credential });
export const signOut = () => call<Session>('POST', 'logout');
export const signOutEverywhere = () => call<Session>('POST', 'logout-all');
export const getRolloutToken = async () =>
  (await call<{ token: string }>('GET', 'rollout-token')).token;
