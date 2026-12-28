import { env } from "cloudflare:workers";
import { webhook } from "../../whatsapp";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  return webhook(req, env);
}
export async function POST(req: Request) {
  return webhook(req, env);
}
