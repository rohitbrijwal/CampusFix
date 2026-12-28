"use client";
import { useInitialRequest } from "./useInitialRequest";
import NextImage from "next/image";
import { Staff } from "./Staff";
import {
  useState,
  useEffect,
  useRef,
  useCallback,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  MapPin,
  ClipboardList,
  ShieldCheck,
  CircleHelp,
  Plus,
  RefreshCw,
  Search,
  Camera,
  X,
  Send,
  ChevronRight,
  CheckCircle2,
  Droplets,
  Lightbulb,
  Construction,
  Wifi,
  Armchair,
  SprayCan,
  Wrench,
  Inbox,
  LoaderCircle,
  CircleAlert,
  Clock,
  ArrowDownToLine,
  Printer,
  Info,
  Building2,
  Landmark,
  Check,
  MessagesSquare,
  ShowerHead,
  GlassWater,
  Fan,
  DoorOpen,
  Accessibility,
  BedDouble,
  Utensils,
  Bug,
  Bus,
  Bike,
  Trees,
  Projector,
  FlaskConical,
  BookOpen,
  Dumbbell,
  IdCard,
  CalendarDays,
  GraduationCap,
  ReceiptText,
  SearchCheck,
  CameraIcon,
} from "lucide-react";
import {
  categories,
  issues,
  groups,
  priorities,
  areas,
  teams,
  routeTo,
  ref,
  type Report,
  type Session,
} from "./models";

const icons = [
  Droplets,
  Lightbulb,
  Construction,
  SprayCan,
  Armchair,
  Wifi,
  Wrench,
  ShowerHead,
  GlassWater,
  Fan,
  DoorOpen,
  Accessibility,
  BedDouble,
  Utensils,
  Bug,
  Bus,
  Bike,
  Trees,
  Projector,
  FlaskConical,
  BookOpen,
  Dumbbell,
  IdCard,
  CalendarDays,
  GraduationCap,
  ReceiptText,
  SearchCheck,
  CameraIcon,
];
const starter = [
  {
    category: categories[0],
    area: "Campus",
    title: "Leaking tap",
    hint: "Plumbing, leaks and water supply",
  },
  {
    category: categories[1],
    area: "Civic",
    title: "Streetlight outage",
    hint: "Public lighting near campus",
  },
  {
    category: categories[4],
    area: "Campus",
    title: "Damaged desk",
    hint: "Classroom furniture and fittings",
  },
];
const tabs = ["All reports", "Open", "In progress", "Resolved", "Withdrawn"];
const stats = [ClipboardList, Clock, RefreshCw, CheckCircle2];
const stamp = (at: number) =>
  new Date(at).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
