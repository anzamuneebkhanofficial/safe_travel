import crypto from 'node:crypto';

const SALT = process.env.HASH_SALT || 'safe-travel-dev-salt';
const SECRET = process.env.SESSION_SECRET || 'safe-travel-dev-secret';

export function hashToken(token) {
  return crypto.createHash('sha256').update(`${SALT}:${token}`).digest('hex');
}

export function generateToken() {
  return crypto.randomBytes(24).toString('base64url');
}

export function signSession(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifySession(cookieVal) {
  if (!cookieVal || !cookieVal.includes('.')) return null;
  const [data, sig] = cookieVal.split('.');
  const expected = crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}
