// Run only while scripts/local-demo.mjs is running. Writes one labelled sample locally.
import assert from "node:assert/strict";
const student = "http://127.0.0.1:8791/api/reports",
  manager = "http://127.0.0.1:8792/api/reports";
const get = async (url) => (await fetch(url, { redirect: "error" })).json();
assert.equal((await get(student)).manager, false);
assert.equal((await get(manager)).manager, true);
assert.equal((await fetch(student + "?desk=1")).status, 403);
const form = new FormData();
for (const [k, v] of Object.entries({
  area: "Campus",
  category: "Water & plumbing",
  priority: "Normal",
  place: "Demo lab",
  title: "Sample · Leaking tap",
  details: "Water drips even when the tap is closed.",
}))
  form.set(k, v);
const headers = { "x-campusfix": "1" };
const reply = await fetch(student, {
  method: "POST",
  headers,
  body: form,
  redirect: "error",
});
assert.equal(reply.status, 200);
const { id } = await reply.json();
const row = async (url) => (await get(url)).reports.find((x) => x.id === id);
assert.equal((await row(manager + "?desk=1")).team, "Maintenance");
const patch = async (url, action, revision, note = "") =>
  (
    await fetch(url, {
      method: "PATCH",
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify({
        id,
        revision,
        action,
        note,
        desk: url === manager,
      }),
      redirect: "error",
    })
  ).status;
assert.equal(await patch(student, "start", 1), 403);
assert.equal(await patch(manager, "resolve", 1, "Too early"), 409);
assert.equal(await patch(manager, "start", 1), 200);
assert.equal(await patch(student, "comment", 1, "Old version"), 409);
assert.equal(await patch(manager, "resolve", 2, "Replaced washer."), 200);
assert.equal((await row(student)).status, "Resolved");
assert.equal(await patch(student, "reopen", 3, "Leak came back."), 200);
assert.equal(await patch(student, "withdraw", 4), 200);
assert.equal((await row(student)).status, "Withdrawn");
console.log(
  "Passed. Local roles, routing, state changes and stale edits work.",
);
