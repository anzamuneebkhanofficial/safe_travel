import rateLimit from 'express-rate-limit';

function createLimiter(maxPerMinute) {
  return rateLimit({
    windowMs: 60 * 1000,
    max: maxPerMinute,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        ok: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please wait a moment and try again.',
        },
        meta: { requestId: req.id },
      });
    },
  });
}

export const routesLimiter = createLimiter(10);
export const conditionsLimiter = createLimiter(6);
export const readsLimiter = createLimiter(30);
