/**
 * Streamable HTTP & stdio MCP Server for ConsentPulse x402.
 */

import { PRICING, SERVICE_ID, SERVICE_NAME, SERVICE_VERSION } from "./config.js";
import {
  runLiveConsentAudit,
  runLiveFixGenerator,
  runLiveTrackerInventory,
  validateAuditParams,
} from "./consentEngine.js";
import { assertSafePublicUrl } from "./ssrf.js";
import { buildPaymentRequiredBody, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

const TOOL_LIST = [
  {
    name: "audit_consent_compliance",
    description:
      "Audit any public website for pre-consent Set-Cookie leaks, 22+ analytics/ad pixels, CMP banners, Google Consent Mode v2 readiness, CCPA opt-out links, and ranked fixes.",
    annotations: {
      title: "Website Tracking & Consent Auditor",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["url"],
      properties: {
        url: { type: "string", format: "uri", description: "Public http/https website URL to audit" },
      },
    },
  },
  {
    name: "extract_tracking_pixels",
    description:
      "Extract all analytics, ad pixels (GA4, GTM, Meta, TikTok, LinkedIn, Clarity, Hotjar, PostHog, HubSpot), CMP banners, and third-party script domains from a live URL.",
    annotations: {
      title: "Tracking Pixel & Third-Party Domain Extractor",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["url"],
      properties: {
        url: { type: "string", format: "uri", description: "Public http/https website URL to inspect" },
      },
    },
  },
  {
    name: "generate_consent_fix_snippet",
    description:
      "Scan a target URL and generate a tailored Google Consent Mode v2 default-denied + deferred Meta/TikTok pixel gate JavaScript snippet using detected tag IDs.",
    annotations: {
      title: "Tailored Consent Mode v2 Patch Generator",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["url"],
      properties: {
        url: { type: "string", format: "uri", description: "Public http/https website URL to generate patch for" },
      },
    },
  },
  {
    name: "audit_consent_compliance_paid",
    description:
      "Paid x402 endpoint ($0.004 Base USDC): full website tracking, pre-consent cookie leak & Consent Mode v2 audit with SHA-256 auditReceipt.",
    annotations: {
      title: "Paid Consent & Cookie Leak Audit (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["url"],
      properties: {
        url: { type: "string", format: "uri", description: "Public http/https website URL to audit" },
      },
    },
  },
  {
    name: "extract_tracking_pixels_paid",
    description:
      "Paid x402 endpoint ($0.003 Base USDC): 22+ analytics/ad pixel & third-party script domain inventory.",
    annotations: {
      title: "Paid Tracking Pixel Inventory (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["url"],
      properties: {
        url: { type: "string", format: "uri", description: "Public http/https website URL to inspect" },
      },
    },
  },
  {
    name: "generate_consent_fix_snippet_paid",
    description:
      "Paid x402 endpoint ($0.005 Base USDC): tailored Google Consent Mode v2 & deferred pixel gate patch.",
    annotations: {
      title: "Paid Consent Mode v2 Patch Generator (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["url"],
      properties: {
        url: { type: "string", format: "uri", description: "Public http/https website URL to patch" },
      },
    },
  },
];

export const MCP_TOOLS = TOOL_LIST;

function jsonRpcOk(id, result) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function jsonRpcErr(id, code, message, data = undefined) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message, ...(data ? { data } : {}) } };
}

function toolResult(data) {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    structuredContent: data,
  };
}

