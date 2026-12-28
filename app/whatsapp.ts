// Reply to inbound chats only. A staff phone cannot use the student commands.
import { studentChat } from "./student-chat.ts";
import { privateIssue, safety } from "./models.ts";
import type { reports } from "../db/schema";
import type { Entry } from "./models";
type Row = typeof reports.$inferSelect;
type Settings = Cloudflare.Env;
type Message = {
  id: string;
  from: string;
  timestamp: string;
  type: string;
  text?: { body?: string };
};
type Payload = {
  object?: string;
  entry?: {
    changes?: {
      field?: string;
      value?: { metadata?: { phone_number_id?: string }; messages?: Message[] };
    }[];
  }[];
};
export function configured(s: Settings) {
  return Boolean(
    s.DB &&
    s.WA_APP_SECRET &&
    s.WA_VERIFY_TOKEN &&
    s.WA_ACCESS_TOKEN &&
    /^\d{5,24}$/.test(s.WA_PHONE_ID || "") &&
    /^v\d{1,3}\.\d+$/.test(s.WA_GRAPH_VERSION || ""),
  );
}
const help =
  "CampusFix • Staff\nLIST — active jobs\nVIEW ID — job details\nSTART ID — begin work\nDONE ID repair note — resolve\nNOTE ID message — add an update\nExample: START CF-A123456\nUse only job details. Students see your notes.";
const clean = (s: string) =>
  s
    .replace(/[\s*_~\x60]+/g, " ")
    .trim()
    .slice(0, 125);
