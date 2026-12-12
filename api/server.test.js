"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createServer, getClientIp } = require("./server");

async function withServer(options, run) {
  const server = createServer(options);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await run(baseUrl, server);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test("GET /health returns a healthy response and request ID", async () => {
  await withServer({}, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.status, "ok");
    assert.equal(body.service, "nexahostglobal-api");
    assert.ok(response.headers.get("x-request-id"));
    assert.equal(body.requestId, response.headers.get("x-request-id"));
    assert.equal(response.headers.get("cache-control"), "no-store");
  });
});

test("GET /api/v1/status reports implemented capabilities accurately", async () => {
  await withServer({}, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/status`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.version, "1.1.0");
    assert.equal(body.capabilities.healthChecks, true);
    assert.equal(body.capabilities.rateLimiting, true);
    assert.equal(body.capabilities.customerAuthentication, false);
    assert.equal(body.capabilities.database, false);
    assert.equal(body.capabilities.payments, false);
  });
});

test("allowed website origin receives CORS headers", async () => {
  await withServer({ allowedOrigins: ["https://nexahostglobal-site.onrender.com"] }, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`, {
      headers: { Origin: "https://nexahostglobal-site.onrender.com" }
    });
    assert.equal(response.headers.get("access-control-allow-origin"), "https://nexahostglobal-site.onrender.com");
    assert.equal(response.headers.get("vary"), "Origin");
  });
});

test("unknown origin does not receive CORS permission", async () => {
  await withServer({ allowedOrigins: ["https://nexahostglobal-site.onrender.com"] }, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`, {
      headers: { Origin: "https://untrusted.example" }
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), null);
  });
});

test("preflight requests from disallowed origins are rejected", async () => {
  await withServer({ allowedOrigins: ["https://nexahostglobal-site.onrender.com"] }, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`, {
      method: "OPTIONS",
      headers: { Origin: "https://untrusted.example", "Access-Control-Request-Method": "GET" }
    });
    assert.equal(response.status, 403);
    assert.equal((await response.json()).error, "origin_not_allowed");
  });
});

test("unknown routes return a structured 404", async () => {
  await withServer({}, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/missing`);
    assert.equal(response.status, 404);
    assert.equal((await response.json()).error, "not_found");
  });
});

test("known endpoints reject unsupported methods", async () => {
  await withServer({}, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`, { method: "POST" });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get("allow"), "GET, OPTIONS");
    assert.equal((await response.json()).error, "method_not_allowed");
  });
});

test("rate limiter returns 429 and Retry-After after the configured limit", async () => {
  await withServer({ rateLimit: 2, rateWindowMs: 60_000 }, async (baseUrl) => {
    assert.equal((await fetch(`${baseUrl}/health`)).status, 200);
    assert.equal((await fetch(`${baseUrl}/health`)).status, 200);
    const limited = await fetch(`${baseUrl}/health`);
    assert.equal(limited.status, 429);
    assert.equal((await limited.json()).error, "rate_limit_exceeded");
    assert.ok(Number(limited.headers.get("retry-after")) >= 1);
  });
});

test("server request timeout settings are bounded", async () => {
  await withServer({}, async (_baseUrl, server) => {
    assert.equal(server.requestTimeout, 15_000);
    assert.equal(server.headersTimeout, 10_000);
    assert.equal(server.keepAliveTimeout, 5_000);
  });
});

test("proxy IP lookup trusts Cloudflare's client-IP header, not spoofable X-Forwarded-For", () => {
  const req = {
    headers: {
      "cf-connecting-ip": "203.0.113.25",
      "x-forwarded-for": "198.51.100.77, 203.0.113.25"
    },
    socket: { remoteAddress: "10.0.0.4" }
  };
  assert.equal(getClientIp(req, true), "203.0.113.25");
  assert.equal(getClientIp(req, false), "10.0.0.4");
  req.headers["cf-connecting-ip"] = "not-an-ip";
  assert.equal(getClientIp(req, true), "10.0.0.4");
});
