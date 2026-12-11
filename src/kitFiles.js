/**
 * ConsentPulse x402 Digital Product Kit Files ($19 Pro Kit + Free Sample Kit).
 */

export function buildSampleKitFiles() {
  return [
    {
      name: "consent-mode-v2-head.html",
      content: `<!-- Drop BEFORE GTM / GA4 / Meta Pixel in <head> -->
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){ dataLayer.push(arguments); }
  gtag('consent', 'default', {
    ad_storage: 'denied',
    analytics_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    wait_for_update: 500
  });
</script>
`,
    },
    {
      name: "README.txt",
      content: `ConsentPulse x402 — Sample Kit
Includes the Google Consent Mode v2 default-denied initializer.
Unlock the full 8-file GDPR + Pre-Consent Middleware + Deferred Pixel Gate + CI Scanner Kit ($19) at:
https://consent.psyverse.fun
`,
    },
  ];
}

export function buildConsentKitFiles() {
  return [
    {
      name: "README.md",
      content: `# ConsentPulse GDPR & Consent Mode v2 Hardening Kit (v1.0)

Zero-dependency drop-in toolkit to pass pre-consent tracking audits, enforce Google Consent Mode v2, strip leaked Set-Cookie headers, and gate Meta/TikTok/GA4 pixels until explicit opt-in.

## Included Modules (8 Files)
1. \`consent-gate.js\` — 4KB zero-dependency Consent Mode v2 banner + GPC (\`navigator.globalPrivacyControl\`) + deferred script loader.
2. \`nextjs-cookie-stripper-middleware.ts\` — Next.js Edge middleware blocking non-essential \`_ga\`/\`_fbp\`/\`_ttp\` cookies before consent.
3. \`deferred-pixels.js\` — Explicit opt-in loader for GA4, GTM, Meta Pixel, TikTok Pixel, and Clarity.
4. \`ccpa-optout-handler.js\` — \`__uspapi\` (IAB US Privacy) + Your Privacy Choices modal trigger.
5. \`ci-preconsent-check.mjs\` — Zero-dep Node 20 CI gate failing builds if unconsented tracking cookies or missing \`ad_user_data\` appear.
6. \`privacy-cookie-matrix.json\` — Standard GDPR/CCPA cookie retention & vendor classification schema.
7. \`LICENSE.txt\` — Commercial single-team license.
8. \`README.md\` — Quickstart integration guide.
`,
    },
    {
      name: "consent-gate.js",
      content: `// Zero-dependency Google Consent Mode v2 + Global Privacy Control (GPC) Gate
(function () {
  var STORAGE_KEY = "cp_consent_v2";
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;

  var gpcDenied = Boolean(navigator.globalPrivacyControl);
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); } catch {}

  var initial = saved && !gpcDenied ? saved : {
    ad_storage: "denied",
    analytics_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied"
  };

  gtag("consent", "default", Object.assign({}, initial, { wait_for_update: 500 }));

  window.ConsentPulse = {
    getState: function () { return initial; },
    acceptAll: function () {
      var next = { ad_storage: "granted", analytics_storage: "granted", ad_user_data: "granted", ad_personalization: "granted" };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      gtag("consent", "update", next);
      window.dispatchEvent(new CustomEvent("consentpulse:update", { detail: next }));
      return next;
    },
    rejectAll: function () {
      var next = { ad_storage: "denied", analytics_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      gtag("consent", "update", next);
      window.dispatchEvent(new CustomEvent("consentpulse:update", { detail: next }));
      return next;
    }
  };
})();
`,
    },
    {
      name: "nextjs-cookie-stripper-middleware.ts",
      content: `import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const TRACKING_PREFIXES = ["_ga", "_gid", "_gat", "_gcl_", "_fbp", "_fbc", "_ttp", "_clck", "_hj", "ph_"];

export function middleware(req: NextRequest) {
  const res = NextResponse.next();
  const consentCookie = req.cookies.get("cp_consent")?.value;
  if (consentCookie === "granted") return res;

  // Prevent non-essential tracking cookies from being stored before opt-in
  for (const cookie of req.cookies.getAll()) {
    const name = cookie.name.toLowerCase();
    if (TRACKING_PREFIXES.some((p) => name.startsWith(p))) {
      res.cookies.delete(cookie.name);
    }
  }
  res.headers.set("X-Consent-Gate", "pre-consent-enforced");
  return res;
}
`,
    },
    {
      name: "deferred-pixels.js",
      content: `// Load Meta Pixel, TikTok Pixel, and Clarity ONLY after ConsentPulse grants consent
export function attachDeferredPixels({ metaPixelId, tiktokPixelId, clarityId } = {}) {
  let loaded = false;
  function loadAll(state) {
    if (loaded || !state || state.ad_storage !== "granted") return;
    loaded = true;
    if (metaPixelId && !window.fbq) {
      const s = document.createElement("script");
      s.async = true;
      s.src = "https://connect.facebook.net/en_US/fbevents.js";
      document.head.appendChild(s);
    }
    if (tiktokPixelId && !window.ttq) {
      const s = document.createElement("script");
      s.async = true;
      s.src = "https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=" + encodeURIComponent(tiktokPixelId) + "&lib=ttq";
      document.head.appendChild(s);
    }
    if (clarityId && !window.clarity) {
      const s = document.createElement("script");
      s.async = true;
      s.src = "https://www.clarity.ms/tag/" + encodeURIComponent(clarityId);
      document.head.appendChild(s);
    }
  }

  window.addEventListener("consentpulse:update", (e) => loadAll(e.detail));
  if (window.ConsentPulse) loadAll(window.ConsentPulse.getState());
}
`,
    },
    {
      name: "ccpa-optout-handler.js",
      content: `// Minimal IAB __uspapi shim for CCPA / CPRA Do-Not-Sell compliance
(function () {
  var optedOut = Boolean(navigator.globalPrivacyControl);
  window.__uspapi = function (cmd, version, cb) {
    if (cmd === "getUSPData" && typeof cb === "function") {
      cb({ version: 1, uspString: optedOut ? "1YYN" : "1YNN" }, true);
    }
  };
  window.setCcpaOptOut = function (flag) { optedOut = Boolean(flag); };
})();
`,
    },
    {
      name: "ci-preconsent-check.mjs",
      content: `#!/usr/bin/env node
// Fail CI if target URL sets tracking cookies or runs GTM/GA4 without Consent Mode v2 default-denied
const target = process.argv[2] || "https://example.com";
const res = await fetch(target);
const html = await res.text();
const cookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
const leaks = cookies.filter((c) => /^(_ga|_fbp|_ttp|_clck|_hj)/i.test(c));
const hasV2 = /ad_user_data['"]?\s*:\s*['"]denied['"]/i.test(html) && /ad_personalization['"]?\s*:\s*['"]denied['"]/i.test(html);
if (leaks.length > 0 || (/googletagmanager\\.com/i.test(html) && !hasV2)) {
  console.error("FAIL:", { target, leakedCookies: leaks.length, consentModeV2Ready: hasV2 });
  process.exit(1);
}
console.log("PASS:", { target, leakedCookies: 0, consentModeV2Ready: hasV2 });
`,
    },
    {
      name: "privacy-cookie-matrix.json",
      content: JSON.stringify(
        {
          schema: "consentpulse/cookie-matrix/v1",
          categories: {
            essential: ["cp_consent_v2", "__Host-session", "csrf_token"],
            analytics: ["_ga", "_gid", "ph_*"],
            advertising: ["_fbp", "_fbc", "_gcl_au", "_ttp"],
          },
          requiredConsentModeV2Signals: ["ad_storage", "analytics_storage", "ad_user_data", "ad_personalization"],
        },
        null,
        2
      ),
    },
    {
      name: "LICENSE.txt",
      content: `ConsentPulse Commercial Kit License
Copyright (c) 2026 Gewenbo (gewenbo.eth) — https://consent.psyverse.fun
Permitted for unlimited internal projects and client websites built by the purchasing team.
Redistribution as a standalone competing template pack is prohibited.
`,
    },
  ];
}
