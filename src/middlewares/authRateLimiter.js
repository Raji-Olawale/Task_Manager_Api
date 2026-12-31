import { rateLimit } from "express-rate-limit";

export function createAuthRateLimiter({ limit = 10, windowMs = 15 * 60 * 1000 } = {}) {
  return rateLimit({
    limit,
    windowMs,
    standardHeaders: true,
    legacyHeaders: false,
    handler(req, res) {
      res.status(429).json({ error: "Too many authentication attempts; try again later" });
    },
  });
}

export const authRateLimiter = createAuthRateLimiter();