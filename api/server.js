"use strict";

const http = require("node:http");
const { randomUUID } = require("node:crypto");

const PORT = Number(process.env.PORT || 10000);
const SITE_ORIGIN = process.env.SITE_ORIGIN || "https://nexahostglobal-site.onrender.com";
const ALLOWED_ORIGINS = new Set([
  SITE_ORIGIN,
  "http://localhost:3000",
  "http://127.0.0.1:5500"
]);

const rateBuckets = new Map();
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 100;
const MAX_RATE_BUCKETS = 5_000;

function sendJson(res, status, payload) {
  if (res.headersSent) return;
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-site"
  });
  res.end(JSON.stringify(payload));
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Max-Age", "600");
  }
}

function isRateLimited(ip) {
  const now = Date.now();
  const current = rateBuckets.get(ip);

  if (!current || now - current.startedAt >= RATE_WINDOW_MS) {
    if (rateBuckets.size >= MAX_RATE_BUCKETS) {
      const oldestKey = rateBuckets.keys().next().value;
      if (oldestKey !== undefined) rateBuckets.delete(oldestKey);
    }
    rateBuckets.set(ip, { startedAt: now, count: 1 });
    return false;
  }

  current.count += 1;
  return current.count > RATE_LIMIT;
}

// Remove expired entries so the in-memory limiter cannot grow without bound.
const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [ip, bucket] of rateBuckets) {
    if (now - bucket.startedAt >= RATE_WINDOW_MS) rateBuckets.delete(ip);
  }
}, RATE_WINDOW_MS);
cleanup.unref();

const server = http.createServer((req, res) => {
  const requestId = randomUUID();
  res.setHeader("X-Request-Id", requestId);
  applyCors(req, res);

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  const ip = req.socket.remoteAddress || "unknown";
  if (isRateLimited(ip)) {
    return sendJson(res, 429, {
      error: "rate_limit_exceeded",
      message: "Too many requests. Please try again shortly.",
      requestId
    });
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
      version: "1.0.0",
      environment: process.env.NODE_ENV || "production",
      capabilities: {
        healthChecks: true,
        customerAuthentication: false,
        database: false,
        payments: false,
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

// Bound slow or incomplete HTTP requests while keeping normal connections reusable.
server.requestTimeout = 15_000;
server.headersTimeout = 10_000;
server.keepAliveTimeout = 5_000;
server.maxRequestsPerSocket = 1_000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`NexaHostGlobal API listening on port ${PORT}`);
});

process.on("SIGTERM", () => server.close(() => process.exit(0)));
process.on("SIGINT", () => server.close(() => process.exit(0)));