const ref = (id: string) => "CF-" + id.slice(0, 7).toUpperCase();
const encoder = new TextEncoder();
// A team manager can verify a callback without accessing the permanent server
// secret. This grant is valid for ten minutes and can only answer a GET.
async function callbackKey(secret: string) {
  return crypto.subtle.importKey("raw", encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
export async function verificationGrant(secret: string, now = Date.now()) {
  const prefix = "cf1." + (now + 600000) + "." + crypto.randomUUID().replaceAll("-", "");
  const sig = await crypto.subtle.sign("HMAC", await callbackKey(secret), encoder.encode(prefix));
  return prefix + "." + Array.from(new Uint8Array(sig), n => n.toString(16).padStart(2, "0")).join("");
}
async function acceptGrant(secret: string, value: string | null) {
  if (value === secret) return true;
  if (!value || !/^cf1\.\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(value)) return false;
  const remaining = Number(value.split(".")[1]) - Date.now();
  if (remaining <= 0 || remaining > 600000) return false;
  const sig = Uint8Array.from(value.slice(-64).match(/../g)!, v => parseInt(v, 16));
  return crypto.subtle.verify("HMAC", await callbackKey(secret), sig, encoder.encode(value.slice(0,-65)));
}
async function verified(req: Request, raw: ArrayBuffer, secret: string) {
  const signature = req.headers.get("x-hub-signature-256") || "";
  if (!/^sha256=[a-f0-9]{64}$/i.test(signature)) return false;
  const bytes = Uint8Array.from(signature.slice(7).match(/../g)!, (v) =>
    parseInt(v, 16),
  );
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  return crypto.subtle.verify("HMAC", key, bytes, raw);
}
async function command(db: D1Database, msg: Message, team: string) {
  if (privateIssue(msg.text?.body || "")) return safety;
  const [verb = "", code = "", ...rest] = (msg.text?.body || "")
    .replace(/^ho\s+gaya\s+/i, "DONE ")
    .trim()
    .split(/\s+/);
  const alias: Record<string, string> = {
    HI: "HELP",
    MENU: "HELP",
    "1": "LIST",
    LIST: "LIST",
    KAAM: "LIST",
    काम: "LIST",
    DEKHO: "VIEW",
    SHURU: "START",
    शुरू: "START",
    "HO GAYA": "DONE",
    पूरा: "DONE",
    PURA: "DONE",
  };
  const cmd = alias[verb.toUpperCase()] || verb.toUpperCase();
  if (cmd === "LIST") {
    const page = /^[1-9]\d{0,3}$/.test(code) ? Number(code) : 1;
    const jobs = (
      await db
        .prepare(
          "SELECT id,title,priority,status FROM reports WHERE team=? AND status IN ('Open','In progress') ORDER BY (priority='High') DESC,created,id LIMIT 6 OFFSET ?",
        )
        .bind(team, (page - 1) * 5)
        .all<Row>()
    ).results;
    const lines = jobs
      .slice(0, 5)
      .map(
        (r) =>
          ref(r.id) +
          " · " +
          (r.priority === "High" ? "! " : "") +
          clean(r.title) +
          " · " +
          r.status,
      );
    return (
      team +
      " • " +
      page +
      "\n" +
      (lines.join("\n") || "No active jobs on this page.") +
      (jobs.length > 5 ? "\nNext: LIST " + (page + 1) : "") +
      "\nVIEW ID  /  START ID  /  HELP"
    );
  }
  if (!["VIEW", "START", "DONE", "NOTE"].includes(cmd)) return help;
  const short = code.replace(/^cf-/i, "").toLowerCase();
  if (!/^[a-f0-9]{7}$/.test(short))
    return "Use the reference from LIST. Example: START CF-A123456";
  const match = (
    await db
      .prepare(
        "SELECT * FROM reports WHERE team=? AND substr(id,1,7)=? LIMIT 2",
      )
      .bind(team, short)
      .all<Row>()
  ).results;
  if (match.length !== 1)
    return "No unique match in your team. Send LIST or contact your manager.";
  const row = match[0];
  const id = ref(row.id);
  if (cmd === "VIEW")
    return (
      id +
      " • " +
      row.status +
      "\n" +
      clean(row.title) +
      "\nLocation: " +
      clean(row.place) +
      "\n" +
      row.category +
      " · " +
      row.priority +
      " priority"
    );
  const note = rest.join(" ");
  const history: Entry[] = JSON.parse(row.history);
  if (history.some((e) => e.event === msg.id)) return null;
  if (history.length >= 500) return "History full. Contact your manager.";
  if (
    note.length > 600 ||
    ((cmd === "DONE" || cmd === "NOTE") && note.length < 3)
  )
    return (
      "Add a note of 3–600 characters. Example: DONE " + id + " Replaced washer"
    );
  if (
    (cmd === "START" && row.status !== "Open") ||
    (cmd === "DONE" && row.status !== "In progress") ||
    !["Open", "In progress"].includes(row.status)
  )
    return (
      id +
      " is " +
      row.status +
      ". " +
      (row.status === "Open"
        ? "Use START " + id + " first."
        : "Send LIST for active jobs.")
    );
  const status =
    cmd === "START" ? "In progress" : cmd === "DONE" ? "Resolved" : row.status;
  const now = Date.now();
  history.push({
    by: "Staff · WhatsApp",
    at: now,
    label:
      cmd === "START"
        ? "Work started"
        : cmd === "DONE"
          ? "Marked resolved"
          : "Note added",
    note,
    event: msg.id,
  });
  const r = await db
    .prepare(
      "UPDATE reports SET status=?,history=?,updated=?,revision=revision+1 WHERE id=? AND team=? AND revision=? AND EXISTS(SELECT 1 FROM staff WHERE phone=? AND team=?)",
    )
    .bind(
      status,
      JSON.stringify(history),
      now,
      row.id,
      team,
      row.revision,
      msg.from,
      team,
    )
    .run();
  return r.meta.changes === 1
    ? id + " • " + (cmd === "NOTE" ? "Note saved" : status)
    : "Job changed. Send LIST to refresh.";
}
async function send(s: Settings, to: string, text: string) {
  const res = await fetch(
    "https://graph.facebook.com/" +
      s.WA_GRAPH_VERSION +
      "/" +
      s.WA_PHONE_ID +
      "/messages",
    {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      headers: {
        authorization: "Bearer " + s.WA_ACCESS_TOKEN,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body: text, preview_url: false },
      }),
    },
  );
  if (!res.ok) throw Error("Reply failed");
}
export async function webhook(req: Request, s: Settings, reply = send) {
  const response = (status: number, text = "") =>
    new Response(text, {
      status,
      headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" },
    });
  // Meta checks the callback before delivery credentials have to be available.
  // A successful challenge grants no access to signed message processing.
  if (req.method === "GET") {
    if (!s.WA_VERIFY_TOKEN) return response(503, "WhatsApp setup pending");
    const params = new URL(req.url).searchParams;
    if (!params.size)
      return response(
        200,
        "CampusFix webhook URL. Use this URL in Meta's WhatsApp configuration. This page does not confirm message delivery.",
      );
    const challenge = params.get("hub.challenge");
    return params.get("hub.mode") === "subscribe" &&
      (await acceptGrant(s.WA_VERIFY_TOKEN, params.get("hub.verify_token"))) &&
      challenge &&
      challenge.length < 256
      ? response(200, challenge)
      : response(403);
  }
  if (req.method !== "POST") return response(405);
  if (!configured(s) || !s.DB) return response(503, "WhatsApp setup pending");
  if (Number(req.headers.get("content-length")) > 1000000) return response(413);
  const raw = await req.arrayBuffer();
  if (raw.byteLength > 1000000) return response(413);
  if (!(await verified(req, raw, s.WA_APP_SECRET!))) return response(403);
  let data: Payload;
  try {
    data = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return response(400);
  }
  if (
    data?.object !== "whatsapp_business_account" ||
    !Array.isArray(data.entry)
  )
    return response(400);
  try {
    for (const e of data.entry)
      for (const c of e.changes || []) {
        if (
          c.field !== "messages" ||
          c.value?.metadata?.phone_number_id !== s.WA_PHONE_ID
        )
          continue;
        for (const msg of c.value?.messages || []) {
          const age = Date.now() / 1000 - Number(msg.timestamp);
          if (
            !Number.isFinite(age) ||
            age < -300 ||
            age > 1800 ||
            msg.type !== "text" ||
            !msg.id ||
            msg.id.length > 300 ||
            !/^[1-9]\d{7,14}$/.test(msg.from)
          )
            continue;
          const staff = await s.DB.prepare(
            "SELECT team FROM staff WHERE phone=?",
          )
            .bind(msg.from)
            .first<{ team: string }>();
          const answer = staff
            ? await command(s.DB, msg, staff.team)
            : await studentChat(
                s.DB,
                msg,
                s.WA_APP_SECRET!,
                new URL(req.url).origin,
              );
          if (answer) await reply(s, msg.from, answer);
        }
      }
    return response(200, "OK");
  } catch {
    return response(503, "Retry later");
  }
}
