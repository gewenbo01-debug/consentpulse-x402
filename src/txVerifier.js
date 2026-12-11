/**
 * 5-Chain EVM USDC/USDT Transfer Receipt Verifier + HMAC-SHA256 Kit Token + Pure-Node ZIP Builder.
 */

import crypto from "node:crypto";
import { EVM_PAYMENT_CHAINS, LICENSE_SIGNING_SECRET, PAY_TO_ADDRESS, PRICING } from "./config.js";
import { buildConsentKitFiles, buildSampleKitFiles } from "./kitFiles.js";

const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZipBuffer(files = buildConsentKitFiles(), rootDir = "consentpulse-gdpr-kit/") {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(`${rootDir}${file.name}`, "utf8");
    const dataBuf = Buffer.from(file.content, "utf8");
    const crc = crc32(dataBuf);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x5421, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(dataBuf.length, 18);
    local.writeUInt32LE(dataBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x5421, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(dataBuf.length, 20);
    central.writeUInt32LE(dataBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, dataBuf);
    centralParts.push(central);
    offset += local.length + dataBuf.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

export function buildSampleZipBuffer() {
  return buildZipBuffer(buildSampleKitFiles(), "consentpulse-sample-kit/");
}

export function getKitManifest() {
  const files = buildConsentKitFiles();
  return {
    sku: "CONSENTPULSE-KIT-V1",
    priceUsd: PRICING.kitUsd,
    totalFiles: files.length,
    totalBytes: files.reduce((acc, f) => acc + Buffer.byteLength(f.content, "utf8"), 0),
    files: files.map((f) => ({
      path: f.name,
      bytes: Buffer.byteLength(f.content, "utf8"),
      lines: f.content.split("\n").length,
    })),
  };
}

export function isValidTxHash(hash) {
  return typeof hash === "string" && /^0x[0-9a-fA-F]{64}$/.test(hash.trim());
}

export function issueKitToken({ payer, chain, tokenSymbol = "USDC", txHash, amountUsd }) {
  const payload = {
    sku: "CONSENTPULSE-KIT-V1",
    payer,
    chain,
    token: tokenSymbol,
    txHash,
    amountUsd,
    issuedAt: Date.now(),
    expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", LICENSE_SIGNING_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyKitToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return { valid: false, reason: "Missing or malformed download token" };
  }
  const [encoded, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", LICENSE_SIGNING_SECRET).update(encoded).digest("base64url");
  if (!sig || sig.length !== expected.length) {
    return { valid: false, reason: "Invalid download token signature" };
  }
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return { valid: false, reason: "Invalid download token signature" };
  }
  const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  if (Date.now() > Number(payload.expiresAt || 0)) {
    return { valid: false, reason: "Download token expired" };
  }
  return { valid: true, payload };
}

async function defaultFetchReceipt(chain, txHash) {
  const chainCfg = EVM_PAYMENT_CHAINS[chain];
  if (!chainCfg) throw new Error(`Unsupported chain: ${chain}`);
  for (const rpcUrl of chainCfg.rpcUrls || [chainCfg.rpcUrl]) {
    try {
      const resp = await fetch(rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getTransactionReceipt", params: [txHash] }),
      });
      const data = await resp.json();
      if (data && "result" in data) return data.result;
    } catch {
      // failover
    }
  }
  return null;
}

export async function verifyOnChainStablecoinOrder(
  { chain = "base", txHash },
  { fetchReceipt = defaultFetchReceipt } = {}
) {
  const cleanChain = String(chain || "base").toLowerCase();
  const chainCfg = EVM_PAYMENT_CHAINS[cleanChain];
  if (!chainCfg) {
    return { ok: false, status: 400, error: "Unsupported chain. Choose base, arbitrum, polygon, ethereum, or optimism." };
  }
  if (!isValidTxHash(txHash)) {
    return { ok: false, status: 400, error: "Invalid transaction hash format (expected 0x + 64 hex chars)." };
  }

  const receipt = await fetchReceipt(cleanChain, txHash.trim());
  if (!receipt) {
    return { ok: false, status: 404, error: "Transaction receipt not found yet on RPC." };
  }
  if (receipt.status !== "0x1") {
    return { ok: false, status: 400, error: "Transaction failed on-chain (status != 0x1)." };
  }

  const expectedTo = PAY_TO_ADDRESS.toLowerCase();
  let matched = null;

  for (const log of receipt.logs || []) {
    const addr = String(log.address || "").toLowerCase();
    const tokenEntry = Object.entries(chainCfg.tokens).find(([, cfg]) => cfg.address.toLowerCase() === addr);
    if (!tokenEntry) continue;
    const topics = log.topics || [];
    if (String(topics[0] || "").toLowerCase() !== TRANSFER_TOPIC || topics.length < 3) continue;
    const toAddr = `0x${String(topics[2]).slice(-40)}`.toLowerCase();
    if (toAddr !== expectedTo) continue;

    const amountAtomic = BigInt(log.data || "0x0");
    if (amountAtomic >= BigInt(PRICING.kitAtomic)) {
      const [tokenSymbol, cfg] = tokenEntry;
      matched = {
        tokenSymbol,
        payer: `0x${String(topics[1]).slice(-40)}`,
        amountUsd: Number(amountAtomic) / 10 ** cfg.decimals,
      };
      break;
    }
  }

  if (!matched) {
    return {
      ok: false,
      status: 402,
      error: `No >= $${PRICING.kitUsd} USDC/USDT transfer to ${PAY_TO_ADDRESS} found in this transaction.`,
    };
  }

  const token = issueKitToken({
    payer: matched.payer,
    chain: cleanChain,
    tokenSymbol: matched.tokenSymbol,
    txHash: txHash.trim(),
    amountUsd: matched.amountUsd,
  });

  return {
    ok: true,
    status: 200,
    sku: "CONSENTPULSE-KIT-V1",
    chain: chainCfg.name,
    token: matched.tokenSymbol,
    amountUsd: matched.amountUsd,
    downloadToken: token,
    downloadUrl: `/api/download-kit?token=${encodeURIComponent(token)}`,
    explorerUrl: `${chainCfg.explorer}${txHash.trim()}`,
  };
}
