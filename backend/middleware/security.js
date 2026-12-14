/**
 * ============================================================================
 * Backend Security Middleware (CORS Allowlist, Supabase JWT Auth, Rate Limit)
 * ============================================================================
 */

const crypto = require('crypto');

const DEFAULT_ALLOWED_ORIGINS = [
  'https://humanoid-req-spec-app.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
];

// Bounded short-lived token verification cache (60s TTL)
const tokenCache = new Map();
const TOKEN_CACHE_TTL_MS = 60 * 1000;
const TOKEN_CACHE_MAX_SIZE = 500;

function parseAllowedOrigins() {
  const raw = (process.env.ALLOWED_ORIGINS || '').trim();
  const list = raw
    ? raw.split(',').map(s => s.trim()).filter(Boolean)
    : DEFAULT_ALLOWED_ORIGINS;
  return new Set(list.map(o => o.replace(/\/+$/, '')));
}

/**
 * Strict CORS options allowing only explicitly configured frontend origins.
 */
function buildCorsOptions() {
  const allowed = parseAllowedOrigins();
  return {
    origin(origin, callback) {
      // Allow same-origin / non-browser health pings (no Origin header)
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowed.has(normalized)) {
        return callback(null, true);
      }
      const corsErr = new Error(`Origin ${origin} is not allowed by CORS policy.`);
      corsErr.status = 403;
      return callback(corsErr);
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['Content-Disposition', 'X-Exact-Toc-Pages', 'X-RateLimit-Limit', 'X-RateLimit-Remaining']
  };
}

/**
 * Verifies a Supabase Bearer JWT against Supabase Auth (/auth/v1/user).
 * Fails closed (503) if SUPABASE_URL / SUPABASE_ANON_KEY are unconfigured.
 */
async function requireSupabaseAuth(req, res, next) {
  const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || '').trim();

  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(503).json({
      error: 'Authentication verification is not configured on the server.'
    });
  }

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Missing or invalid Authorization header. Expected Bearer token.'
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token is empty.' });
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const cached = tokenCache.get(tokenHash);
  if (cached && cached.expiresAt > Date.now()) {
    req.user = cached.user;
    return next();
  }
  if (cached) {
    tokenCache.delete(tokenHash);
  }

  try {
    const verifyRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${token}`
      }
    });

    if (!verifyRes.ok) {
      return res.status(401).json({
        error: 'Invalid or expired authentication session. Please log in again.'
      });
    }

    const userData = await verifyRes.json();
    if (!userData?.id) {
      return res.status(401).json({ error: 'Invalid user token payload.' });
    }

    if (tokenCache.size >= TOKEN_CACHE_MAX_SIZE) {
      const oldestKey = tokenCache.keys().next().value;
      if (oldestKey) tokenCache.delete(oldestKey);
    }
    tokenCache.set(tokenHash, {
      user: userData,
      expiresAt: Date.now() + TOKEN_CACHE_TTL_MS
    });

    req.user = userData;
    return next();
  } catch (err) {
    console.error('[Auth Middleware Error]:', err.message);
    return res.status(503).json({
      error: 'Failed to verify authentication session with Supabase.'
    });
  }
}

/**
 * Lightweight in-memory sliding-window rate limiter keyed by user ID or client IP.
 */
function createRateLimiter({ windowMs = 60 * 1000, max = 60, label = 'API' } = {}) {
  const buckets = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.user?.id || req.ip || 'anonymous';
    let entry = buckets.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
    }

    entry.count += 1;
    buckets.set(key, entry);

    // Opportunistic cleanup so memory stays bounded
    if (buckets.size > 2000) {
      for (const [k, v] of buckets.entries()) {
        if (v.resetAt <= now) buckets.delete(k);
      }
    }

    const remaining = Math.max(0, max - entry.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (entry.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: `Too many ${label} requests. Please wait ${retryAfterSec}s before retrying.`
      });
    }

    return next();
  };
}

module.exports = {
  buildCorsOptions,
  requireSupabaseAuth,
  createRateLimiter
};
