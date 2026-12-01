import { useEffect, useRef, useState, createContext, useContext, useCallback } from "react";
import { Loader2, X, Star, Inbox, AlertTriangle } from "lucide-react";
import { label as fmtLabel } from "../../utils/format";

export const Spinner = ({ className = "" }) => <Loader2 className={`animate-spin text-teal-500 ${className}`} size={22} aria-label="Loading" />;

export const PageLoader = () => (
  <div className="grid min-h-[40vh] place-items-center"><Spinner className="!h-8 !w-8" /></div>
);

export const ErrorBox = ({ message, onRetry }) => (
  <div className="card flex flex-col items-center gap-3 p-8 text-center" role="alert">
    <AlertTriangle className="text-red-500" />
    <p className="text-sm text-navy-700">{message}</p>
    {onRetry && <button className="btn btn-outline btn-sm" onClick={onRetry}>Try again</button>}
  </div>
);

export const EmptyState = ({ title, hint, action, icon: Icon = Inbox }) => (
  <div className="card flex flex-col items-center gap-2 p-10 text-center">
    <span className="grid h-12 w-12 place-items-center rounded-full bg-navy-50 text-navy-400"><Icon size={22} /></span>
    <h3 className="text-lg font-semibold">{title}</h3>
    {hint && <p className="max-w-md text-sm text-navy-500">{hint}</p>}
    {action}
  </div>
);

export const Button = ({ variant = "primary", size, busy, children, className = "", ...p }) => (
  <button className={`btn btn-${variant} ${size === "sm" ? "btn-sm" : ""} ${className}`} disabled={busy || p.disabled} {...p}>
    {busy && <Loader2 size={15} className="animate-spin" />}{children}
  </button>
);

export const Field = ({ label, hint, error, children, className = "" }) => (
  <div className={className}>
    {label && <label className="label">{label}</label>}
    {children}
    {hint && !error && <p className="mt-1 text-xs text-navy-400">{hint}</p>}
    {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
  </div>
);

export const Input = ({ label, hint, error, className = "", ...p }) => (
  <Field label={label} hint={hint} error={error} className={className}><input className="input" {...p} /></Field>
);
export const Textarea = ({ label, hint, error, className = "", rows = 3, ...p }) => (
  <Field label={label} hint={hint} error={error} className={className}><textarea rows={rows} className="input" {...p} /></Field>
);
export const Select = ({ label, hint, error, className = "", options = [], placeholder, ...p }) => (
  <Field label={label} hint={hint} error={error} className={className}>
    <select className="input" {...p}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (typeof o === "string" ? <option key={o} value={o}>{fmtLabel(o)}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
    </select>
  </Field>
);

const TONES = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200", teal: "bg-teal-50 text-teal-700 ring-teal-200", amber: "bg-amber-50 text-amber-700 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200", navy: "bg-navy-50 text-navy-700 ring-navy-200", gray: "bg-slate-100 text-slate-600 ring-slate-200", blue: "bg-sky-50 text-sky-700 ring-sky-200",
};
export const Badge = ({ tone = "gray", children, className = "" }) => (
  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONES[tone]} ${className}`}>{children}</span>
);

const STATUS_TONE = {
  pending: "amber", under_review: "blue", accepted: "teal", awaiting_payment: "amber", confirmed: "green", checked_in: "green", checked_out: "gray", rejected: "red", cancelled: "gray",
  submitted: "amber", in_progress: "blue", resolved: "green", unpaid: "amber", partial: "blue", paid: "green", overdue: "red", void: "gray", verified: "green", not_submitted: "gray",
  suspended: "red", approved: "green", active: "green", visible: "green", hidden: "gray", available: "green", reserved: "amber", occupied: "navy", maintenance: "red",
};
export const StatusBadge = ({ status }) => <Badge tone={STATUS_TONE[status] || "gray"}>{fmtLabel(status)}</Badge>;

export function Stars({ value = 0, size = 14 }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} size={size} className={i <= Math.round(value) ? "fill-amber-400 text-amber-400" : "text-navy-200"} />)}
    </span>
  );
}

export function StarInput({ value, onChange, label }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <span className="text-sm text-navy-700">{label}</span>
      <span className="flex gap-1">{[1, 2, 3, 4, 5].map((i) => (
        <button type="button" key={i} onClick={() => onChange(i)} aria-label={`${i} star${i > 1 ? "s" : ""}`}>
          <Star size={20} className={i <= value ? "fill-amber-400 text-amber-400" : "text-navy-200"} />
        </button>
      ))}</span>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide, footer }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/60 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={`flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-lift sm:rounded-2xl ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`}>
        <div className="flex items-center justify-between border-b border-navy-100 px-5 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-navy-400 hover:bg-navy-50"><X size={20} /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-navy-100 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

// Promise-based confirmation dialog: const confirm = useConfirm(); if (await confirm({...})) ...
const ConfirmCtx = createContext(null);
export const useConfirm = () => useContext(ConfirmCtx);
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const confirm = useCallback((opts) => new Promise((resolve) => setState({ ...opts, resolve })), []);
  const close = (v) => { state.resolve(v); setState(null); };
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <Modal open={!!state} onClose={() => close(false)} title={state?.title || "Are you sure?"}
        footer={<><Button variant="outline" onClick={() => close(false)}>Cancel</Button><Button variant={state?.danger ? "danger" : "primary"} onClick={() => close(true)}>{state?.confirmLabel || "Confirm"}</Button></>}>
        <p className="text-sm text-navy-600">{state?.message}</p>
      </Modal>
    </ConfirmCtx.Provider>
  );
}

export const PageHeader = ({ title, subtitle, actions }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>{subtitle && <p className="mt-1 max-w-2xl text-sm text-navy-500">{subtitle}</p>}</div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
);

export const StatCard = ({ label, value, icon: Icon, tone = "navy", hint }) => (
  <div className="card flex items-start gap-3 p-4">
    {Icon && <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone === "teal" ? "bg-teal-50 text-teal-600" : tone === "amber" ? "bg-amber-50 text-amber-600" : tone === "red" ? "bg-red-50 text-red-600" : "bg-navy-50 text-navy-600"}`}><Icon size={20} /></span>}
    <div className="min-w-0"><p className="text-xs font-medium text-navy-500">{label}</p><p className="text-2xl font-bold leading-tight">{value}</p>{hint && <p className="text-xs text-navy-400">{hint}</p>}</div>
  </div>
);

