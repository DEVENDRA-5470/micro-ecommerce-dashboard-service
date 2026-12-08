import {
  ShieldCheck, User, CheckCircle2, Layers, GitBranch, Lock, Zap,
  ArrowUpRight, CircleDashed, Server, Database, KeyRound, Package,
  ShoppingCart, CreditCard, AlertTriangle, RefreshCw, ChevronRight, ShoppingBag,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { profileApi } from "../api/client";

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

const PROFILE_FIELDS = [
  { key: "full_name", label: "Full name" },
  { key: "phone", label: "Phone" },
  { key: "address", label: "Address" },
];

// Every service exposes GET /api/<key>/health through the Nginx gateway.
// Status shown on the page comes from these real checks — nothing is hard-coded.
const SERVICES = [
  { key: "user", name: "user-service", desc: "Sign-up, sign-in & tokens", icon: KeyRound },
  { key: "profile", name: "profile-service", desc: "Account & personal details", icon: User },
  { key: "product", name: "product-service", desc: "Catalogue & inventory", icon: Package },
  { key: "cart", name: "cart-service", desc: "Shopping cart & items", icon: ShoppingBag },
  { key: "order", name: "order-service", desc: "Order lifecycle", icon: ShoppingCart },
  { key: "payment", name: "payment-service", desc: "Checkout & settlements", icon: CreditCard },
];

const HEALTH_INTERVAL_MS = 15000; // re-check every 15 s
const HEALTH_TIMEOUT_MS = 3000;   // a service slower than this counts as down

async function checkHealth(key) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), HEALTH_TIMEOUT_MS);
  const t0 = performance.now();
  try {
    const res = await fetch(`/api/${key}/health`, { signal: ctrl.signal, cache: "no-store" });
    const ms = Math.round(performance.now() - t0);
    return res.ok ? { status: "up", ms } : { status: "down", ms: null };
  } catch {
    return { status: "down", ms: null };
  } finally {
    clearTimeout(timer);
  }
}

