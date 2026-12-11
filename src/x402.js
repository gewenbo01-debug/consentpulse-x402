/**
 * x402 Payment Required (v2 + v1) verification and settlement via PayAI Facilitator on Base Mainnet.
 */

import { BASE_USDC_ADDRESS, FACILITATOR_URL, PAYMENT_PORTAL, PAY_TO_ADDRESS } from "./config.js";
import { getSampleAudit } from "./consentEngine.js";

export function buildPaymentRequirements({ amountAtomic, resourceUrl, description }) {
  return {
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
  };
}

export function buildPaymentRequiredBody({
  amountAtomic,
  resourceUrl,
  description,
  bazaarMeta = null,
}) {
  const requirements = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const priceUsd = (Number(amountAtomic) / 1e6).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  const queryParams = bazaarMeta?.queryParams || {
    url: "https://example.com",
  };
  const outputExample = bazaarMeta?.outputExample || getSampleAudit();

  return {
    x402Version: 2,
    error: "Payment Required",
    message: `This endpoint requires $${priceUsd} USDC on Base (eip155:8453) via x402.`,
    resource: {
      url: resourceUrl,
      description,
      mimeType: "application/json",
    },
    accepts: [requirements],
    extensions: {
      bazaar: {
        name: "ConsentPulse x402",
        discoverable: true,
        category: "compliance",
        tags: ["gdpr", "consent-mode-v2", "cookies", "tracking-pixels", "privacy", "x402"],
        info: {
          input: {
            type: "http",
            method: "GET",
            queryParams,
            headers: {
              "PAYMENT-SIGNATURE": "x402 EIP-3009 USDC payment signature (Base mainnet)",
            },
          },
          output: {
            type: "json",
            example: outputExample,
          },
        },
        schema: {
          $schema: "https://json-schema.org/draft/2020-12/schema",
          type: "object",
          properties: {
            input: {
              type: "object",
              properties: {
                method: { type: "string", const: "GET" },
                queryParams: bazaarMeta?.querySchema || {
                  type: "object",
                  properties: {
                    url: { type: "string", description: "Public http/https website URL to audit" },
                  },
                  required: ["url"],
                },
              },
              required: ["method", "queryParams"],
            },
            output: {
              type: "object",
              properties: {
                type: { type: "string", const: "json" },
                example: { type: "object" },
              },
            },
          },
        },
      },
    },
    human_fallback: {
      payment_portal: PAYMENT_PORTAL,
      ens: "gewenbo.eth",
      wallet: PAY_TO_ADDRESS,
      note: "For the $19 ConsentPulse GDPR & Consent Mode v2 Kit ZIP, verify txHash on-chain or visit psyverse.fun/payment.",
    },
  };
}

export function encodeBase64Json(obj) {
  return Buffer.from(JSON.stringify(obj), "utf8").toString("base64");
}

export function extractPaymentHeader(headers, meta = null) {
  const rawV2 = headers["payment-signature"] || headers["PAYMENT-SIGNATURE"];
  const rawV1 = headers["x-payment"] || headers["X-PAYMENT"];
  const metaPay = meta?.["x402/payment"];
  const raw = rawV2 || rawV1 || (typeof metaPay === "string" ? metaPay : null);
  if (!raw || typeof raw !== "string") return null;

  const trimmed = raw.trim();
  const parsed = trimmed.startsWith("{")
    ? JSON.parse(trimmed)
    : JSON.parse(Buffer.from(trimmed, "base64").toString("utf8"));

  return parsed;
}

function normalizeAccepted(paymentPayload, requirements) {
  if (paymentPayload?.accepted && typeof paymentPayload.accepted === "object") {
    return {
      ...requirements,
      ...paymentPayload.accepted,
      payTo: PAY_TO_ADDRESS,
      asset: BASE_USDC_ADDRESS,
      network: "eip155:8453",
      amount: String(requirements.amount),
    };
  }
  return requirements;
}

export async function verifyAndSettleX402(
  { paymentPayload, amountAtomic, resourceUrl, description, preVerifyFn = null },
  { fetchFn = fetch } = {}
) {
  if (preVerifyFn) {
    await preVerifyFn();
  }

  const requirements = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const accepted = normalizeAccepted(paymentPayload, requirements);
  const body = {
    x402Version: Number(paymentPayload?.x402Version || 2),
    paymentPayload,
    paymentRequirements: accepted,
  };

  const verifyResp = await fetchFn(`${FACILITATOR_URL}/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const verifyData = await verifyResp.json().catch(() => ({}));
  if (!verifyResp.ok || !verifyData?.isValid) {
    return {
      ok: false,
      reason: verifyData?.invalidReason || verifyData?.error || `Facilitator verify HTTP ${verifyResp.status}`,
    };
  }

  const settleResp = await fetchFn(`${FACILITATOR_URL}/settle`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const settleData = await settleResp.json().catch(() => ({}));
  if (!settleResp.ok || settleData?.success === false) {
    return {
      ok: false,
      reason: settleData?.errorReason || settleData?.error || `Facilitator settle HTTP ${settleResp.status}`,
    };
  }

  return {
    ok: true,
    payer: verifyData.payer || settleData.payer || null,
    settlement: settleData,
  };
}
