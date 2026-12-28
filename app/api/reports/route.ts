import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import {
  categories,
  areas,
  teams,
  priorities,
  routeTo,
  privateIssue,
  safety,
  issues,
  type Entry,
} from "../../models";
import type { reports } from "../../../db/schema";
export const dynamic = "force-dynamic";
type Row = typeof reports.$inferSelect;
const fail = (message: string, status = 400) =>
  Response.json(
    { error: message },
    { status, headers: { "cache-control": "private, no-store" } },
  );
const ok = (data: unknown) =>
  Response.json(data, { headers: { "cache-control": "private, no-store" } });
function safe(r: Row, uid: string) {
  const { owner, photo, history, ...record } = r;
  return {
    ...record,
    mine: owner === uid,
    photo: !!photo,
    history: (JSON.parse(history) as Entry[]).map(
      ({ at, by, label, note, rating }) => ({ at, by, label, note, rating }),
    ),
  };
}
class InputError extends Error {}
function field(
  raw: unknown,
  key: string,
  min: number,
  max: number,
  options?: readonly string[],
) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (
    value.length < min ||
    value.length > max ||
    (options && !options.includes(value)) ||
    /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(value)
  )
    throw new InputError("Check " + key + " and try again.");
  return value;
}
async function run(req: Request) {
  const user = await getChatGPTUser();
  if (!user) return fail("Sign in to CampusFix to view your reports.", 401);
  const db = env.DB;
  if (!db)
    return fail(
      "The report database is unavailable. Try again in a moment.",
      503,
    );
  const manager = (env.CAMPUSFIX_MANAGERS || "")
    .split(",")
    .some((v) => v.trim().toLowerCase() === user.email.toLowerCase());
  const uid = user.userId;
  const url = new URL(req.url);
  if (req.method === "GET") {
    const image = url.searchParams.get("photo");
    if (image) {
      const row = await db
        .prepare("SELECT owner,photo FROM reports WHERE id=?")
        .bind(image)
        .first<{ owner: string; photo: string | null }>();
      if (!row?.photo || (!manager && row.owner !== uid))
        return fail("Photo not found.", 404);
      const file = await env.BUCKET?.get(row.photo);
      if (!file) return fail("Photo not found.", 404);
      return new Response(file.body, {
        headers: {
          "Content-Type": "image/jpeg",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, no-store",
          "Cross-Origin-Resource-Policy": "same-origin",
        },
      });
    }
    const desk = url.searchParams.get("desk") === "1";
    if (desk && !manager) return fail("Team access is required.", 403);
    const data = desk
      ? db.prepare("SELECT * FROM reports ORDER BY updated DESC")
      : db
          .prepare("SELECT * FROM reports WHERE owner=? ORDER BY updated DESC")
          .bind(uid);
    const result = await data.all<Row>();
    return ok({
      display: user.displayName,
      manager,
      reports: result.results.map((row) => safe(row, uid)),
    });
  }
  if (
    req.headers.get("x-campusfix") !== "1" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Please submit from this workspace.", 403);
  const now = Date.now();
  if (req.method === "POST") {
    const recent = await db
      .prepare("SELECT count(*) AS n FROM reports WHERE owner=? AND created>?")
      .bind(uid, now - 600000)
      .first<{ n: number }>();
    if ((recent?.n ?? 0) >= 10)
      return fail(
        "Ten reports sent in ten minutes. Please wait before adding more.",
        429,
      );
    if (Number(req.headers.get("content-length")) > 3600000)
      return fail("Please choose a smaller image.", 413);
    const input = await req.formData();
    const title = field(input.get("title"), "title", 4, 90);
    const place = field(input.get("place"), "location", 2, 115);
    const details = field(input.get("details"), "description", 8, 1200);
    if (privateIssue([title, place, details].join(" "))) return fail(safety);
    const area = field(input.get("area"), "area", 1, 15, areas);
    const category = field(
      input.get("category"),
      "category",
      1,
      40,
      categories,
    );
    const priority = field(
      input.get("priority"),
      "priority",
      1,
      15,
      priorities,
    );
    if (
      area === "Civic" &&
      !issues.slice(0, 7).some((i) => i.category === category)
    )
      return fail("Select a civic category or switch to Campus.");
    const id = crypto.randomUUID(),
      team = routeTo(area, category);
    const timeline: Entry[] = [
      { at: now, label: "Report submitted", by: "Reporter", note: "" },
      { at: now, label: "Routed to " + team, by: "CampusFix", note: "" },
    ];
    const photo = input.get("photo");
    let key: string | null = null;
    if (photo && typeof photo !== "string" && photo.size) {
      if (!env.BUCKET)
        return fail(
          "Photo storage is unavailable. Remove the photo or retry later.",
          503,
        );
      if (photo.size > 3000000 || photo.type !== "image/jpeg")
        return fail("Upload a JPEG up to 3 MB.");
      const bytes = new Uint8Array(await photo.arrayBuffer());
      if (
        bytes[0] !== 255 ||
        bytes[1] !== 216 ||
        bytes[2] !== 255 ||
        bytes[bytes.length - 2] !== 255 ||
        bytes[bytes.length - 1] !== 217
      )
        return fail("This photo could not be read.");
      key = "reports/" + id + ".jpg";
      await env.BUCKET.put(key, bytes, {
        httpMetadata: { contentType: "image/jpeg" },
      });
    }
    try {
      await db
        .prepare(
          "INSERT INTO reports (id,owner,title,place,area,category,priority,details,team,status,photo,history,created,updated,revision) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)",
        )
        .bind(
          id,
          uid,
          title,
          place,
          area,
          category,
          priority,
          details,
          team,
          "Open",
          key,
          JSON.stringify(timeline),
          now,
          now,
        )
        .run();
    } catch (e) {
      if (key) await env.BUCKET?.delete(key);
      throw e;
    }
    return ok({ id });
  }
  const payload = (await req.json()) as Record<string, unknown>;
  if (!payload || typeof payload !== "object") return fail("Missing update.");
  const id = field(payload.id, "report ID", 36, 36);
  const row = await db
    .prepare("SELECT * FROM reports WHERE id=?")
    .bind(id)
    .first<Row>();
  if (!row || (!manager && row.owner !== uid))
    return fail("Report not found.", 404);
  if (row.revision !== payload.revision)
    return fail("This report changed. Refresh and try again.", 409);
  const action = field(payload.action, "action", 1, 20, [
    "assign",
    "start",
    "resolve",
    "withdraw",
    "reopen",
    "comment",
    "feedback",
  ]);
  const note = field(
    payload.note,
    "update note",
    ["reopen", "resolve", "comment"].includes(action) ? 3 : 0,
    600,
  );
  if (privateIssue(note)) return fail(safety);
  if (["assign", "start", "resolve"].includes(action) && !manager)
    return fail("Only the team can do this.", 403);
  if (action === "withdraw" && row.owner !== uid)
    return fail("Only the reporter can withdraw this issue.", 403);
  const active = row.status === "Open" || row.status === "In progress";
  let status = row.status,
    team = row.team,
    label = "";
  const history: Entry[] = JSON.parse(row.history);
  if (history.length >= 500)
    return fail("History limit reached. Submit a follow-up report.", 409);
  if (action === "feedback") {
    if (row.owner !== uid)
      return fail("Only the reporter can rate a repair.", 403);
    if (
      !Number.isInteger(payload.rating) ||
      Number(payload.rating) < 1 ||
      Number(payload.rating) > 5
    )
      return fail("Choose a rating from 1 to 5.");
    if (
      status !== "Resolved" ||
      [...history]
        .reverse()
        .find((e) => e.rating || e.label === "Marked resolved")?.rating
    )
      return fail("Feedback is available once per resolution.", 409);
    label = "Repair rated";
  }
  if (action === "comment" && row.status !== "Withdrawn") label = "Note added";
  if (action === "assign" && active) {
    team = field(payload.team, "team", 1, 50, teams);
    if (team === row.team) return fail("Choose another team.");
    label = "Assigned to " + team;
  }
  if (action === "start" && row.status === "Open") {
    status = "In progress";
    label = "Work started";
  }
  if (action === "resolve" && row.status === "In progress") {
    status = "Resolved";
    label = "Marked resolved";
  }
  if (action === "withdraw" && active) {
    status = "Withdrawn";
    label = "Report withdrawn";
  }
  if (action === "reopen" && row.status === "Resolved") {
    status = "Open";
    label = "Reopened";
  }
  if (!label)
    return fail("That change is unavailable for the current status.", 409);
  history.push({
    at: now,
    ...(action === "feedback" ? { rating: Number(payload.rating) } : {}),
    by:
      action === "withdraw" ||
      action === "feedback" ||
      !manager ||
      (payload.desk !== true &&
        row.owner === uid &&
        ["comment", "reopen"].includes(action))
        ? "Reporter"
        : "Team desk",
    label,
    note,
  });
  const changed = await db
    .prepare(
      "UPDATE reports SET status=?,team=?,history=?,updated=?,revision=revision+1 WHERE id=? AND revision=?",
    )
    .bind(status, team, JSON.stringify(history), now, id, row.revision)
    .run();
  if (changed.meta.changes !== 1)
    return fail(
      "Someone else updated this report. Refresh and try again.",
      409,
    );
  return ok({ id });
}
async function handle(req: Request) {
  try {
    return await run(req);
  } catch (e) {
    if (e instanceof InputError) return fail(e.message);
    if (e instanceof SyntaxError) return fail("Check the request format.");
    return fail("Unable to access this report. Please retry.", 500);
  }
}
export const GET = handle;
export const POST = handle;
export const PATCH = handle;
