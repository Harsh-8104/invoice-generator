import React, { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "./lib/supabaseClient";

// ---------- helpers ----------
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2, 10));
const todayISO = () => new Date().toISOString().slice(0, 10);
const addDays = (dateStr, days) => {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};
const fmtDate = (iso) => {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" });
};

const CURRENCIES = {
  INR: { symbol: "₹", locale: "en-IN" },
  USD: { symbol: "$", locale: "en-US" },
  EUR: { symbol: "€", locale: "de-DE" },
  GBP: { symbol: "£", locale: "en-GB" },
};

const fmtMoney = (n, currency) => {
  const c = CURRENCIES[currency] || CURRENCIES.USD;
  const val = isFinite(n) ? n : 0;
  return `${c.symbol}${val.toLocaleString(c.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const emptyItem = () => ({ id: uid(), desc: "", qty: 1, rate: 0 });

const blankInvoice = () => ({
  id: uid(),
  number: "INV-" + Math.floor(1000 + Math.random() * 9000),
  date: todayISO(),
  dueDate: addDays(todayISO(), 14),
  status: "draft",
  currency: "INR",
  from: { name: "", email: "", phone: "", address: "" },
  to: { name: "", email: "", phone: "", address: "" },
  items: [emptyItem()],
  taxPct: 0,
  discountPct: 0,
  notes: "Thank you for the business.",
  terms: "Payment due within 14 days of invoice date.",
  updatedAt: Date.now(),
});

// ---------- db <-> app shape mapping ----------
const fromDbRow = (row) => ({
  id: row.id,
  number: row.number || "",
  date: row.date || todayISO(),
  dueDate: row.due_date || todayISO(),
  status: row.status || "draft",
  currency: row.currency || "INR",
  from: row.from_info || { name: "", email: "", phone: "", address: "" },
  to: row.to_info || { name: "", email: "", phone: "", address: "" },
  items: row.items && row.items.length ? row.items : [emptyItem()],
  taxPct: row.tax_pct || 0,
  discountPct: row.discount_pct || 0,
  notes: row.notes || "",
  terms: row.terms || "",
  updatedAt: row.updated_at,
});

const toDbRow = (inv) => ({
  id: inv.id,
  number: inv.number,
  date: inv.date,
  due_date: inv.dueDate,
  status: inv.status,
  currency: inv.currency,
  from_info: inv.from,
  to_info: inv.to,
  items: inv.items,
  tax_pct: Number(inv.taxPct) || 0,
  discount_pct: Number(inv.discountPct) || 0,
  notes: inv.notes,
  terms: inv.terms,
  updated_at: new Date().toISOString(),
});

// ---------- small UI atoms ----------
const Field = ({ label, children }) => (
  <label className="field">
    <span className="field-label">{label}</span>
    {children}
  </label>
);

const Input = (props) => <input className="in" {...props} />;
const TextArea = (props) => <textarea className="in ta" {...props} />;

// ---------- auth gate ----------
function AuthGate({ onSignedIn }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const sendLink = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ email });
    setBusy(false);
    if (error) setErr(error.message);
    else setSent(true);
  };

  return (
    <div className="auth-wrap">
      <style>{AUTH_CSS}</style>
      <div className="auth-card">
        <div className="auth-mark">◈</div>
        <h1 className="auth-title">Invoicer</h1>
        <p className="auth-sub">Sign in to save and manage your invoices.</p>
        {sent ? (
          <div className="auth-sent">
            Check <strong>{email}</strong> for a magic link. Click it to sign in — you can close this tab after.
          </div>
        ) : (
          <form onSubmit={sendLink} className="auth-form">
            <input
              className="in"
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button className="btn accent" type="submit" disabled={busy}>
              {busy ? "Sending…" : "Send magic link"}
            </button>
            {err && <div className="auth-err">{err}</div>}
          </form>
        )}
      </div>
    </div>
  );
}

const AUTH_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=DM+Sans:wght@400;500;600&display=swap');
.auth-wrap { min-height:100vh; display:flex; align-items:center; justify-content:center; background:#0e0d0c; font-family:'DM Sans',sans-serif; }
.auth-card { width:340px; padding:36px; background:#161412; border:1px solid #2a2521; border-radius:6px; text-align:center; }
.auth-mark { color:#c9a24b; font-size:26px; margin-bottom:6px; }
.auth-title { font-family:'Cormorant Garamond',serif; font-size:28px; color:#f4efe6; margin:0 0 6px; }
.auth-sub { color:#9a8f7e; font-size:13px; margin:0 0 22px; }
.auth-form { display:flex; flex-direction:column; gap:10px; }
.auth-form .in { background:#1c1916; border:1px solid #2a2521; color:#f4efe6; padding:10px 12px; border-radius:4px; font-size:14px; }
.auth-form .in:focus { outline:none; border-color:#c9a24b; }
.btn.accent { background:#c9a24b; color:#0e0d0c; border:none; font-weight:600; padding:10px; border-radius:4px; cursor:pointer; font-size:14px; }
.btn.accent:hover { background:#e0b85c; }
.btn.accent:disabled { opacity:0.6; cursor:default; }
.auth-sent { color:#f4efe6; font-size:13px; line-height:1.6; background:#1c1916; padding:14px; border-radius:4px; border:1px solid #2a2521; }
.auth-err { color:#c05a4d; font-size:12px; margin-top:4px; }
`;

export default function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [invoice, setInvoice] = useState(blankInvoice());
  const [saved, setSaved] = useState([]);
  const [toast, setToast] = useState("");
  const [showLibrary, setShowLibrary] = useState(false);
  const toastTimer = useRef(null);

  const flash = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2200);
  };

  // ---- auth lifecycle ----
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => listener.subscription.unsubscribe();
  }, []);

  // ---- load invoices once signed in ----
  const loadSaved = useCallback(async () => {
    const { data, error } = await supabase
      .from("invoices")
      .select("*")
      .order("updated_at", { ascending: false });
    if (error) {
      flash("Could not load invoices");
      return;
    }
    const list = data.map(fromDbRow);
    setSaved(list);
    if (list.length) {
      const nextNum =
        "INV-" +
        String(
          list.reduce((m, i) => {
            const n = parseInt((i.number || "").replace(/\D/g, ""), 10);
            return isFinite(n) ? Math.max(m, n) : m;
          }, 1000) + 1
        );
      setInvoice((prev) => ({ ...prev, number: nextNum }));
    }
  }, []);

  useEffect(() => {
    if (session) loadSaved();
  }, [session, loadSaved]);

  // ---- derived totals ----
  const subtotal = invoice.items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0);
  const discountAmt = subtotal * ((Number(invoice.discountPct) || 0) / 100);
  const taxable = subtotal - discountAmt;
  const taxAmt = taxable * ((Number(invoice.taxPct) || 0) / 100);
  const total = taxable + taxAmt;

  // ---- mutators ----
  const update = (patch) => setInvoice((prev) => ({ ...prev, ...patch, updatedAt: Date.now() }));
  const updateNested = (key, patch) =>
    setInvoice((prev) => ({ ...prev, [key]: { ...prev[key], ...patch }, updatedAt: Date.now() }));

  const updateItem = (id, patch) =>
    setInvoice((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
      updatedAt: Date.now(),
    }));

  const addItem = () => setInvoice((prev) => ({ ...prev, items: [...prev.items, emptyItem()], updatedAt: Date.now() }));
  const removeItem = (id) =>
    setInvoice((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((it) => it.id !== id) : prev.items,
      updatedAt: Date.now(),
    }));

  // ---- supabase-backed actions ----
  const saveInvoice = async () => {
    const row = toDbRow(invoice);
    const { error } = await supabase.from("invoices").upsert(row);
    if (error) {
      flash("Save failed: " + error.message);
      return;
    }
    flash("Invoice saved");
    loadSaved();
  };

  const loadInvoice = (inv) => {
    setInvoice(inv);
    setShowLibrary(false);
    flash(`Loaded ${inv.number}`);
  };

  const deleteInvoice = async (id, e) => {
    e.stopPropagation();
    const { error } = await supabase.from("invoices").delete().eq("id", id);
    if (error) {
      flash("Delete failed");
      return;
    }
    flash("Deleted");
    loadSaved();
  };

  const newInvoice = () => {
    const nextNum =
      "INV-" +
      String(
        saved.reduce((m, i) => {
          const n = parseInt((i.number || "").replace(/\D/g, ""), 10);
          return isFinite(n) ? Math.max(m, n) : m;
        }, 1000) + 1
      );
    setInvoice({ ...blankInvoice(), number: nextNum });
    flash("New invoice started");
  };

  const duplicateInvoice = () => {
    setInvoice((prev) => ({ ...prev, id: uid(), number: prev.number + "-COPY", status: "draft" }));
    flash("Duplicated — remember to save");
  };

  const exportPDF = () => window.print();
  const signOut = () => supabase.auth.signOut();

  const statusColors = { draft: "#9a8f7e", sent: "#c9a24b", paid: "#5fae7a", overdue: "#c05a4d" };

  if (authLoading) return null;
  if (!session) return <AuthGate />;

  return (
    <div className="app">
      <style>{CSS}</style>

      <header className="topbar noprint">
        <div className="brand">
          <span className="brand-mark">◈</span>
          <span className="brand-name">Invoicer</span>
        </div>
        <div className="topbar-actions">
          <button className="btn ghost" onClick={() => setShowLibrary((s) => !s)}>
            Saved ({saved.length})
          </button>
          <button className="btn ghost" onClick={newInvoice}>New</button>
          <button className="btn ghost" onClick={duplicateInvoice}>Duplicate</button>
          <button className="btn primary" onClick={saveInvoice}>Save</button>
          <button className="btn accent" onClick={exportPDF}>Export PDF</button>
          <button className="btn ghost" onClick={signOut}>Sign out</button>
        </div>
      </header>

      {showLibrary && (
        <div className="drawer noprint">
          {saved.length === 0 && <div className="drawer-empty">No saved invoices yet. Fill the form and hit Save.</div>}
          {saved.map((inv) => (
            <div className="drawer-item" key={inv.id} onClick={() => loadInvoice(inv)}>
              <div className="drawer-item-main">
                <span className="drawer-num">{inv.number}</span>
                <span className="drawer-client">{inv.to?.name || "Untitled client"}</span>
              </div>
              <div className="drawer-item-side">
                <span className="drawer-total">
                  {fmtMoney(
                    (() => {
                      const st = inv.items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0);
                      const d = st * ((Number(inv.discountPct) || 0) / 100);
                      const tb = st - d;
                      return tb + tb * ((Number(inv.taxPct) || 0) / 100);
                    })(),
                    inv.currency
                  )}
                </span>
                <button className="drawer-del" onClick={(e) => deleteInvoice(inv.id, e)}>✕</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="workspace">
        <section className="editor noprint">
          <div className="editor-scroll">
            <div className="group">
              <h3 className="group-title">Invoice Details</h3>
              <div className="row3">
                <Field label="Invoice #">
                  <Input value={invoice.number} onChange={(e) => update({ number: e.target.value })} />
                </Field>
                <Field label="Date">
                  <Input type="date" value={invoice.date} onChange={(e) => update({ date: e.target.value })} />
                </Field>
                <Field label="Due date">
                  <Input type="date" value={invoice.dueDate} onChange={(e) => update({ dueDate: e.target.value })} />
                </Field>
              </div>
              <div className="row3">
                <Field label="Currency">
                  <select className="in" value={invoice.currency} onChange={(e) => update({ currency: e.target.value })}>
                    {Object.keys(CURRENCIES).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="Status">
                  <select className="in" value={invoice.status} onChange={(e) => update({ status: e.target.value })}>
                    <option value="draft">Draft</option>
                    <option value="sent">Sent</option>
                    <option value="paid">Paid</option>
                    <option value="overdue">Overdue</option>
                  </select>
                </Field>
                <div />
              </div>
            </div>

            <div className="group">
              <h3 className="group-title">From</h3>
              <Field label="Business / your name">
                <Input value={invoice.from.name} onChange={(e) => updateNested("from", { name: e.target.value })} placeholder="Ghost Studio" />
              </Field>
              <div className="row2">
                <Field label="Email">
                  <Input value={invoice.from.email} onChange={(e) => updateNested("from", { email: e.target.value })} placeholder="you@example.com" />
                </Field>
                <Field label="Phone">
                  <Input value={invoice.from.phone} onChange={(e) => updateNested("from", { phone: e.target.value })} placeholder="+91 90000 00000" />
                </Field>
              </div>
              <Field label="Address">
                <TextArea rows={2} value={invoice.from.address} onChange={(e) => updateNested("from", { address: e.target.value })} placeholder="Noida, Uttar Pradesh, India" />
              </Field>
            </div>

            <div className="group">
              <h3 className="group-title">Bill To</h3>
              <Field label="Client name">
                <Input value={invoice.to.name} onChange={(e) => updateNested("to", { name: e.target.value })} placeholder="Client / Company name" />
              </Field>
              <div className="row2">
                <Field label="Email">
                  <Input value={invoice.to.email} onChange={(e) => updateNested("to", { email: e.target.value })} placeholder="client@example.com" />
                </Field>
                <Field label="Phone">
                  <Input value={invoice.to.phone} onChange={(e) => updateNested("to", { phone: e.target.value })} placeholder="+91 90000 00000" />
                </Field>
              </div>
              <Field label="Address">
                <TextArea rows={2} value={invoice.to.address} onChange={(e) => updateNested("to", { address: e.target.value })} placeholder="Client billing address" />
              </Field>
            </div>

            <div className="group">
              <div className="group-title-row">
                <h3 className="group-title">Line Items</h3>
                <button className="btn tiny" onClick={addItem}>+ Add item</button>
              </div>
              <div className="items">
                <div className="items-head">
                  <span>Description</span>
                  <span>Qty</span>
                  <span>Rate</span>
                  <span>Amount</span>
                  <span></span>
                </div>
                {invoice.items.map((it) => (
                  <div className="item-row" key={it.id}>
                    <input
                      className="in cell"
                      value={it.desc}
                      placeholder="Service or product"
                      onChange={(e) => updateItem(it.id, { desc: e.target.value })}
                    />
                    <input
                      className="in cell num"
                      type="number"
                      min="0"
                      value={it.qty}
                      onChange={(e) => updateItem(it.id, { qty: e.target.value })}
                    />
                    <input
                      className="in cell num"
                      type="number"
                      min="0"
                      value={it.rate}
                      onChange={(e) => updateItem(it.id, { rate: e.target.value })}
                    />
                    <span className="amount-display">{fmtMoney((Number(it.qty) || 0) * (Number(it.rate) || 0), invoice.currency)}</span>
                    <button className="icon-btn" onClick={() => removeItem(it.id)} title="Remove">✕</button>
                  </div>
                ))}
              </div>
            </div>

            <div className="group">
              <h3 className="group-title">Adjustments</h3>
              <div className="row2">
                <Field label="Discount (%)">
                  <Input type="number" min="0" value={invoice.discountPct} onChange={(e) => update({ discountPct: e.target.value })} />
                </Field>
                <Field label="Tax (%)">
                  <Input type="number" min="0" value={invoice.taxPct} onChange={(e) => update({ taxPct: e.target.value })} />
                </Field>
              </div>
            </div>

            <div className="group">
              <h3 className="group-title">Notes & Terms</h3>
              <Field label="Notes (visible to client)">
                <TextArea rows={2} value={invoice.notes} onChange={(e) => update({ notes: e.target.value })} />
              </Field>
              <Field label="Payment terms">
                <TextArea rows={2} value={invoice.terms} onChange={(e) => update({ terms: e.target.value })} />
              </Field>
            </div>
          </div>
        </section>

        <section className="preview-wrap">
          <div className="preview-sheet" id="print-area">
            <div className="p-head">
              <div>
                <div className="p-brand">{invoice.from.name || "Your Business Name"}</div>
                <div className="p-sub">{invoice.from.address || "Business address"}</div>
                <div className="p-sub">{[invoice.from.email, invoice.from.phone].filter(Boolean).join("  ·  ")}</div>
              </div>
              <div className="p-invoice-tag">
                <div className="p-invoice-word">Invoice</div>
                <div className="p-invoice-num">{invoice.number}</div>
                <span className="status-chip" style={{ "--c": statusColors[invoice.status] }}>{invoice.status}</span>
              </div>
            </div>

            <div className="p-meta">
              <div>
                <div className="p-label">Billed to</div>
                <div className="p-strong">{invoice.to.name || "Client name"}</div>
                <div className="p-sub">{invoice.to.address}</div>
                <div className="p-sub">{[invoice.to.email, invoice.to.phone].filter(Boolean).join("  ·  ")}</div>
              </div>
              <div className="p-dates">
                <div><span className="p-label">Issued</span><span className="p-strong">{fmtDate(invoice.date)}</span></div>
                <div><span className="p-label">Due</span><span className="p-strong">{fmtDate(invoice.dueDate)}</span></div>
              </div>
            </div>

            <table className="p-table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th className="r">Qty</th>
                  <th className="r">Rate</th>
                  <th className="r">Amount</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((it) => (
                  <tr key={it.id}>
                    <td>{it.desc || "—"}</td>
                    <td className="r">{it.qty || 0}</td>
                    <td className="r">{fmtMoney(Number(it.rate) || 0, invoice.currency)}</td>
                    <td className="r">{fmtMoney((Number(it.qty) || 0) * (Number(it.rate) || 0), invoice.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="p-totals">
              <div className="p-totals-inner">
                <div className="t-row"><span>Subtotal</span><span>{fmtMoney(subtotal, invoice.currency)}</span></div>
                {Number(invoice.discountPct) > 0 && (
                  <div className="t-row"><span>Discount ({invoice.discountPct}%)</span><span>−{fmtMoney(discountAmt, invoice.currency)}</span></div>
                )}
                {Number(invoice.taxPct) > 0 && (
                  <div className="t-row"><span>Tax ({invoice.taxPct}%)</span><span>{fmtMoney(taxAmt, invoice.currency)}</span></div>
                )}
                <div className="t-row total"><span>Total due</span><span>{fmtMoney(total, invoice.currency)}</span></div>
              </div>
            </div>

            {(invoice.notes || invoice.terms) && (
              <div className="p-foot">
                {invoice.notes && <div><div className="p-label">Notes</div><div className="p-sub">{invoice.notes}</div></div>}
                {invoice.terms && <div><div className="p-label">Terms</div><div className="p-sub">{invoice.terms}</div></div>}
              </div>
            )}
          </div>
        </section>
      </div>

      {toast && <div className="toast noprint">{toast}</div>}
    </div>
  );
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap');

* { box-sizing: border-box; }
:root {
  --obsidian: #0e0d0c;
  --panel: #161412;
  --panel2: #1c1916;
  --line: #2a2521;
  --gold: #c9a24b;
  --gold-soft: rgba(201,162,75,0.14);
  --cream: #f4efe6;
  --muted: #9a8f7e;
}
.app { min-height: 100vh; background: var(--obsidian); color: var(--cream); font-family: 'DM Sans', sans-serif; }

.topbar { display:flex; align-items:center; justify-content:space-between; padding: 16px 28px; border-bottom: 1px solid var(--line); position: sticky; top:0; background: rgba(14,13,12,0.9); backdrop-filter: blur(8px); z-index: 20; }
.brand { display:flex; align-items:center; gap:10px; }
.brand-mark { color: var(--gold); font-size: 20px; }
.brand-name { font-family:'Cormorant Garamond', serif; font-size: 24px; font-weight:600; letter-spacing:0.5px; }
.topbar-actions { display:flex; gap:8px; flex-wrap: wrap; }

.btn { font-family:'DM Sans',sans-serif; font-size: 13px; font-weight:600; padding: 9px 16px; border-radius: 3px; border:1px solid var(--line); background: transparent; color: var(--cream); cursor:pointer; transition: all .15s ease; letter-spacing:0.2px; }
.btn:hover { border-color: var(--gold); color: var(--gold); }
.btn.ghost { background: var(--panel); }
.btn.primary { background: var(--panel2); border-color: var(--gold); color: var(--gold); }
.btn.primary:hover { background: var(--gold); color: var(--obsidian); }
.btn.accent { background: var(--gold); color: var(--obsidian); border-color: var(--gold); }
.btn.accent:hover { background: #e0b85c; }
.btn.tiny { padding: 5px 12px; font-size: 12px; }

.drawer { max-width: 900px; margin: 0 auto; padding: 10px 28px; display:flex; flex-direction:column; gap:6px; border-bottom: 1px solid var(--line); }
.drawer-empty { color: var(--muted); font-size: 13px; padding: 12px 0; }
.drawer-item { display:flex; justify-content:space-between; align-items:center; padding: 10px 14px; background: var(--panel); border:1px solid var(--line); border-radius:4px; cursor:pointer; transition: border-color .15s; }
.drawer-item:hover { border-color: var(--gold); }
.drawer-item-main { display:flex; gap:12px; align-items:baseline; }
.drawer-num { font-family:'DM Mono',monospace; color: var(--gold); font-size: 13px; }
.drawer-client { color: var(--muted); font-size: 13px; }
.drawer-item-side { display:flex; align-items:center; gap:14px; }
.drawer-total { font-family:'DM Mono',monospace; font-size: 13px; }
.drawer-del { background:none; border:none; color: var(--muted); cursor:pointer; font-size:13px; }
.drawer-del:hover { color: #c05a4d; }

.workspace { display:grid; grid-template-columns: 420px 1fr; gap: 0; max-width: 1400px; margin: 0 auto; }
@media (max-width: 980px) { .workspace { grid-template-columns: 1fr; } }

.editor { border-right: 1px solid var(--line); height: calc(100vh - 65px); position: sticky; top: 65px; overflow: hidden; }
@media (max-width: 980px) { .editor { height: auto; position: static; border-right: none; border-bottom: 1px solid var(--line); } }
.editor-scroll { height: 100%; overflow-y: auto; padding: 24px; }

.group { margin-bottom: 26px; padding-bottom: 22px; border-bottom: 1px solid var(--line); }
.group:last-child { border-bottom: none; }
.group-title { font-family:'Cormorant Garamond', serif; font-size: 19px; font-weight:600; color: var(--gold); margin: 0 0 14px; }
.group-title-row { display:flex; justify-content:space-between; align-items:center; margin-bottom: 12px; }
.group-title-row .group-title { margin:0; }

.field { display:flex; flex-direction:column; gap:5px; margin-bottom: 12px; }
.field-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.8px; color: var(--muted); }
.in { font-family:'DM Sans',sans-serif; background: var(--panel); border: 1px solid var(--line); color: var(--cream); padding: 9px 11px; border-radius: 3px; font-size: 14px; width: 100%; }
.in:focus { outline:none; border-color: var(--gold); }
.ta { resize: vertical; font-family:'DM Sans',sans-serif; }
.row2 { display:grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.row3 { display:grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }

.items-head { display:grid; grid-template-columns: 1fr 50px 70px 80px 20px; gap: 8px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.6px; color: var(--muted); padding: 0 2px 8px; }
.item-row { display:grid; grid-template-columns: 1fr 50px 70px 80px 20px; gap: 8px; align-items:center; margin-bottom: 8px; }
.cell { padding: 7px 9px; font-size: 13px; }
.cell.num { text-align:right; }
.amount-display { font-family:'DM Mono',monospace; font-size: 13px; text-align:right; color: var(--gold); }
.icon-btn { background:none; border:none; color: var(--muted); cursor:pointer; font-size: 13px; }
.icon-btn:hover { color: #c05a4d; }

.preview-wrap { padding: 32px 28px; display:flex; justify-content:center; background: #100f0d; }
.preview-sheet { background: #fdfbf7; color: #21201d; width: 100%; max-width: 720px; padding: 52px 48px; border-radius: 2px; box-shadow: 0 30px 60px -20px rgba(0,0,0,0.6); font-family: 'DM Sans', sans-serif; min-height: 900px; }

.p-head { display:flex; justify-content:space-between; align-items:flex-start; padding-bottom: 26px; border-bottom: 2px solid #1c1a17; margin-bottom: 26px; }
.p-brand { font-family:'Cormorant Garamond', serif; font-size: 26px; font-weight:700; }
.p-sub { font-size: 12.5px; color: #726b5e; margin-top: 3px; line-height:1.5; }
.p-invoice-tag { text-align:right; }
.p-invoice-word { font-family:'Cormorant Garamond', serif; font-size: 15px; letter-spacing: 3px; text-transform: uppercase; color: #a68a41; }
.p-invoice-num { font-family:'DM Mono',monospace; font-size: 18px; font-weight:600; margin-top:2px; }
.status-chip { display:inline-block; margin-top: 8px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.8px; padding: 3px 10px; border-radius: 20px; background: color-mix(in srgb, var(--c) 18%, white); color: var(--c); border: 1px solid var(--c); font-weight: 600; }

.p-meta { display:flex; justify-content:space-between; margin-bottom: 26px; gap: 20px; }
.p-label { font-size: 10px; text-transform:uppercase; letter-spacing:0.8px; color: #a68a41; margin-bottom: 4px; font-weight:600; }
.p-strong { font-size: 14.5px; font-weight:600; margin-bottom:2px; }
.p-dates { text-align:right; display:flex; flex-direction:column; gap:10px; }
.p-dates > div { display:flex; flex-direction:column; }

.p-table { width:100%; border-collapse: collapse; margin-bottom: 20px; }
.p-table thead th { text-align:left; font-size: 10.5px; text-transform:uppercase; letter-spacing:0.6px; color:#a68a41; border-bottom: 1.5px solid #1c1a17; padding: 0 0 10px; font-weight:600; }
.p-table thead th.r { text-align:right; }
.p-table tbody td { padding: 11px 0; border-bottom: 1px solid #e8e2d5; font-size: 13.5px; }
.p-table tbody td.r { text-align:right; font-family:'DM Mono',monospace; }

.p-totals { display:flex; justify-content:flex-end; margin-bottom: 30px; }
.p-totals-inner { width: 260px; }
.t-row { display:flex; justify-content:space-between; padding: 6px 0; font-size: 13.5px; color: #4a4640; }
.t-row.total { border-top: 2px solid #1c1a17; margin-top: 6px; padding-top: 12px; font-size: 17px; font-weight:700; color: #1c1a17; font-family:'DM Mono',monospace; }

.p-foot { display:grid; grid-template-columns: 1fr 1fr; gap: 20px; padding-top: 20px; border-top: 1px solid #e8e2d5; }
.p-foot .p-sub { color: #4a4640; }

.toast { position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); background: var(--gold); color: var(--obsidian); font-weight:600; font-size: 13px; padding: 10px 20px; border-radius: 4px; z-index: 50; box-shadow: 0 10px 30px rgba(0,0,0,0.4); }

@media print {
  .noprint { display: none !important; }
  .workspace { display:block; }
  .preview-wrap { background: white; padding: 0; }
  .preview-sheet { box-shadow: none; max-width: 100%; }
  body { background: white; }
}
`;
