import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PAY_TO_ADDRESS, PRICING } from "../src/config.js";
import {
  auditHtmlSnapshot,
  getSampleAudit,
  getSampleFixSnippet,
  getSampleTrackers,
} from "../src/consentEngine.js";
import { routeRequest } from "../src/router.js";
import { assertSafePublicUrl, isPrivateIp } from "../src/ssrf.js";
import { buildSampleZipBuffer, buildZipBuffer, issueKitToken, verifyKitToken, verifyOnChainStablecoinOrder } from "../src/txVerifier.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");

// 1. SSRF tests
assert.equal(isPrivateIp("127.0.0.1"), true);
assert.equal(isPrivateIp("169.254.169.254"), true);
assert.equal(isPrivateIp("::1"), true);
assert.equal(isPrivateIp("8.8.8.8"), false);
await assert.rejects(() => assertSafePublicUrl("http://127.0.0.1:8080/admin", { resolveDns: false }));
await assert.rejects(() => assertSafePublicUrl("http://metadata.google.internal/", { resolveDns: false }));

// 2. Deterministic tracking + pre-consent + Consent Mode v2 tests
const sample = getSampleAudit();
assert.ok(sample.complianceScore < 60, "Sample leaky site should fail");
assert.equal(sample.summary.preConsentCookieLeaks, 2);
assert.equal(sample.summary.consentModeV2Ready, false);
assert.ok(sample.tailoredFixSnippet.includes("G-94SAMPLE88"));
assert.ok(sample.tailoredFixSnippet.includes("987654321098765"));

const cleanHtml = `<!DOCTYPE html><html><head>
<script>
  gtag('consent', 'default', {
    ad_storage: 'denied',
    analytics_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    wait_for_update: 500
  });
</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-CLEAN12345"></script>
<script src="https://cdn.cookieyes.com/client_data/abc/script.js"></script>
</head><body><a href="/privacy">Privacy</a><a href="/cookies">Cookies</a><a href="/opt-out">Do Not Sell</a></body></html>`;
const cleanAudit = auditHtmlSnapshot({ url: "https://clean.example", html: cleanHtml, setCookies: [] });
assert.equal(cleanAudit.complianceScore, 100);
assert.equal(cleanAudit.grade, "A");
assert.equal(cleanAudit.summary.consentModeV2Ready, true);

assert.ok(getSampleTrackers().totalTrackersDetected >= 3);
assert.ok(getSampleFixSnippet().tailoredFixSnippet.includes("ad_personalization"));

// 3. ZIP & Token & 5-chain txVerifier tests
const proZip = buildZipBuffer();
const sampleZip = buildSampleZipBuffer();
assert.equal(proZip.subarray(0, 4).toString("hex"), "504b0304");
assert.equal(sampleZip.subarray(0, 4).toString("hex"), "504b0304");

const token = issueKitToken({ payer: "0x1111111111111111111111111111111111111111", chain: "base", txHash: "0x" + "a".repeat(64), amountUsd: 19 });
assert.equal(verifyKitToken(token).valid, true);

const arbVerify = await verifyOnChainStablecoinOrder(
  { chain: "arbitrum", txHash: "0x" + "b".repeat(64) },
  {
    fetchReceipt: async () => ({
      status: "0x1",
      logs: [
        {
          address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
          topics: [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x" + "0".repeat(24) + "2222222222222222222222222222222222222222",
            "0x" + "0".repeat(24) + PAY_TO_ADDRESS.slice(2).toLowerCase(),
          ],
          data: "0x" + (19_000_000n).toString(16).padStart(64, "0"),
        },
      ],
    }),
  }
);
assert.equal(arbVerify.ok, true);
assert.equal(arbVerify.token, "USDT");

// 4. Live HTTP router tests (402-first, HEAD, MCP, guides, discovery)
const server = http.createServer((req, res) => routeRequest(req, res));
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;

try {
  for (const p of ["/", "/sitemap.xml", "/robots.txt", "/llms.txt", "/openapi.json", "/.well-known/x402.json", "/.well-known/mcp.json", "/api/health", "/api/sample/audit", "/api/sample/trackers", "/api/sample/fix-snippet", "/api/kit-manifest", "/api/sample-kit", "/report", "/badge.svg", "/guides/pre-consent-tracking-cookie-audit"]) {
    const getResp = await fetch(`${base}${p}`);
    assert.equal(getResp.status, 200, `GET ${p} must be 200`);
    const headResp = await fetch(`${base}${p}`, { method: "HEAD" });
    assert.equal(headResp.status, 200, `HEAD ${p} must be 200`);
  }

  for (const paidPath of ["/api/consent/audit", "/api/consent/trackers", "/api/consent/fix-snippet"]) {
    const r = await fetch(`${base}${paidPath}`);
    assert.equal(r.status, 402, `${paidPath} without params must return 402-first`);
    assert.ok(r.headers.get("payment-required"), `${paidPath} must include PAYMENT-REQUIRED header`);
    const body = await r.json();
    assert.equal(body.accepts[0].payTo, PAY_TO_ADDRESS);
  }

  const mcpResp = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
  });
  assert.equal(mcpResp.status, 200);
  const mcpData = await mcpResp.json();
  assert.equal(mcpData.result.tools.length, 6);
  assert.ok(mcpData.result.tools.every((t) => t.annotations?.readOnlyHint === true));
} finally {
  server.close();
}

// 5. stdio MCP CLI test
await new Promise((resolve, reject) => {
  const child = spawn("node", [path.join(PROJECT_ROOT, "bin/cli.mjs"), "--stdio"], { stdio: ["pipe", "pipe", "pipe"] });
  let out = "";
  child.stdout.on("data", (d) => {
    out += d.toString();
    if (out.includes("consentpulse-x402")) {
      child.kill();
      resolve();
    }
  });
  child.on("error", reject);
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }) + "\n");
});

console.log("All ConsentPulse x402 tests passed! Pricing atomic:", PRICING.auditAtomic);
