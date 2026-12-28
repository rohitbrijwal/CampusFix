import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { teams } from "../../models";
import { configured, verificationGrant } from "../../whatsapp";
import { activeTrial, startTrial, endTrial, lastTrial } from "../../trial-session";
export const dynamic = "force-dynamic";
const reply = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
async function handle(req: Request) {
  // Consume only small, bounded form bodies before early rejections. Never
  // parse or act on the content until the manager and origin checks pass.
  let raw = "";
  if (req.method !== "GET") {
    const size = Number(req.headers.get("content-length"));
    if (size > 2048) return reply({error:"Request too large."},413);
    if (size > 0) raw = await req.text();
  }
  const user = await getChatGPTUser();
  if (
    !user ||
    !(env.CAMPUSFIX_MANAGERS || "")
      .split(",")
      .some((s) => s.trim().toLowerCase() === user.email.toLowerCase())
  )
    return reply({ error: "Manager access required." }, 403);
  const db = env.DB;
  if (!db) return reply({ error: "Database unavailable." }, 503);
  try {
    if (req.method !== "GET") {
      if (
        req.headers.get("x-campusfix") !== "1" ||
        req.headers.get("sec-fetch-site") === "cross-site"
      )
        return reply({ error: "Use Team desk." }, 403);
      const data = (raw ? JSON.parse(raw) : await req.json()) as Record<string, unknown>;
      if (data.action === "sandbox") {
        if (!env.TRIAL_SEAL_KEY || !env.BUCKET || env.TWILIO_TRIAL_AUTH_TOKEN)
          return reply({error:"Trial settings unavailable."},503);
        if (req.headers.get("sec-fetch-site") !== "same-origin" ||
            req.headers.get("origin") !== new URL(req.url).origin)
          return reply({error:"Use the manager panel."},403);
        if (req.method === "DELETE") {
          await endTrial(env);
          return reply({until:null});
        }
        if (req.method !== "POST") return reply({error:"Unsupported method."},405);
        try {
          const until = await startTrial(env,String(data.tester||"").trim(),
            String(data.receiver||"").trim(),String(data.secret||"").trim());
          return reply({until});
        } catch {
          return reply({error:"Check both international numbers and the trial signing token."},400);
        }
      }
      if (req.method === "POST" && data.action === "verifyCallback") {
        if (!env.WA_VERIFY_TOKEN) return reply({error:"Verification is not configured."},503);
        return reply({grant:await verificationGrant(env.WA_VERIFY_TOKEN)});
      }
      const phone = String(data.phone || "").replace(/[\s()+-]/g, "");
      if (!/^[1-9]\d{7,14}$/.test(phone))
        return reply({ error: "Include the country code, e.g. +91." }, 400);
      if (req.method === "DELETE")
        await db.prepare("DELETE FROM staff WHERE phone=?").bind(phone).run();
      else {
        const name = String(data.name || "").trim(),
          team = String(data.team || "");
        if (
          name.length < 2 ||
          name.length > 48 ||
          !teams.some((t) => t === team)
        )
          return reply({ error: "Choose a team and enter a name." }, 400);
        await db
          .prepare(
            "INSERT INTO staff (phone,name,team,added) VALUES (?,?,?,?) ON CONFLICT(phone) DO UPDATE SET name=excluded.name,team=excluded.team,added=excluded.added",
          )
          .bind(phone, name, team, Date.now())
          .run();
      }
    }
    const trial = await activeTrial(env).catch(()=>null);
    return reply({
      connected: configured(env),
      trialAvailable: Boolean(env.TRIAL_SEAL_KEY && env.BUCKET && !env.TWILIO_TRIAL_AUTH_TOKEN),
      trialUntil: trial?.until || null,
      trialOutcome: trial ? await lastTrial(env,trial.until).catch(()=>null) : null,
      verificationReady: Boolean(env.WA_VERIFY_TOKEN),
      remaining: [
        !env.WA_VERIFY_TOKEN && "Verify token",
        !env.WA_APP_SECRET && "App Secret",
        !env.WA_ACCESS_TOKEN && "Access token",
        !/^\d{5,24}$/.test(env.WA_PHONE_ID || "") && "Phone Number ID",
        !/^v\d{1,3}\.\d+$/.test(env.WA_GRAPH_VERSION || "") &&
          "Graph API version",
      ].filter(Boolean),
      staff: (
        await db
          .prepare("SELECT name,phone,team FROM staff ORDER BY added DESC")
          .all()
      ).results,
    });
  } catch {
    return reply(
      { error: "Could not load or save staff. Please try again." },
      500,
    );
  }
}
export const GET = handle;
export const POST = handle;
export const DELETE = handle;
