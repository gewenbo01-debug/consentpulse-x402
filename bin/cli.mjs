#!/usr/bin/env node
/**
 * ConsentPulse x402 CLI & stdio MCP server.
 */

import fs from "node:fs";
import readline from "node:readline";
import {
  auditHtmlSnapshot,
  getSampleAudit,
  runLiveConsentAudit,
  runLiveFixGenerator,
  runLiveTrackerInventory,
} from "../src/consentEngine.js";
import { handleMcpRequest } from "../src/mcp.js";

function getArg(flag) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && idx + 1 < process.argv.length ? process.argv[idx + 1] : null;
}

if (process.argv.includes("--stdio")) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const rpc = JSON.parse(trimmed);
      const reply = await handleMcpRequest(rpc, {});
      if (reply !== null) process.stdout.write(JSON.stringify(reply) + "\n");
    } catch (err) {
      process.stdout.write(
        JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } }) + "\n"
      );
    }
  });
} else if (process.argv.includes("--sample")) {
  console.log(JSON.stringify(getSampleAudit(), null, 2));
} else if (getArg("--html")) {
  const filePath = getArg("--html");
  const html = fs.readFileSync(filePath, "utf8");
  console.log(JSON.stringify(auditHtmlSnapshot({ url: "https://local-snapshot.example", html }), null, 2));
} else if (getArg("--scan")) {
  const out = await runLiveConsentAudit(getArg("--scan"));
  console.log(JSON.stringify(out, null, 2));
} else if (getArg("--trackers")) {
  const out = await runLiveTrackerInventory(getArg("--trackers"));
  console.log(JSON.stringify(out, null, 2));
} else if (getArg("--fix")) {
  const out = await runLiveFixGenerator(getArg("--fix"));
  console.log(JSON.stringify(out, null, 2));
} else {
  console.log(`ConsentPulse x402 CLI
Usage:
  consentpulse-x402 --sample
  consentpulse-x402 --scan https://example.com
  consentpulse-x402 --trackers https://example.com
  consentpulse-x402 --fix https://example.com
  consentpulse-x402 --html ./dist/index.html
  consentpulse-x402 --stdio`);
}