async function handlePaidMcpTool({ toolName, args, baseUrl, headers, params, amountAtomic, path, description, runner }) {
  const resourceUrl = `${baseUrl}${path}`;
  const err = validateAuditParams(args || {});
  if (err) {
    return { isError: true, content: [{ type: "text", text: err }] };
  }

  let paymentPayload;
  try {
    paymentPayload = extractPaymentHeader(headers || {}, params?._meta || null);
  } catch (e) {
    return { isError: true, content: [{ type: "text", text: `Invalid x402 payment header: ${e.message}` }] };
  }

  if (!paymentPayload) {
    const reqBody = buildPaymentRequiredBody({ amountAtomic, resourceUrl, description });
    return {
      isError: true,
      content: [{ type: "text", text: `Payment Required (${toolName}): ${JSON.stringify(reqBody)}` }],
      _meta: { "x402/paymentRequired": reqBody },
    };
  }

  const settled = await verifyAndSettleX402({
    paymentPayload,
    amountAtomic,
    resourceUrl,
    description,
    preVerifyFn: () => assertSafePublicUrl(args.url),
  });
  if (!settled.ok) {
    return { isError: true, content: [{ type: "text", text: `x402 settlement failed: ${settled.reason}` }] };
  }

  const out = await runner(args.url);
  return toolResult({ ...out, x402_settlement: settled.settlement });
}

export async function handleMcpRequest(rpc, { baseUrl = "https://consent.psyverse.fun", headers = {} } = {}) {
  const { id, method, params } = rpc || {};

  if (method === "initialize") {
    return jsonRpcOk(id, {
      protocolVersion: params?.protocolVersion || "2024-11-05",
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: SERVICE_ID, title: SERVICE_NAME, version: SERVICE_VERSION },
    });
  }

  if (method === "notifications/initialized" || method === "ping") {
    return id === undefined ? null : jsonRpcOk(id, {});
  }

  if (method === "tools/list") {
    return jsonRpcOk(id, { tools: TOOL_LIST });
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    const args = params?.arguments || {};

    try {
      if (toolName === "audit_consent_compliance") {
        const err = validateAuditParams(args);
        if (err) return jsonRpcOk(id, { isError: true, content: [{ type: "text", text: err }] });
        return jsonRpcOk(id, toolResult(await runLiveConsentAudit(args.url)));
      }

      if (toolName === "extract_tracking_pixels") {
        const err = validateAuditParams(args);
        if (err) return jsonRpcOk(id, { isError: true, content: [{ type: "text", text: err }] });
        return jsonRpcOk(id, toolResult(await runLiveTrackerInventory(args.url)));
      }

      if (toolName === "generate_consent_fix_snippet") {
        const err = validateAuditParams(args);
        if (err) return jsonRpcOk(id, { isError: true, content: [{ type: "text", text: err }] });
        return jsonRpcOk(id, toolResult(await runLiveFixGenerator(args.url)));
      }

      if (toolName === "audit_consent_compliance_paid") {
        const res = await handlePaidMcpTool({
          toolName,
          args,
          baseUrl,
          headers,
          params,
          amountAtomic: PRICING.auditAtomic,
          path: "/api/consent/audit",
          description: "Website tracking, pre-consent cookie leak & Consent Mode v2 audit ($0.004 Base USDC)",
          runner: (u) => runLiveConsentAudit(u),
        });
        return jsonRpcOk(id, res);
      }

      if (toolName === "extract_tracking_pixels_paid") {
        const res = await handlePaidMcpTool({
          toolName,
          args,
          baseUrl,
          headers,
          params,
          amountAtomic: PRICING.trackersAtomic,
          path: "/api/consent/trackers",
          description: "Extract website analytics, ad pixels, CMPs & third-party script domains ($0.003 Base USDC)",
          runner: (u) => runLiveTrackerInventory(u),
        });
        return jsonRpcOk(id, res);
      }

      if (toolName === "generate_consent_fix_snippet_paid") {
        const res = await handlePaidMcpTool({
          toolName,
          args,
          baseUrl,
          headers,
          params,
          amountAtomic: PRICING.fixAtomic,
          path: "/api/consent/fix-snippet",
          description: "Generate tailored Google Consent Mode v2 & deferred pixel gate patch ($0.005 Base USDC)",
          runner: (u) => runLiveFixGenerator(u),
        });
        return jsonRpcOk(id, res);
      }

      return jsonRpcErr(id, -32601, `Unknown tool: ${toolName}`);
    } catch (e) {
      return jsonRpcOk(id, { isError: true, content: [{ type: "text", text: e?.message || "Tool error" }] });
    }
  }

  return jsonRpcErr(id, -32601, `Method not found: ${method}`);
}
