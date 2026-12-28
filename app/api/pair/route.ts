import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { configured } from "../../whatsapp";
import { newCode } from "../../student-chat";
export const dynamic = "force-dynamic";
const answer = (v: unknown, status = 200) =>
  Response.json(v, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
async function handle(req: Request) {
  const user = await getChatGPTUser();
  if (!user) return answer({ error: "Sign in first." }, 401);
  const db = env.DB;
  if (!db) return answer({ error: "Unavailable." }, 503);
  if (
    req.method !== "GET" &&
    (req.headers.get("x-campusfix") !== "1" ||
      req.headers.get("sec-fetch-site") === "cross-site")
  )
    return answer({ error: "Use CampusFix." }, 403);
  if (req.method === "DELETE")
    await db
      .prepare("DELETE FROM chat_links WHERE owner=?")
      .bind(user.userId)
      .run();
  const state = await db
    .prepare(
      "SELECT expires FROM chat_links WHERE owner=? AND sender IS NOT NULL AND expires>?",
    )
    .bind(user.userId, Date.now())
    .first<{ expires: number }>();
  const ready = configured(env);
  if (req.method === "POST" && !ready)
    return answer({ error: "WhatsApp is not connected." }, 503);
  const code =
    req.method === "POST" && !state ? await newCode(db, user.userId) : null;
  return answer({ ready, linked: !!state, code });
}
export const GET = handle;
export const DELETE = handle;
export const POST = handle;
