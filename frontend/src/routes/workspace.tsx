import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUp,
  Bell,
  Check,
  CheckCircle2,
  Paperclip,
  RotateCcw,
  Ship,
} from "lucide-react";

import { SiteFooter, SiteHeader } from "@/components/reoship-site";
import {
  buildPlan,
  defaultRequest,
  money,
  REQUEST_PRESETS,
  type PlanRequest,
  type RequestSourceMode,
} from "@/lib/sample-plan";

export const Route = createFileRoute("/workspace")({
  head: () => ({
    meta: [
      { title: "Interactive Demo | Reoship" },
      {
        name: "description",
        content: "Minimal interactive demo from Request Desk through Chain of Custody delivery.",
      },
    ],
  }),
  component: WorkspacePage,
});

type PrePayStage = 0 | 1 | 2 | 3 | 4 | 5;
type ViewMode = "flow" | "tracking";

const PRE_PAY_STEPS: Array<{ id: PrePayStage; label: string; detail: string }> = [
  { id: 0, label: "Request", detail: "describe parts & target port" },
  { id: 1, label: "Verify", detail: "HS codes, specs & compliance" },
  { id: 2, label: "Match", detail: "select vetted suppliers" },
  { id: 3, label: "Compare", detail: "landed cost & window" },
  { id: 4, label: "Approve", detail: "lock consolidated PO" },
  { id: 5, label: "Pay", detail: "one settlement, escrow backed" },
];

const MODE_LABELS: Array<{ id: RequestSourceMode; label: string }> = [
  { id: "plm", label: "From your PLM" },
  { id: "bom", label: "Paste / Upload BOM" },
  { id: "text", label: "Just type it" },
];

const INSPECTION_CHECKS = [
  { id: "qty", label: "Quantity count verified against manifest" },
  { id: "spec", label: "OEM part numbers, spec & stenciled labels" },
  { id: "cert", label: "EN 361, OCIMF & ISO certificates attached" },
  { id: "seal", label: "Tamper-evident crate seals & export packing" },
] as const;

const CUSTODY_MILESTONES = [
  {
    key: "inspect",
    title: "Inspection",
    detail: "pre-shipment QC & certificates",
    etaOffset: "Day 1 · 08:30",
    progress: 0.08,
  },
  {
    key: "collect",
    title: "Collection",
    detail: "pickup slot held · bonded source",
    etaOffset: "Day 1 · 11:15",
    progress: 0.22,
  },
  {
    key: "pack",
    title: "Packaging & Export Clearance",
    detail: "papers drafted · broker briefed",
    etaOffset: "Day 1 · 16:40",
    progress: 0.38,
  },
  {
    key: "dispatch",
    title: "Dispatch",
    detail: "departed export terminal",
    etaOffset: "Day 2 · 07:10",
    progress: 0.56,
  },
  {
    key: "transit",
    title: "Transit",
    detail: "vessel launch en route",
    etaOffset: "Day 2 · 19:25",
    progress: 0.74,
  },
  {
    key: "arrival",
    title: "Arrival",
    detail: "port terminal gate cleared",
    etaOffset: "Day 3 · 14:15",
    progress: 0.89,
  },
  {
    key: "delivered",
    title: "Delivered",
    detail: "signed onboard · proof of delivery filed",
    etaOffset: "Day 3 · 16:40",
    progress: 1,
  },
] as const;

const inputClass =
  "w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2 font-body text-body-sm text-light-on-surface focus:border-dark-secondary-container focus:bg-light-background focus:outline-none";

