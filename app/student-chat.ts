import {
  issues,
  suggest,
  privateIssue,
  safety,
  safetyHi,
  ref,
  type Entry,
} from "./models.ts";
import type { reports } from "../db/schema";
type Row = typeof reports.$inferSelect;
type Message = { from: string; id: string; text?: { body?: string } };
const encode = new TextEncoder();
const hex = (b: ArrayBuffer) =>
  [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, "0")).join("");
export const codeHash = async (code: string) =>
  hex(await crypto.subtle.digest("SHA-256", encode.encode(code)));
async function tag(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encode.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(await crypto.subtle.sign("HMAC", key, encode.encode(value)));
}
export async function newCode(db: D1Database, owner: string) {
  const code = crypto
    .randomUUID()
    .replaceAll("-", "")
    .slice(0, 16)
    .toUpperCase();
  const expires = Date.now() + 5 * 60 * 1000;
  const result = await db
    .prepare(
      "INSERT INTO chat_links(owner,code,sender,expires) VALUES(?,?,NULL,?) ON CONFLICT(owner) DO UPDATE SET code=excluded.code,sender=NULL,expires=excluded.expires WHERE chat_links.sender IS NULL OR chat_links.expires<=?",
    )
    .bind(owner, await codeHash(code), expires, Date.now())
    .run();
  return result.meta.changes ? code : null;
}
export async function studentChat(
  db: D1Database,
  msg: Message,
  secret: string,
  site: string,
) {
  const text = (msg.text?.body ?? "").trim();
  const sender = await tag(secret, "phone:" + msg.from);
  const [word = "", arg = ""] = text.split(/\s+/),
    verb = word.toUpperCase();
  const now = Date.now();
  const url = site + "/bot";
  const login =
    "Sign in at " +
    url +
    " and select Connect WhatsApp. Send LINK followed by your one-time code. Never share the code with another person.";
  const hi = /[\u0900-\u097f]/.test(text) || verb === "HINDI";
  if (privateIssue(text)) return hi ? safetyHi : safety;
  if (verb === "UNLINK") {
    await db
      .prepare("DELETE FROM chat_links WHERE sender=?")
      .bind(sender)
      .run();
    return "This WhatsApp number is disconnected. Your reports remain in CampusFix.";
  }
  if (verb === "LINK") {
    if (!/^[a-f0-9]{16}$/i.test(arg)) return login;
    await db
      .prepare("DELETE FROM chat_links WHERE sender=? AND expires<=?")
      .bind(sender, now)
      .run();
    const r = await db
      .prepare(
        "UPDATE chat_links SET sender=?,code=NULL,expires=? WHERE code=? AND expires>? AND NOT EXISTS(SELECT 1 FROM chat_links WHERE sender=? AND expires>?)",
      )
      .bind(
        sender,
        now + 86400000,
        await codeHash(arg.toUpperCase()),
        now,
        sender,
        now,
      )
      .run();
    return r.meta.changes === 1
      ? "Linked for 24 hours. Send MY for reports or REPORT wifi | Library | Internet is down. UNLINK disconnects this number."
      : "Code expired, already used or already linked. Check MY or send UNLINK before trying a fresh code.";
  }
  if (
    [
      "HELP",
      "MENU",
      "HI",
      "HELLO",
      "NAMASTE",
      "START",
      "1",
      "HINDI",
      "नमस्ते",
      "मदद",
    ].includes(verb) ||
    !text
  )
    return hi
      ? "CampusFix में आपका स्वागत है। समस्या लिखें या LIST भेजें। अपनी रिपोर्ट के लिए MY भेजें। खाता जोड़ने के लिए " +
          url
      : "CampusFix • Student help\nDescribe a problem in English, Hindi or Hinglish, or send LIST for all topics.\nREPORT wifi | Library | Internet keeps disconnecting\nMY • recent reports\nSTATUS CF-A123456 • track one report\nFor an urgent situation in India call 112. This is a student project.\n" +
          url;
  if (["LIST", "TOPICS", "CATEGORIES", "लिस्ट"].includes(verb))
    return (
      "Campus topics\n" +
      issues.map((i) => i.key + " · " + i.category).join("\n") +
      "\nREPORT topic | location | details\n" +
      url
    );
  if (
    ![
      "REPORT",
      "MY",
      "STATUS",
      "TRACK",
      "MINE",
      "स्थिति",
      "मेरी",
      "शिकायत",
    ].includes(verb)
  ) {
    const hit = suggest(text)[0];
    if (!hit)
      return (
        (hi
          ? "अपनी समस्या चुनने के लिए LIST भेजें। "
          : "Send LIST for campus topics, or choose a category here. ") + url
      );
    return (
      hit.category +
      " → " +
      hit.team +
      "\n" +
      (hi ? "शिकायत दर्ज करने के लिए " : "To file a report, send ") +
      "REPORT " +
      hit.key +
      " | " +
      (hi ? "जगह | समस्या" : "location | details") +
      "\n" +
      url +
      "?topic=" +
      hit.key
    );
  }
  const link = await db
    .prepare("SELECT owner FROM chat_links WHERE sender=? AND expires>?")
    .bind(sender, now)
    .first<{ owner: string }>();
  if (!link) return login;
  const owner = link.owner;
  if (["MY", "MINE", "मेरी"].includes(verb)) {
    const recent = (
      await db
        .prepare(
          "SELECT id,category,status FROM reports WHERE owner=? ORDER BY updated DESC LIMIT 5",
        )
        .bind(owner)
        .all<Row>()
    ).results;
    return (
      (recent
        .map((row) => ref(row.id) + " · " + row.category + " · " + row.status)
        .join("\n") || "No reports yet.") +
      "\n" +
      site
    );
  }
  if (!["REPORT", "शिकायत"].includes(verb)) {
    const key = arg.replace(/^cf-/i, "").toLowerCase();
    if (!/^[0-9a-f]{7}$/.test(key))
      return "Send STATUS followed by the reference shown in MY.";
    const found = (
      await db
        .prepare(
          "SELECT id,team,status,category FROM reports WHERE owner=? AND substr(id,1,7)=? LIMIT 2",
        )
        .bind(owner, key)
        .all<Row>()
    ).results;
    return found.length === 1
      ? ref(found[0].id) +
          " • " +
          found[0].status +
          "\n" +
          found[0].team +
          "\nOpen My reports to read updates, rate a repair or reopen it.\n" +
          site
      : "No matching reference in your reports. Try MY.";
  }
  const [key, place = "", ...parts] = text
    .slice(word.length)
    .trim()
    .split("|")
    .map((v) => v.trim());
  const item = issues.find(
    (i) =>
      i.key === key.toLowerCase() ||
      i.category.toLowerCase() === key.toLowerCase(),
  );
  const details = parts.join(" | ");
  if (
    !item ||
    place.length < 2 ||
    place.length > 115 ||
    details.length < 8 ||
    details.length > 1200 ||
    /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(text)
  )
    return "Use REPORT topic | location | description (8–1200 characters). Example: REPORT wifi | Main library | No internet on the first floor. Send LIST for topic codes.";
  const event = await tag(secret, "create:" + sender + ":" + msg.id);
  const id = [
    event.slice(0, 8),
    event.slice(8, 12),
    event.slice(12, 16),
    event.slice(16, 20),
    event.slice(20, 32),
  ].join("-");
  const history: Entry[] = [
    { at: now, label: "Report submitted", by: "Reporter · WhatsApp", note: "" },
    { at: now, label: "Routed to " + item.team, by: "CampusFix", note: "" },
  ];
  const title = item.category + " issue";
  const result = await db
    .prepare(
      "INSERT OR IGNORE INTO reports (id,owner,title,place,area,category,priority,details,team,status,photo,history,created,updated,revision) SELECT ?,?,?,?,'Campus',?,'Normal',?,?,'Open',NULL,?,?,?,1 WHERE (SELECT COUNT(*) FROM reports WHERE owner=? AND created>?)<10 AND EXISTS(SELECT 1 FROM chat_links WHERE sender=? AND owner=? AND expires>?)",
    )
    .bind(
      id,
      owner,
      title,
      place,
      item.category,
      details,
      item.team,
      JSON.stringify(history),
      now,
      now,
      owner,
      now - 600000,
      sender,
      owner,
      now,
    )
    .run();
  if (!result.meta.changes) {
    const same = await db
      .prepare("SELECT id FROM reports WHERE owner=? AND id=?")
      .bind(owner, id)
      .first();
    return same
      ? "Already saved • " + ref(id)
      : "Check the account link or wait before submitting more reports.";
  }
  return (
    ref(id) +
    " • Open\n" +
    item.category +
    " → " +
    item.team +
    "\nUse STATUS " +
    ref(id) +
    ". CampusFix tracks this internally. No external dispatch."
  );
}
