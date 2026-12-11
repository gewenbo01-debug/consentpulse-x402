# ConsentPulse x402 · Website Tracking, Pre-Consent Cookie Leak & Consent Mode v2 Auditor

Zero-API-key GDPR pre-consent cookie leak detector, 22+ analytics/ad pixel inventory, CMP & Google Consent Mode v2 validator, and tailored JS patch generator with x402 Base USDC micropayments and Streamable HTTP / `stdio` MCP.

## Links

- **Live:** [consent.psyverse.fun](https://consent.psyverse.fun)
- **GitHub:** [github.com/gewenbo01-debug/consentpulse-x402](https://github.com/gewenbo01-debug/consentpulse-x402)
- **Bundle Hub:** [sovereign-ai.psyverse.fun](https://sovereign-ai.psyverse.fun)

## Endpoints

- **Free Preview:** `GET /api/scan?url=https://example.com`, `GET /report?url=...`, `GET /badge.svg?url=...`
- **x402 Base USDC ($0.003–$0.005):**
  - `GET /api/consent/audit?url=https://example.com` ($0.004)
  - `GET /api/consent/trackers?url=https://example.com` ($0.003)
  - `GET /api/consent/fix-snippet?url=https://example.com` ($0.005)
- **Remote MCP:** `POST /mcp` (6 read-only annotated tools)
- **CLI:** `npx -y github:gewenbo01-debug/consentpulse-x402 --scan https://example.com`

## About

Part of the [Psyverse](https://psyverse.fun) portfolio by [Gewenbo](https://psyverse.fun).
