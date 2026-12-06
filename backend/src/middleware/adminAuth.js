import { AppError } from '../errors/AppError.js';
import { verifySession } from '../utils/crypto.js';

function parseCookies(header = '') {
  return Object.fromEntries(
    header
      .split(';')
      .map((c) => c.trim().split('='))
      .filter(([k]) => k)
      .map(([k, ...v]) => [k, decodeURIComponent(v.join('='))])
  );
}

export function requireAdmin(req, _res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const session = verifySession(cookies.st_admin);
  if (!session || session.role !== 'admin') {
    return next(new AppError(401, 'UNAUTHORIZED', 'Admin authentication required.'));
  }
  req.admin = session;
  next();
}
