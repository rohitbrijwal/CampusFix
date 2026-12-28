// Development only. These two loopback views never connect to a deployed Site.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { createServer, request } from "node:http";
import { createServer as tcpServer } from "node:net";
import { once } from "node:events";
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import "./sites-env.mjs";

const verify = process.argv.includes("--verify");
const state = verify ? mkdtempSync(join(tmpdir(), "cf-test-")) : ".wrangler/demo";
const host = "127.0.0.1";
const args = [
  "--import",
  "./scripts/sites-env.mjs",
  "./node_modules/wrangler/bin/wrangler.js",
];
const options = [
  "--local",
  "--config",
  "dist/server/wrangler.json",
  "--persist-to",
  state,
];
const views = [
  [8791, "Student Demo", "student"],
  [8792, "Manager Demo", "manager"],
];
const port = 8790;
for (const n of [port, ...views.map((v) => v[0])]) {
  const probe = tcpServer().listen(n, host);
  await once(probe, "listening");
  probe.close();
  await once(probe, "close");
}
mkdirSync(state, { recursive: true });
const sql = readdirSync("drizzle")
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync("drizzle/" + f, "utf8"))
  .join("\n")
  .replaceAll("CREATE TABLE ", "CREATE TABLE IF NOT EXISTS ")
  .replaceAll("CREATE UNIQUE INDEX ", "CREATE UNIQUE INDEX IF NOT EXISTS ")
  .replaceAll("CREATE INDEX ", "CREATE INDEX IF NOT EXISTS ");
const init = state + "/bootstrap.sql";
writeFileSync(init, sql);
const seeded = spawnSync(
  process.execPath,
  [...args, "d1", "execute", "DB", ...options, "--file", init],
  { stdio: "inherit" },
);
if (seeded.status !== 0)
  throw Error("Local DB setup failed. Build first and check that the path is short and writable.");
const worker = spawn(
  process.execPath,
  [
    ...args,
    "dev",
    ...options,
    "--ip",
    host,
    "--port",
    String(port),
    "--inspector-port",
    "0",
    "--var",
    verify ? "CAMPUSFIX_MANAGERS:manager@example.invalid,qa-manager@example.invalid"
           : "CAMPUSFIX_MANAGERS:manager@example.invalid",
    ...(verify ? ["--var", "WA_VERIFY_TOKEN:" + randomUUID(), "--log-level", "error"] : []),
  ],
  { stdio: "inherit" },
);
worker.once("exit", (code) => process.exit(code ?? 1));
process.on("exit", () => worker.kill());
for (const event of ["SIGTERM", "SIGINT"])
  process.once(event, () => process.exit());
const local = "http://" + host + ":" + port;
for (let tries = 0; ; tries++) {
  const response = await fetch(local + "/api/reports", {
    redirect: "manual",
  }).catch(() => null);
  if (response?.status === 401) break;
  if (tries > 90) throw Error("Local worker did not become ready.");
  await delay(400);
}
for (const [n, fullName, role] of views) {
  const address = host + ":" + n;
  const server = createServer((req, res) => {
    const page = req.url ?? "/";
    if (
      req.headers.host !== address ||
      (req.headers.origin && req.headers.origin !== "http://" + address) ||
      req.headers["sec-fetch-site"] === "cross-site" ||
      !page.startsWith("/") ||
      page.startsWith("//")
    ) {
      res.writeHead(403).end();
      return;
    }
    if (/^\/(signin|signout)-with-chatgpt/.test(page)) {
      res
        .writeHead(200, { "content-type": "text/plain" })
        .end(
          "This is a local sample account. Close this tab to leave the demo.",
        );
      return;
    }
    const headers = {
      "oai-authenticated-user-id": "demo-" + role,
      "oai-authenticated-user-email": role + "@example.invalid",
      "oai-authenticated-user-full-name": encodeURIComponent(fullName),
      "oai-authenticated-user-full-name-encoding": "percent-encoded-utf-8",
    };
    for (const h of [
      "content-length",
      "content-type",
      "accept",
      "x-campusfix",
      "rsc",
      "next-router-state-tree",
      "next-url",
      "sec-fetch-site",
    ]) {
      if (req.headers[h]) headers[h] = req.headers[h];
    }
    const target = request(
      { hostname: host, port, method: req.method, path: page, headers },
      (body) => {
        res.writeHead(body.statusCode, body.headers);
        body.pipe(res);
      },
    );
    target.on("error", () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    });
    req.pipe(target);
  }).listen(n, host);
  await once(server, "listening");
  console.log(fullName + "    http://" + address + "/");
}
if (verify) {
  // Use fresh loopback state for every run. Never point these tests at a remote host.
  try {
    await import("./check-demo.mjs");
    await import("./check-privacy.mjs");
    await import("../tests/survey/replay.mjs");
    console.log("PASS local integration suite");
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
} else {
  console.log("Local test accounts only. Press Ctrl+C to stop.");
}
