const MIN_SECRET_LENGTH = 32;
const EXAMPLE_SECRETS = new Set(['dev-secret-min-32-characters-long', 'your_session_secret']);

export function getSessionSecretProblem(secret: string): string | null {
  if (!secret) return 'NUXT_SESSION_SECRET is missing';
  if (EXAMPLE_SECRETS.has(secret)) return 'NUXT_SESSION_SECRET is still the public example value';
  if (secret.length < MIN_SECRET_LENGTH) {
    return `NUXT_SESSION_SECRET is shorter than ${MIN_SECRET_LENGTH} characters`;
  }
  return null;
}

export function getSessionSecret(): string {
  const secret = String(useRuntimeConfig().sessionSecret || process.env.NUXT_SESSION_SECRET || '');
  const problem = getSessionSecretProblem(secret);
  if (problem) throw new Error(problem);
  return secret;
}