export function Category({ item }: { item: string }) {
  const n = categories.findIndex((k) => k === item),
    Icon = icons[n] || Wrench;
  return (
    <span className={"cat c" + n}>
      <Icon size={23} />
    </span>
  );
}
function Status({ state }: { state: string }) {
  return (
    <span className={"status s" + tabs.indexOf(state)}>
      <i />
      {state}
    </span>
  );
}
function errorText(e: unknown) {
  return e instanceof Error ? e.message : "Something went wrong. Please retry.";
}
async function request<T = Session>(
  path: string,
  method = "GET",
  body?: BodyInit,
) {
  let r: Response;
  try {
    r = await fetch("/api/reports" + path, {
      cache: "no-store",
      method,
      headers: {
        "x-campusfix": "1",
        ...(method === "PATCH" ? { "Content-Type": "application/json" } : {}),
      },
      body,
    });
  } catch {
    throw new Error("Could not connect. Check your connection and retry.");
  }
  if (r.status === 401 || r.redirected)
    throw new Error("Sign in to CampusFix to continue.");
  const data = (await r.json().catch(() => ({
    error: "Unable to read the response. Please retry.",
  }))) as T & { error?: string };
  if (!r.ok || data.error)
    throw new Error(data.error || "Could not save this update.");
  return data;
}
export function Dialog({
  children,
  onClose,
  label,
  busy = false,
  large = false,
}: {
  children: ReactNode;
  onClose: () => void;
  label: string;
  busy?: boolean;
  large?: boolean;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = el.current!;
    d.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = before;
    };
  }, []);
  return (
    <dialog
      className={large ? "wide" : ""}
      aria-label={label}
      ref={el}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="modalTop">
        <h2>{label}</h2>
        <button
          className="icon"
          onClick={onClose}
          aria-label="Close"
          disabled={busy}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Help({ close }: { close: () => void }) {
  return (
    <Dialog label="How CampusFix works" onClose={close}>
      <div className="content help">
        <h3>Report a problem</h3>
        <p>
          Choose Campus for college buildings and grounds, or Civic for a public
          road or facility nearby. Include a landmark and, if helpful, one photo
          without personal information.
        </p>
        <h3>Track the repair</h3>
        <p>
          Open a report to follow its timeline, leave a note or withdraw it. If
          a repair hasn’t worked, reopen the resolved report and explain what’s
          wrong. Rate the repair from 1 to 5 after resolution.
        </p>
        <details lang="hi">
          <summary>हिन्दी में समझें</summary>
          <p>
            New report में जगह और समस्या लिखें। Campus कॉलेज के लिए है और Civic आसपास की
            सार्वजनिक जगहों के लिए। My reports में प्रगति देखें। काम पूरा होने पर Rate
            repair में 1 से 5 अंक दें। समस्या बनी रहे तो Reopen report दबाएँ। निजी
            जानकारी या लोगों की फोटो न डालें।
          </p>
        </details>
        <h3>Team desk</h3>
        <p>
          Managers can see all workspace reports, change the responsible team,
          start work and record a resolution. Team names are internal queues.
          CampusFix does not contact the college or municipality.
        </p>
        <div className="notice">
          <Info />
          Use official emergency channels for immediate dangers. This workspace
          does not dispatch responders.
        </div>
      </div>
    </Dialog>
  );
}
async function packPhoto(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw new Error("Choose a JPEG, PNG or WebP image under 10 MB.");
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) throw new Error("The photo could not be read. Try another image.");
  const factor = Math.min(1, 1550 / Math.max(img.width, img.height)),
    canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * factor));
  canvas.height = Math.max(1, Math.round(img.height * factor));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, "image/jpeg", 0.82),
  );
  if (!blob || blob.size > 3000000)
    throw new Error("Please choose a smaller photo.");
  return blob;
}
type Sample = {
  title: string;
  category: string;
  area: string;
  hint: string;
  details?: string;
};
type Done = (id: string, msg: string) => void;
export function NewIssue({
  sample,
  close,
  done,
}: {
  sample: Sample | null;
  close: () => void;
  done: Done;
}) {
  const [area, setArea] = useState(sample?.area || "Campus"),
    [cat, setCat] = useState<string>(sample?.category || ""),
    [busy, setBusy] = useState(false),
    [processing, setProcessing] = useState(false),
    [message, setMessage] = useState("");
  const [photo, setPhoto] = useState<Blob | null>(null),
    [preview, setPreview] = useState("");
  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);
  async function upload(file: File | undefined) {
    if (!file) return;
    setProcessing(true);
    setMessage("");
    try {
      const packed = await packPhoto(file);
      setPhoto(packed);
      setPreview(URL.createObjectURL(packed));
    } catch (e) {
      setMessage(errorText(e));
    } finally {
      setProcessing(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || processing) return;
    setMessage("");
    const data = new FormData(e.currentTarget);
    data.set("area", area);
    if (photo) data.set("photo", photo, "attachment.jpg");
    setBusy(true);
    try {
      const d = await request<{ id: string }>("", "POST", data);
      done(d.id, "Report submitted · " + ref(d.id));
    } catch (e) {
      setMessage(errorText(e));
      setBusy(false);
    }
  }
  return (
    <Dialog label="New report" onClose={close} busy={busy}>
      <form onSubmit={submit} className="content form">
        <div>
          <span className="field">Where is the issue?</span>
          <div className="choose">
            {areas.map((item, i) => {
              const Icon = i ? Landmark : Building2;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={area === item}
                  onClick={() => {
                    setArea(item);
                    if (
                      item === "Civic" &&
                      !categories.slice(0, 7).some((c) => c === cat)
                    )
                      setCat("");
                  }}
                >
                  <Icon />
                  {item}
                </button>
              );
            })}
          </div>
        </div>
        <label>
          Issue title
          <input
            required
            name="title"
            placeholder="e.g. Leaking tap near the lab"
            minLength={4}
            maxLength={90}
            defaultValue={sample?.title}
          />
        </label>
        <div className="cols">
          <label>
            Category
            <select
              required
              name="category"
              value={cat}
              onChange={(e) => setCat(e.target.value)}
            >
              <option value="">Select a category</option>
              {area === "Campus"
                ? groups.map((g) => (
                    <optgroup key={g} label={g}>
                      {issues
                        .filter((i) => i.group === g)
                        .map((i) => (
                          <option key={i.key}>{i.category}</option>
                        ))}
                    </optgroup>
                  ))
                : categories
                    .slice(0, 7)
                    .map((v) => <option key={v}>{v}</option>)}
            </select>
          </label>
          <label>
            Priority
            <select name="priority">
              {priorities.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Location
          <input
            required
            minLength={2}
            maxLength={115}
            name="place"
            placeholder={
              area === "Campus"
                ? "Building, floor and room or landmark"
                : "Street name, pole number or nearby landmark"
            }
          />
        </label>
        <label>
          Description
          <textarea
            name="details"
            defaultValue={sample?.details}
            rows={3}
            required
            minLength={8}
            maxLength={1200}
            placeholder="What happened? Include details that could help the team."
          />
        </label>
        {photo ? (
          <div className="preview">
            <NextImage alt="Selected attachment" src={preview} unoptimized width={95} height={95} style={{ width: "auto" }} />
            <button
              type="button"
              className="outline"
              onClick={() => { setPhoto(null); setPreview(""); }}
            >
              <X />
              Remove photo
            </button>
          </div>
        ) : (
          <label className="upload">
            <Camera />
            {processing ? "Preparing photo…" : "Add a photo (optional)"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={processing}
              onChange={(e) => {
                upload(e.target.files?.[0]);
                e.currentTarget.value = "";
              }}
            />
          </label>
        )}
        <div className="notice">
          <Info />
          <span>
            {cat ? (
              <span>
                Internal queue · <strong>{routeTo(area, cat)}</strong>
                <br />
              </span>
            ) : null}
            {area === "Civic" ? "No municipal dispatch. " : "Student project. "}
            Managers can see your report. Assigned staff may see the title and
            location via WhatsApp. Avoid personal details and faces.
          </span>
        </div>
        {message && <div role="alert">{message}</div>}
        <div className="end">
          <button
            type="button"
            className="outline"
            disabled={busy}
            onClick={close}
          >
            Cancel
          </button>
          <button
            className="primary"
            type="submit"
            disabled={busy || processing}
          >
            <Send />
            {busy ? "Submitting…" : "Submit report"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
export function Detail({
  item,
  desk,
  close,
  done,
  refresh,
}: {
  item: Report;
  desk: boolean;
  close: () => void;
  done: Done;
  refresh: () => void;
}) {
  const [action, setAction] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    [imageErr, setImageErr] = useState(false);
  const active = ["Open", "In progress"].includes(item.status);
  const labels: Record<string, string> = {
    start: "Start work",
    resolve: "Mark resolved",
    withdraw: "Withdraw report",
    assign: "Reassign",
    comment: "Add note",
    reopen: "Reopen report",
    feedback: "Rate repair",
  };
  const choices = [
    ...(item.mine &&
    !desk &&
    item.status === "Resolved" &&
    ![...item.history]
      .reverse()
      .find((entry) => entry.rating || entry.label === "Marked resolved")
      ?.rating
      ? ["feedback"]
      : []),
    ...(desk && active
      ? [item.status === "Open" ? "start" : "resolve", "assign"]
      : []),
    ...(item.status === "Resolved" ? ["reopen"] : []),
    ...(item.status !== "Withdrawn" ? ["comment"] : []),
    ...(item.mine && active ? ["withdraw"] : []),
  ];
  const required = ["reopen", "resolve", "comment"].includes(action);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setErr("");
    try {
      await request(
        "",
        "PATCH",
        JSON.stringify({
          id: item.id,
          revision: item.revision,
          action,
          rating: Number(data.get("rating")),
          desk,
          note: data.get("note"),
          team: data.get("team"),
        }),
      );
      done(item.id, "Report updated · " + ref(item.id));
      setAction("");
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog label={ref(item.id)} onClose={close} busy={busy} large>
      <div className="content">
        <div className="cardtop">
          <Category item={item.category} />
          <div>
            <h2>{item.title}</h2>
            <p>
              {item.area} · {item.category} · {item.priority} priority
            </p>
          </div>
          <Status state={item.status} />
        </div>
        <p className="place">
          <MapPin />
          {item.place}
        </p>
        <p className="full">{item.details}</p>
        {item.photo &&
          (imageErr ? (
            <p>Photo unavailable. Refresh and try again.</p>
          ) : (
            <a
              className="photo"
              target="_blank"
              rel="noopener"
              href={"/api/reports?photo=" + item.id}
            >
              <NextImage
                unoptimized
                width={155}
                height={155}
                style={{ width: "auto" }}
                src={"/api/reports?photo=" + item.id}
                onError={() => setImageErr(true)}
                alt="Attached report photo"
              />
            </a>
          ))}
        <div className="notice">
          <ShieldCheck />
          <span>
            Assigned to <b>{item.team}</b> · Internal queue
            {item.area === "Civic" ? ". No municipal dispatch." : ""}
          </span>
        </div>
        {!action ? (
          <div className="actionbar">
            {choices.map((x, i) => (
              <button
                key={x}
                className={
                  x === "withdraw" ? "danger" : i ? "outline" : "primary"
                }
                onClick={() => {
                  setAction(x);
                  setErr("");
                }}
              >
                {labels[x]}
              </button>
            ))}
          </div>
        ) : (
          <form onSubmit={save} className="update form">
            <h3>{labels[action]}</h3>
            {action === "feedback" && (
              <fieldset className="rating">
                <legend>How satisfied are you with this repair?</legend>
                <div>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <label key={n}>
                      <input type="radio" name="rating" value={n} required />
                      <span>{n}</span>
                    </label>
                  ))}
                </div>
                <small>
                  1 · Very dissatisfied <span>5 · Very satisfied</span>
                </small>
              </fieldset>
            )}
            {action === "assign" && (
              <label>
                Responsible team
                <select name="team" required defaultValue="">
                  <option value="">Select team</option>
                  {teams
                    .filter((t) => t !== item.team)
                    .map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                </select>
              </label>
            )}
            {action === "withdraw" && (
              <p>
                This ends work on the report. You can still read its history.
              </p>
            )}
            <label>
              {action === "resolve"
                ? "What was fixed?"
                : action === "reopen"
                  ? "What is still wrong?"
                  : "Note for the timeline"}
              {required ? "" : " (optional)"}
              <textarea
                name="note"
                rows={2}
                required={required}
                minLength={required ? 3 : 0}
                maxLength={600}
              />
            </label>
            {err && (
              <div role="alert">
                {err}{" "}
                <button type="button" onClick={refresh}>
                  Refresh
                </button>
              </div>
            )}
            <div className="end">
              <button
                className="outline"
                disabled={busy}
                type="button"
                onClick={() => setAction("")}
              >
                Cancel
              </button>
              <button
                className={action === "withdraw" ? "red" : "primary"}
                disabled={busy}
              >
                {busy ? "Saving…" : labels[action]}
              </button>
            </div>
          </form>
        )}
        <h3 className="histTitle">Report history</h3>
        <ol className="timeline">
          {[...item.history].reverse().map((x, i) => (
            <li key={i}>
              <b>
                {x.label}
                {x.rating ? " · " + x.rating + "/5" : ""}
              </b>
              <small>
                {stamp(x.at)} · {x.by}
              </small>
              {x.note && <p className="full">{x.note}</p>}
            </li>
          ))}
        </ol>
      </div>
    </Dialog>
  );
}

export default function Dashboard() {
  const [desk, setDesk] = useState(false),
    [session, setSession] = useState<Session | null>(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState("");
  const [filter, setFilter] = useState(0),
    [area, setArea] = useState(""),
    [search, setSearch] = useState(""),
    [team, setTeam] = useState(""),
    [order, setOrder] = useState("Recent activity");
  const [modal, setModal] = useState(""),
    [sample, setSample] = useState<Sample | null>(null),
    [toast, setToast] = useState(""),
    [take, setTake] = useState(12),
    [printing, setPrint] = useState(false);
  const seq = useRef(0),
    notify = useRef(0);
  const flash = (s: string) => {
    setToast(s);
    window.clearTimeout(notify.current);
    notify.current = window.setTimeout(() => setToast(""), 3800);
  };
  const fetchReports = useCallback(async (admin: boolean) => {
    const n = ++seq.current;
    try {
      const d = await request(admin ? "?desk=1" : "");
      if (n === seq.current) {
        setSession(d);
        setError("");
      }
    } catch (e) {
      if (n === seq.current) {
        setError(errorText(e));
        if (errorText(e).includes("Sign in")) {
          setSession(null);
          setModal("");
          setDesk(false);
        }
      }
    } finally {
      if (n === seq.current) setBusy(false);
    }
  }, []);
  const load = useCallback((admin: boolean) => {
    setBusy(true);
    return fetchReports(admin);
  }, [fetchReports]);
  useInitialRequest(() => fetchReports(desk), desk ? "staff" : "student");
  useEffect(() => {
    const fn = () => {
      if (!modal && document.visibilityState === "visible") load(desk);
    };
    document.addEventListener("visibilitychange", fn);
    return () => document.removeEventListener("visibilitychange", fn);
  }, [desk, load, modal]);
  function clear() {
    setFilter(0);
    setSearch("");
    setArea("");
    setTeam("");
    setOrder("Recent activity");
    setTake(12);
  }
  function switchMode(next: boolean) {
    if (next === desk) return;
    setBusy(true);
    setError("");
    setSession((s) => (s ? { ...s, reports: [] } : null));
    setDesk(next);
    clear();
  }
  const open = (v: Sample | null = null) => {
    setSample(v);
    setModal("new");
  };
  const close = () => setModal("");
  function done(id: string, msg: string) {
    if (modal === "new") clear();
    setModal(id);
    flash(msg);
    load(desk);
  }
  const reports = session?.reports || [];
  const guest = !session && error.includes("Sign in");
  const scores = reports.flatMap((r) =>
    r.history.flatMap((e) => (e.rating ? [e.rating] : [])),
  );
  const [hindi, setHindi] = useState(false);
  const selected = reports.find((r) => r.id === modal);
  const name = (session?.display || "").split("@")[0].replace(/[._-]/g, " ");
  const initial = (
    name
      .split(/\s+/)
      .map((v) => v.charAt(0))
      .join("")
      .slice(0, 2) || "U"
  ).toUpperCase();
  const counts = tabs.map((value, i) =>
    !i ? reports.length : reports.filter((r) => r.status === value).length,
  );
  const results = reports.filter(
    (r) =>
      (!filter || r.status === tabs[filter]) &&
      (!area || r.area === area) &&
      (!team || r.team === team) &&
      [ref(r.id), r.title, r.place, r.category, r.team, r.details]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  if (order === "Oldest first") results.sort((a, b) => a.created - b.created);
  if (order === "High priority first")
    results.sort(
      (a, b) => Number(b.priority === "High") - Number(a.priority === "High"),
    );
  if (order === "Newest first") results.sort((a, b) => b.created - a.created);
  function download() {
    const values = [
      [
        "Report",
        "Title",
        "Location",
        "Area",
        "Category",
        "Team",
        "Priority",
        "Status",
        "Created UTC",
        "Updated UTC",
        "Latest rating",
      ],
      ...results.map((r) => [
        ref(r.id),
        r.title,
        r.place,
        r.area,
        r.category,
        r.team,
        r.priority,
        r.status,
        new Date(r.created).toISOString(),
        new Date(r.updated).toISOString(),
        String([...r.history].reverse().find((x) => x.rating)?.rating ?? ""),
      ]),
    ];
    const escape = (t: string) =>
      '"' + (/^[=+@\-\t\r]/.test(t) ? "'" : "") + t.replace(/"/g, '""') + '"';
    const uri = URL.createObjectURL(
      new Blob(
        [
          "\ufeff" +
            values.map((row) => row.map(escape).join(",")).join("\r\n"),
        ],
        { type: "text/csv;charset=utf-8;" },
      ),
    );
    const a = document.createElement("a");
    a.href = uri;
    a.download = "CampusFix-reports.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(uri), 1500);
  }
  function printList() {
    setPrint(true);
    setTimeout(() => {
      window.print();
      setPrint(false);
    }, 120);
  }
  return (
    <>
      <header>
        <div className="bound top">
          <button
            className="brand"
            onClick={() => {
              switchMode(false);
              clear();
              window.scrollTo(0, 0);
            }}
          >
            <NextImage src="/favicon.svg" width={39} height={39} alt="" unoptimized />
            <span>
              Campus<span>Fix</span>
            </span>
          </button>
          <nav aria-label="Workspace">
            {guest ? (
              <button
                onClick={() => setHindi((h) => !h)}
                lang={hindi ? "en" : "hi"}
              >
                {hindi ? "English guide" : "हिन्दी में समझें"}
              </button>
            ) : (
              <button onClick={() => switchMode(false)} aria-pressed={!desk}>
                <ClipboardList />
                My reports
              </button>
            )}
            {session?.manager && (
              <button onClick={() => switchMode(true)} aria-pressed={desk}>
                <ShieldCheck />
                Team desk
              </button>
            )}
          </nav>
          <div className="right">
            <button
              className="icon"
              aria-label="Help"
              onClick={() => setModal("help")}
            >
              <CircleHelp />
            </button>
            {!guest && (
              <button
                className="avatar"
                aria-label="Account"
                onClick={() => setModal("account")}
              >
                {initial}
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="bound">
        <div className={"hero" + (desk ? " short" : "")}>
          <NextImage alt="" src="/campus.svg" width={660} height={265} style={{ height: "auto" }} unoptimized />
          <div>
            <span className="kicker">
              {desk ? "Team workspace" : "Campus & community"}
            </span>
            <h1>
              {desk
                ? "Repair desk"
                : guest && hindi
                  ? "क्या ठीक करवाना है?"
                  : "What needs fixing?"}
            </h1>
            <p>
              {desk
                ? "Assign reports, record repairs and follow up with students."
                : guest && hindi
                  ? "कॉलेज या आसपास की समस्या दर्ज करें और काम की प्रगति देखें।"
                  : "Report a problem on campus or nearby and track the repair."}
            </p>
            {guest ? (
              <a
                className="primary"
                href="/signin-with-chatgpt?return_to=%2F"
                target="_top"
              >
                {hindi ? "साइन इन करें" : "Sign in to report"} <ChevronRight />
              </a>
            ) : (
              <button
                className="primary"
                onClick={() => open()}
                disabled={!session}
              >
                <Plus />
                New report
              </button>
            )}
            {!desk && (
              <a className="askLink" href="/bot">
                <MessagesSquare size={18} />
                {guest && hindi ? "बॉट से पूछें" : "Ask CampusFix"}
              </a>
            )}
          </div>
        </div>
        {guest && (
          <section className="welcome" lang={hindi ? "hi" : "en"}>
            <h2>{hindi ? "रिपोर्ट कैसे करें" : "How to report an issue"}</h2>
            <div className="steps">
              {(hindi
                ? [
                    [
                      "साइन इन करें",
                      "अपने ChatGPT खाते से साइन इन करें। फिर New report चुनें।",
                    ],
                    [
                      "जगह और समस्या लिखें",
                      "कॉलेज के लिए Campus और बाहर के लिए Civic चुनें। चाहें तो फोटो जोड़ें।",
                    ],
                    [
                      "प्रगति देखें",
                      "My reports में स्थिति देखें। काम के बाद अपनी राय दें या रिपोर्ट दोबारा खोलें।",
                    ],
                  ]
                : [
                    [
                      "Sign in",
                      "Use a ChatGPT account. Choose New report or start with a template.",
                    ],
                    [
                      "Describe the issue",
                      "Choose Campus or Civic. Add a location, what went wrong and an optional photo.",
                    ],
                    [
                      "Follow the repair",
                      "Open My reports to see updates. Rate a repair or reopen it if the problem returns.",
                    ],
                  ]
              ).map(([title, body], i) => (
                <article key={i}>
                  <b>{i + 1}</b>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </article>
              ))}
            </div>
            <div className="notice">
              <Info />
              {hindi
                ? "यह एक छात्र प्रोजेक्ट है। रिपोर्ट सीधे कॉलेज या नगर निगम को नहीं जाती। आपात स्थिति में आधिकारिक मदद लें।"
                : "Student project · Reports stay in CampusFix. It does not dispatch college staff, municipal workers or emergency services."}
            </div>
          </section>
        )}
        {error && !guest && (
          <div className="fail" role="alert">
            <CircleAlert />
            {error}
            {error.includes("Sign in") ? (
              <a
                className="primary"
                href="/signin-with-chatgpt?return_to=%2F"
                target="_top"
              >
                Sign in
              </a>
            ) : (
              <button className="outline" onClick={() => load(desk)}>
                Retry
              </button>
            )}
          </div>
        )}
        {session && (
          <>
            <div className="stats">
              {stats.map((Icon, i) => (
                <button
                  key={i}
                  className={"tile color" + i}
                  aria-pressed={filter === i}
                  onClick={() => {
                    setFilter(i);
                    setTake(12);
                  }}
                >
                  <span>
                    <Icon />
                  </span>
                  <div>
                    {tabs[i]}
                    <b>{counts[i]}</b>
                  </div>
                </button>
              ))}
            </div>
            {desk && (
              <div className="teamLine">
                <b>
                  {scores.length
                    ? (
                        scores.reduce((sum, n) => sum + n, 0) / scores.length
                      ).toFixed(1) +
                      " / 5 · " +
                      scores.length +
                      " repair rating" +
                      (scores.length === 1 ? "" : "s")
                    : "No repair ratings yet"}
                </b>
                <button className="outline" onClick={() => setModal("staff")}>
                  WhatsApp staff
                </button>
              </div>
            )}
            <div className="head">
              <h2>{desk ? "Team reports" : "My reports"}</h2>
              <div className="tools">
                {results.length > 0 && desk && (
                  <>
                    <button className="outline" onClick={download}>
                      <ArrowDownToLine />
                      CSV
                    </button>
                    <button
                      onClick={printList}
                      className="icon"
                      aria-label="Print filtered reports"
                    >
                      <Printer />
                    </button>
                  </>
                )}
                <button
                  className="icon"
                  onClick={() => load(desk)}
                  disabled={busy}
                  title="Refresh"
                  aria-label="Refresh reports"
                >
                  <RefreshCw className={busy ? "spin" : ""} />
                </button>
              </div>
            </div>
            {reports.length > 0 && (
              <div className="controls">
                <div className="search">
                  <Search />
                  <input
                    aria-label="Search reports"
                    type="search"
                    placeholder="Search by issue, location or ID"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setTake(12);
                    }}
                  />
                </div>
                <select
                  aria-label="Filter status"
                  value={filter}
                  onChange={(e) => {
                    setFilter(+e.target.value);
                    setTake(12);
                  }}
                >
                  {tabs.map((x, i) => (
                    <option key={x} value={i}>
                      {i === 0 ? "All statuses" : x}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter area"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                >
                  <option value="">All areas</option>
                  {areas.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                {desk && (
                  <select
                    aria-label="Filter team"
                    value={team}
                    onChange={(e) => setTeam(e.target.value)}
                  >
                    <option value="">All teams</option>
                    {teams.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                )}
                <select
                  aria-label="Sort reports"
                  value={order}
                  onChange={(e) => setOrder(e.target.value)}
                >
                  {[
                    "Recent activity",
                    "Newest first",
                    "Oldest first",
                    "High priority first",
                  ].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </div>
            )}
            {!busy && reports.length === 0 && !error ? (
              <div className="empty">
                <div className="emptyline">
                  <div>
                    <h3>
                      {desk
                        ? "Your team queue is clear"
                        : "Start your first report"}
                    </h3>
                    <p>
                      {desk
                        ? "Reports from this workspace will appear here."
                        : "Pick a template to get started, or create a blank report."}
                    </p>
                  </div>
                  {!desk && (
                    <button className="link" onClick={() => open()}>
                      <Plus />
                      Blank report
                    </button>
                  )}
                </div>
                {!desk && (
                  <div className="samples">
                    {starter.map((x) => (
                      <button key={x.title} onClick={() => open(x)}>
                        <Category item={x.category} />
                        <span>
                          <b>{x.title}</b>
                          <small>{x.hint}</small>
                        </span>
                        <ChevronRight />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : reports.length > 0 && results.length === 0 ? (
              <div className="blank">
                <Inbox />
                <h3>No matching reports</h3>
                <button className="link" onClick={clear}>
                  Clear filters
                </button>
              </div>
            ) : results.length > 0 ? (
              <section className="list">
                <div className="listhead">
                  <span>Issue</span>
                  <span>Assigned to</span>
                  <span>Status</span>
                  <span>Updated</span>
                  <span />
                </div>
                {results.slice(0, printing ? results.length : take).map((r) => (
                  <button
                    key={r.id}
                    className="item"
                    onClick={() => setModal(r.id)}
                  >
                    <span className="issue">
                      <Category item={r.category} />
                      <span>
                        <small>
                          {ref(r.id)} · {r.area}{" "}
                          {r.priority === "High" && <strong>  · High</strong>}
                        </small>
                        <b>{r.title}</b>
                        <small className="loc">
                          <MapPin />
                          {r.place}
                        </small>
                      </span>
                    </span>
                    <span className="assign">{r.team}</span>
                    <Status state={r.status} />
                    <time>{stamp(r.updated)}</time>
                    <ChevronRight />
                  </button>
                ))}
                {take < results.length && (
                  <button
                    className="link more"
                    onClick={() => setTake((t) => t + 12)}
                  >
                    Show more reports
                  </button>
                )}
              </section>
            ) : null}
          </>
        )}
        {busy && !reports.length && (
          <div className="loading">
            <LoaderCircle className="spin" />
            Loading reports…
          </div>
        )}
        <footer>
          <span>CampusFix · {desk ? "Team desk" : "Student workspace"}</span>
          <a href="/privacy">Privacy &amp; data</a>
          <button onClick={() => setModal("help")}>How it works</button>
        </footer>
      </main>
      {modal === "new" && (
        <NewIssue sample={sample} close={close} done={done} />
      )}
      {selected && (
        <Detail
          key={selected.id + ":" + selected.revision}
          item={selected}
          desk={desk}
          close={close}
          done={done}
          refresh={() => load(desk)}
        />
      )}
      {modal === "help" && <Help close={close} />}
      {modal === "staff" && session?.manager && (
        <Dialog label="WhatsApp staff" onClose={close}>
          <Staff />
        </Dialog>
      )}
      {modal === "account" && (
        <Dialog label="My account" onClose={close}>
          <div className="content help">
            <h3>{session?.display || "CampusFix"}</h3>
            <p>
              {session?.manager
                ? "Workspace manager · My reports and Team desk"
                : "Reporter · My reports"}
            </p>
            <p>
              Report details and photos are visible to the reporter and
              workspace managers. Assigned staff may see the title and location
              via WhatsApp.
            </p>
            <a
              className="outline"
              href="/signout-with-chatgpt?return_to=%2F"
              target="_top"
            >
              Sign out
            </a>
          </div>
        </Dialog>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check />
          {toast}
        </div>
      )}
    </>
  );
}
