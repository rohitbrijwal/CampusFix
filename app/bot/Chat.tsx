"use client";
import { useInitialRequest } from "../useInitialRequest";
import NextImage from "next/image";
import DashboardLink from "../DashboardLink";
import { useEffect, useState, useRef, type FormEvent } from "react";
import {
  ArrowUp,
  ArrowLeft,
  Search,
  ChevronRight,
  RotateCcw,
  MessageCircle,
  ListFilter,
  ClipboardList,
  ShieldCheck,
  Languages,
  ArrowUpRight,
} from "lucide-react";
import {
  issues,
  groups,
  privateIssue,
  suggest,
  safety,
  safetyHi,
  ref,
  type Issue,
  type Session,
  type Report,
} from "../models";
import { Category, Dialog, NewIssue, Detail } from "../Dashboard";
type Line = {
  self?: boolean;
  message: string;
  topic?: Issue;
  draft?: string;
  safe?: boolean;
  records?: Report[];
  login?: boolean;
  options?: Issue[];
};
type Pair = { ready: boolean; linked: boolean; code?: string; error?: string };
const titles = ["wifi", "mess", "bus", "air", "water", "lab"];
const picks = titles.map((key) => issues.find((i) => i.key === key)!);
const hiNames = [
  "वाईफ़ाई",
  "मेस और खाना",
  "बस सेवा",
  "पंखा और एसी",
  "पानी और नल",
  "लैब और उपकरण",
];
const signIn = "/signin-with-chatgpt?return_to=";
function mark() {
  return (
    <svg className="botFace" aria-hidden="true" viewBox="0 0 58 58">
      <rect width="58" height="58" rx="18" fill="#6349dd" />
      <path d="M29 11v5" stroke="white" strokeWidth="3" />
      <circle cx="29" cy="10" r="3" fill="#ffce70" />
      <rect x="10" y="16" width="38" height="28" rx="13" fill="white" />
      <rect x="15" y="21" width="28" height="17" rx="8" fill="#2c2169" />
      <path
        d="M23 28v3m12-3v3"
        stroke="#a3fff2"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M19 42v6l9-5" fill="white" />
    </svg>
  );
}
export default function Chat({ topicKey }: { topicKey?: string }) {
  const [lines, setLines] = useState<Line[]>(() => {
    const initial = issues.find((issue) => issue.key === topicKey);
    return initial ? [{ message: initial.hint, topic: initial }] : [];
  }),
    [hi, setHi] = useState(false),
    [text, setText] = useState(""),
    [query, setQuery] = useState(""),
    [open, setOpen] = useState(false),
    [topic, setTopic] = useState<Issue | null>(null),
    [draft, setDraft] = useState(""),
    [browse, setBrowse] = useState(false);
  const [session, setSession] = useState<Session | null>(null),
    [selected, setSelected] = useState(""),
    [pair, setPair] = useState<Pair | null>(null),
    [wait, setWait] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const lang = (en: string, hindi: string) => (hi ? hindi : en);
  const push = (...entries: Line[]) =>
    setLines((prev) => [...prev, ...entries].slice(-36));
  async function reload() {
    try {
      const r = await fetch("/api/reports", { cache: "no-store" });
      if (r.status === 401 || r.redirected) {
        setSession(null);
        return null;
      }
      if (!r.ok) throw Error();
      const data = (await r.json()) as Session;
      setSession(data);
      return data;
    } catch {
      push({
        message: lang(
          "Reports are unavailable right now. You can still browse topics.",
          "अभी रिपोर्ट उपलब्ध नहीं हैं। आप विषय देख सकते हैं।",
        ),
      });
      return undefined;
    }
  }
  useInitialRequest(reload);
  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);
  const active = session?.reports.find((r) => r.id === selected);
  const filtered = issues.filter(
    (i) =>
      !query.trim() ||
      [i.key, i.category, i.hint, i.group, ...i.terms]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  function choose(i: Issue) {
    setBrowse(false);
    setQuery("");
    push(
      { self: true, message: i.category },
      {
        message: lang(
          "This goes to " +
            i.team +
            ". Add the exact location and what happened.",
          "इसकी टीम " + i.team + " है। रिपोर्ट में जगह और समस्या लिखें।",
        ),
        topic: i,
      },
    );
  }
  async function history(id = "") {
    const data = await reload();
    if (data === undefined) return;
    if (!data) {
      push({
        message: lang(
          "Sign in to see your own reports.",
          "अपनी रिपोर्ट देखने के लिए साइन इन करें।",
        ),
        login: true,
      });
      return;
    }
    const rows = id
      ? data.reports.filter((x) => ref(x.id) === id)
      : data.reports.slice(0, 4);
    push({
      message: rows.length
        ? lang("Here are your latest updates.", "आपकी रिपोर्ट की ताज़ा स्थिति।")
        : id
          ? lang(
              "No matching report in your account.",
              "यह रिपोर्ट आपके खाते में नहीं मिली।",
            )
          : lang(
              "You have no reports yet. Describe an issue below.",
              "आपकी कोई रिपोर्ट नहीं है। नीचे समस्या लिखें।",
            ),
      records: rows,
    });
  }
  async function pairing(method = "GET") {
    if (wait) return;
    setOpen(true);
    setWait(true);
    try {
      const r = await fetch("/api/pair", {
        method,
        cache: "no-store",
        headers: { "x-campusfix": "1" },
      });
      if (r.status === 401) setSession(null);
      const data = (await r.json()) as Pair;
      setPair(data);
    } catch {
      setPair({ ready: false, linked: false, error: "Try again later." });
    } finally {
      setWait(false);
    }
  }
  function ask(raw: string) {
    const v = raw.trim();
    if (!v) return;
    setText("");
    const hindi = hi || /[\u0900-\u097f]/.test(v);
    if (privateIssue(v)) {
      push({ message: hindi ? safetyHi : safety, safe: true });
      return;
    }
    const mine: Line = { self: true, message: v };
    const id = v.toUpperCase().match(/\bCF-[A-F0-9]{7}\b/)?.[0];
    if (
      id ||
      /^(my|mine|status|track|reports?|track report|my reports|मेरी रिपोर्ट|स्थिति)$/i.test(
        v,
      )
    ) {
      push(mine);
      history(id);
      return;
    }
    if (/^(hello|hi|namaste|help|menu|नमस्ते|मदद|hey)$/i.test(v)) {
      push(mine, {
        message: hindi
          ? "नमस्ते! समस्या लिखें, जैसे “मेस में खाना खराब है”। पिछली रिपोर्ट के लिए MY लिखें।"
          : "Hi! Tell me what went wrong, like “The hostel Wi-Fi is down”. Type MY for your recent reports or select a topic below.",
        options: picks.slice(0, 3),
      });
      return;
    }
    const list = suggest(v),
      first = list[0];
    if (!first) {
      push(mine, {
        message: hindi
          ? "सही टीम पहचान नहीं पाया। विषय चुनें या सामान्य सहायता लें।"
          : "I could not identify the team. Try a category below or browse all topics.",
        options: [picks[0], picks[1], issues[6]],
      });
      return;
    }
    push(mine, {
      message: hindi
        ? "इसके लिए " +
          first.team +
          " से शुरुआत करें। रिपोर्ट भेजने से पहले आप विवरण बदल सकते हैं।"
        : "I’d start with " +
          first.team +
          ". You can check the details before sending.",
      topic: first,
      draft: v,
      options: list.slice(1, 3),
    });
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    ask(text);
  }
  async function saved(id: string, msg: string) {
    setTopic(null);
    setDraft("");
    setSelected("");
    const data = await reload();
    const row = data?.reports.find((r) => r.id === id);
    push({ message: msg, records: row ? [row] : [] });
  }
  const menu = (
    <>
      <div className="botMenuTop">
        <h2>{lang("Campus topics", "कैंपस के विषय")}</h2>
        <span>{issues.length}</span>
      </div>
      <label className="botSearch">
        <Search size={17} />
        <input
          aria-label="Search topics"
          type="search"
          value={query}
          placeholder={lang("Find a topic", "विषय खोजें")}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="botCatalog">
        {groups.map((g) => {
          const items = filtered.filter((i) => i.group === g);
          return items.length ? (
            <div key={g}>
              <h3>{g}</h3>
              {items.map((i) => (
                <button type="button" key={i.key} onClick={() => choose(i)}>
                  <Category item={i.category} />
                  <span>{i.category}</span>
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
          ) : null;
        })}
        {!filtered.length && (
          <button onClick={() => choose(issues[6])}>
            Use the help desk instead <ChevronRight size={18} />
          </button>
        )}
      </div>
    </>
  );
  const connect = (
    <button className="botConnect" onClick={() => pairing()}>
      <MessageCircle size={18} /> WhatsApp <ChevronRight size={16} />
    </button>
  );
  return (
    <div className="cfBot">
      <header>
        <div>
          <DashboardLink className="brand">
            <NextImage src="/favicon.svg" width={39} height={39} alt="" unoptimized />
            <span>
              Campus<span>Fix</span>
            </span>
          </DashboardLink>
          <div className="botNav">
            <button onClick={() => setHi((v) => !v)}>
              <Languages size={17} />
              {hi ? "English" : "हिन्दी"}
            </button>
            <DashboardLink>
              <ArrowLeft size={16} />
              {lang("Dashboard", "डैशबोर्ड")}
            </DashboardLink>
          </div>
        </div>
      </header>
      <main className="botFrame">
        <aside>
          {menu}
          {connect}
        </aside>
        <section className="botChat">
          <div className="botHead">
            {mark()}
            <div>
              <h1>Ask CampusFix</h1>
              <small>
                <i />
                {lang("Campus help", "कैंपस सहायता")}
              </small>
            </div>
            <div className="botTools">
              <button
                className="botMobile"
                aria-label="Browse topics"
                onClick={() => setBrowse(true)}
              >
                <ListFilter size={20} />
              </button>
              <button
                className="botMobile"
                aria-label="WhatsApp"
                onClick={() => pairing()}
              >
                <MessageCircle size={19} />
              </button>
              <button
                aria-label="Clear chat"
                title="Clear chat"
                onClick={() => {
                  setLines([]);
                  setText("");
                  setQuery("");
                }}
              >
                <RotateCcw size={18} />
              </button>
            </div>
          </div>
          <div
            className="botLog"
            ref={log}
            role="log"
            aria-label="Conversation"
            aria-live="polite"
          >
            <div className="botWelcome">
              <div>
                <h2>
                  {lang("What’s happening on campus?", "कैंपस में क्या समस्या है?")}
                </h2>
                <p>
                  {lang(
                    "Describe the issue in English, Hindi or Hinglish. I’ll suggest a team and help you file a report.",
                    "हिन्दी, अंग्रेज़ी या हिंग्लिश में समस्या लिखें। मैं सही टीम चुनने और रिपोर्ट बनाने में मदद करूँगा।",
                  )}
                </p>
              </div>
              <NextImage alt="" src="/campus.svg" width={660} height={265} style={{ height: "auto" }} unoptimized />
            </div>
            {!lines.length && (
              <div className="botStarters">
                {picks.map((i, index) => (
                  <button key={i.key} onClick={() => choose(i)}>
                    <Category item={i.category} />
                    <span>{hi ? hiNames[index] : i.category}</span>
                    <ChevronRight size={16} />
                  </button>
                ))}
              </div>
            )}
            {lines.map((l, j) => (
              <div
                className={
                  "chatLine" +
                  (l.self ? " self" : "") +
                  (l.safe ? " sensitive" : "")
                }
                key={j}
              >
                {!l.self && mark()}
                <div>
                  <div className="botMessage">
                    {l.message}
                    {l.safe && (
                      <div className="safeLinks">
                        <a href="tel:112">112</a>
                        <a
                          target="_blank"
                          rel="noopener"
                          href="https://www.antiragging.in/"
                        >
                          Anti-ragging <ArrowUpRight size={14} />
                        </a>
                      </div>
                    )}
                    {l.login && (
                      <a
                        className="primary"
                        href={signIn + "%2Fbot"}
                        target="_top"
                      >
                        Sign in
                      </a>
                    )}
                    {l.topic && (
                      <div className="botTopic">
                        <Category item={l.topic.category} />
                        <div>
                          <b>{l.topic.category}</b>
                          <p>{l.topic.hint}</p>
                        </div>
                        {session ? (
                          <button
                            className="primary"
                            onClick={() => {
                              setTopic(l.topic!);
                              setDraft(l.draft || "");
                            }}
                          >
                            {lang("Review report", "रिपोर्ट देखें")}
                            <ChevronRight size={16} />
                          </button>
                        ) : (
                          <a
                            className="primary"
                            target="_top"
                            href={
                              signIn +
                              encodeURIComponent("/bot?topic=" + l.topic.key)
                            }
                          >
                            {lang(
                              "Sign in to report",
                              "रिपोर्ट के लिए साइन इन करें",
                            )}
                            <ArrowUpRight size={16} />
                          </a>
                        )}
                      </div>
                    )}
                    {l.records?.map((r) => (
                      <button
                        key={r.id}
                        className="botRecord"
                        onClick={() => setSelected(r.id)}
                      >
                        <b>
                          {ref(r.id)} · {r.status}
                        </b>
                        <span>
                          {r.title} · {r.team}
                        </span>
                      </button>
                    ))}
                  </div>
                  {!!l.options?.length && (
                    <div className="otherTopics">
                      {l.options.map((i) => (
                        <button key={i.key} onClick={() => choose(i)}>
                          {i.category}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="botFoot">
            <div className="botShortcuts">
              <button onClick={() => history()}>
                <ClipboardList />
                {lang("Track reports", "मेरी रिपोर्ट")}
              </button>
              <button onClick={() => setBrowse(true)}>
                <ListFilter />
                {lang("All topics", "सभी विषय")}
              </button>
              <button
                onClick={() =>
                  push({ message: hi ? safetyHi : safety, safe: true })
                }
              >
                <ShieldCheck />
                {lang("Urgent help", "तुरंत मदद")}
              </button>
            </div>
            <form onSubmit={submit}>
              <input
                maxLength={600}
                value={text}
                aria-label="Describe your issue"
                onChange={(e) => setText(e.target.value)}
                placeholder={lang(
                  "e.g. Hostel ka Wi-Fi nahi chal raha",
                  "जैसे, हॉस्टल में पानी नहीं आ रहा",
                )}
              />
              <button aria-label="Send" disabled={!text.trim()}>
                <ArrowUp />
              </button>
            </form>
            <small>
              {lang(
                "Student project · Avoid personal details. No emergency dispatch.",
                "छात्र प्रोजेक्ट · निजी जानकारी न लिखें। आपातकालीन सेवा नहीं है।",
                )}{" "}
                <a href="/privacy">{lang("Privacy", "गोपनीयता")}</a>
              </small>
          </div>
        </section>
      </main>
      {browse && (
        <Dialog
          label="Browse topics"
          onClose={() => {
            setBrowse(false);
            setQuery("");
          }}
        >
          <div className="botOverlay">{menu}</div>
        </Dialog>
      )}
      {topic && (
        <NewIssue
          sample={{
            area: "Campus",
            category: topic.category,
            title:
              draft.length >= 4
                ? draft.slice(0, 90)
                : topic.category + " issue",
            hint: topic.hint,
            details: draft,
          }}
          close={() => setTopic(null)}
          done={saved}
        />
      )}
      {active && (
        <Detail
          item={active}
          desk={false}
          done={saved}
          close={() => setSelected("")}
          refresh={() => reload()}
        />
      )}
      {open && (
        <Dialog
          label="WhatsApp"
          onClose={() => {
            setOpen(false);
            setPair(null);
          }}
        >
          <div className="content help">
            {wait ? (
              <p>Checking connection…</p>
            ) : !session ? (
              <>
                <p>{lang("The web assistant works here. Sign in to submit a report or check phone linking.", "वेब चैट यहाँ काम करती है। रिपोर्ट भेजने या फ़ोन लिंक जाँचने के लिए साइन इन करें।")}</p>
                <a href={signIn + "%2Fbot"} className="primary">
                  Sign in
                </a>
              </>
            ) : pair?.error ? (
              <p>{pair.error}</p>
            ) : !pair?.ready ? (
              <>
                <h3>{lang("WhatsApp is not connected yet","WhatsApp अभी कनेक्ट नहीं है")}</h3>
                <p>
                  {lang("Use this web chat to report an issue or track a repair. No phone number is required.", "रिपोर्ट दर्ज करने या उसका स्टेटस देखने के लिए वेब चैट इस्तेमाल करें। फ़ोन नंबर ज़रूरी नहीं है।")}
                </p>
                <button className="primary" onClick={()=>setOpen(false)}>{lang("Continue in web chat","वेब चैट पर लौटें")}</button>
              </>
            ) : pair.linked ? (
              <>
                <h3>Linked for up to 24 hours</h3>
                <p>
                  Send MY to the official CampusFix number for the latest
                  reports.
                </p>
                <button className="outline" onClick={() => pairing("DELETE")}>
                  Unlink WhatsApp
                </button>
              </>
            ) : (
              <>
                <p>
                  A linked number can file campus reports and see your report
                  status for 24 hours. Only link your own phone.
                </p>
                {pair.code ? (
                  <>
                    <p>
                      Send this to the official CampusFix WhatsApp number within
                      five minutes. Never share this code elsewhere.
                    </p>
                    <code>LINK {pair.code}</code>
                    <button
                      className="outline"
                      onClick={() => pairing("DELETE")}
                    >
                      Cancel code
                    </button>
                  </>
                ) : (
                  <button className="primary" onClick={() => pairing("POST")}>
                    Connect WhatsApp
                  </button>
                )}
              </>
            )}
            {!wait && !pair?.code && <section className="shareBot">
              <h3>{lang("Share CampusFix","CampusFix शेयर करें")}</h3>
              <p>{lang("Send the public web link to a classmate or group. Your report and chat stay private.", "दोस्त या ग्रुप को सिर्फ़ वेब लिंक भेजें। रिपोर्ट और चैट शेयर नहीं होंगी।")}</p>
              <a className="outline" href={"https://wa.me/?text="+encodeURIComponent(lang("Ask CampusFix about a campus issue, submit a report or check its status. ","CampusFix पर समस्या पूछें, रिपोर्ट दर्ज करें या उसका स्टेटस देखें। ")+window.location.origin+"/bot")} target="_blank" rel="noreferrer noopener">
                <MessageCircle/>{lang("Share link on WhatsApp","WhatsApp पर लिंक शेयर करें")}
              </a>
            </section>}
          </div>
        </Dialog>
      )}
    </div>
  );
}
