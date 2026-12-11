/**
 * ConsentPulse x402 Deterministic Engine:
 * Live SSRF-safe website tracking pixel inventory, pre-consent Set-Cookie leak detection,
 * CMP & Google Consent Mode v2 validation, and tailored remediation patch generation.
 */

import crypto from "node:crypto";
import { assertSafePublicUrl } from "./ssrf.js";

const TRACKER_SIGNATURES = [
  {
    id: "ga4",
    name: "Google Analytics 4 (GA4)",
    category: "analytics",
    requiresConsent: true,
    patterns: [/googletagmanager\.com\/gtag\/js\?[^"'<>]*id=G-/i, /['"]G-[A-Z0-9]{6,14}['"]/],
    idRegex: /['"]?(G-[A-Z0-9]{6,14})['"]?/gi,
  },
  {
    id: "gtm",
    name: "Google Tag Manager",
    category: "tag_manager",
    requiresConsent: true,
    patterns: [/googletagmanager\.com\/gtm\.js\?[^"'<>]*id=GTM-/i, /googletagmanager\.com\/ns\.html\?[^"'<>]*id=GTM-/i, /['"]GTM-[A-Z0-9]{5,10}['"]/],
    idRegex: /['"]?(GTM-[A-Z0-9]{5,10})['"]?/gi,
  },
  {
    id: "google_ads",
    name: "Google Ads Conversion / Remarketing",
    category: "advertising",
    requiresConsent: true,
    patterns: [/googleadservices\.com\/pagead/i, /['"]AW-[0-9]{7,12}['"]/],
    idRegex: /['"]?(AW-[0-9]{7,12})['"]?/gi,
  },
  {
    id: "meta_pixel",
    name: "Meta / Facebook Pixel",
    category: "advertising",
    requiresConsent: true,
    patterns: [/connect\.facebook\.net\/[^"'<>]*fbevents\.js/i, /\bfbq\s*\(\s*['"]init['"]/i],
    idRegex: /fbq\s*\(\s*['"]init['"]\s*,\s*['"]([0-9]{10,20})['"]/gi,
  },
  {
    id: "tiktok_pixel",
    name: "TikTok Pixel",
    category: "advertising",
    requiresConsent: true,
    patterns: [/analytics\.tiktok\.com\/i18n\/pixel/i, /\bttq\.load\s*\(/i],
    idRegex: /ttq\.load\s*\(\s*['"]([A-Z0-9]{10,30})['"]/gi,
  },
  {
    id: "linkedin_insight",
    name: "LinkedIn Insight Tag",
    category: "advertising",
    requiresConsent: true,
    patterns: [/snap\.licdn\.com\/li\.lms-analytics/i, /_linkedin_partner_id/i],
    idRegex: /_linkedin_partner_id\s*=\s*['"]?([0-9]{5,12})['"]?/gi,
  },
  {
    id: "twitter_pixel",
    name: "X / Twitter Pixel",
    category: "advertising",
    requiresConsent: true,
    patterns: [/static\.ads-twitter\.com\/uwt\.js/i, /\btwq\s*\(\s*['"](?:config|init)['"]/i],
    idRegex: /twq\s*\(\s*['"](?:config|init)['"]\s*,\s*['"]([a-z0-9]{4,12})['"]/gi,
  },
  {
    id: "clarity",
    name: "Microsoft Clarity",
    category: "session_replay",
    requiresConsent: true,
    patterns: [/clarity\.ms\/tag\//i],
    idRegex: /clarity\.ms\/tag\/([a-z0-9]{6,16})/gi,
  },
  {
    id: "hotjar",
    name: "Hotjar",
    category: "session_replay",
    requiresConsent: true,
    patterns: [/static\.hotjar\.com\/c\/hotjar-/i, /\bhj\s*\(\s*['"]stateChange/i],
    idRegex: /hotjar-([0-9]{5,10})\.js/gi,
  },
  {
    id: "posthog",
    name: "PostHog",
    category: "analytics",
    requiresConsent: true,
    patterns: [/us\.i\.posthog\.com|eu\.i\.posthog\.com|app\.posthog\.com\/static\/array\.js/i, /posthog\.init\s*\(/i],
    idRegex: /posthog\.init\s*\(\s*['"](phc_[A-Za-z0-9_-]{10,})['"]/gi,
  },
  {
    id: "mixpanel",
    name: "Mixpanel",
    category: "analytics",
    requiresConsent: true,
    patterns: [/cdn\.mxpnl\.com\/libs\/mixpanel/i, /mixpanel\.init\s*\(/i],
  },
  {
    id: "segment",
    name: "Segment Analytics.js",
    category: "analytics",
    requiresConsent: true,
    patterns: [/cdn\.segment\.com\/analytics\.js/i, /\banalytics\.load\s*\(/i],
  },
  {
    id: "amplitude",
    name: "Amplitude",
    category: "analytics",
    requiresConsent: true,
    patterns: [/cdn\.amplitude\.com\/libs\/amplitude/i, /amplitude\.init\s*\(/i],
  },
  {
    id: "hubspot",
    name: "HubSpot Tracking",
    category: "crm_marketing",
    requiresConsent: true,
    patterns: [/js\.hs-scripts\.com\/[0-9]+\.js/i, /js\.hs-analytics\.net/i],
    idRegex: /js\.hs-scripts\.com\/([0-9]{5,12})\.js/gi,
  },
  {
    id: "intercom",
    name: "Intercom Messenger",
    category: "chat_support",
    requiresConsent: true,
    patterns: [/widget\.intercom\.io\/widget\//i, /intercomSettings/i],
  },
  {
    id: "crisp",
    name: "Crisp Chat",
    category: "chat_support",
    requiresConsent: true,
    patterns: [/client\.crisp\.chat\/l\.js/i, /CRISP_WEBSITE_ID/i],
  },
  {
    id: "pinterest",
    name: "Pinterest Tag",
    category: "advertising",
    requiresConsent: true,
    patterns: [/s\.pinimg\.com\/ct\/core\.js/i, /\bpintrk\s*\(\s*['"]load['"]/i],
  },
  {
    id: "snapchat",
    name: "Snap Pixel",
    category: "advertising",
    requiresConsent: true,
    patterns: [/sc-static\.net\/scevent\.min\.js/i, /\bsnaptr\s*\(\s*['"]init['"]/i],
  },
  {
    id: "plausible",
    name: "Plausible Analytics (Cookieless)",
    category: "privacy_first_analytics",
    requiresConsent: false,
    patterns: [/plausible\.io\/js\/script/i],
  },
  {
    id: "umami",
    name: "Umami Analytics (Cookieless)",
    category: "privacy_first_analytics",
    requiresConsent: false,
    patterns: [/umami\.is\/script\.js/i, /data-website-id=/i],
  },
  {
    id: "fathom",
    name: "Fathom Analytics (Cookieless)",
    category: "privacy_first_analytics",
    requiresConsent: false,
    patterns: [/cdn\.usefathom\.com\/script\.js/i],
  },
  {
    id: "sentry",
    name: "Sentry Error Telemetry",
    category: "error_monitoring",
    requiresConsent: false,
    patterns: [/browser\.sentry-cdn\.com/i, /ingest\.sentry\.io/i],
  },
];

const CMP_SIGNATURES = [
  { id: "onetrust", name: "OneTrust", pattern: /cdn\.cookielaw\.org|optanon|onetrust/i },
  { id: "cookiebot", name: "Cookiebot", pattern: /consent\.cookiebot\.com|cookiebot\.com\/uc\.js/i },
  { id: "cookieyes", name: "CookieYes", pattern: /cdn-cookieyes\.com|cookieyes/i },
  { id: "complianz", name: "Complianz", pattern: /complianz-gdpr|cmplz-/i },
  { id: "didomi", name: "Didomi", pattern: /sdk\.privacy-center\.org|didomi/i },
  { id: "osano", name: "Osano", pattern: /cmp\.osano\.com/i },
  { id: "termly", name: "Termly", pattern: /app\.termly\.io\/resource-blocker/i },
  { id: "klaro", name: "Klaro!", pattern: /klaro(?:\.min)?\.js|klaroConfig/i },
  { id: "usercentrics", name: "Usercentrics", pattern: /app\.usercentrics\.eu|uc-cmp/i },
  { id: "axeptio", name: "Axeptio", pattern: /static\.axept\.io/i },
  { id: "shopify_privacy", name: "Shopify Customer Privacy", pattern: /shopify\.customerPrivacy|consent-tracking-api/i },
  { id: "iubenda", name: "iubenda", pattern: /cdn\.iubenda\.com\/cs\//i },
];

const NON_ESSENTIAL_COOKIES = [
  { prefix: "_ga", vendor: "Google Analytics" },
  { prefix: "_gid", vendor: "Google Analytics" },
  { prefix: "_gat", vendor: "Google Analytics" },
  { prefix: "_gcl_", vendor: "Google Ads Conversion" },
  { prefix: "_fbp", vendor: "Meta Pixel" },
  { prefix: "_fbc", vendor: "Meta Pixel" },
  { prefix: "_ttp", vendor: "TikTok Pixel" },
  { prefix: "_tt_enable_cookie", vendor: "TikTok Pixel" },
  { prefix: "_clck", vendor: "Microsoft Clarity" },
  { prefix: "_clsk", vendor: "Microsoft Clarity" },
  { prefix: "_hj", vendor: "Hotjar" },
  { prefix: "ph_", vendor: "PostHog" },
  { prefix: "ajs_", vendor: "Segment" },
  { prefix: "mp_", vendor: "Mixpanel" },
  { prefix: "hubspotutk", vendor: "HubSpot" },
  { prefix: "__hs", vendor: "HubSpot" },
  { prefix: "intercom-id", vendor: "Intercom" },
  { prefix: "lidc", vendor: "LinkedIn" },
  { prefix: "bcookie", vendor: "LinkedIn" },
  { prefix: "muc_ads", vendor: "X / Twitter Ads" },
  { prefix: "personalization_id", vendor: "X / Twitter Ads" },
];

export function normalizeTargetUrl(rawUrl) {
  const s = String(rawUrl || "").trim();
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

export function validateAuditParams({ url }) {
  const normalized = normalizeTargetUrl(url);
  if (!normalized) return "Missing required 'url' parameter (e.g. https://example.com)";
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "URL must use http:// or https://";
    }
    return null;
  } catch {
    return "Invalid target URL format";
  }
}

function extractRegexMatches(regex, text) {
  if (!regex) return [];
  const matches = new Set();
  const re = new RegExp(regex.source, regex.flags.includes("g") ? regex.flags : `${regex.flags}g`);
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m[1]) matches.add(m[1]);
    if (matches.size >= 8) break;
  }
  return [...matches];
}

function parseSetCookieLine(raw) {
  const parts = String(raw || "").split(";").map((p) => p.trim());
  const [nameVal = "", ...attrs] = parts;
  const eqIdx = nameVal.indexOf("=");
  const name = eqIdx > 0 ? nameVal.slice(0, eqIdx).trim() : nameVal.trim();
  const attrMap = new Set(attrs.map((a) => a.split("=")[0].trim().toLowerCase()));
  const matchedTracking = NON_ESSENTIAL_COOKIES.find((c) => name.toLowerCase().startsWith(c.prefix));
  return {
    name,
    httpOnly: attrMap.has("httponly"),
    secure: attrMap.has("secure"),
    classification: matchedTracking ? "non_essential_tracking" : "essential_or_unknown",
    vendor: matchedTracking ? matchedTracking.vendor : null,
  };
}

function extractScriptDomains(html, targetHostname) {
  const domains = new Set();
  const re = /<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const src = m[1].trim();
    if (src.startsWith("//") || /^https?:\/\//i.test(src)) {
      try {
        const u = new URL(src.startsWith("//") ? `https:${src}` : src);
        if (u.hostname.toLowerCase() !== targetHostname.toLowerCase()) {
          domains.add(u.hostname.toLowerCase());
        }
      } catch {
        // Ignore malformed script src
      }
    }
  }
  return [...domains].sort();
}

function detectConsentModeV2(html) {
  const defaultIdx = html.search(/gtag\s*\(\s*['"]consent['"]\s*,\s*['"]default['"]/i);
  const updateIdx = html.search(/gtag\s*\(\s*['"]consent['"]\s*,\s*['"]update['"]/i);
  const gtmLoadIdx = html.search(/googletagmanager\.com\/(?:gtm|gtag)\/js/i);
  const hasAdStorage = /['"]?ad_storage['"]?\s*:\s*['"]denied['"]/i.test(html);
  const hasAnalyticsStorage = /['"]?analytics_storage['"]?\s*:\s*['"]denied['"]/i.test(html);
  const hasAdUserData = /['"]?ad_user_data['"]?\s*:\s*['"]denied['"]/i.test(html);
  const hasAdPersonalization = /['"]?ad_personalization['"]?\s*:\s*['"]denied['"]/i.test(html);
  const hasWaitForUpdate = /['"]?wait_for_update['"]?\s*:\s*\d+/i.test(html);

  const presentSignals = [
    hasAdStorage && "ad_storage",
    hasAnalyticsStorage && "analytics_storage",
    hasAdUserData && "ad_user_data",
    hasAdPersonalization && "ad_personalization",
  ].filter(Boolean);

  const initializedBeforeGoogleTags =
    defaultIdx !== -1 && (gtmLoadIdx === -1 || defaultIdx < gtmLoadIdx);

  return {
    hasDefaultCommand: defaultIdx !== -1,
    hasUpdateCommand: updateIdx !== -1,
    initializedBeforeGoogleTags,
    hasWaitForUpdate,
    v2SignalsDenied: presentSignals,
    v2Complete: presentSignals.length === 4 && initializedBeforeGoogleTags,
  };
}

export function buildTailoredFixSnippet({ trackers = [], targetUrl = "https://example.com" }) {
  const ga4Ids = trackers.find((t) => t.id === "ga4")?.ids || [];
  const gtmIds = trackers.find((t) => t.id === "gtm")?.ids || [];
  const metaIds = trackers.find((t) => t.id === "meta_pixel")?.ids || [];
  const tiktokIds = trackers.find((t) => t.id === "tiktok_pixel")?.ids || [];

  const ga4Id = ga4Ids[0] || "G-XXXXXXXXXX";
  const gtmId = gtmIds[0] || "GTM-XXXXXXX";
  const metaId = metaIds[0] || "123456789012345";
  const tiktokId = tiktokIds[0] || "CXXXXXXXXXXXX";

  const lines = [
    `<!-- ConsentPulse x402 Tailored Consent Mode v2 + Pre-Consent Gate for ${targetUrl} -->`,
    `<script>`,
    `  window.dataLayer = window.dataLayer || [];`,
    `  function gtag(){dataLayer.push(arguments);}`,
    `  // 1. MUST run BEFORE GTM / GA4 / Meta / TikTok tags load`,
    `  gtag('consent', 'default', {`,
    `    ad_storage: 'denied',`,
    `    analytics_storage: 'denied',`,
    `    ad_user_data: 'denied',`,
    `    ad_personalization: 'denied',`,
    `    wait_for_update: 500`,
    `  });`,
    `  window.__consentGranted = false;`,
    `  window.grantMarketingConsent = function () {`,
    `    if (window.__consentGranted) return;`,
    `    window.__consentGranted = true;`,
    `    gtag('consent', 'update', {`,
    `      ad_storage: 'granted',`,
    `      analytics_storage: 'granted',`,
    `      ad_user_data: 'granted',`,
    `      ad_personalization: 'granted'`,
    `    });`,
  ];

  if (metaIds.length > 0 || trackers.some((t) => t.id === "meta_pixel")) {
    lines.push(
      `    if (window.fbq) { fbq('consent', 'grant'); } else {`,
      `      // Load Meta Pixel ${metaId} only after opt-in`,
      `      var fb = document.createElement('script'); fb.async = true;`,
      `      fb.src = 'https://connect.facebook.net/en_US/fbevents.js';`,
      `      document.head.appendChild(fb);`,
      `    }`
    );
  }

  if (tiktokIds.length > 0 || trackers.some((t) => t.id === "tiktok_pixel")) {
    lines.push(
      `    if (window.ttq) { window.ttq.grantConsent && window.ttq.grantConsent(); } else {`,
      `      // Defer TikTok Pixel ${tiktokId} until opt-in`,
      `      var tt = document.createElement('script'); tt.async = true;`,
      `      tt.src = 'https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${tiktokId}&lib=ttq';`,
      `      document.head.appendChild(tt);`,
      `    }`
    );
  }

  lines.push(`  };`, `</script>`);

  if (gtmIds.length > 0 || trackers.some((t) => t.id === "gtm")) {
    lines.push(`<!-- Load GTM (${gtmId}) AFTER default-denied consent script above -->`);
  } else if (ga4Ids.length > 0 || trackers.some((t) => t.id === "ga4")) {
    lines.push(`<!-- Load GA4 (${ga4Id}) AFTER default-denied consent script above -->`);
  }

  return lines.join("\n");
}

export function auditHtmlSnapshot({ url, html = "", headers = {}, setCookies = [], finalUrl = null, httpStatus = 200, elapsedMs = 0 }) {
  const normalized = normalizeTargetUrl(url);
  const parsed = new URL(normalized);
  const targetHost = parsed.hostname.toLowerCase();

  const trackers = [];
  for (const sig of TRACKER_SIGNATURES) {
    const matched = sig.patterns.some((p) => p.test(html));
    if (matched) {
      const ids = extractRegexMatches(sig.idRegex, html);
      trackers.push({
        id: sig.id,
        name: sig.name,
        category: sig.category,
        requiresConsent: sig.requiresConsent,
        ids,
      });
    }
  }

  const cmps = CMP_SIGNATURES.filter((c) => c.pattern.test(html)).map((c) => ({ id: c.id, name: c.name }));
  const parsedCookies = setCookies.map(parseSetCookieLine);
  const preConsentLeakedCookies = parsedCookies.filter((c) => c.classification === "non_essential_tracking");
  const thirdPartyScriptDomains = extractScriptDomains(html, targetHost);
  const consentModeV2 = detectConsentModeV2(html);

  const hasTcfApi = /__tcfapi|tcfapi/i.test(html);
  const hasUspApi = /__uspapi|GlobalPrivacyControl|gpc/i.test(html);
  const hasPrivacyLink = /href=["'][^"']*(?:privacy|datenschutz|politique-de-confidentialite)[^"']*["']/i.test(html);
  const hasCookiePolicyLink = /href=["'][^"']*(?:cookie|cookies)[^"']*["']/i.test(html);
  const hasDoNotSellLink = /do\s+not\s+sell|your\s+privacy\s+choices|opt-?out/i.test(html);

  const consentRequiredTrackers = trackers.filter((t) => t.requiresConsent);
  const hasGoogleTags = trackers.some((t) => ["ga4", "gtm", "google_ads"].includes(t.id));
  const hasAdPixels = trackers.some((t) => t.category === "advertising" || t.category === "session_replay");

  const findings = [];
  let score = 100;

  if (preConsentLeakedCookies.length > 0) {
    const penalty = Math.min(35, preConsentLeakedCookies.length * 15);
    score -= penalty;
    findings.push({
      severity: "CRITICAL",
      code: "PRE_CONSENT_SET_COOKIE_LEAK",
      title: `Server sets ${preConsentLeakedCookies.length} non-essential tracking cookie(s) before consent`,
      detail: `Initial HTTP GET returned Set-Cookie for ${preConsentLeakedCookies.map((c) => `${c.name} (${c.vendor})`).join(", ")}.`,
      fix: "Strip _ga/_fbp/_ttp Set-Cookie headers on unconsented requests or wait until consent=granted before writing client cookies.",
    });
  }

  if (consentRequiredTrackers.length > 0 && cmps.length === 0 && !consentModeV2.hasDefaultCommand) {
    score -= 28;
    findings.push({
      severity: "CRITICAL",
      code: "NO_CMP_OR_CONSENT_GATE",
      title: `${consentRequiredTrackers.length} consent-gated tracker(s) loaded with no CMP or Consent Mode gate`,
      detail: `Detected ${consentRequiredTrackers.map((t) => t.name).join(", ")} without OneTrust/Cookiebot/CookieYes or gtag('consent','default') protection.`,
      fix: "Add gtag('consent','default',{ad_storage:'denied',analytics_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'}) above all tag scripts.",
    });
  }

  if (hasGoogleTags && !consentModeV2.v2Complete) {
    score -= consentModeV2.hasDefaultCommand ? 10 : 20;
    findings.push({
      severity: "HIGH",
      code: "INCOMPLETE_GOOGLE_CONSENT_MODE_V2",
      title: consentModeV2.hasDefaultCommand
        ? "Google Consent Mode default is missing required v2 signals or runs after GTM/GA4"
        : "Google tags (GA4/GTM/Ads) detected without Google Consent Mode v2 default-denied",
      detail: `Denied v2 signals initialized before Google tags: ${consentModeV2.v2SignalsDenied.join(", ") || "none"}. Missing ad_user_data/ad_personalization risks EEA Google Ads suspension.`,
      fix: "Declare all 4 signals ('ad_storage','analytics_storage','ad_user_data','ad_personalization':'denied') before the GTM/gtag script tag.",
    });
  }

  if (hasAdPixels && !hasDoNotSellLink && !hasUspApi) {
    score -= 12;
    findings.push({
      severity: "HIGH",
      code: "CCPA_OPT_OUT_MISSING",
      title: "Ad/retargeting pixels active without visible CCPA/CPRA 'Do Not Sell or Share' link",
      detail: "Advertising or session-replay pixels found without 'Your Privacy Choices' / 'Do Not Sell' link or __uspapi signal.",
      fix: "Add a footer 'Your Privacy Choices' link and honor navigator.globalPrivacyControl.",
    });
  }

  if (!hasPrivacyLink) {
    score -= 12;
    findings.push({
      severity: "HIGH",
      code: "MISSING_PRIVACY_POLICY_LINK",
      title: "No Privacy Policy link detected in page HTML",
      detail: "GDPR Art. 13 and Stripe/App Store/Google Ads policies require a visible Privacy Policy link.",
      fix: "Expose an accessible <a href='/privacy'>Privacy Policy</a> link in the site footer.",
    });
  }

  if (consentRequiredTrackers.length > 0 && !hasCookiePolicyLink && cmps.length === 0) {
    score -= 6;
    findings.push({
      severity: "MEDIUM",
      code: "MISSING_COOKIE_DISCLOSURE",
      title: "No Cookie Policy or preference link detected alongside active trackers",
      detail: "Pages loading analytics or marketing cookies should disclose cookie categories and retention.",
      fix: "Publish a /cookies section or preference center link in your footer.",
    });
  }

  score = Math.max(0, Math.min(100, score));
  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";
  const gdprRiskLevel = score >= 85 ? "LOW" : score >= 60 ? "MODERATE" : "HIGH";
  const tailoredFixSnippet = buildTailoredFixSnippet({ trackers, targetUrl: finalUrl || normalized });

  const digestPayload = {
    url: finalUrl || normalized,
    score,
    trackerIds: trackers.map((t) => t.id),
    leakedCookies: preConsentLeakedCookies.map((c) => c.name),
  };
  const auditReceipt = crypto.createHash("sha256").update(JSON.stringify(digestPayload)).digest("hex");

  return {
    service: "consentpulse-x402",
    targetUrl: normalized,
    finalUrl: finalUrl || normalized,
    httpStatus,
    elapsedMs,
    complianceScore: score,
    grade,
    gdprRiskLevel,
    summary: {
      totalTrackersDetected: trackers.length,
      consentGatedTrackers: consentRequiredTrackers.length,
      cookielessTrackers: trackers.filter((t) => !t.requiresConsent).length,
      cmpDetected: cmps.map((c) => c.name),
      preConsentCookieLeaks: preConsentLeakedCookies.length,
      thirdPartyScriptDomainCount: thirdPartyScriptDomains.length,
      consentModeV2Ready: hasGoogleTags ? consentModeV2.v2Complete : true,
      hasPrivacyLink,
      hasCookiePolicyLink,
      hasDoNotSellLink,
      hasTcfApi,
      hasUspApi,
    },
    consentModeV2,
    trackers,
    cmps,
    cookiesSetOnInitialGet: parsedCookies,
    preConsentLeakedCookies,
    thirdPartyScriptDomains: thirdPartyScriptDomains.slice(0, 30),
    rankedFixes: findings,
    tailoredFixSnippet,
    auditReceipt,
    auditedAt: new Date().toISOString(),
  };
}

export async function fetchPublicUrlSafe(rawUrl, { maxRedirects = 3, timeoutMs = 6500 } = {}) {
  let current = normalizeTargetUrl(rawUrl);
  const visited = [];

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const parsed = await assertSafePublicUrl(current, { resolveDns: true });
    visited.push(parsed.toString());

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let resp;
    try {
      resp = await fetch(parsed.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "ConsentPulseBot/1.0 (+https://consent.psyverse.fun)",
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if ([301, 302, 303, 307, 308].includes(resp.status)) {
      const loc = resp.headers.get("location");
      if (!loc) break;
      current = new URL(loc, parsed).toString();
      continue;
    }

    const html = (await resp.text()).slice(0, 350_000);
    const setCookies =
      typeof resp.headers.getSetCookie === "function"
        ? resp.headers.getSetCookie()
        : resp.headers.get("set-cookie")
        ? [resp.headers.get("set-cookie")]
        : [];
    const headersObj = {};
    resp.headers.forEach((v, k) => {
      headersObj[k.toLowerCase()] = v;
    });

    return {
      finalUrl: parsed.toString(),
      redirects: visited,
      httpStatus: resp.status,
      headers: headersObj,
      setCookies,
      html,
    };
  }

  throw new Error("Too many redirects while fetching target URL");
}

export async function runLiveConsentAudit(rawUrl, { fetcher = fetchPublicUrlSafe } = {}) {
  const err = validateAuditParams({ url: rawUrl });
  if (err) throw new Error(err);
  const started = Date.now();
  const res = await fetcher(rawUrl);
  return auditHtmlSnapshot({
    url: rawUrl,
    finalUrl: res.finalUrl,
    httpStatus: res.httpStatus,
    html: res.html,
    headers: res.headers,
    setCookies: res.setCookies,
    elapsedMs: Date.now() - started,
  });
}

export async function runLiveTrackerInventory(rawUrl, opts = {}) {
  const full = await runLiveConsentAudit(rawUrl, opts);
  return {
    service: full.service,
    targetUrl: full.targetUrl,
    finalUrl: full.finalUrl,
    httpStatus: full.httpStatus,
    elapsedMs: full.elapsedMs,
    totalTrackersDetected: full.summary.totalTrackersDetected,
    consentGatedTrackers: full.summary.consentGatedTrackers,
    cmps: full.cmps,
    trackers: full.trackers,
    thirdPartyScriptDomains: full.thirdPartyScriptDomains,
    preConsentCookieLeaks: full.preConsentLeakedCookies,
    auditReceipt: full.auditReceipt,
    auditedAt: full.auditedAt,
  };
}

export async function runLiveFixGenerator(rawUrl, opts = {}) {
  const full = await runLiveConsentAudit(rawUrl, opts);
  return {
    service: full.service,
    targetUrl: full.targetUrl,
    complianceScore: full.complianceScore,
    grade: full.grade,
    consentModeV2: full.consentModeV2,
    detectedTrackerIds: full.trackers.map((t) => ({ id: t.id, ids: t.ids })),
    rankedFixes: full.rankedFixes,
    tailoredFixSnippet: full.tailoredFixSnippet,
    auditReceipt: full.auditReceipt,
    auditedAt: full.auditedAt,
  };
}

const SAMPLE_HTML = `<!DOCTYPE html>
<html>
<head>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-94SAMPLE88"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-94SAMPLE88');
    fbq('init', '987654321098765');
  </script>
  <script async src="https://connect.facebook.net/en_US/fbevents.js"></script>
  <script src="https://www.clarity.ms/tag/k9sample42"></script>
</head>
<body>
  <a href="/pricing">Pricing</a>
</body>
</html>`;

export function getSampleAudit() {
  return auditHtmlSnapshot({
    url: "https://saas-checkout-demo.example",
    finalUrl: "https://saas-checkout-demo.example/",
    httpStatus: 200,
    html: SAMPLE_HTML,
    setCookies: [
      "_ga=GA1.1.123456.1733900000; Path=/; Max-Age=63072000",
      "_fbp=fb.1.1733900000.99887766; Path=/; Max-Age=7776000",
    ],
    elapsedMs: 18,
  });
}

export function getSampleTrackers() {
  const full = getSampleAudit();
  return {
    service: full.service,
    targetUrl: full.targetUrl,
    finalUrl: full.finalUrl,
    httpStatus: full.httpStatus,
    elapsedMs: full.elapsedMs,
    totalTrackersDetected: full.summary.totalTrackersDetected,
    consentGatedTrackers: full.summary.consentGatedTrackers,
    cmps: full.cmps,
    trackers: full.trackers,
    thirdPartyScriptDomains: full.thirdPartyScriptDomains,
    preConsentCookieLeaks: full.preConsentLeakedCookies,
    auditReceipt: full.auditReceipt,
    auditedAt: full.auditedAt,
  };
}

export function getSampleFixSnippet() {
  const full = getSampleAudit();
  return {
    service: full.service,
    targetUrl: full.targetUrl,
    complianceScore: full.complianceScore,
    grade: full.grade,
    consentModeV2: full.consentModeV2,
    detectedTrackerIds: full.trackers.map((t) => ({ id: t.id, ids: t.ids })),
    rankedFixes: full.rankedFixes,
    tailoredFixSnippet: full.tailoredFixSnippet,
    auditReceipt: full.auditReceipt,
    auditedAt: full.auditedAt,
  };
}
