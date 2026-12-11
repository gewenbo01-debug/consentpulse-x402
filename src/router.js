/**
 * Shared HTTP router for Vercel Serverless (api/index.js) and local Node server (server.js).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CANONICAL_URL,
  CONSENTPULSE_GUIDES,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import {
  getSampleAudit,
  getSampleFixSnippet,
  getSampleTrackers,
  runLiveConsentAudit,
  runLiveFixGenerator,
  runLiveTrackerInventory,
  validateAuditParams,
} from "./consentEngine.js";
import { buildLlmsTxt, buildOpenApiSpec, buildX402Catalog } from "./discovery.js";
import { MCP_TOOLS, handleMcpRequest } from "./mcp.js";
import { renderBadgeSvg, renderGuidePage, renderHomePage, renderReportPage } from "./pages.js";
import { assertSafePublicUrl } from "./ssrf.js";
import {
  buildSampleZipBuffer,
  buildZipBuffer,
  getKitManifest,
  verifyKitToken,
  verifyOnChainStablecoinOrder,
} from "./txVerifier.js";
import {
  buildPaymentRequiredBody,
  encodeBase64Json,
  extractPaymentHeader,
  verifyAndSettleX402,
} from "./x402.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT, Authorization",
    "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
    ...extra,
  };
}

function sendRaw(req, res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, corsHeaders(headers));
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  res.end(body);
}

function sendJson(req, res, statusCode, data, extraHeaders = {}) {
  sendRaw(req, res, statusCode, JSON.stringify(data, null, 2), {
    "Content-Type": "application/json; charset=utf-8",
    ...extraHeaders,
  });
}

function sendHtml(req, res, statusCode, html) {
  sendRaw(req, res, statusCode, html, {
    "Content-Type": "text/html; charset=utf-8",
  });
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function getBaseUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "";
  if (host.includes("consent.psyverse.fun")) return CANONICAL_URL;
  if (!host) return CANONICAL_URL;
  const proto =
    req.headers["x-forwarded-proto"] ||
    (host.startsWith("127.0.0.1") || host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

async function handlePaidX402Route({
  req,
  res,
  baseUrl,
  amountAtomic,
  description,
  bazaarMeta,
  validateInput,
  preVerifyFn,
  runner,
}) {
  const resourceUrl = `${baseUrl}${new URL(req.url, baseUrl).pathname}`;
  const paymentPayload = extractPaymentHeader(req.headers);

  if (!paymentPayload) {
    const body = buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta });
    return sendJson(req, res, 402, body, { "PAYMENT-REQUIRED": encodeBase64Json(body) });
  }

  const inputError = validateInput ? validateInput() : null;
  if (inputError) {
    return sendJson(req, res, 400, { error: inputError });
  }

  let settled;
  try {
    settled = await verifyAndSettleX402({
      paymentPayload,
      amountAtomic,
      resourceUrl,
      description,
      preVerifyFn,
    });
  } catch (e) {
    return sendJson(req, res, 400, { error: e?.message || "Target URL failed pre-settlement validation" });
  }

  if (!settled.ok) {
    const body = {
      ...buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta }),
      verificationFailedReason: settled.reason,
    };
    return sendJson(req, res, 402, body, { "PAYMENT-REQUIRED": encodeBase64Json(body) });
  }

  const result = await runner();
  const receiptHeader = encodeBase64Json({
    success: true,
    payer: settled.payer,
    settlement: settled.settlement,
  });
  return sendJson(
    req,
    res,
    200,
    { ...result, x402_settlement: settled.settlement },
    { "PAYMENT-RESPONSE": receiptHeader, "X-PAYMENT-RESPONSE": receiptHeader }
  );
}

export async function routeRequest(req, res) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  const baseUrl = getBaseUrl(req);
  const parsedUrl = new URL(req.url, baseUrl);
  const pathname = parsedUrl.pathname;

  try {
    if (pathname === "/" && (req.method === "GET" || req.method === "HEAD")) {
      return sendHtml(req, res, 200, renderHomePage(baseUrl));
    }

    if (pathname.startsWith("/guides/") && (req.method === "GET" || req.method === "HEAD")) {
      const slug = pathname.replace("/guides/", "").replace(/\/$/, "");
      const guide = CONSENTPULSE_GUIDES.find((g) => g.slug === slug);
      if (!guide) return sendJson(req, res, 404, { error: "Guide not found" });
      return sendHtml(req, res, 200, renderGuidePage(guide, baseUrl));
    }

    if (pathname === "/report" && (req.method === "GET" || req.method === "HEAD")) {
      const targetUrl = parsedUrl.searchParams.get("url") || "";
      let audit;
      if (!targetUrl.trim()) {
        audit = getSampleAudit();
      } else {
        const err = validateAuditParams({ url: targetUrl });
        audit = err
          ? getSampleAudit()
          : await runLiveConsentAudit(targetUrl).catch(() => getSampleAudit());
      }
      return sendHtml(req, res, 200, renderReportPage(audit, baseUrl));
    }

    if (pathname === "/badge.svg" && (req.method === "GET" || req.method === "HEAD")) {
      const targetUrl = parsedUrl.searchParams.get("url") || "";
      let score = 96;
      let grade = "A";
      if (targetUrl.trim() && !validateAuditParams({ url: targetUrl })) {
        const audit = await runLiveConsentAudit(targetUrl).catch(() => null);
        if (audit) {
          score = audit.complianceScore;
          grade = audit.grade;
        }
      }
      return sendRaw(req, res, 200, renderBadgeSvg({ label: "ConsentPulse", score, grade }), {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      });
    }

    if (pathname === "/icon.svg" && (req.method === "GET" || req.method === "HEAD")) {
      const buf = fs.readFileSync(path.join(PUBLIC_DIR, "icon.svg"));
      return sendRaw(req, res, 200, buf, { "Content-Type": "image/svg+xml; charset=utf-8" });
    }

    if (pathname === "/og.png" && (req.method === "GET" || req.method === "HEAD")) {
      const ogPath = path.join(PUBLIC_DIR, "og.png");
      if (fs.existsSync(ogPath)) {
        const buf = fs.readFileSync(ogPath);
        return sendRaw(req, res, 200, buf, { "Content-Type": "image/png" });
      }
      return sendJson(req, res, 404, { error: "og.png not generated yet" });
    }

    if (pathname === "/robots.txt" && (req.method === "GET" || req.method === "HEAD")) {
      return sendRaw(req, res, 200, `User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`, {
        "Content-Type": "text/plain; charset=utf-8",
      });
    }

    if (pathname === "/sitemap.xml" && (req.method === "GET" || req.method === "HEAD")) {
      const urls = [
        `${baseUrl}/`,
        `${baseUrl}/report`,
        ...CONSENTPULSE_GUIDES.map((g) => `${baseUrl}/guides/${g.slug}`),
      ];
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map((u) => `  <url><loc>${u}</loc></url>`)
        .join("\n")}\n</urlset>\n`;
      return sendRaw(req, res, 200, xml, { "Content-Type": "application/xml; charset=utf-8" });
    }

    if (pathname === "/llms.txt" && (req.method === "GET" || req.method === "HEAD")) {
      return sendRaw(req, res, 200, buildLlmsTxt(baseUrl), { "Content-Type": "text/plain; charset=utf-8" });
    }

    if (pathname === "/openapi.json" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, buildOpenApiSpec(baseUrl));
    }

    if (
      (pathname === "/.well-known/x402" || pathname === "/.well-known/x402.json" || pathname === "/api/x402/catalog") &&
      (req.method === "GET" || req.method === "HEAD")
    ) {
      return sendJson(req, res, 200, buildX402Catalog(baseUrl));
    }

    if (pathname === "/.well-known/mcp.json" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, {
        $schema: "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
        name: "io.github.gewenbo01-debug/consentpulse-x402",
        title: SERVICE_NAME,
        version: SERVICE_VERSION,
        description: "Website tracking pixel inventory, pre-consent cookie leak & Consent Mode v2 auditor.",
        url: baseUrl,
        remotes: [{ type: "streamable-http", url: `${baseUrl}/mcp` }],
      });
    }

    if (pathname === "/api/health" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, {
        status: "ok",
        service: SERVICE_ID,
        version: SERVICE_VERSION,
        payTo: PAY_TO_ADDRESS,
        ens: "gewenbo.eth",
        network: "eip155:8453",
        timestamp: new Date().toISOString(),
      });
    }

    if (pathname === "/api/sample/audit" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getSampleAudit());
    }

    if (pathname === "/api/sample/trackers" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getSampleTrackers());
    }

    if (pathname === "/api/sample/fix-snippet" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getSampleFixSnippet());
    }

    if (pathname === "/api/kit-manifest" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getKitManifest());
    }

    if (pathname === "/api/sample-kit" && (req.method === "GET" || req.method === "HEAD")) {
      const zip = buildSampleZipBuffer();
      return sendRaw(req, res, 200, zip, {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="consentpulse-sample-kit.zip"',
        "Content-Length": String(zip.length),
      });
    }

    if (pathname === "/api/scan" && (req.method === "GET" || req.method === "HEAD")) {
      const targetUrl = parsedUrl.searchParams.get("url") || "";
      if (!targetUrl.trim()) return sendJson(req, res, 200, getSampleAudit());
      const err = validateAuditParams({ url: targetUrl });
      if (err) return sendJson(req, res, 400, { error: err });
      try {
        const result = await runLiveConsentAudit(targetUrl);
        return sendJson(req, res, 200, result);
      } catch (e) {
        return sendJson(req, res, 400, { error: e?.message || "Scan error" });
      }
    }

    if (pathname === "/api/verify-tx" && req.method === "POST") {
      const body = await readJsonBody(req);
      const result = await verifyOnChainStablecoinOrder({
        chain: body.chain || "base",
        txHash: body.txHash || "",
      });
      return sendJson(req, res, result.status, result);
    }

    if (pathname === "/api/download-kit" && (req.method === "GET" || req.method === "HEAD")) {
      const token = parsedUrl.searchParams.get("token") || "";
      const check = verifyKitToken(token);
      if (!check.valid) return sendJson(req, res, 401, { error: check.reason });
      const zip = buildZipBuffer();
      return sendRaw(req, res, 200, zip, {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="consentpulse-gdpr-kit-v1.0.zip"',
        "Content-Length": String(zip.length),
      });
    }

    if (pathname === "/api/consent/audit" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
      const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
      const targetUrl = parsedUrl.searchParams.get("url") || body.url || "";
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.auditAtomic,
        description: "Website tracking, pre-consent cookie leak & Consent Mode v2 audit ($0.004 Base USDC)",
        bazaarMeta: {
          queryParams: { url: "https://example.com" },
          outputExample: getSampleAudit(),
        },
        validateInput: () => validateAuditParams({ url: targetUrl }),
        preVerifyFn: () => assertSafePublicUrl(targetUrl),
        runner: () => runLiveConsentAudit(targetUrl),
      });
    }

    if (pathname === "/api/consent/trackers" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
      const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
      const targetUrl = parsedUrl.searchParams.get("url") || body.url || "";
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.trackersAtomic,
        description: "Extract website analytics, ad pixels, CMPs & third-party script domains ($0.003 Base USDC)",
        bazaarMeta: {
          queryParams: { url: "https://example.com" },
          outputExample: getSampleTrackers(),
        },
        validateInput: () => validateAuditParams({ url: targetUrl }),
        preVerifyFn: () => assertSafePublicUrl(targetUrl),
        runner: () => runLiveTrackerInventory(targetUrl),
      });
    }

    if (pathname === "/api/consent/fix-snippet" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
      const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
      const targetUrl = parsedUrl.searchParams.get("url") || body.url || "";
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.fixAtomic,
        description: "Generate tailored Google Consent Mode v2 & deferred pixel gate patch ($0.005 Base USDC)",
        bazaarMeta: {
          queryParams: { url: "https://example.com" },
          outputExample: getSampleFixSnippet(),
        },
        validateInput: () => validateAuditParams({ url: targetUrl }),
        preVerifyFn: () => assertSafePublicUrl(targetUrl),
        runner: () => runLiveFixGenerator(targetUrl),
      });
    }

    if (pathname === "/mcp") {
      if (req.method === "GET" || req.method === "HEAD") {
        return sendJson(req, res, 200, {
          name: SERVICE_ID,
          version: SERVICE_VERSION,
          transport: "streamable-http",
          tools: MCP_TOOLS,
        });
      }
      if (req.method === "POST") {
        const rpc = await readJsonBody(req);
        if (Array.isArray(rpc)) {
          const replies = [];
          for (const item of rpc) {
            const r = await handleMcpRequest(item, { baseUrl, headers: req.headers });
            if (r !== null) replies.push(r);
          }
          return sendJson(req, res, 200, replies);
        }
        const reply = await handleMcpRequest(rpc, { baseUrl, headers: req.headers });
        if (reply === null) {
          res.writeHead(202, corsHeaders());
          res.end();
          return;
        }
        return sendJson(req, res, 200, reply);
      }
    }

    return sendJson(req, res, 404, { error: "Not found", path: pathname });
  } catch (err) {
    return sendJson(req, res, 500, { error: err?.message || "Internal server error" });
  }
}
