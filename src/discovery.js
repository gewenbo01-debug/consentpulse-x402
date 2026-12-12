/**
 * Discovery descriptors for ConsentPulse x402: /.well-known/x402.json, /openapi.json, /llms.txt
 */

import {
  BASE_USDC_ADDRESS,
  CANONICAL_URL,
  GITHUB_REPO_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { getSampleAudit, getSampleFixSnippet, getSampleTrackers } from "./consentEngine.js";

function buildAccept(amountAtomic, description, resourceUrl) {
  return [
    {
      scheme: "exact",
      network: "eip155:8453",
      amount: String(amountAtomic),
      asset: BASE_USDC_ADDRESS,
      payTo: PAY_TO_ADDRESS,
      maxTimeoutSeconds: 120,
      extra: {
        name: "USD Coin",
        version: "2",
        resource: resourceUrl,
        description,
      },
    },
  ];
}

export function buildX402Catalog(baseUrl = CANONICAL_URL) {
  const endpoints = [
    {
      method: "GET",
      url: `${baseUrl}/api/consent/audit`,
      pricing: "$0.004 USDC (Base)",
      description: "Full website tracking, Set-Cookie pre-consent leak, CMP & Consent Mode v2 audit with ranked fixes",
      accepts: buildAccept(
        PRICING.auditAtomic,
        "Website tracking, pre-consent cookie leak & Consent Mode v2 audit ($0.004 Base USDC)",
        `${baseUrl}/api/consent/audit`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/consent/trackers`,
      pricing: "$0.003 USDC (Base)",
      description: "Fast 22+ analytics/ad pixel & third-party script domain extractor with CMP detection",
      accepts: buildAccept(
        PRICING.trackersAtomic,
        "Extract website analytics, ad pixels, CMPs & third-party script domains ($0.003 Base USDC)",
        `${baseUrl}/api/consent/trackers`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/consent/fix-snippet`,
      pricing: "$0.005 USDC (Base)",
      description: "Tailored Google Consent Mode v2 + deferred Meta/TikTok gate JS patch for detected tag IDs",
      accepts: buildAccept(
        PRICING.fixAtomic,
        "Generate tailored Google Consent Mode v2 & deferred pixel gate patch ($0.005 Base USDC)",
        `${baseUrl}/api/consent/fix-snippet`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/sample/audit`,
      pricing: "FREE",
      description: "Deterministic pre-consent tracking & GDPR audit sample",
    },
    {
      method: "GET",
      url: `${baseUrl}/api/sample/trackers`,
      pricing: "FREE",
      description: "Deterministic tracking pixel & third-party script inventory sample",
    },
    {
      method: "GET",
      url: `${baseUrl}/api/sample/fix-snippet`,
      pricing: "FREE",
      description: "Deterministic Google Consent Mode v2 patch generator sample",
    },
  ];

  return {
    version: "x402/2",
    x402Version: 2,
    service: `${SERVICE_NAME} — Website Tracking Pixel, Pre-Consent Cookie Leak & Consent Mode v2 Auditor`,
    payTo: PAY_TO_ADDRESS,
    network: "eip155:8453",
    sampleUrl: `${baseUrl}/api/sample/audit`,
    resources: [
      `${baseUrl}/api/consent/audit`,
      `${baseUrl}/api/consent/trackers`,
      `${baseUrl}/api/consent/fix-snippet`,
    ],
    accepts: endpoints[0].accepts,
    provider: {
      name: SERVICE_NAME,
      description:
        "Zero-API-key website tracking pixel inventory, HTTP Set-Cookie pre-consent leak checker, CMP & Google Consent Mode v2 validator, and tailored JS patch generator via Base USDC (x402) or MCP.",
      ens: "gewenbo.eth",
      wallet: PAY_TO_ADDRESS,
      url: baseUrl,
      github: GITHUB_REPO_URL,
      paymentPortal: PAYMENT_PORTAL,
      bundleHub: HUB_URL,
    },
    mcp: {
      transport: "streamable-http",
      url: `${baseUrl}/mcp`,
      tools: [
        "audit_consent_compliance",
        "extract_tracking_pixels",
        "generate_consent_fix_snippet",
        "audit_consent_compliance_paid",
        "extract_tracking_pixels_paid",
        "generate_consent_fix_snippet_paid",
      ],
    },
    endpoints,
  };
}

export function buildOpenApiSpec(baseUrl = CANONICAL_URL) {
  return {
    openapi: "3.1.0",
    info: {
      title: `${SERVICE_NAME} API`,
      version: SERVICE_VERSION,
      description:
        "Zero-API-key website tracking pixel inventory, pre-consent cookie leak detection, CMP & Google Consent Mode v2 validation via Base USDC x402 or MCP.",
      "x-guidance":
        "Use FREE /api/sample/audit, /api/sample/trackers, /api/sample/fix-snippet for instant previews. Use PAID /api/consent/audit ($0.004), /api/consent/trackers ($0.003), or /api/consent/fix-snippet ($0.005) via Base USDC x402.",
      contact: { name: "Gewenbo", url: PAYMENT_PORTAL },
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": {
        get: {
          operationId: "healthCheck",
          summary: "Service health & payment config",
          security: [],
          responses: { "200": { description: "Healthy service status" } },
        },
      },
      "/api/sample/audit": {
        get: {
          operationId: "sampleConsentAudit",
          summary: "Free deterministic pre-consent tracking & GDPR audit sample",
          security: [],
          responses: { "200": { description: "Sample audit JSON", content: { "application/json": { example: getSampleAudit() } } } },
        },
      },
      "/api/sample/trackers": {
        get: {
          operationId: "sampleTrackers",
          summary: "Free deterministic tracking pixel inventory sample",
          security: [],
          responses: { "200": { description: "Sample trackers JSON", content: { "application/json": { example: getSampleTrackers() } } } },
        },
      },
      "/api/sample/fix-snippet": {
        get: {
          operationId: "sampleFixSnippet",
          summary: "Free deterministic Consent Mode v2 fix snippet sample",
          security: [],
          responses: { "200": { description: "Sample fix snippet JSON", content: { "application/json": { example: getSampleFixSnippet() } } } },
        },
      },
      "/api/consent/audit": {
        get: {
          operationId: "auditConsentCompliance",
          summary: "Full website tracking, Set-Cookie pre-consent leak & Consent Mode v2 audit ($0.004 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.004", currency: "USD" },
          },
          parameters: [
            { name: "url", in: "query", required: true, schema: { type: "string", format: "uri" } },
          ],
          responses: {
            "200": { description: "Full compliance audit JSON with ranked fixes" },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/consent/trackers": {
        get: {
          operationId: "extractTrackingPixels",
          summary: "22+ analytics/ad pixel & third-party script domain inventory ($0.003 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.003", currency: "USD" },
          },
          parameters: [
            { name: "url", in: "query", required: true, schema: { type: "string", format: "uri" } },
          ],
          responses: {
            "200": { description: "Tracker & CMP inventory JSON" },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/consent/fix-snippet": {
        get: {
          operationId: "generateConsentFixSnippet",
          summary: "Tailored Google Consent Mode v2 & deferred pixel gate JS patch ($0.005 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          parameters: [
            { name: "url", in: "query", required: true, schema: { type: "string", format: "uri" } },
          ],
          responses: {
            "200": { description: "Tailored Consent Mode v2 patch JSON" },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
    },
  };
}

export function buildLlmsTxt(baseUrl = CANONICAL_URL) {
  return `# ${SERVICE_NAME}
> Zero-API-key website tracking pixel inventory, pre-consent Set-Cookie leak detection, CMP & Google Consent Mode v2 auditor with tailored fix snippets.

## Endpoints
- Live Web Scanner: ${baseUrl}/
- Shareable SSR Report: ${baseUrl}/report?url=https://example.com
- Dynamic README Badge: ${baseUrl}/badge.svg?url=https://example.com
- Free Samples:
  - GET ${baseUrl}/api/sample/audit
  - GET ${baseUrl}/api/sample/trackers
  - GET ${baseUrl}/api/sample/fix-snippet
- Paid x402 Endpoints (Base Mainnet USDC eip155:8453 -> ${PAY_TO_ADDRESS}):
  - GET ${baseUrl}/api/consent/audit?url=https://example.com ($0.004)
  - GET ${baseUrl}/api/consent/trackers?url=https://example.com ($0.003)
  - GET ${baseUrl}/api/consent/fix-snippet?url=https://example.com ($0.005)
- Remote MCP (Streamable HTTP): ${baseUrl}/mcp
- Discovery: ${baseUrl}/.well-known/x402.json | ${baseUrl}/.well-known/mcp.json | ${baseUrl}/openapi.json

## Pro Kit ($19 One-Time)
- 8-file ConsentPulse GDPR & Consent Mode v2 Hardening Kit ZIP via 5-chain USDC/USDT (/api/verify-tx) or PayPal/WeChat/Alipay (${PAYMENT_PORTAL})
- Included in the $59 Sovereign AI Builder Bundle: ${HUB_URL}
`;
}
