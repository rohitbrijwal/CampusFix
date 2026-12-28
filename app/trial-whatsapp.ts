import { issues, privateIssue, safety, safetyHi, suggest } from "./models.ts";

// The trial can only return static guidance to a single tester via TwiML.
// No database bindings, user accounts, staff commands or outbound API calls.
type Config = { secret?: string; tester?: string; until?: string; receiver?: string;
  record?: (result:string,topic?:string)=>Promise<void> };
const origin = "https://campusfix-rb-workspace.balancedcacao32.chatgpt.site";
const callback = origin + "/api/whatsapp-demo";
const chat = origin + "/bot";
const utf8 = new TextEncoder();
const xml = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function demoReply(body: string) {
  const input = body.trim();
  const hi = /[\u0900-\u097f]/.test(input) || /^hindi$/i.test(input);
  if (privateIssue(input)) return hi ? safetyHi : safety;
  if (/^(list|topics|लिस्ट)$/i.test(input))
    return "CampusFix demo\n" + issues.map(i => i.key + " · " + i.category).join("\n") + "\n" + chat;
  if (/^(report|status|my|mine|track|link|unlink|view|start|done|note|शिकायत|स्थिति)(\s|$)/i.test(input))
    return (hi ? "डेमो में कोई बदलाव नहीं हुआ। अपनी रिपोर्ट के लिए साइन इन करें। " :
      "Demo only. No changes made. Sign in to submit or track a report. ") + chat;
  const topic = suggest(input)[0];
  if (!topic)
    return hi ? "CampusFix डेमो। समस्या लिखें या लिस्ट भेजें। कोई निजी जानकारी न भेजें।\n" + chat :
      "CampusFix demo · Send a short issue in English, Hindi or Hinglish. Try “Hostel wifi down” or LIST. Avoid personal details.\n" + chat;
  return "CampusFix demo\n" + topic.category + " → " + topic.team + "\n" +
    (hi ? "रिपोर्ट दर्ज नहीं हुई। रिपोर्ट के लिए साइन इन करें।\n" :
      "No report filed. Review the topic and sign in here.\n") + chat + "?topic=" + topic.key;
}

export async function trialWebhook(req: Request, cfg: Config, now = Date.now()) {
  const response = (status: number, content = "") => new Response(content, {
    status, headers: { "cache-control": "no-store", "content-type": "text/xml; charset=utf-8" },
  });
  const disabled = !cfg.secret || !/^\+[1-9]\d{7,14}$/.test(cfg.tester || "") ||
    !(Date.parse(cfg.until || "") > now);
  if (req.method !== "POST") return response(405);
  if (disabled) return response(503);
  if (req.url !== callback) {
    await cfg.record?.("Unexpected callback address");
    return response(403);
  }
  if (!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers.get("content-type") || ""))
    return response(415);
  const sig = req.headers.get("x-twilio-signature") || "";
  if (!/^[A-Za-z0-9+/]{27}=$/.test(sig)) return response(403);
  if (Number(req.headers.get("content-length")) > 32768) return response(413);
  const reader = req.body?.getReader();
  if (!reader) return response(400);
  const decoder = new TextDecoder();
  let raw = "", size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 32768) { await reader.cancel(); return response(413); }
    raw += decoder.decode(value, { stream: true });
  }
  const params = new URLSearchParams(raw + decoder.decode());
  // Twilio's default form signature covers the exact HTTPS URL and every
  // form field sorted by name. Do not trim message text before verification.
  const keys = [...params.keys()].sort();
  if (new Set(keys).size !== keys.length) return response(400);
  const signed = callback + keys.map(k => k + params.get(k)).join("");
  const key = await crypto.subtle.importKey("raw", utf8.encode(cfg.secret!),
    { name: "HMAC", hash: "SHA-1" }, false, ["verify"]);
  if (!await crypto.subtle.verify("HMAC", key,
      Uint8Array.from(atob(sig), c => c.charCodeAt(0)), utf8.encode(signed))) {
    if (params.get("From")==="whatsapp:"+cfg.tester && params.get("To")==="whatsapp:"+cfg.receiver)
      await cfg.record?.("Signature rejected");
    return response(403);
  }
  if (params.get("From") !== "whatsapp:" + cfg.tester ||
      (cfg.receiver && params.get("To") !== "whatsapp:" + cfg.receiver) ||
      !/^whatsapp:\+[1-9]\d{7,14}$/.test(params.get("To") || "") ||
      !/^SM[a-f0-9]{32}$/i.test(params.get("MessageSid") || "") ||
      !params.has("Body") || !["", "received"].includes(params.get("MessageStatus") || "") ||
      (params.get("NumMedia") || "0") !== "0") {
    await cfg.record?.("Signed event outside the demo");
    return response(200, "<Response/>");
  }
  const input = params.get("Body")!.slice(0, 1800);
  const answer = demoReply(input);
  const hit = issues.find(i=>answer.includes("?topic="+i.key) && answer.endsWith("?topic="+i.key));
  await cfg.record?.(hit ? "Topic matched" : "Guidance prepared",hit?.key);
  return response(200, "<Response><Message>" + xml(answer) + "</Message></Response>");
}