export const Table = ({ columns, rows, empty, rowKey = "_id" }) => (
  <div className="card overflow-hidden">
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px]">
        <thead className="border-b border-navy-100 bg-navy-50/60"><tr>{columns.map((c) => <th key={c.key || c.title} className="th">{c.title}</th>)}</tr></thead>
        <tbody className="divide-y divide-navy-50">
          {rows.length === 0 && <tr><td className="td py-10 text-center text-navy-400" colSpan={columns.length}>{empty || "Nothing here yet."}</td></tr>}
          {rows.map((r, i) => <tr key={r[rowKey] || i} className="hover:bg-navy-50/40">{columns.map((c) => <td key={c.key || c.title} className="td">{c.render ? c.render(r) : r[c.key]}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  </div>
);

export const Tabs = ({ tabs, value, onChange }) => (
  <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl bg-navy-50 p-1" role="tablist">
    {tabs.map((t) => (
      <button key={t.value} role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}
        className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${value === t.value ? "bg-white text-navy-900 shadow-sm" : "text-navy-500 hover:text-navy-800"}`}>
        {t.label}{t.count !== undefined && <span className="ml-1.5 text-xs text-navy-400">{t.count}</span>}
      </button>
    ))}
  </div>
);

export const Checkbox = ({ label, checked, onChange, className = "" }) => (
  <label className={`flex cursor-pointer items-center gap-2 text-sm text-navy-700 ${className}`}>
    <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 rounded border-navy-300 text-teal-500 focus:ring-teal-300" />{label}
  </label>
);

export const VerifyBadge = ({ verification }) => {
  if (verification?.isDemo) return <Badge tone="gray">Demo listing</Badge>;
  if (verification?.platformVerified) return <Badge tone="teal">Platform verified</Badge>;
  return <Badge tone="amber">Not yet verified</Badge>;
};