function WorkspacePage() {
  const [view, setView] = useState<ViewMode>("flow");
  const [stage, setStage] = useState<PrePayStage>(0);
  const [maxReached, setMaxReached] = useState<number>(0);

  const [draft, setDraft] = useState<PlanRequest>(defaultRequest);
  const [req, setReq] = useState<PlanRequest>(defaultRequest);
  const [attachedFile, setAttachedFile] = useState<string | null>(null);
  const [requestSent, setRequestSent] = useState(false);

  const [selectedSupplierIds, setSelectedSupplierIds] = useState<string[]>([]);
  const [pick, setPick] = useState<number | null>(null);
  const [payMethod, setPayMethod] = useState<"escrow" | "net15">("escrow");

  // Post-payment unified Chain of Custody tracking state (clearly simulated)
  const [milestoneIdx, setMilestoneIdx] = useState(0);
  const [autoTrack, setAutoTrack] = useState(true);
  const [toastText, setToastText] = useState("");
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({
    qty: true,
    spec: true,
    cert: true,
    seal: true,
  });

  const plan = useMemo(() => buildPlan(req), [req]);

  // Ensure default matched selection includes all ranked quotes on first render
  const effectiveSelectedIds =
    selectedSupplierIds.length > 0 ? selectedSupplierIds : plan.quotes.map((item) => item.id);
  const compareQuotes = plan.quotes.filter((item) => effectiveSelectedIds.includes(item.id));
  const chosenIndex = pick ?? plan.recommended;
  const q = plan.quotes[chosenIndex] ?? plan.quotes[plan.recommended]!;
  const rec = plan.quotes[plan.recommended]!;
  const lowest = plan.quotes[plan.lowestCostIndex]!;
  const n = plan.items.length;

  useEffect(() => {
    if (view !== "tracking" || !autoTrack) return;
    if (milestoneIdx >= CUSTODY_MILESTONES.length - 1) return;

    const timer = window.setTimeout(() => {
      setMilestoneIdx((prev) => {
        const next = Math.min(prev + 1, CUSTODY_MILESTONES.length - 1);
        const m = CUSTODY_MILESTONES[next];
        if (m) {
          setToastText(`${m.title}: ${m.detail}`);
        }
        return next;
      });
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [view, autoTrack, milestoneIdx]);

  function applyPreset(mode: RequestSourceMode) {
    const preset = REQUEST_PRESETS[mode];
    setDraft(preset);
    setReq(preset);
    setPick(null);
    setRequestSent(false);
  }

  function handleFileAttach(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setAttachedFile(file.name);
    setDraft((prev) => ({ ...prev, sourceMode: "bom" }));
  }

  function goToStage(next: PrePayStage) {
    setStage(next);
    setMaxReached((prev) => Math.max(prev, next));
  }

  function handleRequestSubmit(event: FormEvent) {
    event.preventDefault();
    setReq(draft);
    setPick(null);
    setRequestSent(true);
    setMaxReached((prev) => Math.max(prev, 1));
  }

  function toggleSupplier(id: string) {
    setSelectedSupplierIds((prev) => {
      const base = prev.length > 0 ? prev : plan.quotes.map((item) => item.id);
      if (base.includes(id)) {
        return base.length > 1 ? base.filter((x) => x !== id) : base;
      }
      return [...base, id];
    });
  }

  function handlePaymentApprove() {
    setView("tracking");
    setMilestoneIdx(0);
    setAutoTrack(true);
    setToastText(`Inspection: ${CUSTODY_MILESTONES[0].detail}`);
  }

  function resetAll() {
    setView("flow");
    setStage(0);
    setMaxReached(0);
    setDraft(defaultRequest);
    setReq(defaultRequest);
    setAttachedFile(null);
    setRequestSent(false);
    setSelectedSupplierIds([]);
    setPick(null);
    setPayMethod("escrow");
    setMilestoneIdx(0);
    setAutoTrack(true);
    setToastText("");
    setCheckedItems({ qty: true, spec: true, cert: true, seal: true });
  }

  const activeMilestone = CUSTODY_MILESTONES[milestoneIdx] ?? CUSTODY_MILESTONES[0];
  const shipPercent = activeMilestone.progress * 100;
  const allChecksPassed = INSPECTION_CHECKS.every((c) => checkedItems[c.id]);

  return (
    <div className="min-h-screen flex flex-col stitch-scope text-light-on-surface">
      <SiteHeader />

      <main className="flex-1">
        {view === "tracking" ? (
          /* ================= UNIFIED POST-PAYMENT CHAIN OF CUSTODY ================= */
          <section className="max-w-7xl mx-auto px-4 sm:px-page-margin py-8 sm:py-10 flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-success/40 bg-success/10 px-3 py-0.5 font-mono text-mono-xs text-success">
                    <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                    your date · locked
                  </span>
                  <span className="rounded-full border border-light-outline-variant bg-light-surface-container-low px-3 py-0.5 font-mono text-mono-xs text-light-on-surface-variant">
                    Simulated demo tracking
                  </span>
                </div>
                <h1 className="font-display text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                  {q.city} → {req.port}
                </h1>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {q.name} · {req.vessel} · Target arrival {req.delivery}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setAutoTrack((a) => !a)}
                  className="rounded-full border border-light-outline-variant bg-light-background px-4 py-2 font-mono text-mono-xs text-light-primary hover:bg-light-surface-container-low cursor-pointer"
                >
                  {autoTrack ? "Pause demo" : "Resume demo"}
                </button>
                <button
                  type="button"
                  onClick={resetAll}
                  className="inline-flex items-center gap-1.5 rounded-full border border-light-outline-variant bg-light-background px-4 py-2 font-mono text-mono-xs text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  New request
                </button>
              </div>
            </div>

            {toastText ? (
              <div
                role="status"
                className="inline-flex items-center gap-2 self-start rounded-full border border-dark-secondary-container/30 bg-light-background px-4 py-2 font-body text-body-sm text-light-on-surface shadow-sm"
              >
                <Bell className="w-4 h-4 text-dark-secondary-container shrink-0" aria-hidden="true" />
                <span>{toastText}</span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Interactive Route Map + Inspection Status */}
              <div className="lg:col-span-7 flex flex-col gap-5">
                <div className="rounded-2xl border border-light-outline-variant bg-light-background p-6 sm:p-8 shadow-sm flex flex-col gap-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-mono-xs uppercase tracking-wider text-light-on-surface-variant">
                      Inspect → Ship → Track → Delivered
                    </span>
                    <span className="font-mono text-mono-xs font-semibold text-light-primary">
                      {activeMilestone.title} · {Math.round(shipPercent)}%
                    </span>
                  </div>

                  <div className="relative rounded-xl border border-light-outline-variant bg-light-surface-container-low/60 px-4 py-8 overflow-hidden">
                    <svg
                      viewBox="0 0 800 180"
                      className="w-full h-auto block"
                      role="img"
                      aria-label={`Shipment route from ${q.city} to ${req.port}`}
                    >
                      <defs>
                        <linearGradient id="custody-route-grad" x1="0" y1="0" x2="800" y2="0" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="var(--ocean)" />
                          <stop offset="100%" stopColor="var(--aqua)" />
                        </linearGradient>
                      </defs>

                      {/* Subtle nautical latitude curves */}
                      <path d="M0 45 Q200 25 400 45 T800 45" stroke="rgba(18,96,166,0.08)" strokeWidth="1" fill="none" />
                      <path d="M0 95 Q200 115 400 95 T800 95" stroke="rgba(42,168,194,0.09)" strokeWidth="1" fill="none" />
                      <path d="M0 145 Q200 125 400 145 T800 145" stroke="rgba(18,96,166,0.07)" strokeWidth="1" fill="none" />

                      {/* Base dashed route */}
                      <path
                        d="M 60 110 C 210 38, 360 142, 520 82 C 620 44, 680 96, 740 76"
                        stroke="rgba(15,31,51,0.16)"
                        strokeWidth="3"
                        strokeDasharray="6 6"
                        strokeLinecap="round"
                        fill="none"
                      />

                      {/* Animated gradient route progress */}
                      <path
                        d="M 60 110 C 210 38, 360 142, 520 82 C 620 44, 680 96, 740 76"
                        stroke="url(#custody-route-grad)"
                        strokeWidth="4"
                        strokeLinecap="round"
                        fill="none"
                        pathLength={100}
                        strokeDasharray="100"
                        strokeDashoffset={100 - shipPercent}
                        style={{ transition: "stroke-dashoffset 650ms cubic-bezier(0.22, 1, 0.36, 1)" }}
                      />

                      {/* Origin port node */}
                      <circle cx="60" cy="110" r="8" fill="#ffffff" stroke="var(--ocean)" strokeWidth="3" />
                      <text x="60" y="140" textAnchor="middle" className="fill-light-on-surface font-mono" fontSize="13">
                        {q.city}
                      </text>

                      {/* Destination port node */}
                      <circle cx="740" cy="76" r="8" fill="#ffffff" stroke="var(--aqua)" strokeWidth="3" />
                      <text x="740" y="106" textAnchor="middle" className="fill-light-on-surface font-mono" fontSize="13">
                        {req.port}
                      </text>
                    </svg>

                    {/* Animated ship marker */}
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full bg-dark-secondary-container text-dark-on-secondary-container shadow-lg border-2 border-light-background"
                      style={{
                        left: `${8 + activeMilestone.progress * 84}%`,
                        transition: "left 650ms cubic-bezier(0.22, 1, 0.36, 1)",
                      }}
                    >
                      <Ship className="w-5 h-5" aria-hidden="true" />
                    </div>
                  </div>

                  {/* Integrated Pre-shipment Inspection Checklist */}
                  <div className="pt-2 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-headline-sm text-light-on-surface">
                        Inspection &amp; quality gates
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-mono-xs ${
                          allChecksPassed
                            ? "bg-success/10 text-success"
                            : "bg-warning/10 text-warning"
                        }`}
                      >
                        {allChecksPassed ? "All 4 passed" : "Pending review"}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {INSPECTION_CHECKS.map((item) => {
                        const checked = Boolean(checkedItems[item.id]);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() =>
                              setCheckedItems((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                            }
                            className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left font-body text-body-sm transition-colors cursor-pointer ${
                              checked
                                ? "border-success/40 bg-success/5 text-light-on-surface"
                                : "border-light-outline-variant bg-light-background text-light-on-surface-variant"
                            }`}
                          >
                            <CheckCircle2
                              className={`w-4 h-4 shrink-0 ${checked ? "text-success" : "text-light-outline"}`}
                              aria-hidden="true"
                            />
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {milestoneIdx === CUSTODY_MILESTONES.length - 1 ? (
                    <div className="rounded-xl border border-success/40 bg-success/10 px-4 py-3.5 flex items-center justify-between gap-3">
                      <div>
                        <strong className="font-label text-label-lg text-light-on-surface block">
                          Proof of delivery recorded
                        </strong>
                        <span className="font-mono text-mono-xs text-light-on-surface-variant">
                          Signed onboard {req.vessel} · {n} of {n} lines verified (simulated)
                        </span>
                      </div>
                      <Check className="w-5 h-5 text-success shrink-0" aria-hidden="true" />
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Right: Vertical ONE CHAIN OF CUSTODY Timeline (Image 2 inspired) */}
              <aside className="lg:col-span-5 rounded-2xl border border-light-outline-variant bg-light-background p-6 sm:p-7 shadow-sm flex flex-col gap-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-mono-xs uppercase tracking-wider text-light-on-surface-variant">
                    ONE CHAIN OF CUSTODY
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-success/40 px-2.5 py-0.5 font-mono text-mono-xs text-success">
                    <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                    {milestoneIdx === CUSTODY_MILESTONES.length - 1 ? "delivered" : "in transit"}
                  </span>
                </div>

                <ol className="relative flex flex-col gap-5 pl-6">
                  <span
                    className="absolute left-[7px] top-2 bottom-2 w-px bg-light-outline-variant"
                    aria-hidden="true"
                  />
                  {CUSTODY_MILESTONES.map((m, idx) => {
                    const isDone = idx < milestoneIdx;
                    const isCurrent = idx === milestoneIdx;
                    return (
                      <li key={m.key} className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            setMilestoneIdx(idx);
                            setAutoTrack(false);
                            setToastText(`${m.title}: ${m.detail}`);
                          }}
                          className="w-full flex items-start justify-between gap-3 text-left cursor-pointer"
                        >
                          <span
                            className={`absolute -left-6 top-1.5 h-3.5 w-3.5 rounded-full border-2 transition-colors ${
                              isCurrent
                                ? "border-dark-secondary-container bg-dark-secondary-container ring-4 ring-dark-secondary-container/20"
                                : isDone
                                  ? "border-success bg-success"
                                  : "border-light-outline bg-light-background"
                            }`}
                            aria-hidden="true"
                          />
                          <div className="flex flex-col gap-0.5">
                            <span
                              className={`font-label text-label-lg ${
                                isCurrent || isDone
                                  ? "text-light-on-surface"
                                  : "text-light-on-surface-variant"
                              }`}
                            >
                              {m.title}
                            </span>
                            <span className="font-mono text-mono-xs text-light-on-surface-variant">
                              {m.detail}
                            </span>
                          </div>
                          <span className="font-mono text-mono-xs text-light-on-surface-variant whitespace-nowrap">
                            {m.etaOffset}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>

                <div className="pt-4 border-t border-light-outline-variant font-mono text-mono-xs text-light-on-surface-variant">
                  no handoffs you have to manage
                </div>
              </aside>
            </div>
          </section>
        ) : (
          /* ================= PRE-PAYMENT WORKFLOW (REQUEST -> PAY) ================= */
          <section className="max-w-7xl mx-auto px-4 sm:px-page-margin py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Wide Main Stage Area (Blue annotation) */}
            <div className="lg:col-span-8">
              <div className="rounded-2xl border border-light-outline-variant bg-light-background shadow-sm overflow-hidden">
                {/* Stage 0: Waybill-inspired Conversational Order Desk */}
                {stage === 0 && (
                  <form onSubmit={handleRequestSubmit} className="flex flex-col">
                    <div className="flex items-center justify-between border-b border-light-outline-variant px-6 py-4">
                      <span className="inline-flex items-center gap-2 font-mono text-mono-xs uppercase tracking-wider text-light-on-surface-variant">
                        <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
                        REOSHIP · ORDER DESK
                      </span>
                      <span className="font-mono text-mono-xs font-semibold text-success">
                        {requestSent ? "Sent" : "Draft"}
                      </span>
                    </div>

                    <div className="p-6 sm:p-8 flex flex-col gap-6">
                      <p className="text-center font-mono text-mono-xs text-light-on-surface-variant">
                        Your team · new request
                      </p>

                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {MODE_LABELS.map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => applyPreset(mode.id)}
                            className={`rounded-full border px-4 py-1.5 font-mono text-mono-xs transition-colors cursor-pointer ${
                              draft.sourceMode === mode.id
                                ? "border-dark-secondary-container bg-dark-secondary-container/10 text-light-primary font-semibold"
                                : "border-light-outline-variant bg-light-background text-light-on-surface-variant hover:border-light-primary"
                            }`}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <label className="flex flex-col gap-1">
                          <span className="font-mono text-mono-xs text-light-on-surface-variant">
                            Vessel
                          </span>
                          <input
                            className={inputClass}
                            value={draft.vessel}
                            onChange={(e) => setDraft({ ...draft, vessel: e.target.value })}
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="font-mono text-mono-xs text-light-on-surface-variant">
                            Destination port
                          </span>
                          <input
                            className={inputClass}
                            value={draft.port}
                            onChange={(e) => setDraft({ ...draft, port: e.target.value })}
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="font-mono text-mono-xs text-light-on-surface-variant">
                            Vessel ETA
                          </span>
                          <input
                            type="date"
                            className={inputClass}
                            value={draft.eta}
                            onChange={(e) => setDraft({ ...draft, eta: e.target.value })}
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="font-mono text-mono-xs text-light-on-surface-variant">
                            Required delivery
                          </span>
                          <input
                            type="date"
                            className={inputClass}
                            value={draft.delivery}
                            onChange={(e) => setDraft({ ...draft, delivery: e.target.value })}
                          />
                        </label>
                      </div>

                      {/* Conversational Thread Bubble */}
                      {requestSent ? (
                        <div className="flex flex-col gap-3">
                          <div className="ml-auto max-w-md rounded-2xl rounded-tr-sm border border-dark-secondary-container/25 bg-dark-secondary-container/10 px-4 py-3 flex flex-col gap-2">
                            <p className="font-body text-body-sm text-light-on-surface whitespace-pre-line">
                              {req.items}
                            </p>
                            {attachedFile ? (
                              <span className="inline-flex items-center gap-1.5 self-start rounded-md border border-light-outline-variant bg-light-background px-2.5 py-1 font-mono text-mono-xs text-light-on-surface-variant">
                                <Paperclip className="w-3 h-3" aria-hidden="true" />
                                {attachedFile}
                              </span>
                            ) : null}
                          </div>
                          <div className="mr-auto flex flex-col gap-1">
                            <div className="rounded-2xl rounded-tl-sm border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-sm text-light-on-surface">
                              Received. Sourcing starts now.
                            </div>
                            <span className="font-mono text-mono-xs text-light-on-surface-variant pl-1">
                              reoship · just now
                            </span>
                          </div>
                          <div className="pt-2 flex justify-end">
                            <button
                              type="button"
                              onClick={() => goToStage(1)}
                              className="inline-flex items-center gap-2 rounded-full bg-dark-secondary-container px-6 py-2.5 font-label text-label-lg text-dark-on-secondary-container hover:opacity-90 cursor-pointer"
                            >
                              <span>Continue to Verify</span>
                              <ArrowRight className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ) : null}

                      {/* Composer Box */}
                      <div className="flex items-end gap-2.5 rounded-2xl border border-light-outline-variant bg-light-background p-3 shadow-xs">
                        <label
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary hover:border-light-primary cursor-pointer"
                          title="Attach BOM file"
                        >
                          <Paperclip className="w-4 h-4" aria-hidden="true" />
                          <input
                            type="file"
                            accept=".csv,.xlsx,.pdf,.txt"
                            className="sr-only"
                            onChange={handleFileAttach}
                          />
                        </label>
                        <textarea
                          rows={3}
                          value={draft.items}
                          onChange={(e) => setDraft({ ...draft, items: e.target.value })}
                          placeholder="Here's the part, the quantity, and the date it has to land."
                          className="flex-1 resize-none bg-transparent py-1.5 font-body text-body-md text-light-on-surface focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Send request"
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-dark-secondary-container text-dark-on-secondary-container hover:opacity-90 cursor-pointer"
                        >
                          <ArrowUp className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {/* Stage 1: Verify */}
                {stage === 1 && (
                  <div className="p-6 sm:p-8 flex flex-col gap-6">
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      Each line is checked against technical specs, marine certifications, and port
                      rules.
                    </p>
                    <div className="overflow-x-auto rounded-xl border border-light-outline-variant">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-light-surface-container-low font-mono text-mono-xs uppercase tracking-wider text-light-on-surface-variant">
                            <th className="px-4 py-3">Item</th>
                            <th className="px-4 py-3">Qty</th>
                            <th className="px-4 py-3">HS Code</th>
                            <th className="px-4 py-3">Compliance</th>
                            <th className="px-4 py-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                          {plan.items.map((item, idx) => (
                            <tr key={`${item.name}-${idx}`}>
                              <td className="px-4 py-3 font-medium text-light-on-surface">
                                {item.name}
                              </td>
                              <td className="px-4 py-3 font-mono text-mono-xs">
                                {item.qty} {item.unit}
                              </td>
                              <td className="px-4 py-3 font-mono text-mono-xs">{item.hsCode}</td>
                              <td className="px-4 py-3">{item.cert}</td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 font-mono text-mono-xs ${
                                    idx === 1
                                      ? "bg-warning/15 text-warning"
                                      : "bg-success/10 text-success"
                                  }`}
                                >
                                  {idx === 1 ? "Confirm EN 361" : "Verified"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => goToStage(2)}
                        className="inline-flex items-center gap-2 rounded-full bg-dark-secondary-container px-7 py-2.5 font-label text-label-lg text-dark-on-secondary-container hover:opacity-90 cursor-pointer"
                      >
                        <span>Confirm</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Stage 2: Match (Multi-select suppliers) */}
                {stage === 2 && (
                  <div className="p-6 sm:p-8 flex flex-col gap-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        Select one or more vetted suppliers to compare quotes for {req.port}.
                      </p>
                      <span className="font-mono text-mono-xs text-light-primary">
                        {effectiveSelectedIds.length} selected
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {plan.quotes.map((supplier) => {
                        const isSelected = effectiveSelectedIds.includes(supplier.id);
                        return (
                          <button
                            key={supplier.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => toggleSupplier(supplier.id)}
                            className={`rounded-xl border p-5 text-left flex flex-col gap-2.5 transition-all cursor-pointer ${
                              isSelected
                                ? "border-dark-secondary-container bg-dark-secondary-container/6 ring-1 ring-dark-secondary-container/30"
                                : "border-light-outline-variant bg-light-background hover:border-light-primary"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <strong className="font-display text-body-lg font-semibold text-light-on-surface">
                                {supplier.name}
                              </strong>
                              <span
                                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                  isSelected
                                    ? "border-dark-secondary-container bg-dark-secondary-container text-dark-on-secondary-container"
                                    : "border-light-outline-variant bg-light-background"
                                }`}
                              >
                                {isSelected ? <Check className="w-3 h-3" /> : null}
                              </span>
                            </div>
                            <span className="font-mono text-mono-xs text-light-on-surface-variant">
                              {supplier.city} · {supplier.lead}d lead · {supplier.rel}% on-time
                            </span>
                            <p className="font-body text-body-sm text-light-on-surface-variant">
                              {supplier.note}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => goToStage(3)}
                        className="inline-flex items-center gap-2 rounded-full bg-dark-secondary-container px-7 py-2.5 font-label text-label-lg text-dark-on-secondary-container hover:opacity-90 cursor-pointer"
                      >
                        <span>Continue</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Stage 3: Compare */}
                {stage === 3 && (
                  <div className="p-6 sm:p-8 flex flex-col gap-6">
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      Compare landed cost (goods, freight, port handling &amp; duties). Select a
                      supplier to approve.
                    </p>
                    <div className="overflow-x-auto rounded-xl border border-light-outline-variant">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-light-surface-container-low font-mono text-mono-xs uppercase tracking-wider text-light-on-surface-variant">
                            <th className="px-4 py-3">Supplier</th>
                            <th className="px-4 py-3">Goods</th>
                            <th className="px-4 py-3">Freight &amp; Duties</th>
                            <th className="px-4 py-3">Landed Total</th>
                            <th className="px-4 py-3">Window</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                          {compareQuotes.map((supplier) => {
                            const fullIndex = plan.quotes.findIndex((x) => x.id === supplier.id);
                            const active = fullIndex === chosenIndex;
                            return (
                              <tr
                                key={supplier.id}
                                onClick={() => setPick(fullIndex)}
                                className={`cursor-pointer transition-colors ${
                                  active ? "bg-dark-secondary-container/8" : "hover:bg-light-surface-container-low/60"
                                }`}
                              >
                                <td className="px-4 py-3 font-medium text-light-on-surface">
                                  <span className="inline-flex items-center gap-2.5">
                                    <span
                                      className={`h-3.5 w-3.5 rounded-full border ${
                                        active
                                          ? "border-dark-secondary-container bg-dark-secondary-container"
                                          : "border-light-outline"
                                      }`}
                                    />
                                    {supplier.name}
                                    {supplier.id === rec.id ? (
                                      <span className="rounded-full bg-light-inverse-surface px-2 py-0.5 font-mono text-mono-xs text-light-inverse-on-surface">
                                        Best fit
                                      </span>
                                    ) : null}
                                  </span>
                                </td>
                                <td className="px-4 py-3 font-mono text-mono-xs tabular-nums">
                                  {money(supplier.goods)}
                                </td>
                                <td className="px-4 py-3 font-mono text-mono-xs tabular-nums">
                                  {money(supplier.freight + supplier.duties)}
                                </td>
                                <td className="px-4 py-3 font-mono text-mono-sm font-semibold tabular-nums">
                                  {money(supplier.total)}
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 font-mono text-mono-xs ${
                                      supplier.onTime
                                        ? "bg-success/10 text-success"
                                        : "bg-warning/15 text-warning"
                                    }`}
                                  >
                                    {supplier.onTime ? "On time" : "Tight cutoff"}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => goToStage(4)}
                        className="inline-flex items-center gap-2 rounded-full bg-dark-secondary-container px-7 py-2.5 font-label text-label-lg text-dark-on-secondary-container hover:opacity-90 cursor-pointer"
                      >
                        <span>Approve</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Stage 4: Approve */}
                {stage === 4 && (
                  <div className="p-6 sm:p-8 flex flex-col gap-6">
                    <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl bg-light-surface-container-low p-5">
                      <div>
                        <span className="font-mono text-mono-xs uppercase tracking-wider text-light-on-surface-variant">
                          Selected Vendor
                        </span>
                        <h2 className="font-display text-headline-sm text-light-on-surface">
                          {q.name} · {q.city}
                        </h2>
                      </div>
                      <div className="text-right">
                        <span className="font-mono text-mono-xs uppercase tracking-wider text-light-on-surface-variant">
                          Locked Landed Total
                        </span>
                        <p className="font-display text-headline-md text-light-on-surface tabular-nums">
                          {money(q.total)}
                        </p>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-light-outline-variant">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-light-surface-container-low font-mono text-mono-xs uppercase tracking-wider text-light-on-surface-variant">
                            <th className="px-4 py-3">Line Item</th>
                            <th className="px-4 py-3">Quantity</th>
                            <th className="px-4 py-3 text-right">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                          {plan.items.map((item, idx) => (
                            <tr key={`${item.name}-${idx}`}>
                              <td className="px-4 py-3 text-light-on-surface">{item.name}</td>
                              <td className="px-4 py-3 font-mono text-mono-xs">
                                {item.qty} {item.unit}
                              </td>
                              <td className="px-4 py-3 font-mono text-mono-xs text-right tabular-nums">
                                {money(item.price * item.qty * q.mult)}
                              </td>
                            </tr>
                          ))}
                          <tr>
                            <td className="px-4 py-3 text-light-on-surface-variant">
                              Freight, port handling &amp; customs duties
                            </td>
                            <td className="px-4 py-3 font-mono text-mono-xs">All-in</td>
                            <td className="px-4 py-3 font-mono text-mono-xs text-right tabular-nums">
                              {money(q.freight + q.duties)}
                            </td>
                          </tr>
                          <tr className="font-semibold bg-light-surface-container-low/50">
                            <td className="px-4 py-3 text-light-on-surface">
                              Consolidated Purchase Order
                            </td>
                            <td className="px-4 py-3 font-mono text-mono-xs">{q.lead}d lead</td>
                            <td className="px-4 py-3 font-mono text-mono-sm text-right tabular-nums">
                              {money(q.total)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => goToStage(5)}
                        className="inline-flex items-center gap-2 rounded-full bg-dark-secondary-container px-7 py-2.5 font-label text-label-lg text-dark-on-secondary-container hover:opacity-90 cursor-pointer"
                      >
                        <span>Approve</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Stage 5: Pay */}
                {stage === 5 && (
                  <div className="p-6 sm:p-8 flex flex-col gap-6">
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      One consolidated payment of {money(q.total)} settles supplier, port freight,
                      and customs.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <button
                        type="button"
                        onClick={() => setPayMethod("escrow")}
                        className={`rounded-xl border p-5 text-left flex flex-col gap-1.5 cursor-pointer transition-colors ${
                          payMethod === "escrow"
                            ? "border-dark-secondary-container bg-dark-secondary-container/8"
                            : "border-light-outline-variant bg-light-background"
                        }`}
                      >
                        <span className="font-mono text-mono-xs uppercase tracking-wider text-light-primary">
                          Recommended
                        </span>
                        <strong className="font-display text-body-lg text-light-on-surface">
                          Reoship Escrow Settlement
                        </strong>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Held securely and released after inspection passes.
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPayMethod("net15")}
                        className={`rounded-xl border p-5 text-left flex flex-col gap-1.5 cursor-pointer transition-colors ${
                          payMethod === "net15"
                            ? "border-dark-secondary-container bg-dark-secondary-container/8"
                            : "border-light-outline-variant bg-light-background"
                        }`}
                      >
                        <span className="font-mono text-mono-xs uppercase tracking-wider text-light-on-surface-variant">
                          Fleet Account
                        </span>
                        <strong className="font-display text-body-lg text-light-on-surface">
                          Net-15 Consolidated Invoice
                        </strong>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Monthly fleet statement covering goods, duties, and launch fees.
                        </span>
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-4 rounded-xl bg-light-surface-container-low p-4">
                      <div>
                        <span className="font-mono text-mono-xs text-light-on-surface-variant block">
                          Supplier goods
                        </span>
                        <strong className="font-mono text-body-md tabular-nums">
                          {money(q.goods)}
                        </strong>
                      </div>
                      <div>
                        <span className="font-mono text-mono-xs text-light-on-surface-variant block">
                          Freight &amp; duties
                        </span>
                        <strong className="font-mono text-body-md tabular-nums">
                          {money(q.freight + q.duties)}
                        </strong>
                      </div>
                      <div>
                        <span className="font-mono text-mono-xs text-light-on-surface-variant block">
                          Single settlement
                        </span>
                        <strong className="font-mono text-body-md text-light-primary tabular-nums">
                          {money(q.total)}
                        </strong>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handlePaymentApprove}
                        className="inline-flex items-center gap-2 rounded-full bg-dark-secondary-container px-7 py-2.5 font-label text-label-lg text-dark-on-secondary-container hover:opacity-90 cursor-pointer"
                      >
                        <span>Approve</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right-Side Vertical Chain of Custody Navigation (Green annotation + Image 2) */}
            <aside className="lg:col-span-4 rounded-2xl border border-light-outline-variant bg-light-background p-6 shadow-sm flex flex-col gap-5 lg:sticky lg:top-24">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-mono-xs uppercase tracking-wider text-light-on-surface-variant">
                  ONE CHAIN OF CUSTODY
                </span>
                <span className="rounded-full border border-light-outline-variant px-2.5 py-0.5 font-mono text-mono-xs text-light-on-surface-variant">
                  Demo
                </span>
              </div>

              <ol className="relative flex flex-col gap-5 pl-6">
                <span
                  className="absolute left-[7px] top-2 bottom-2 w-px bg-light-outline-variant"
                  aria-hidden="true"
                />
                {PRE_PAY_STEPS.map((step) => {
                  const isCurrent = step.id === stage;
                  const isDone = step.id < stage || step.id <= maxReached;
                  return (
                    <li key={step.id} className="relative">
                      <button
                        type="button"
                        onClick={() => goToStage(step.id)}
                        className="w-full flex flex-col items-start gap-0.5 text-left cursor-pointer"
                      >
                        <span
                          className={`absolute -left-6 top-1.5 h-3.5 w-3.5 rounded-full border-2 transition-colors ${
                            isCurrent
                              ? "border-dark-secondary-container bg-dark-secondary-container ring-4 ring-dark-secondary-container/20"
                              : isDone
                                ? "border-success bg-success"
                                : "border-light-outline bg-light-background"
                          }`}
                          aria-hidden="true"
                        />
                        <span
                          className={`font-label text-label-lg ${
                            isCurrent
                              ? "text-light-on-surface font-semibold"
                              : "text-light-on-surface-variant"
                          }`}
                        >
                          {step.label}
                        </span>
                        <span className="font-mono text-mono-xs text-light-on-surface-variant">
                          {step.detail}
                        </span>
                      </button>
                    </li>
                  );
                })}
                <li className="relative">
                  <div className="flex flex-col items-start gap-0.5 opacity-60">
                    <span
                      className="absolute -left-6 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-light-outline bg-light-background"
                      aria-hidden="true"
                    />
                    <span className="font-label text-label-lg text-light-on-surface-variant">
                      Live Tracking
                    </span>
                    <span className="font-mono text-mono-xs text-light-on-surface-variant">
                      inspect → ship → delivered
                    </span>
                  </div>
                </li>
              </ol>

              <div className="pt-4 border-t border-light-outline-variant flex items-center justify-between font-mono text-mono-xs text-light-on-surface-variant">
                <span>no handoffs you have to manage</span>
              </div>
            </aside>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
