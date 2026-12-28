"use client";
import { useInitialRequest } from "./useInitialRequest";
import { useState, useEffect, type FormEvent } from "react";
import { teams, issues } from "./models";
import type { TrialOutcome } from "./trial-session";
type Person = { name: string; phone: string; team: string };
type StaffData = {
  staff: Person[];
  connected: boolean;
  verificationReady: boolean;
  remaining: string[];
  trialAvailable: boolean;
  trialUntil: string | null;
  trialOutcome: TrialOutcome | null;
};
function TrialPanel({until,outcome}:{until:string|null;outcome:TrialOutcome|null}) {
  const [expires, setExpires] = useState(until);
  const [last,setLast] = useState(outcome);
  const [opened,setOpened] = useState(false);
  const topic = issues.find(i=>i.key===last?.topic);
  useEffect(()=>{
    if (!expires || !opened) return;
    let stale=false;
    const refresh=async()=>{
      if(document.hidden) return;
      try{
        const res=await fetch("/api/staff",{cache:"no-store"});
        if (!res.ok) return;
        const current=await res.json() as StaffData;
        if (!stale) {setLast(current.trialOutcome);setExpires(current.trialUntil);}
      }catch{/* keep the last timestamp visible while offline */}
    };
    void refresh();
    const id=setInterval(refresh,8000);
    return ()=>{stale=true;clearInterval(id);};
  },[expires,opened]);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  async function update(form?:HTMLFormElement) {
    setSaving(true);
    setError("");
    try {
      const body = JSON.stringify({action:"sandbox",...(form?Object.fromEntries(new FormData(form)):{})});
      form?.reset();
      const res=await fetch("/api/staff",{method:form?"POST":"DELETE",cache:"no-store",
        headers:{"x-campusfix":"1","content-type":"application/json"},body});
      const value=await res.json() as {error?:string;until:string|null};
      if (!res.ok) throw new Error(value.error || "Trial setup failed.");
      setExpires(value.until);
      setLast(null);
    } catch (e) { setError(e instanceof Error ? e.message : "Please retry."); }
    finally {setSaving(false);}
  }
  return <details className="waSetup" onToggle={e=>setOpened(e.currentTarget.open)}>
    <summary>Twilio sandbox · {expires?"Configured":"Single tester"}</summary>
    <p>Private WhatsApp demo for one verified phone. This only suggests topics. Student accounts and staff queues stay separate.</p>
    {expires ? <>
      <p>Trial settings active until {new Date(expires).toLocaleString()}. Send a sample issue from the linked device. This panel refreshes every eight seconds while open.</p>
      <div className="notice" role="status">
        <b>{last ? last.result+" · "+new Date(last.at).toLocaleTimeString() : "Waiting for a WhatsApp test"}</b>
        {topic && <p><a href={"/bot?topic="+topic.key}>{topic.category} → {topic.team}</a></p>}
        <p>The trial can receive messages here. Twilio limits custom WhatsApp replies. No report is filed.</p>
      </div>
      <button className="outline" disabled={saving} onClick={()=>update()}>Disconnect sandbox</button>
    </> : <form autoComplete="off" className="form" onSubmit={e=>{e.preventDefault();void update(e.currentTarget);}}>
      <label>Verified test phone<input type="tel" aria-label="Verified test phone" name="tester" required maxLength={16} placeholder="+91…"/></label>
      <label>Twilio sandbox number<input type="tel" aria-label="Twilio sandbox number" name="receiver" required maxLength={16} placeholder="+1…"/></label>
      <label>Trial signing token<input type="password" aria-label="Trial signing token" name="secret" autoComplete="off" required minLength={32} maxLength={32}/></label>
      <p>Only use a dedicated trial account. The server encrypts this session, rejects it after 48 hours and removes it on the next check. Disconnect to remove it immediately.</p>
      <button type="submit" className="primary" disabled={saving}>Enable 48-hour demo</button>
    </form>}
    {error && <p role="alert">{error}</p>}
  </details>;
}
export function Staff() {
  const [grant, setGrant] = useState("");
  useEffect(() => {
    if (!grant) return;
    const timer = setTimeout(() => setGrant(""), 600000);
    return () => clearTimeout(timer);
  }, [grant]);
  async function getGrant() {
    setError(""); setBusy(true); setGrant("");
    try {
      const res = await fetch("/api/staff", {
        method: "POST", cache:"no-store",
        headers: { "x-campusfix":"1", "content-type":"application/json" },
        body: JSON.stringify({action:"verifyCallback"})
      });
      const result = await res.json() as {grant?:string};
      if (!res.ok || !result.grant) throw new Error();
      setGrant(result.grant);
    } catch { setError("Verification code unavailable. Please retry."); }
    finally {setBusy(false);}
  }
  const [data, setData] = useState<StaffData>(),
    [copied, setCopied] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [remove, setRemove] = useState("");
  async function sync(method = "GET", body?: unknown) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/staff", {
        method,
        cache: "no-store",
        headers: { "x-campusfix": "1", "content-type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const p = (await r.json()) as StaffData & { error?: string };
      if (!r.ok) throw new Error(p.error || "Could not save staff.");
      setData(p);
      setRemove("");
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please retry.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  useInitialRequest(() => sync());
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      person = Object.fromEntries(new FormData(form));
    if (await sync("POST", person)) form.reset();
  }
  return (
    <div className="content staff">
      <div className="notice">
        {data
          ? data.connected
            ? "WhatsApp credentials configured. Verify delivery with an approved number."
            : "WhatsApp setup pending. You can prepare the employee list. No messages are sent."
          : "Loading staff…"}
      </div>
      {data?.trialAvailable && <TrialPanel until={data.trialUntil} outcome={data.trialOutcome}/>}
      {data && (
        <details className="waSetup" open={!data.connected}>
          <summary>Connect WhatsApp Business</summary>
          <p>
            {data.verificationReady
              ? "Ready for Meta’s callback check. Confirm verification in the Meta dashboard."
              : "Set a private verify token on the server first."}
          </p>
          <label>
            Callback URL
            <input
              readOnly
              aria-label="Callback URL"
              onFocus={(e) => e.target.select()}
              value={window.location.origin + "/api/whatsapp"}
            />
          </label>
          <div>
            <button
              type="button"
              className="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    window.location.origin + "/api/whatsapp",
                  );
                  setCopied(true);
                } catch {
                  setError(
                    "Select the callback URL above and copy it manually.",
                  );
                }
              }}
            >
              {copied ? "Copied" : "Copy URL"}
            </button>
            {data.verificationReady && <button type="button" className="outline" disabled={busy} onClick={getGrant}>Create 10-minute verify code</button>}
            <a
              target="_blank"
              rel="noopener noreferrer"
              href="https://developers.facebook.com/apps/"
            >
              Open Meta dashboard ↗
            </a>
          </div>
          {grant && <label>Temporary verify code
            <input readOnly autoComplete="off" aria-label="Temporary verify code" value={grant} onFocus={e=>e.currentTarget.select()} />
            <p>Paste only into Meta’s Verify token field within 10 minutes. Close this window to hide the code.</p>
          </label>}
          {data.remaining.length > 0 && (
            <p>
              <b>Still required</b> · {data.remaining.join(" · ")}
            </p>
          )}
          <p>
            In Meta, verify the callback and subscribe to <b>messages</b>. Keep
            tokens out of staff fields. After setup, send <b>HELP</b> from an
            approved number to test replies.
          </p>
        </details>
      )}
      <p>
        Add only approved employee numbers. Saving an existing number changes
        its team. Each number can access one queue.
      </p>
      <form className="form" onSubmit={submit}>
        <div className="cols">
          <label>
            Employee name
            <input name="name" minLength={2} maxLength={48} required />
          </label>
          <label>
            WhatsApp number
            <input
              name="phone"
              type="tel"
              required
              placeholder="+91 …"
              maxLength={22}
            />
          </label>
        </div>
        <label>
          Assigned team
          <select name="team" required defaultValue="">
            <option value="">Choose a team</option>
            {teams.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <button className="primary" disabled={busy || !data}>
          Save employee
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {data?.staff.map((row) => (
        <div key={row.phone} className="staffRow">
          <span>
            <b>{row.name}</b> · {row.team}
            <br />+{row.phone}
          </span>
          {remove === row.phone ? (
            <>
              <button
                className="danger"
                disabled={busy}
                onClick={() => sync("DELETE", { phone: row.phone })}
              >
                Confirm removal
              </button>
              <button onClick={() => setRemove("")}>Cancel</button>
            </>
          ) : (
            <button className="outline" onClick={() => setRemove(row.phone)}>
              Remove
            </button>
          )}
        </div>
      ))}
      <h3>Staff commands</h3>
      <p>
        After setup, send <b>LIST</b> for active jobs. Use the reference shown
        in the reply.
      </p>
      <pre>
        VIEW CF-A123456{"\n"}START CF-A123456{"\n"}NOTE CF-A123456 Checking
        valve{"\n"}DONE CF-A123456 Fixed leak
      </pre>
    </div>
  );
}
