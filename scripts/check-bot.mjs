// Offline contract test. Signed synthetic webhooks and an injected reply collector.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { createHmac, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { webhook, verificationGrant } from "../app/whatsapp.ts";
import { newCode } from "../app/student-chat.ts";
import { issues, suggest, privateIssue } from "../app/models.ts";
const db = new DatabaseSync(":memory:");
for (const f of readdirSync("drizzle")
  .filter((f) => f.endsWith(".sql"))
  .sort())
  db.exec(readFileSync("drizzle/" + f, "utf8"));
const DB = {
  prepare(sql) {
    const stmt = db.prepare(sql);
    return {
      bind(...args) {
        return {
          first: () => stmt.get(...args),
          all: () => ({ results: stmt.all(...args) }),
          run: () => ({ meta: stmt.run(...args) }),
        };
      },
    };
  },
};
const cfg = {
  DB,
  WA_GRAPH_VERSION: "v23.0",
  WA_PHONE_ID: "12345678",
  WA_ACCESS_TOKEN: "test-only",
  WA_VERIFY_TOKEN: "local-only",
  WA_APP_SECRET: randomUUID(),
};
const a = "12025550122",
  b = "12025550123";
db.prepare("INSERT INTO staff VALUES (?,?,?,?)").run(
  a,
  "Local user",
  "Maintenance",
  0,
);
db.prepare("INSERT INTO staff VALUES (?,?,?,?)").run(
  b,
  "Other employee",
  "IT support",
  0,
);
db.prepare("INSERT INTO reports VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(
  "acbacba0-1111-1111-1111-111111111111",
  "private",
  "Desk",
  "Room 1",
  "Campus",
  "Furniture",
  "Normal",
  "Loose",
  "Maintenance",
  "Open",
  null,
  "[]",
  0,
  0,
  1,
);
const url = "https://test.invalid/api/whatsapp";
const sent = [];
const replies = async (s, phone, msg) => sent.push({ phone, msg });
async function event(
  body,
  from = a,
  id = randomUUID(),
  valid = true,
  age = 0,
  phone = cfg.WA_PHONE_ID,
) {
  const raw = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            field: "messages",
            value: {
              metadata: { phone_number_id: phone },
              messages: [
                {
                  type: "text",
                  id,
                  from,
                  timestamp: String(Math.floor(Date.now() / 1000) - age),
                  text: { body },
                },
              ],
            },
          },
        ],
      },
    ],
  });
  const mac = createHmac("sha256", valid ? cfg.WA_APP_SECRET : "incorrect")
    .update(raw)
    .digest("hex");
  return (
    await webhook(
      new Request(url, {
        method: "POST",
        headers: { "x-hub-signature-256": "sha256=" + mac },
        body: raw,
      }),
      cfg,
      replies,
    )
  ).status;
}
assert.equal((await webhook(new Request(url), {}, replies)).status, 503);
const onlyVerifier = { WA_VERIFY_TOKEN: cfg.WA_VERIFY_TOKEN };
const checkURL =
  url + "?hub.mode=subscribe&hub.verify_token=local-only&hub.challenge=019123";
const preflight = await webhook(new Request(checkURL), onlyVerifier, replies);
const validGrant=await verificationGrant(cfg.WA_VERIFY_TOKEN);
for(const [token,status] of [
  [validGrant,200], [validGrant.slice(0,-2)+"xx",403],
  [await verificationGrant("different secret"),403],
  [await verificationGrant(cfg.WA_VERIFY_TOKEN, Date.now()-601000),403]
]){
 const result=await webhook(new Request(checkURL.replace("local-only",token)),onlyVerifier,replies);
 assert.equal(result.status,status);
 if(status===200)assert.equal(await result.text(),"019123");
}
console.log("PASS temporary callback grant, malformed, invalid and expired grants.");
assert.equal(preflight.status, 200);
assert.equal(await preflight.text(), "019123");
assert.equal(
  (
    await webhook(
      new Request(checkURL.replace("local-only", "invalid")),
      onlyVerifier,
      replies,
    )
  ).status,
  403,
);
assert.equal(
  (
    await webhook(
      new Request(checkURL.replace("subscribe", "wrong")),
      onlyVerifier,
      replies,
    )
  ).status,
  403,
);
assert.equal(
  (
    await webhook(
      new Request(url, { method: "POST", body: "{}" }),
      onlyVerifier,
      replies,
    )
  ).status,
  503,
);
assert.equal(sent.length, 0);
console.log(
  "PASS • Verify-only setup returned the exact challenge, rejected wrong token/mode and kept messaging disabled.",
);
for (const [token, code] of [
  ["wrong", 403],
  ["local-only", 200],
]) {
  const r = await webhook(
    new Request(
      url +
        "?hub.mode=subscribe&hub.verify_token=" +
        token +
        "&hub.challenge=43",
    ),
    cfg,
    replies,
  );
  assert.equal(r.status, code);
  if (code === 200) assert.equal(await r.text(), "43");
}
assert.equal(await event("LIST", a, "x", false), 403);
assert.equal(await event("LIST", "12025550100"), 200);
assert.match(sent.at(-1).msg, /Campus topics/);
assert.doesNotMatch(sent.at(-1).msg, /Room 1|ACBACBA/);
sent.length = 0;
await event("LIST", a, "x", true, 2000);
await event("LIST", a, "x", true, 0, "99999999");
assert.equal(sent.length, 0);
const cmd = async (s, from = a, id) => {
  assert.equal(await event(s, from, id), 200);
  return sent.at(-1).msg;
};
assert.match(await cmd("hi"), /START/);
assert.match(await cmd("LIST"), /Desk/);
assert.doesNotMatch(await cmd("LIST", b), /Desk/);
assert.doesNotMatch(await cmd("view ACBACBA", b), /Room/);
assert.match(await cmd("VIEW CF-ACBACBA"), /Room 1/);
assert.match(await cmd("DONE ACBACBA fixed"), /first/);
assert.match(await cmd("START ACBACBA"), /In progress/);
await cmd("NOTE ACBACBA Part replaced", a, "duplicate");
const count = sent.length;
await cmd("NOTE ACBACBA Part replaced", a, "duplicate");
assert.equal(count, sent.length);
await cmd("DONE ACBACBA", a);
assert.equal(
  db.prepare("SELECT status FROM reports").get().status,
  "In progress",
);
assert.match(await cmd("DONE ACBACBA Leg replaced"), /Resolved/);
const r = db.prepare("SELECT * FROM reports").get();
assert.equal(r.revision, 4);
assert.equal(JSON.parse(r.history).length, 3);
db.exec("DELETE FROM staff");
const final = sent.length;
await event("LIST");
assert.equal(sent.length, final + 1);
assert.match(sent.at(-1).msg, /Campus topics/);
assert.doesNotMatch(sent.at(-1).msg, /ACBACBA/);
console.log(
  "PASS • Webhook verification, signatures, expiry, phone, sender and team checks, list, view, transitions, retry, notes, resolution and revocation. External sends: 0.",
);
const student = "12025550111",
  stranger = "12025550112";