// Polls all services in parallel; pauses while the browser tab is hidden.
function useServiceHealth() {
  const [health, setHealth] = useState(() =>
    Object.fromEntries(SERVICES.map((s) => [s.key, { status: "checking", ms: null }]))
  );
  const [checkedAt, setCheckedAt] = useState(null);
  const mounted = useRef(true);

  const run = useCallback(async () => {
    const results = await Promise.all(SERVICES.map((s) => checkHealth(s.key)));
    if (!mounted.current) return;
    setHealth(Object.fromEntries(SERVICES.map((s, i) => [s.key, results[i]])));
    setCheckedAt(new Date());
  }, []);

  useEffect(() => {
    mounted.current = true;
    run();
    const id = setInterval(() => { if (!document.hidden) run(); }, HEALTH_INTERVAL_MS);
    const onVisible = () => { if (!document.hidden) run(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      mounted.current = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [run]);

  return { health, checkedAt, refresh: run };
}

const ARCH_POINTS = [
  {
    icon: Layers,
    title: "Independent services, not one app",
    text: "Sign-in, profile, products, cart, orders and payments each run as a separate service with its own database. A problem in one doesn't take down the others.",
  },
  {
    icon: Lock,
    title: "Identity verified at every service",
    text: "Sign-in issues a signed token. Each service verifies that signature on its own — no extra round-trip to ask 'is this really you?'.",
  },
  {
    icon: GitBranch,
    title: "Built to grow without a rewrite",
    text: "Each new capability plugs into the same account and login through one gateway — adding a service doesn't mean rebuilding the others.",
  },
  {
    icon: Zap,
    title: "Changes ship independently",
    text: "Each service deploys on its own, so profile updates ship without touching sign-in — smaller, safer releases.",
  },
];

// Status colours: green = service is up, red = anything not live.
const GREEN = "var(--ok, #22c55e)";
const RED = "var(--danger, #ef4444)";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function firstName(profile) {
  const n = profile?.full_name?.trim();
  return n ? n.split(/\s+/)[0] : null;
}

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function Skeleton({ w = "60px", h = "14px" }) {
  return <span className="dp-skeleton" style={{ width: w, height: h }} />;
}

function Badge({ tone = "neutral", children }) {
  const t = {
    ok: { bg: "var(--ok-soft, rgba(34,197,94,.12))", fg: "var(--ok, #22c55e)" },
    warn: { bg: "var(--warn-soft, rgba(234,179,8,.12))", fg: "var(--warn, #eab308)" },
    accent: { bg: "var(--accent-soft)", fg: "var(--accent)" },
    danger: { bg: "var(--danger-soft, rgba(239,68,68,.12))", fg: "var(--danger, #ef4444)" },
    neutral: { bg: "var(--panel-2)", fg: "var(--text-dim)" },
  }[tone];
  return (
    <span className="mono" style={{ ...s.badge, background: t.bg, color: t.fg }}>
      {children}
    </span>
  );
}

function KpiCard({ icon: Icon, label, value, hint, tone = "default", loading, delay = 0 }) {
  return (
    <div className="dp-card dp-lift" style={{ ...s.kpi, animationDelay: `${delay}ms` }}>
      <div style={s.kpiTop}>
        <span className="mono" style={s.kpiLabel}>{label}</span>
        <div style={{ ...s.kpiIcon, ...(tone === "accent" ? s.kpiIconAccent : {}) }}>
          <Icon size={15} />
        </div>
      </div>
      <div style={s.kpiValue}>{loading ? <Skeleton w="90px" h="22px" /> : value}</div>
      <div style={s.kpiHint}>{loading ? <Skeleton w="120px" h="11px" /> : hint}</div>
    </div>
  );
}

function ProgressRing({ value, total, size = 76, stroke = 7 }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = total ? value / total : 0;
  return (
    <svg width={size} height={size} style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--panel-2)" strokeWidth={stroke} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke={pct === 1 ? "var(--ok, #22c55e)" : "var(--accent)"}
        strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)" }}
      />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle"
        style={{ fontSize: 15, fontWeight: 600, fill: "var(--text)" }}>
        {Math.round(pct * 100)}%
      </text>
    </svg>
  );
}

function SectionHeader({ eyebrow, title, subtitle, right }) {
  return (
    <div style={s.sectionHeader}>
      <div>
        {eyebrow && <div className="mono" style={s.eyebrow}>{eyebrow}</div>}
        <h2 style={s.sectionTitle}>{title}</h2>
        {subtitle && <p style={s.sectionSubtitle}>{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

function ServiceRow({ svc, state = { status: "checking", ms: null } }) {
  const Icon = svc.icon;
  const up = state.status === "up";
  const checking = state.status === "checking";
  const color = checking ? "var(--text-faint)" : up ? GREEN : RED;
  return (
    <div className="dp-row" style={s.svcRow}>
      <div style={{ ...s.svcIcon, ...(checking ? {} : up ? s.svcIconLive : s.svcIconDown) }}>
        <Icon size={15} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="mono" style={s.svcName}>{svc.name}</div>
        <div style={s.svcDesc}>{svc.desc}</div>
      </div>
      <span className="mono dp-hide-sm" style={s.svcStore}>
        {up && state.ms != null ? `${state.ms} ms` : <><Database size={11} /> own DB</>}
      </span>
      <span style={s.svcStatus}>
        <span className={up ? "dp-pulse" : ""} style={{ ...s.dot, background: color }} />
        <span style={{ color }}>{checking ? "Checking" : up ? "Up" : "Down"}</span>
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function DashboardPage() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback((signal) => {
    setLoading(true);
    setError(null);
    profileApi
      .get()
      .then((data) => !signal.cancelled && setProfile(data))
      .catch((err) => {
        if (signal.cancelled) return;
        // 404 = profile not created yet → not an error, just empty state
        if (err?.status === 404 || err?.response?.status === 404) setProfile(null);
        else setError("We couldn't load your profile. Please try again.");
      })
      .finally(() => !signal.cancelled && setLoading(false));
  }, []);

  useEffect(() => {
    const signal = { cancelled: false };
    load(signal);
    return () => { signal.cancelled = true; };
  }, [load]);

  const filled = useMemo(
    () => PROFILE_FIELDS.filter((f) => profile?.[f.key]?.toString().trim()),
    [profile]
  );
  const missing = PROFILE_FIELDS.filter((f) => !filled.includes(f));
  // If the profile call failed, we don't know the state — don't claim "Not set up".
  const profileState = error
    ? "Unavailable"
    : !profile ? "Not set up" : missing.length ? "In progress" : "Complete";

  const { health, checkedAt, refresh } = useServiceHealth();
  const checking = Object.values(health).some((h) => h?.status === "checking");
  const liveCount = SERVICES.filter((x) => health[x.key]?.status === "up").length;
  const allUp = liveCount === SERVICES.length;
  const profileDown = health.profile?.status === "down";

  const steps = [
    { label: "Account created", done: true },
    { label: "Profile completed", done: profileState === "Complete", href: "/profile" },
    { label: "Add a payment method", done: false, soon: true },
  ];
  const stepsDone = steps.filter((x) => x.done).length;

  const name = firstName(profile);

  return (
    <main style={s.main}>
      <style>{css}</style>

      {/* ---------- Page header ---------- */}
      <header style={s.pageHeader}>
        <div>
          <div className="mono" style={s.eyebrow}>OVERVIEW</div>
          <h1 style={s.h1}>
            {loading ? <Skeleton w="240px" h="26px" /> : `${greeting()}${name ? `, ${name}` : ""}`}
          </h1>
          <p style={s.h1Sub}>Your account, profile and the platform behind it — at a glance.</p>
        </div>
        <div style={s.headerMeta}>
          {checking ? (
            <Badge tone="neutral">CHECKING SERVICES…</Badge>
          ) : (
            <Badge tone={allUp ? "ok" : "danger"}>
              <span className={allUp ? "dp-pulse" : ""} style={{ ...s.dot, background: "currentColor" }} />
              {liveCount}/{SERVICES.length} SERVICES UP
            </Badge>
          )}
        </div>
      </header>

      {/* ---------- Error banner ---------- */}
      {error && (
        <div style={s.errorBanner} role="alert">
          <AlertTriangle size={16} />
          <span style={{ flex: 1 }}>
            {profileDown ? "The profile service is currently unavailable. Your details are safe — please try again shortly." : error}
          </span>
          <button className="dp-btn" style={s.ghostBtn} onClick={() => load({ cancelled: false })}>
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      {/* ---------- KPI row ---------- */}
      <section style={s.kpiGrid}>
        <KpiCard
          icon={ShieldCheck} tone="accent" label="ACCOUNT"
          value="Active" hint="Signed in with a verified token" delay={0}
        />
        <KpiCard
          icon={User} label="PROFILE" loading={loading} delay={60}
          value={<span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {profileState}
            {profileState !== "Unavailable" && (
              <Badge tone={profileState === "Complete" ? "ok" : profileState === "In progress" ? "warn" : "neutral"}>
                {profileState === "Complete" ? "DONE" : "ACTION"}
              </Badge>
            )}
          </span>}
          hint={
            profileState === "Unavailable" ? "Couldn't reach the profile service"
            : missing.length ? `Missing: ${missing.map((m) => m.label.toLowerCase()).join(", ")}`
            : "All details on file"
          }
        />
        <KpiCard
          icon={CheckCircle2} label="FIELDS FILLED" loading={loading} delay={120}
          value={error ? "—" : <span>{filled.length}<span style={s.kpiOf}> / {PROFILE_FIELDS.length}</span></span>}
          hint={<span style={s.barTrack}><span style={{ ...s.barFill, width: `${(filled.length / PROFILE_FIELDS.length) * 100}%` }} /></span>}
        />
        <KpiCard
          icon={Server} label="PLATFORM" delay={180} loading={checking}
          value={<span style={{ color: allUp ? GREEN : undefined }}>
            {liveCount}<span style={s.kpiOf}> / {SERVICES.length} up</span>
          </span>}
          hint={allUp ? "All services healthy" : `${SERVICES.length - liveCount} service${SERVICES.length - liveCount === 1 ? "" : "s"} not responding`}
        />
      </section>

      {/* ---------- Main two-column layout ---------- */}
      <div className="dp-layout" style={s.layout}>
        {/* Left column */}
        <div style={s.col}>
          <section className="dp-card" style={s.panel}>
            <SectionHeader
              eyebrow="SYSTEM"
              title="Service status"
              subtitle="Live health checks against each service. Refreshes every 15 seconds."
              right={
                <button className="dp-btn" style={s.iconBtn} onClick={refresh} title="Check now">
                  <RefreshCw size={13} />
                  <span className="mono">
                    {checkedAt ? checkedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "…"}
                  </span>
                </button>
              }
            />
            <div style={s.svcList}>
              {SERVICES.map((svc) => <ServiceRow key={svc.key} svc={svc} state={health[svc.key]} />)}
            </div>
          </section>

          <section className="dp-card" style={s.panel}>
            <SectionHeader
              eyebrow="ARCHITECTURE"
              title="How this platform is built"
              subtitle="A plain-language overview — for anyone reviewing the system, not just engineers."
            />
            <div style={s.archGrid}>
              {ARCH_POINTS.map(({ icon: Icon, title, text }) => (
                <div key={title} className="dp-tile" style={s.archTile}>
                  <div style={s.archIcon}><Icon size={15} /></div>
                  <div style={s.archTitle}>{title}</div>
                  <p style={s.archText}>{text}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right column */}
        <aside style={s.col}>
          <section className="dp-card" style={s.panel}>
            <SectionHeader eyebrow="ONBOARDING" title="Getting started" />
            <div style={s.ringRow}>
              <ProgressRing value={stepsDone} total={steps.length} />
              <div>
                <div style={s.ringTitle}>{stepsDone} of {steps.length} steps done</div>
                <div style={s.ringSub}>
                  {stepsDone === steps.length ? "You're all set." : "Finish setup to unlock everything."}
                </div>
              </div>
            </div>

            <ol style={s.steps}>
              {steps.map((st, i) => {
                const Inner = (
                  <>
                    <span style={{ ...s.stepIcon, ...(st.done ? s.stepIconDone : {}) }}>
                      {st.done ? <CheckCircle2 size={14} /> : <CircleDashed size={14} />}
                    </span>
                    <span style={{ flex: 1, ...(st.done ? s.stepDoneText : {}) }}>{st.label}</span>
                    {st.soon && <Badge tone="neutral">SOON</Badge>}
                    {!st.done && st.href && <ChevronRight size={14} style={{ color: "var(--text-faint)" }} />}
                  </>
                );
                return (
                  <li key={i}>
                    {!st.done && st.href ? (
                      <a href={st.href} className="dp-row dp-link" style={s.step}>{Inner}</a>
                    ) : (
                      <div style={{ ...s.step, ...(st.soon ? { opacity: 0.7 } : {}) }}>{Inner}</div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>

          {profileState !== "Complete" && !loading && (
            <section className="dp-card" style={{ ...s.panel, ...s.ctaPanel }}>
              <div style={s.ctaTitle}>Complete your profile</div>
              <p style={s.ctaText}>
                {missing.length} detail{missing.length === 1 ? "" : "s"} left. It takes under a minute.
              </p>
              <a href="/profile" className="dp-btn" style={s.primaryBtn}>
                Go to Profile <ArrowUpRight size={14} />
              </a>
            </section>
          )}
        </aside>
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

// Pseudo-classes, keyframes and media queries (can't be done with inline styles).
const css = `
@keyframes dpFadeUp { from { opacity:0; transform:translateY(6px) } to { opacity:1; transform:none } }
@keyframes dpShimmer { 0% { background-position:-200px 0 } 100% { background-position:200px 0 } }
@keyframes dpPulse { 0%,100% { box-shadow:0 0 0 0 currentColor } 50% { box-shadow:0 0 0 4px transparent } }

.dp-card { animation: dpFadeUp .45s cubic-bezier(.2,.8,.2,1) both; }
.dp-lift { transition: transform .2s ease, border-color .2s ease, box-shadow .2s ease; }
.dp-lift:hover { transform: translateY(-2px); border-color: var(--border); box-shadow: var(--shadow-md); }
.dp-row { transition: background .15s ease; }
.dp-row:hover { background: var(--panel-2); }
.dp-tile { transition: border-color .2s ease, background .2s ease; }
.dp-tile:hover { border-color: var(--accent); background: var(--panel-2); }
.dp-link { text-decoration: none; color: inherit; }
.dp-btn { transition: filter .15s ease, transform .15s ease; cursor: pointer; }
.dp-btn:hover { filter: brightness(1.08); }
.dp-btn:active { transform: translateY(1px); }
.dp-btn:focus-visible, .dp-link:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.dp-pulse { color: var(--ok, #22c55e); animation: dpPulse 2s ease-in-out infinite; }
.dp-skeleton {
  display:inline-block; border-radius:6px; vertical-align:middle;
  background: linear-gradient(90deg, var(--panel-2) 0px, var(--border-soft) 60px, var(--panel-2) 120px);
  background-size: 400px 100%; animation: dpShimmer 1.2s linear infinite;
}
@media (max-width: 980px) { .dp-layout { grid-template-columns: 1fr !important; } }
@media (max-width: 560px) { .dp-hide-sm { display:none !important; } }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
`;

const s = {
  main: { padding: "8px 36px 48px", maxWidth: 1280, margin: "0 auto" },

  pageHeader: {
    display: "flex", justifyContent: "space-between", alignItems: "flex-end",
    gap: 16, flexWrap: "wrap", marginBottom: 24,
  },
  eyebrow: { fontSize: 10.5, letterSpacing: "0.1em", color: "var(--text-faint)", marginBottom: 6 },
  h1: { margin: 0, fontSize: 24, fontWeight: 650, letterSpacing: "-0.02em", minHeight: 30 },
  h1Sub: { margin: "6px 0 0", fontSize: 13.5, color: "var(--text-dim)" },
  headerMeta: { display: "flex", gap: 8, alignItems: "center" },

  badge: {
    display: "inline-flex", alignItems: "center", gap: 6, fontSize: 10.5, fontWeight: 600,
    letterSpacing: "0.06em", padding: "4px 8px", borderRadius: 999, whiteSpace: "nowrap",
  },
  dot: { width: 7, height: 7, borderRadius: "50%", display: "inline-block", flexShrink: 0 },

  errorBanner: {
    display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", marginBottom: 20,
    borderRadius: "var(--radius-md)", fontSize: 13,
    background: "var(--danger-soft, rgba(239,68,68,.1))", color: "var(--danger, #ef4444)",
    border: "1px solid var(--danger-soft, rgba(239,68,68,.25))",
  },

  kpiGrid: {
    display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: 14, marginBottom: 20,
  },
  kpi: {
    background: "var(--panel)", border: "1px solid var(--border-soft)",
    borderRadius: "var(--radius-lg)", padding: "16px 18px",
    display: "flex", flexDirection: "column", gap: 8,
  },
  kpiTop: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  kpiLabel: { fontSize: 10.5, letterSpacing: "0.08em", color: "var(--text-faint)" },
  kpiIcon: {
    width: 30, height: 30, borderRadius: "var(--radius-sm)", background: "var(--panel-2)",
    color: "var(--text-dim)", display: "flex", alignItems: "center", justifyContent: "center",
  },
  kpiIconAccent: { background: "var(--accent-soft)", color: "var(--accent)" },
  kpiValue: { fontSize: 22, fontWeight: 650, letterSpacing: "-0.02em", minHeight: 28 },
  kpiOf: { fontSize: 14, fontWeight: 500, color: "var(--text-faint)" },
  kpiHint: { fontSize: 12, color: "var(--text-dim)", minHeight: 16 },
  barTrack: {
    display: "block", height: 5, borderRadius: 99, background: "var(--panel-2)",
    overflow: "hidden", marginTop: 6,
  },
  barFill: {
    display: "block", height: "100%", borderRadius: 99, background: "var(--accent)",
    transition: "width .8s cubic-bezier(.2,.8,.2,1)",
  },

  layout: { display: "grid", gridTemplateColumns: "minmax(0, 1fr) 340px", gap: 20, alignItems: "start" },
  col: { display: "flex", flexDirection: "column", gap: 20, minWidth: 0 },

  panel: {
    background: "var(--panel)", border: "1px solid var(--border-soft)",
    borderRadius: "var(--radius-lg)", padding: 22, boxShadow: "var(--shadow-md)",
  },
  sectionHeader: {
    display: "flex", justifyContent: "space-between", alignItems: "flex-start",
    gap: 12, marginBottom: 18,
  },
  sectionTitle: { margin: 0, fontSize: 16, fontWeight: 600, letterSpacing: "-0.01em" },
  sectionSubtitle: { margin: "4px 0 0", fontSize: 12.5, color: "var(--text-dim)", lineHeight: 1.6, maxWidth: 520 },

  svcList: {
    display: "flex", flexDirection: "column",
    border: "1px solid var(--border-soft)", borderRadius: "var(--radius-md)", overflow: "hidden",
  },
  svcRow: {
    display: "flex", alignItems: "center", gap: 12, padding: "12px 14px",
    borderBottom: "1px solid var(--border-soft)",
  },
  svcIcon: {
    width: 32, height: 32, borderRadius: "var(--radius-sm)", flexShrink: 0,
    background: "var(--panel-2)", color: "var(--text-faint)",
    display: "flex", alignItems: "center", justifyContent: "center",
  },
  svcIconLive: { background: "var(--ok-soft, rgba(34,197,94,.12))", color: GREEN },
  svcIconDown: { background: "var(--danger-soft, rgba(239,68,68,.12))", color: RED },
  svcName: { fontSize: 13.5, fontWeight: 600 },
  svcDesc: { fontSize: 12, color: "var(--text-dim)", marginTop: 1 },
  svcStore: { display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, color: "var(--text-faint)" },
  svcStatus: {
    display: "inline-flex", alignItems: "center", gap: 7, fontSize: 12.5, fontWeight: 500,
    minWidth: 78, justifyContent: "flex-end",
  },

  archGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 },
  archTile: {
    border: "1px solid var(--border-soft)", borderRadius: "var(--radius-md)",
    padding: 16, background: "transparent",
  },
  archIcon: {
    width: 30, height: 30, borderRadius: "var(--radius-sm)", marginBottom: 12,
    background: "var(--accent-soft)", color: "var(--accent)",
    display: "flex", alignItems: "center", justifyContent: "center",
  },
  archTitle: { fontSize: 13.5, fontWeight: 600, marginBottom: 6 },
  archText: { margin: 0, fontSize: 12.5, color: "var(--text-dim)", lineHeight: 1.65 },

  ringRow: { display: "flex", alignItems: "center", gap: 16, marginBottom: 18 },
  ringTitle: { fontSize: 14, fontWeight: 600 },
  ringSub: { fontSize: 12.5, color: "var(--text-dim)", marginTop: 3 },

  steps: { listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4 },
  step: {
    display: "flex", alignItems: "center", gap: 10, padding: "9px 10px",
    borderRadius: "var(--radius-sm)", fontSize: 13, color: "var(--text)",
  },
  stepIcon: { color: "var(--text-faint)", display: "flex" },
  stepIconDone: { color: "var(--ok, #22c55e)" },
  stepDoneText: { color: "var(--text-dim)", textDecoration: "line-through", textDecorationColor: "var(--text-faint)" },

  ctaPanel: {
    background: "linear-gradient(135deg, var(--accent-soft), var(--panel) 70%)",
    borderColor: "var(--accent-soft)",
  },
  ctaTitle: { fontSize: 15, fontWeight: 600 },
  ctaText: { margin: "6px 0 14px", fontSize: 12.5, color: "var(--text-dim)", lineHeight: 1.6 },
  primaryBtn: {
    display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 14px",
    borderRadius: "var(--radius-sm)", background: "var(--accent)", color: "#fff",
    fontSize: 13, fontWeight: 600, textDecoration: "none", border: "none",
  },
  iconBtn: {
    display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 9px",
    borderRadius: "var(--radius-sm)", background: "var(--panel-2)", color: "var(--text-dim)",
    border: "1px solid var(--border-soft)", fontSize: 11,
  },
  ghostBtn: {
    display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 10px",
    borderRadius: "var(--radius-sm)", background: "transparent", color: "inherit",
    border: "1px solid currentColor", fontSize: 12, fontWeight: 600,
  },
};