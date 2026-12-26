import rateLimit from 'express-rate-limit';

function createJsonLimiter(windowMs: number, max: number, message: string) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message,
        },
      });
    },
  });
}

export const apiRateLimiter = createJsonLimiter(
  15 * 60 * 1000,
  300,
  'Too many API requests, please try again shortly.',
);

export const publicInquiryRateLimiter = createJsonLimiter(
  15 * 60 * 1000,
  15,
  'Too many viewing inquiries submitted. Please wait 15 minutes before trying again.',
);

export const chatRateLimiter = createJsonLimiter(
  15 * 60 * 1000,
  60,
  'Chat rate limit exceeded. Please slow down your messages.',
);

export const authSensitiveRateLimiter = createJsonLimiter(
  15 * 60 * 1000,
  30,
  'Too many sensitive account requests. Please try again later.',
);
