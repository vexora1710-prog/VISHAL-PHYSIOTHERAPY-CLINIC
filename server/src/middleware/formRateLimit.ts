import rateLimit from 'express-rate-limit';

export function formRateLimit(formName: string) {
  const windowMs = 15 * 60 * 1000;
  return rateLimit({
    windowMs,
    limit: 5,
    skipFailedRequests: true,
    requestWasSuccessful: (_req, res) => res.statusCode < 400 && res.locals.idempotentReplay !== true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler(_req, res) {
      const retryAfterHeader = res.getHeader('Retry-After');
      const retryAfterSeconds = Math.max(1, Number(retryAfterHeader) || Math.ceil(windowMs / 1000));
      const retryAfterMinutes = Math.ceil(retryAfterSeconds / 60);
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        message: `Too many ${formName} submissions. Please try again in ${retryAfterMinutes} minute${retryAfterMinutes === 1 ? '' : 's'}.`,
        retryAfterSeconds,
      });
    },
  });
}
