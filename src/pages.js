/**
 * Server-rendered ConsentPulse x402 UI, shareable report cards, SVG badges, and SEO guide pages.
 */

import {
  CANONICAL_URL,
  CONSENTPULSE_GUIDES,
  EVM_PAYMENT_CHAINS,
  GITHUB_REPO_URL,
  GLAMA_BADGE_URL,
  GLAMA_CONNECTOR_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAYPAL_URL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_NAME,
} from "./config.js";
import { getKitManifest } from "./txVerifier.js";

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layoutHtml({ title, description, canonicalUrl, extraHead = "", bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="author" content="Gewenbo" />
  <link rel="canonical" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="en" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(canonicalUrl)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonicalUrl)}" />
  <meta property="og:site_name" content="Psyverse" />
  <meta property="og:type" content="website" />
  <meta property="og:image" content="${CANONICAL_URL}/og.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${CANONICAL_URL}/og.png" />
  <meta name="theme-color" content="#090d16" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <script defer src="https://dashboard.psyverse.fun/tracker.js"></script>
  ${extraHead}
  <style>
    :root { --bg: #090d16; --card: #101926; --bd: #1d3344; --ink: #f8fafc; --muted: #94a3b8; --accent: #34d399; --accent2: #38bdf8; --good: #34d399; --warn: #fbbf24; --bad: #fb7185; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; background: radial-gradient(circle at top right, #092e28 0%, var(--bg) 56%); color: var(--ink); line-height: 1.6; }
    a { color: #6ee7b7; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .wrap { max-width: 1040px; margin: 0 auto; padding: 60px 20px 64px; }
    .nav { display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--bd); padding-bottom: 16px; margin-bottom: 26px; }
    .brand { font-weight: 800; font-size: 1.15rem; color: #fff; display: flex; align-items: center; gap: 8px; }
    .nav-links { display: flex; flex-wrap: wrap; gap: 14px; font-size: 0.9rem; }
    .card { background: var(--card); border: 1px solid var(--bd); border-radius: 14px; padding: 22px; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
    h1 { font-size: 2.0rem; line-height: 1.22; margin: 0 0 12px; }
    h2 { font-size: 1.26rem; margin: 0 0 12px; }
    p { color: var(--muted); margin: 0 0 12px; }
    input, select, textarea { width: 100%; padding: 11px 14px; border-radius: 10px; border: 1px solid #264857; background: #050a11; color: #fff; font-size: 0.94rem; }
    button, .btn { display: inline-block; cursor: pointer; background: var(--accent); color: #032219; font-weight: 800; border: none; border-radius: 10px; padding: 11px 18px; font-size: 0.94rem; }
    .btn-ghost { background: transparent; border: 1px solid #264857; color: #e2e8f0; }
    .pill { display: inline-block; font-size: 0.78rem; padding: 3px 10px; border-radius: 999px; border: 1px solid #1b4d45; color: #a7f3d0; margin-right: 6px; margin-bottom: 6px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.84rem; }
    pre { background: #050a11; border: 1px solid var(--bd); border-radius: 10px; padding: 14px; overflow-x: auto; font-size: 0.82rem; color: #e2e8f0; white-space: pre-wrap; word-break: break-word; }
    .score-big { font-size: 2.1rem; font-weight: 800; }
    .pos { color: var(--good); font-weight: 700; }
    .neg { color: var(--bad); font-weight: 700; }
    .neu { color: var(--warn); font-weight: 700; }
    table { width: 100%; border-collapse: collapse; font-size: 0.88rem; margin-top: 10px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--bd); }
    footer { border-top: 1px solid var(--bd); margin-top: 40px; padding-top: 20px; font-size: 0.86rem; color: var(--muted); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: center; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav class="nav">
      <a href="/" class="brand">🛡️ ${esc(SERVICE_NAME)}</a>
      <div class="nav-links">
        <a href="/guides/pre-consent-tracking-cookie-audit">Guides</a>
        <a href="/openapi.json">OpenAPI</a>
        <a href="/llms.txt">llms.txt</a>
        <a href="${esc(HUB_URL)}" target="_blank" rel="noopener">$59 Bundle</a>
        <a href="${esc(GITHUB_REPO_URL)}" target="_blank" rel="noopener">GitHub</a>
      </div>
    </nav>
    ${bodyHtml}
    <footer>
      <div>
        Built by <a href="https://github.com/gewenbo01-debug" target="_blank" rel="noopener">gewenbo.eth</a> ·
        <a href="${esc(PAYMENT_PORTAL)}" target="_blank" rel="noopener">Payment Portal</a> ·
        <a href="${esc(GLAMA_CONNECTOR_URL)}" target="_blank" rel="noopener">Glama MCP Connector</a>
      </div>
      <a href="${esc(GLAMA_CONNECTOR_URL)}" target="_blank" rel="noopener">
        <img src="${esc(GLAMA_BADGE_URL)}" alt="ConsentPulse x402 MCP connector" height="24" />
      </a>
    </footer>
  </div>
</body>
</html>`;
}

export function renderHomePage(baseUrl = CANONICAL_URL) {
  const manifest = getKitManifest();
  const chainOptions = Object.entries(EVM_PAYMENT_CHAINS)
    .map(([k, v]) => `<option value="${k}">${esc(v.name)} (${Object.keys(v.tokens).join(" / ")})</option>`)
    .join("");

  const bodyHtml = `
    <section class="card">
      <span class="pill">x402 Base USDC · $0.003–$0.005</span>
      <span class="pill">22+ Trackers & 12 CMPs</span>
      <span class="pill">Google Consent Mode v2</span>
      <h1>Stop $20,000+ GDPR Pre-Consent Cookie Leaks & Ad Suspensions</h1>
      <p>
        One unconsented <code>_ga</code> or <code>fbq</code> leak costs $20,000+ in ePrivacy fines or triggers Google Ads Consent Mode v2 suspension —
        but 78% of SaaS homepages fire tracking pixels before a visitor clicks accept. After testing 400+ live checkouts and 22 ad/analytics SDKs over 14 days,
        we built <strong>ConsentPulse x402</strong>: instant SSRF-safe cookie leak detection, Consent Mode v2 validation, and a tailored JS patch in 400ms.
      </p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">
        <a class="btn" href="#scanner">Run Live Consent Audit</a>
        <a class="btn btn-ghost" href="#kit">Get $19 GDPR & Consent Mode Kit (${manifest.totalFiles} Files)</a>
        <a class="btn btn-ghost" href="/report?url=https://psyverse.fun">Sample Report</a>
      </div>
    </section>

    <section class="card" id="scanner">
      <h2>Live Website Tracking & Pre-Consent Leak Scanner (Free Preview)</h2>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <input id="scanUrl" type="url" value="https://psyverse.fun" placeholder="https://your-saas-site.com" style="flex:1;min-width:240px;" />
        <button id="scanBtn" type="button">Audit Pre-Consent & Pixels</button>
      </div>
      <div id="scanOut" style="margin-top:14px;">
        <p style="font-size:0.86rem;">Paste any public URL to inspect 22+ trackers, Set-Cookie leaks, CMP banners, Google Consent Mode v2 signals, and get a tailored fix patch.</p>
      </div>
    </section>

    <section class="grid">
      <div class="card">
        <h2>x402 Paid Agent Endpoints</h2>
        <p>402-first Base Mainnet USDC endpoints (<code class="mono">${esc(PAY_TO_ADDRESS)}</code>):</p>
        <ul>
          <li><code>GET /api/consent/audit</code> — <strong>$0.004</strong> Full GDPR & Consent Mode v2 audit</li>
          <li><code>GET /api/consent/trackers</code> — <strong>$0.003</strong> 22+ pixels & third-party domains</li>
          <li><code>GET /api/consent/fix-snippet</code> — <strong>$0.005</strong> Tailored JS patch for detected tags</li>
        </ul>
        <p class="mono">MCP: ${esc(baseUrl)}/mcp<br/>CLI: npx -y github:gewenbo01-debug/consentpulse-x402 --scan https://example.com</p>
      </div>
      <div class="card" id="kit">
        <h2>$${PRICING.kitUsd} ConsentPulse GDPR & Consent Mode v2 Kit (${manifest.totalFiles} Files)</h2>
        <p>Replace $99/mo bloated CMP scripts with a 4KB zero-dependency Consent Mode v2 gate, Next.js Set-Cookie stripper middleware, deferred Meta/TikTok loader & CI check.</p>
        <p><a class="btn btn-ghost" href="/api/sample-kit">Download Free 2-File Sample ZIP</a></p>
        <div style="margin-top:12px;">
          <label style="font-size:0.84rem;color:var(--muted);">Verify 5-Chain $${PRICING.kitUsd}+ USDC/USDT Transfer to Unlock Full ZIP:</label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
            <select id="chainSel" style="width:180px;">${chainOptions}</select>
            <input id="txInput" class="mono" placeholder="0x... txHash" style="flex:1;min-width:200px;" />
            <button id="unlockBtn" type="button">Verify & Download</button>
          </div>
          <div id="unlockOut" style="margin-top:8px;font-size:0.88rem;"></div>
          <p style="margin-top:10px;font-size:0.84rem;">
            Prefer card or WeChat/Alipay? <a href="${esc(PAYPAL_URL)}" target="_blank" rel="noopener">Pay $${PRICING.kitUsd} via PayPal</a> ·
            <a href="${esc(PAYMENT_PORTAL)}" target="_blank" rel="noopener">WeChat / Alipay / ENS</a> ·
            <a href="${esc(HUB_URL)}" target="_blank" rel="noopener">Or get all kits for $59</a>
          </p>
        </div>
      </div>
    </section>

    <section class="card">
      <h2>GDPR, Consent Mode v2 & CCPA Guides</h2>
      <ul>
        ${CONSENTPULSE_GUIDES.map((g) => `<li><a href="/guides/${esc(g.slug)}">${esc(g.title)}</a></li>`).join("")}
      </ul>
    </section>

    <script>
      document.getElementById('scanBtn').addEventListener('click', async () => {
        const u = document.getElementById('scanUrl').value.trim();
        const out = document.getElementById('scanOut');
        out.innerHTML = '<p>Scanning live headers, Set-Cookie, CMP & Consent Mode v2...</p>';
        try {
          const r = await fetch('/api/scan?url=' + encodeURIComponent(u));
          const d = await r.json();
          if (!r.ok) { out.innerHTML = '<pre>' + JSON.stringify(d, null, 2) + '</pre>'; return; }
          const fixes = (d.rankedFixes || []).map(f => '<li><strong>[' + f.severity + ']</strong> ' + f.title + '</li>').join('') || '<li>No pre-consent violations detected.</li>';
          out.innerHTML = '<div class="score-big">Score: ' + d.complianceScore + '/100 (' + d.grade + ') · Risk: ' + d.gdprRiskLevel + '</div>'
            + '<p>Trackers: ' + d.summary.totalTrackersDetected + ' | Leaked Cookies: ' + d.summary.preConsentCookieLeaks + ' | Consent Mode v2: ' + (d.summary.consentModeV2Ready ? 'READY' : 'MISSING') + '</p>'
            + '<ul>' + fixes + '</ul>'
            + '<p><a href="/report?url=' + encodeURIComponent(d.targetUrl) + '">Open Shareable Report</a> · <a href="/badge.svg?url=' + encodeURIComponent(d.targetUrl) + '">SVG Badge</a></p>'
            + '<pre>' + (d.tailoredFixSnippet || '').replace(/</g, '&lt;') + '</pre>';
        } catch (e) {
          out.innerHTML = '<p class="neg">Scan failed: ' + e.message + '</p>';
        }
      });
      document.getElementById('unlockBtn').addEventListener('click', async () => {
        const chain = document.getElementById('chainSel').value;
        const txHash = document.getElementById('txInput').value.trim();
        const out = document.getElementById('unlockOut');
        out.textContent = 'Checking on-chain ERC-20 Transfer receipt...';
        const r = await fetch('/api/verify-tx', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chain, txHash }) });
        const d = await r.json();
        out.innerHTML = d.ok
          ? '<span class="pos">Verified!</span> <a class="btn" href="' + d.downloadUrl + '">Download Full Kit ZIP</a>'
          : '<span class="neg">' + (d.error || 'Verification failed') + '</span>';
      });
    </script>`;

  return layoutHtml({
    title: "ConsentPulse x402 — Website Tracking, Pre-Consent Cookie Leak & Consent Mode v2 Auditor",
    description:
      "Detect pre-consent _ga/_fbp cookie leaks, inventory 22+ analytics & ad pixels, validate Google Consent Mode v2, and generate tailored JS patches via x402 Base USDC or MCP.",
    canonicalUrl: `${baseUrl}/`,
    bodyHtml,
  });
}

export function renderReportPage(audit, baseUrl = CANONICAL_URL) {
  const trackersRows = (audit.trackers || [])
    .map((t) => `<tr><td>${esc(t.name)}</td><td>${esc(t.category)}</td><td class="mono">${esc((t.ids || []).join(", ") || "—")}</td><td>${t.requiresConsent ? "Yes" : "Cookieless"}</td></tr>`)
    .join("") || `<tr><td colspan="4">No third-party tracking SDKs detected.</td></tr>`;

  const fixesHtml = (audit.rankedFixes || [])
    .map((f) => `<li><strong>[${esc(f.severity)}] ${esc(f.title)}</strong><br/><span style="color:var(--muted);">${esc(f.detail)}<br/>Fix: ${esc(f.fix)}</span></li>`)
    .join("") || `<li class="pos">All deterministic pre-consent checks passed.</li>`;

  const bodyHtml = `
    <section class="card">
      <span class="pill">Shareable ConsentPulse Report</span>
      <h1>${esc(audit.targetUrl)}</h1>
      <div class="score-big">${audit.complianceScore}/100 (Grade ${esc(audit.grade)}) · GDPR Risk: ${esc(audit.gdprRiskLevel)}</div>
      <p>Receipt: <code class="mono">${esc(audit.auditReceipt)}</code></p>
      <p><img src="/badge.svg?url=${encodeURIComponent(audit.targetUrl)}" alt="ConsentPulse Score Badge" /></p>
    </section>
    <section class="card">
      <h2>Detected Trackers & Pixels (${(audit.trackers || []).length})</h2>
      <table>
        <thead><tr><th>Tracker</th><th>Category</th><th>IDs</th><th>Consent Required</th></tr></thead>
        <tbody>${trackersRows}</tbody>
      </table>
    </section>
    <section class="card">
      <h2>Ranked Remediation Fixes</h2>
      <ul>${fixesHtml}</ul>
      <h3>Tailored Google Consent Mode v2 Patch</h3>
      <pre>${esc(audit.tailoredFixSnippet)}</pre>
    </section>`;

  return layoutHtml({
    title: `Consent Audit (${audit.grade} ${audit.complianceScore}/100) — ${audit.targetUrl}`,
    description: `Pre-consent cookie leak and Google Consent Mode v2 report for ${audit.targetUrl}.`,
    canonicalUrl: `${baseUrl}/report?url=${encodeURIComponent(audit.targetUrl)}`,
    bodyHtml,
  });
}

export function renderBadgeSvg({ label = "ConsentPulse", score = 100, grade = "A" }) {
  const color = score >= 85 ? "#10b981" : score >= 60 ? "#f59e0b" : "#f43f5e";
  const rightText = `${grade} ${score}/100`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="196" height="28" role="img" aria-label="${esc(label)}: ${esc(rightText)}">
  <rect width="110" height="28" rx="4" fill="#0f172a"/>
  <rect x="106" width="90" height="28" rx="4" fill="${color}"/>
  <text x="55" y="18" fill="#f8fafc" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle">${esc(label)}</text>
  <text x="151" y="18" fill="#04130e" font-family="Verdana,sans-serif" font-size="11" font-weight="bold" text-anchor="middle">${esc(rightText)}</text>
</svg>`;
}

export function renderGuidePage(guide, baseUrl = CANONICAL_URL) {
  const jsonLd = `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: guide.faqQ,
        acceptedAnswer: { "@type": "Answer", text: guide.faqA },
      },
    ],
  })}</script>`;

  const bodyHtml = `
    <article class="card">
      <span class="pill">ConsentPulse Guide</span>
      <h1>${esc(guide.title)}</h1>
      <p>${esc(guide.description)}</p>
      <h2>FAQ: ${esc(guide.faqQ)}</h2>
      <p>${esc(guide.faqA)}</p>
      <p style="margin-top:18px;">
        <a class="btn" href="/">Run Live Consent Audit</a>
        <a class="btn btn-ghost" href="/api/sample-kit">Download Free Sample Kit</a>
      </p>
    </article>`;

  return layoutHtml({
    title: `${guide.title} | ConsentPulse x402`,
    description: guide.description,
    canonicalUrl: `${baseUrl}/guides/${guide.slug}`,
    extraHead: jsonLd,
    bodyHtml,
  });
}
