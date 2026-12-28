// Offline, synthetic WhatsApp trial requests. There are no network calls.
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { trialWebhook } from "../app/trial-whatsapp.ts";
import { startTrial, activeTrial, endTrial, lastTrial, recordTrial } from "../app/trial-session.ts";
const url = "https://campusfix-rb-workspace.balancedcacao32.chatgpt.site/api/whatsapp-demo";
const cfg = { secret:randomUUID(), tester:"+12025550101", until:new Date(Date.now()+60000).toISOString() };
function req(Body, more = {}, bad = false, path = url, extra = "") {
  const fields = { Body, From:"whatsapp:"+cfg.tester, To:"whatsapp:+12025550102",
    MessageSid:"SM"+randomUUID().replaceAll("-",""), NumMedia:"0", Other:"a+b & z", ...more };
  const sign = createHmac("sha1",cfg.secret).update(url);
  for(const k of Object.keys(fields).sort()) sign.update(k).update(fields[k]);
  if (bad) fields.Body += "!";
  return new Request(path,{method:"POST", body:new URLSearchParams(fields).toString()+extra,
    headers:{"Content-Type":"application/x-www-form-urlencoded; charset=UTF-8","X-Twilio-Signature":sign.digest("base64")}});
}
const response = async (...args) => {
  const r=await trialWebhook(req(...args),cfg);
  assert.equal(r.status,200);
  return r.text();
};
for(const [msg,expected] of [
  ["HELP",/CampusFix demo/], ["LIST",/water · Water &amp; plumbing/],
  ["  Hostel ke bathroom mein nal se paani leak ho raha hai  ",/Water &amp; plumbing → Maintenance/],
  ["लाइब्रेरी में वाई-फाई नहीं चल रहा",/IT support/],["ragging",/1800/],
  ["STATUS CF-ABCDEF0",/No changes made/],["REPORT wifi | Test | Demo",/No changes made/],
  ["START CF-1234567",/No changes made/],["<tag> wifi",/IT support/]
]) {
  const xml=await response(msg);
  assert.match(xml,expected);
  assert.doesNotMatch(xml,/<tag>|ABCDEF0|1234567/);
  assert.ok(xml.length<1550);
}
for (const more of [{From:"whatsapp:+12025550103"},{MessageStatus:"sent"},{To:"+12025550102"},{NumMedia:"1"}])
  assert.equal(await response("HELP",more),"<Response/>");
assert.equal((await trialWebhook(req("HELP"),{})).status,503);
assert.equal((await trialWebhook(req("HELP"),cfg,Date.now()+90000)).status,503);
assert.equal((await trialWebhook(req("HELP",{},true),cfg)).status,403);
assert.equal((await trialWebhook(req("HELP",{},false,url+"?a=1"),cfg)).status,403);
assert.equal((await trialWebhook(req("HELP",{},false,url,"&Body=again"),cfg)).status,400);
assert.equal((await trialWebhook(req("x".repeat(33000)),cfg)).status,413);
console.log("PASS Twilio trial · 19 local checks on replies, single tester, expiry, signature, form fields, size and isolation. No external sends.");
const randomKey=()=>randomUUID().replaceAll("-","");
const store = new Map();
const vault = {TRIAL_SEAL_KEY:randomKey()+randomKey(),BUCKET:{
  put:async(k,v)=>store.set(k,v),
  get:async k=>store.has(k)?{arrayBuffer:async()=>store.get(k).buffer,json:async()=>JSON.parse(store.get(k))}:null,
  delete:async k=>store.delete(k),
}};
cfg.secret=randomKey();
const receiver="+12025550102";
assert.equal(await activeTrial(vault),null);
const until=await startTrial(vault,cfg.tester,receiver,cfg.secret);
const stored=Buffer.from([...store.values()][0]);
for(const t of [cfg.tester,receiver,cfg.secret])assert.equal(stored.includes(t),false);
const session=await activeTrial(vault);
assert.equal(session.until,until);
session.record=(result,topic)=>recordTrial(vault,until,result,topic);
assert.match(await (await trialWebhook(req("Hostel wifi down"),session)).text(),/IT support/);
const receipt=await lastTrial(vault,until);
assert.equal(receipt.topic,"wifi");
assert.equal(receipt.result,"Topic matched");
assert.equal(JSON.stringify(receipt).includes("Hostel"),false);
await trialWebhook(req("Hostel ke bathroom mein nal se paani leak ho raha hai",{MessageStatus:"received"}),session);
assert.equal((await lastTrial(vault,until)).topic,"water");
assert.equal(await (await trialWebhook(req("HELP",{To:"whatsapp:+12025550104"}),session)).text(),"<Response/>");
assert.equal(await activeTrial(vault,Date.parse(until)+1),null);
assert.equal(store.size,0);
await startTrial(vault,cfg.tester,receiver,cfg.secret);
await endTrial(vault);
assert.equal(await activeTrial(vault),null);
console.log("PASS temporary settings round-trip, private fields, assigned destination, expiry cleanup and disconnect.");
