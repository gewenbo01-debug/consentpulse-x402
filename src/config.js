/**
 * Core configuration for ConsentPulse x402.
 */

export const SERVICE_ID = "consentpulse-x402";
export const SERVICE_NAME = "ConsentPulse x402";
export const SERVICE_VERSION = "1.0.0";
export const CANONICAL_URL = "https://consent.psyverse.fun";
export const GITHUB_REPO_URL = "https://github.com/gewenbo01-debug/consentpulse-x402";
export const GLAMA_CONNECTOR_URL = "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/consentpulse-x402";
export const GLAMA_BADGE_URL = "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/consentpulse-x402/badges/score.svg";
export const HUB_URL = "https://sovereign-ai.psyverse.fun";

export const PAY_TO_ADDRESS = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = process.env.X402_FACILITATOR_URL || "https://facilitator.payai.network";
export const PAYMENT_PORTAL = "https://psyverse.fun/payment";
export const PAYPAL_URL = "https://paypal.me/gewenbo888/19";

export const LICENSE_SIGNING_SECRET =
  process.env.CONSENTPULSE_LICENSE_SECRET || "consentpulse-x402-gdpr-kit-secret-2026";

export const PRICING = {
  auditAtomic: "4000", // $0.004 USDC on Base
  trackersAtomic: "3000", // $0.003 USDC on Base
  fixAtomic: "5000", // $0.005 USDC on Base
  kitUsd: 19,
  kitAtomic: 19_000_000,
};

export const EVM_PAYMENT_CHAINS = {
  base: {
    name: "Base Mainnet",
    chainId: 8453,
    rpcUrl: "https://mainnet.base.org",
    rpcUrls: [
      "https://mainnet.base.org",
      "https://base-rpc.publicnode.com",
      "https://1rpc.io/base",
    ],
    tokens: {
      USDC: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 },
    },
    explorer: "https://basescan.org/tx/",
  },
  arbitrum: {
    name: "Arbitrum One",
    chainId: 42161,
    rpcUrl: "https://arb1.arbitrum.io/rpc",
    rpcUrls: [
      "https://arb1.arbitrum.io/rpc",
      "https://arbitrum-one-rpc.publicnode.com",
      "https://1rpc.io/arb",
    ],
    tokens: {
      USDC: { address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6 },
      USDT: { address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6 },
    },
    explorer: "https://arbiscan.io/tx/",
  },
  polygon: {
    name: "Polygon PoS",
    chainId: 137,
    rpcUrl: "https://polygon-bor-rpc.publicnode.com",
    rpcUrls: [
      "https://polygon-bor-rpc.publicnode.com",
      "https://1rpc.io/matic",
      "https://polygon-rpc.com",
    ],
    tokens: {
      USDC: { address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6 },
      USDT: { address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    },
    explorer: "https://polygonscan.com/tx/",
  },
  ethereum: {
    name: "Ethereum Mainnet",
    chainId: 1,
    rpcUrl: "https://ethereum-rpc.publicnode.com",
    rpcUrls: [
      "https://ethereum-rpc.publicnode.com",
      "https://1rpc.io/eth",
      "https://cloudflare-eth.com",
    ],
    tokens: {
      USDC: { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
      USDT: { address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6 },
    },
    explorer: "https://etherscan.io/tx/",
  },
  optimism: {
    name: "Optimism",
    chainId: 10,
    rpcUrl: "https://mainnet.optimism.io",
    rpcUrls: [
      "https://mainnet.optimism.io",
      "https://optimism-rpc.publicnode.com",
      "https://1rpc.io/op",
    ],
    tokens: {
      USDC: { address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6 },
      USDT: { address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", decimals: 6 },
    },
    explorer: "https://optimistic.etherscan.io/tx/",
  },
};

export const CONSENTPULSE_GUIDES = [
  {
    slug: "pre-consent-tracking-cookie-audit",
    title: "Pre-Consent Tracking & Set-Cookie Leak Audit for SaaS & E-Commerce",
    description:
      "Detect non-essential _ga, _fbp, and TikTok cookies plus inline ad pixels firing before user consent in a single SSRF-safe HTTP probe.",
    keyword: "pre-consent tracking audit",
    faqQ: "Why do GA4 and Meta Pixel violate GDPR even if a cookie banner is shown?",
    faqA: "If analytics or ad scripts execute or set _ga/_fbp cookies on initial page load before gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied'}) or CMP approval, tracking occurs pre-consent.",
  },
  {
    slug: "google-consent-mode-v2-check",
    title: "Google Consent Mode v2 Validator: ad_user_data & ad_personalization",
    description:
      "Verify whether gtag('consent', 'default') sets all four Consent Mode v2 signals before GTM or GA4 loads, avoiding Google Ads EEA audience suspension.",
    keyword: "google consent mode v2 checker",
    faqQ: "Which four parameters are mandatory in Google Consent Mode v2?",
    faqA: "ad_storage, analytics_storage, ad_user_data, and ad_personalization must be initialized in the default consent command before any Google tag executes.",
  },
  {
    slug: "website-tracking-pixel-inventory-api",
    title: "Website Analytics & Ad Pixel Inventory API for AI Agents (x402 + MCP)",
    description:
      "Extract GA4, GTM, Meta Pixel, TikTok, LinkedIn, PostHog, Clarity, Hotjar, HubSpot, and third-party script domains via Base USDC or Streamable HTTP MCP.",
    keyword: "website tracking pixel api",
    faqQ: "How fast does ConsentPulse extract third-party trackers and CMP signals?",
    faqA: "A single HTTP GET with redirect-safe SSRF validation detects 22+ analytics, ad pixel, session-replay, chat, and CMP signatures in under 500ms.",
  },
  {
    slug: "ccpa-cpra-do-not-sell-audit",
    title: "CCPA / CPRA Do-Not-Sell & Global Privacy Control (__uspapi) Checker",
    description:
      "Verify Your Privacy Choices / Do Not Sell links, __uspapi IAB US Privacy strings, and third-party ad-tech beacons on public web pages.",
    keyword: "ccpa do not sell checker",
    faqQ: "What triggers a CCPA/CPRA compliance gap on SaaS marketing pages?",
    faqA: "Running Meta, TikTok, LinkedIn, or Google Ads retargeting pixels without a visible Do Not Sell or Share link or opt-out mechanism creates CPRA enforcement exposure.",
  },
  {
    slug: "zero-dependency-consent-mode-gate",
    title: "Drop-In Zero-Dependency Consent Mode v2 & Deferred Pixel Loader ($19 Kit)",
    description:
      "Replace bloated 120KB third-party CMP scripts with a 4KB pre-consent tag gate, Next.js Set-Cookie stripper middleware, and CI/CD regression scanner.",
    keyword: "lightweight consent mode v2 kit",
    faqQ: "Can indie SaaS teams pass Consent Mode v2 without paying $99/mo CMP fees?",
    faqA: "Yes. Initializing default-denied gtag consent before GTM and gating non-essential pixel scripts behind a lightweight first-party consent state eliminates monthly CMP seat taxes.",
  },
];
