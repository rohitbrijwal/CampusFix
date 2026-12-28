// Only the server can read the active trial session. The browser sees an
// expiry, never the tester number or signing secret after setup.
const storageKey = "private/whatsapp-trial-v1";
const statusKey = "private/whatsapp-trial-result";
const utf = new TextEncoder();
type Store = { BUCKET?: R2Bucket; TRIAL_SEAL_KEY?: string };
type Trial = { tester: string; receiver: string; secret: string; until: string };
const aad = utf.encode(storageKey);
async function sealKey(cfg: Store) {
  if (!cfg.TRIAL_SEAL_KEY || !/^[a-f0-9]{64}$/.test(cfg.TRIAL_SEAL_KEY))
    throw new Error("Missing trial key");
  const bytes = Uint8Array.from(cfg.TRIAL_SEAL_KEY.match(/../g)!, v => parseInt(v,16));
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt","decrypt"]);
}
export async function startTrial(cfg: Store, tester: string, receiver: string, secret: string) {
  if (!cfg.BUCKET || !/^\+[1-9]\d{7,14}$/.test(tester) ||
      !/^\+[1-9]\d{7,14}$/.test(receiver) || tester===receiver || !/^[a-f0-9]{32}$/i.test(secret))
    throw new Error("Invalid settings");
  const until = new Date(Date.now() + 48 * 3600000).toISOString();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = utf.encode(JSON.stringify({ tester, receiver, secret, until }));
  const sealed = await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad},await sealKey(cfg),plain);
  const out = new Uint8Array(12 + sealed.byteLength);
  out.set(iv);
  out.set(new Uint8Array(sealed),12);
  await cfg.BUCKET.delete(statusKey);
  await cfg.BUCKET.put(storageKey,out);
  return until;
}
export async function endTrial(cfg: Store) {
  if (!cfg.BUCKET) throw new Error("Storage unavailable");
  await cfg.BUCKET.delete(storageKey);
  await cfg.BUCKET.delete(statusKey);
}
// Keep only the most recent test outcome, never the message, SID or phone.
export type TrialOutcome = { at: number; until: string; result: string; topic: string };
export async function lastTrial(cfg:Store,until:string) {
  const obj = await cfg.BUCKET?.get(statusKey);
  if (!obj) return null;
  const status = await obj.json<TrialOutcome>();
  return status.until===until ? status : null;
}
export async function recordTrial(cfg:Store,until:string,result:string,topic="") {
  await cfg.BUCKET?.put(statusKey, JSON.stringify({ at:Date.now(),until,result,topic }));
}
export async function activeTrial(cfg: Store, now = Date.now()): Promise<Trial | null> {
  if (!cfg.BUCKET || !cfg.TRIAL_SEAL_KEY) return null;
  const object = await cfg.BUCKET.get(storageKey);
  if (!object) return null;
  const data = new Uint8Array(await object.arrayBuffer());
  const decoded = await crypto.subtle.decrypt({name:"AES-GCM",iv:data.slice(0,12),additionalData:aad},
    await sealKey(cfg),data.slice(12));
  const trial: Trial = JSON.parse(new TextDecoder().decode(decoded));
  if (!(Date.parse(trial.until)>now)) {
    await endTrial(cfg);
    return null;
  }
  return trial;
}
