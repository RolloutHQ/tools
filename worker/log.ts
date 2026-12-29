// Log lines carry an event name and, at most, an error's type or code. Never a
// token, cookie, ID token, email or secret.
export function log(event: string, fields: Record<string, string | number | boolean> = {}) {
  console.log(JSON.stringify({ event, ...fields }));
}

export function errorType(err: unknown): string {
  if (err && typeof err === 'object') {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'string') return code;
    const name = (err as { name?: unknown }).name;
    if (typeof name === 'string') return name;
  }
  return 'unknown';
}
