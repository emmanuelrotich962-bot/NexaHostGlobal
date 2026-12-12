"use strict";

const http = require("node:http");
const { randomUUID } = require("node:crypto");

const DEFAULT_SITE_ORIGINS = [
  "https://nexahostglobal-site.onrender.com",
  "http://localhost:3000",
  "http://127.0.0.1:5500"
];

function parseOrigins(value) {
  if (!value) return DEFAULT_SITE_ORIGINS;
  return value.split(",").map((origin) => origin.trim()).filter(Boolean);
}

function createRateLimiter({ limit = 100, windowMs = 60_000, maxBuckets = 5_000 } = {}) {
  const buckets = new Map();

  function isLimited(key, now = Date.now()) {
    const bucket = buckets.get(key);
    if (!bucket || now - bucket.startedAt >= windowMs) {
      if (buckets.size >= maxBuckets) {
        for (const [existingKey, existing] of buckets) {
          if (now - existing.startedAt >= windowMs) buckets.delete(existingKey);
          if (buckets.size < maxBuckets) break;
        }
        if (buckets.size >= maxBuckets) {
          const oldestKey = buckets.keys().next().value;
          if (oldestKey !== undefined) buckets.delete(oldestKey);
        }
      }
      buckets.set(key, { startedAt: now, count: 1 });
      return { limited: false, remaining: Math.max(0, limit - 1), retryAfter: 0 };
    }

    bucket.count += 1;
    const limited = bucket.count > limit;
    return {
      limited,
      remaining: Math.max(0, limit - bucket.count),
      retryAfter: limited ? Math.max(1, Math.ceil((windowMs - (now - bucket.startedAt)) / 1000)) : 0
    };
  }

  function cleanup(now = Date.now()) {
    for (const [key, bucket] of buckets) {
      if (now - bucket.startedAt >= windowMs) buckets.delete(key);
    }
  }

  return { isLimited, cleanup, size: () => buckets.size };
}

function getClientIp(req, trustProxy) {
  // Render's edge proxy appends the connecting client address to X-Forwarded-For.
  // Only use the header when explicitly running behind the trusted Render proxy.
  if (trustProxy) {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
      const addresses = forwarded.split(",").map((value) => value.trim()).filter(Boolean);
      if (addresses.length) return addresses[addresses.length - 1];
    }
  }
  return req.socket.remoteAddress || "unknown";
}

function sendJson(res, status, payload, extraHeaders = {}) {
  if (res.headersSent) return;
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-site",
    ...extraHeaders
  });
  res.end(JSON.stringify(payload));
}

function createServer(options = {}) {
  const allowedOrigins = new Set(options.allowedOrigins || parseOrigins(process.env.SITE_ORIGINS || process.env.SITE_ORIGIN));
  const rateLimiter = createRateLimiter({
    limit: options.rateLimit ?? Number(process.env.RATE_LIMIT || 100),
    windowMs: options.rateWindowMs ?? 60_000,
    maxBuckets: options.maxRateBuckets ?? 5_000
  });
  const trustProxy = options.trustProxy ?? (process.env.TRUST_PROXY === "true");

  const server = http.createServer((req, res) => {
    const requestId = randomUUID();
    res.setHeader("X-Request-Id", requestId);

    const origin = req.headers.origin;
    const originAllowed = Boolean(origin && allowedOrigins.has(origin));
    if (originAllowed) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.setHeader("Access-Control-Max-Age", "600");
    }

    if (req.method === "OPTIONS") {
      if (origin && !originAllowed) {
        return sendJson(res, 403, {
          error: "origin_not_allowed",
          message: "This website origin is not allowed to access the API.",
          requestId
        });
      }
      res.writeHead(204);
      return res.end();
    }

    const clientIp = getClientIp(req, trustProxy);
    const rate = rateLimiter.isLimited(clientIp);
    res.setHeader("X-RateLimit-Limit", String(options.rateLimit ?? Number(process.env.RATE_LIMIT || 100)));
    res.setHeader("X-RateLimit-Remaining", String(rate.remaining));
    if (rate.limited) {
      return sendJson(res, 429, {
        error: "rate_limit_exceeded",
        message: "Too many requests. Please try again shortly.",
        requestId
      }, { "Retry-After": String(rate.retryAfter) });
    }

    let url;
    try {
      url = new URL(req.url, "http://localhost");
    } catch {
      return sendJson(res, 400, {
        error: "bad_request",
        message: "The request URL is invalid.",
        requestId
      });
    }

    if (url.pathname === "/health" || url.pathname === "/api/v1/status") {
      if (req.method !== "GET") {
        return sendJson(res, 405, {
          error: "method_not_allowed",
          message: "This endpoint only accepts GET requests.",
          requestId
        }, { Allow: "GET, OPTIONS" });
      }
    }

    if (req.method === "GET" && url.pathname === "/health") {
      return sendJson(res, 200, {
        status: "ok",
        service: "nexahostglobal-api",
        timestamp: new Date().toISOString(),
        requestId
      });
    }

    if (req.method === "GET" && url.pathname === "/api/v1/status") {
      return sendJson(res, 200, {
        name: "NexaHostGlobal API",
        version: "1.1.0",
        environment: process.env.NODE_ENV || "production",
        capabilities: {
          healthChecks: true,
          statusEndpoint: true,
          requestIds: true,
          cors: true,
          rateLimiting: true,
          customerAuthentication: false,
          database: false,
          payments: false,
          domainRegistration: false,
          hostingProvisioning: false
        },
        requestId
      });
    }

    return sendJson(res, 404, {
      error: "not_found",
      message: "The requested API route does not exist.",
      requestId
    });
  });

  server.requestTimeout = 15_000;
  server.headersTimeout = 10_000;
  server.keepAliveTimeout = 5_000;
  server.maxRequestsPerSocket = 1_000;

  const cleanupTimer = setInterval(() => rateLimiter.cleanup(), 60_000);
  cleanupTimer.unref();
  server.once("close", () => clearInterval(cleanupTimer));

  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 10_000);
  const server = createServer();
  server.listen(port, "0.0.0.0", () => {
    console.log(`NexaHostGlobal API listening on port ${port}`);
  });

  const shutdown = () => server.close(() => process.exit(0));
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

module.exports = { createServer, createRateLimiter, getClientIp };
