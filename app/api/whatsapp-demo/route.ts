import { env } from "cloudflare:workers";
import { trialWebhook } from "../../trial-whatsapp";
import { activeTrial, recordTrial } from "../../trial-session";

export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (env.TRIAL_SEAL_KEY && !env.TWILIO_TRIAL_AUTH_TOKEN) {
    if (!req.headers.has("x-twilio-signature")) return new Response(null, {status:403});
    try {
      const trial = await activeTrial(env);
      if (!trial) return new Response(null,{status:503});
      return await trialWebhook(req,{...trial, record:(result,topic)=>
        recordTrial(env,trial.until,result,topic).catch(()=>{})});
    } catch {
      return new Response(null,{status:503});
    }
  }
  return trialWebhook(req, {
    secret: env.TWILIO_TRIAL_AUTH_TOKEN,
    tester: env.TWILIO_TRIAL_FROM,
    until: env.TWILIO_TRIAL_UNTIL,
  });
}