for (const topic of issues) assert.equal(suggest(topic.key)[0].key, topic.key);
for (const [text, key] of [
  ["hostel wifi nahi chal raha", "wifi"],
  ["बस नहीं आई", "bus"],
  ["RO ka pani nahi aa raha", "cooler"],
  ["mess ka khana kharab hai", "mess"],
  ["lab projector not working", "projector"],
  ["library ke samne paani leak", "water"],
  ["hostel mein pankha kharab hai", "air"],
  ["toilet flush broken", "washroom"],
  ["Hostel ke bathroom mein nal se paani leak ho raha hai", "water"],
  ["The tap in the restroom is dripping", "water"],
  ["हॉस्टल के शौचालय में नल से पानी टपक रहा है", "water"],
  ["Toilet drain is blocked", "water"],
  ["Washroom mein pani nahi aa raha", "water"],
  ["washroom ka bulb kharab hai", "power"],
  ["Bathroom ka door lock jam hai", "building"],
  ["Washroom lift ke paas soap nahi hai", "washroom"],
  ["Bathroom is dirty", "washroom"],
  ["Washroom ka flush kharab hai", "washroom"],
  ["RO water cooler is leaking in hostel", "cooler"],
  ["AC leaking water in classroom", "air"],
  ["toilet ke bahar drinking water filter", "cooler"],
  ["library bathroom fan isn't working", "air"],
  ["पुस्तकालय में वाई-फाई नहीं चल रहा", "wifi"],
  ["Hostel ke bathroom mein cockroach hai", "pest"],
  ["fees receipt nahi mili", "accounts"],
  ["लिफ्ट बंद है", "access"],
]) {
  assert.equal(suggest(text)[0]?.key, key, text);
}
assert.equal(privateIssue("ragging in hostel"), true);
assert.match(await cmd("HELP", student), /Student help/);
assert.match(
  await cmd("Hostel ke bathroom mein nal se paani leak ho raha hai", student),
  /Water & plumbing → Maintenance/,
);
assert.match(
  await cmd("REPORT wifi | Library | Student internet down", student),
  /Sign in/,
);
assert.match(await cmd("STATUS CF-ACBACBA", student), /Sign in/);
const code = await newCode(DB, "student1");
assert.match(await cmd("LINK " + code, student), /24 hours/);
assert.match(await cmd("LINK " + code, stranger), /expired/);
assert.match(
  await cmd("REPORT wifi | Library | Student internet down", student, "msg-1"),
  /IT support/,
);
assert.match(
  await cmd("REPORT wifi | Library | Student internet down", student, "msg-1"),
  /Already saved/,
);
assert.match(
  await cmd("REPORT hostel | Hostel | Ragging in hostel", student),
  /1800/,
);
assert.equal(
  db.prepare("SELECT count(*) AS n FROM reports WHERE owner='student1'").get()
    .n,
  1,
);
const ref = (await cmd("MY", student)).match(/CF-\w{7}/)[0];
assert.match(await cmd("STATUS " + ref, student), /IT support/);
assert.match(await cmd("STATUS CF-ACBACBA", student), /No matching/);
assert.match(await cmd("STATUS " + ref, stranger), /Sign in/);
assert.match(await cmd("UNLINK", student), /disconnected/);
assert.match(await cmd("MY", student), /Sign in/);
const expired = await newCode(DB, "old");
db.prepare("UPDATE chat_links SET expires=0 WHERE owner='old'").run();
assert.match(await cmd("LINK " + expired, student), /expired/);
assert.match(
  await cmd("LINK " + (await newCode(DB, "new")), stranger),
  /Linked/,
);
assert.match(await cmd("STATUS " + ref, stranger), /No matching/);
console.log(
  "PASS: public help, 28 topics, Hindi and Hinglish, privacy routing, signed-in phone link, code reuse and expiry, report, retry, status, ownership and unlink.",
);
