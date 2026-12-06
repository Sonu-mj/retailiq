import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { BellRing, Check, CheckCircle2, ClipboardList, Clock3, Database, MessageSquare, RefreshCw, Send, ShieldCheck, Store, User, X } from "lucide-react";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { safeLocalStorage } from "./safeStorage";
import type { Outlet, Role } from "./types";
import { formatDateTime } from "./utils";
const FIELDS = actionFields<typeof Actions>();

type AgentResponse = ApiResponse<typeof api, "askOperationsAgent">;
type AlertsResponse = ApiResponse<typeof api, "getOwnerAlerts">;
type PlanResponse = ApiResponse<typeof api, "planAgentWrite">;
type Message = { role: "user" | "assistant"; text: string };
type Proposal = { id: string; intent: string; summary: string };

const toolLabels: Record<string, string> = {
  get_sales_summary: "Sales summary",
  get_sales_by_outlet: "Sales by outlet",
  get_sales_trends: "Sales trends",
  get_outlet_summary: "Outlet summary",
  get_returns_summary: "Returns summary",
  get_top_products: "Top products",
  get_category_sales: "Category sales",
  get_payment_mix: "Payment mix",
  get_top_customers: "Top customers",
  get_recent_bills: "Recent bills",
  get_wastage_details: "Wastage detail",
  compare_outlets: "Outlet comparison",
  get_profitability_summary: "Profitability",
  get_expense_summary: "Expenses",
  get_inventory_status: "Inventory status",
  get_demand_outlook: "Demand outlook",
  get_business_alerts: "Business alerts",
  get_catalog_overview: "Catalog & offers",
  get_team_overview: "Team overview",
  get_anomaly_details: "Anomaly details",
  get_data_freshness: "Data freshness",
};

const intentLabels: Record<string, string> = {
  create_bill: "Create bill",
  record_return: "Record return",
  adjust_stock: "Adjust stock",
  record_wastage: "Record wastage",
  save_outlet_costs: "Save outlet costs",
};

const suggestions = [
  "Find all problems in my business today",
  "Why is revenue high but profit low today?",
  "Which outlet and product are dragging profit down?",
  "Where is money leaking: discounts, returns or wastage?",
  "Which stock is dead or overstocked?",
  "Compare profit with the previous period",
  "Check data quality and setup issues",
  "What should I fix first to improve profit?",
];

// Owner commands are routed to the confirm-first write flow when they clearly
// read as an instruction to change something, not a question.
const WRITE_HINT = /\b(bill|return|refund|restock|adjust|wastage|spoil|expired|rent|utilities|staff cost|add stock|remove stock|increase stock|decrease stock|set stock|make a bill|create a bill|record)\b/i;

function AnswerText({ text }: { text: string }) {
  return <>{text.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</>;
}

const SEEN_KEY = "retailiq-alert-seen";
function loadSeen(): string[] {
  try { const raw = safeLocalStorage.getItem(SEEN_KEY); const parsed = raw ? JSON.parse(raw) as unknown : []; return Array.isArray(parsed) ? parsed.filter(item => typeof item === "string") : []; } catch { return []; }
}

export function AgentChat({ role, outlets }: { role: Role; outlets: Outlet[]; outletId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState("");
  const [failure, setFailure] = useState("");
  const [meta, setMeta] = useState<AgentResponse | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [rangeError, setRangeError] = useState("");
  const [seenKeys, setSeenKeys] = useState<string[]>(loadSeen);
  const [alertNote, setAlertNote] = useState("");
  const [alertNoteError, setAlertNoteError] = useState(false);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [proposalError, setProposalError] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const alerts = useQuery({ queryKey: ["owner-alerts"], queryFn: () => api.getOwnerAlerts({}), refetchInterval: 60000, enabled: role !== "cashier" });
  const alertData: AlertsResponse | undefined = alerts.data;
  const unseenCount = alertData ? alertData.alerts.filter(alert => !seenKeys.includes(alert.key)).length : 0;
  const markSeen = () => {
    if (!alertData) return;
    const next = [...new Set([...seenKeys, ...alertData.alerts.map(alert => alert.key)])];
    setSeenKeys(next);
    safeLocalStorage.setItem(SEEN_KEY, JSON.stringify(next));
  };

  const sendAlerts = useMutation({
    mutationFn: async () => api.runOwnerAlertCheck({}),
    onSuccess: data => {
      setAlertNoteError(false);
      setAlertNote(data.status === "sent" ? `${data.new_alerts} new alert${data.new_alerts === 1 ? "" : "s"} sent to the owner just now.` : data.status === "no_new_alerts" ? "Nothing new to send - every urgent alert was already sent in the last 24 hours." : "No urgent alerts right now, so nothing was sent.");
      alerts.refetch();
    },
    onError: () => { setAlertNoteError(true); setAlertNote("The alert check could not be completed. The alerts above are still current from the last successful check."); },
  });

  const ask = useMutation({
    mutationFn: async (question: string) => api.askOperationsAgent({ message: question, history: messages.slice(-8).map(entry => ({ role: entry.role, text: entry.text.slice(0, 4000) })), outlet_id: null, start_date: startDate, end_date: endDate }),
    retry: 1,
    onSuccess: data => {
      setMeta(data);
      setMessages(current => [...current, { role: "assistant", text: data.ok ? data.answer : data.error ?? "The agent could not answer that question." }]);
    },
    onError: () => setFailure("The agent could not be reached after a retry. Check the connection and try again; your reports are unaffected."),
  });

  const plan = useMutation({
    mutationFn: async (command: string) => api.planAgentWrite({ message: command }),
    onSuccess: (data: PlanResponse, command) => {
      if (data.kind === "proposal" && data.proposal_id) {
        setProposalError("");
        setProposal({ id: data.proposal_id, intent: data.intent ?? "", summary: data.summary });
      } else if (data.kind === "error") {
        setMessages(current => [...current, { role: "assistant", text: data.error ?? "That command could not be prepared. Nothing was changed." }]);
      } else {
        ask.mutate(command);
      }
    },
    onError: () => setFailure("The command could not be prepared - the agent could not be reached. Nothing was changed. Check the connection and try again."),
  });

  const execute = useMutation({
    mutationFn: async (proposalId: string) => api.executeAgentWrite({ proposal_id: proposalId }),
    onSuccess: data => {
      if (data.ok) {
        setProposal(null);
        setProposalError("");
        setMessages(current => [...current, { role: "assistant", text: data.message }]);
        alerts.refetch();
      } else {
        setProposalError(data.error ?? "The change could not be completed. Nothing was saved.");
      }
    },
    onError: () => setProposalError("The confirmation could not be sent - the agent could not be reached. Nothing was changed. Try Confirm again."),
  });

  const cancel = useMutation({
    mutationFn: async (proposalId: string) => api.cancelAgentProposal({ proposal_id: proposalId }),
    onSettled: () => {
      setProposal(null);
      setProposalError("");
      setMessages(current => [...current, { role: "assistant", text: "Cancelled. Nothing was changed." }]);
    },
  });

  const busy = ask.isPending || plan.isPending;

  // New questions, answers and proposals scroll into view at the bottom of
  // the conversation, like a chat page: the page (or the agent view on
  // desktop) scrolls so the latest exchange and the composer are visible.
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, proposal, busy]);

  const send = (raw: string) => {
    const question = raw.trim();
    if (!question) { setInputError("Type a question first, or pick one of the suggestions."); return; }
    if (proposal) { setInputError("Confirm or cancel the pending change below first."); return; }
    if (Boolean(startDate) !== Boolean(endDate)) { setRangeError("Pick both a start and an end date for a custom range, or clear both."); return; }
    if (startDate && endDate && endDate < startDate) { setRangeError("The end date is before the start date. Fix the range and ask again."); return; }
    setRangeError("");
    setInputError("");
    setFailure("");
    setMessages(current => [...current, { role: "user", text: question }]);
    setInput("");
    if (role === "owner" && WRITE_HINT.test(question) && !question.includes("?")) plan.mutate(question);
    else ask.mutate(question);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); send(input); };

  if (role === "cashier") return <main className="agent-view"><div className="page-state">Ask RetailIQ needs a manager or owner account, because it reports profitability and cost figures.</div></main>;

  return <main className="agent-view">
    <section className="agent-head">
      <div>
        <span className="agent-kicker">ASK RETAILIQ</span>
        <h1>Ask about any outlet, anything in your stores</h1>
        <p>Full-backend checks cover every outlet: profit waterfall, product and category margins, costs, discounts, returns, wastage, hourly demand, stock cover, dead stock, movements, audit activity, data quality, forecasts, alerts and anomalies.{role === "owner" ? " Owners can also give commands (a bill, a return, a stock adjustment, wastage, monthly costs): you always see exactly what will change and nothing is saved until you tap Confirm. Every confirmed write goes into the audit log." : ""}</p>
      </div>
      <div className="agent-scope" title="Checks cover every outlet, not just the one selected in the top bar">
        <Store size={15} />
        <span>Full access: <b>all {outlets.length} outlets</b></span>
        <small>Ask about any outlet by name, or ask to compare them all.</small>
      </div>
    </section>

    <section className={`alerts-panel${alertData && alertData.emergency_count > 0 ? " has-emergency" : ""}`} aria-label="Owner alerts">
      <div className={`alerts-head${alertData && alertData.emergency_count > 0 ? " has-emergency" : ""}`}>
        <div>
          <BellRing size={16} />
          <strong>Owner alerts</strong>
          {alertData && alertData.emergency_count > 0 && <span className="alerts-count emergency">{alertData.emergency_count} emergency</span>}
          {alertData && alertData.urgent_count > 0 && <span className="alerts-count urgent">{alertData.urgent_count} urgent</span>}
          {alertData && alertData.alerts.length === 0 && <span className="alerts-count">All clear</span>}
          {unseenCount > 0 && <span className="alerts-count">{unseenCount} new</span>}
        </div>
        <div className="alerts-actions">
          {unseenCount > 0 && <button type="button" onClick={markSeen}><Check size={14} /> Mark seen</button>}
          <button type="button" onClick={() => { send("Tell me about the current owner alerts: what happened, which outlets are affected, and what should I check first?"); requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })); }} disabled={busy || Boolean(proposal)}>{busy ? "Asking…" : "Ask about these"}</button>
          <button type="button" className="primary-plain" onClick={() => sendAlerts.mutate()} disabled={sendAlerts.isPending}><RefreshCw size={14} /> {sendAlerts.isPending ? "Checking…" : "Check & send alerts"}</button>
        </div>
      </div>
      {alertNote && <div className={`alerts-note${alertNoteError ? " error" : ""}`} role="status">{alertNote}</div>}
      {alertData && !alertData.background_configured && <div className="alerts-note" role="status">Background alerts are off on this server: the hourly scan that would message the owner while the app is closed has no server key set, so on its own it sends nothing. While RetailIQ is open on a manager or owner screen, new alerts are sent to the owner automatically - and the Check &amp; send alerts button sends them anytime.</div>}
      {alerts.isPending ? <div className="alerts-empty">Checking for urgent alerts…</div>
        : alerts.isError ? <div className="alerts-empty">Owner alerts could not be loaded just now. The chat below still works; alerts will retry automatically.</div>
        : alertData && alertData.alerts.length === 0 ? <div className="alerts-empty"><CheckCircle2 size={17} /> No urgent alerts right now. New anomalies, stock emergencies and failed scans will appear here and are checked every minute while this page is open. Last checked {formatDateTime(alertData.checked_at)}.</div>
        : <div className="alerts-list">{alertData?.alerts.map(alert => <article key={alert.key} className="alert-card">
            <span className={`alert-level ${alert.level}`}>{alert.level}</span>
            <h3>{alert.title}{!seenKeys.includes(alert.key) && <span className="alert-new">NEW</span>}</h3>
            <p><b>{alert.outlet}</b> · {alert.detail}</p>
            <p>Needs attention: {alert.action_needed}</p>
            <time>Detected {formatDateTime(alert.detected_at)}</time>
          </article>)}</div>}
    </section>

    <section className="agent-range" aria-label="Custom date range">
      <label>From <input type="date" aria-label="Custom range start date" value={startDate} onChange={event => { setStartDate(event.target.value); if (rangeError) setRangeError(""); }} /></label>
      <label>To <input type="date" aria-label="Custom range end date" value={endDate} onChange={event => { setEndDate(event.target.value); if (rangeError) setRangeError(""); }} /></label>
      {(startDate || endDate) && <button type="button" onClick={() => { setStartDate(""); setEndDate(""); setRangeError(""); }}>Clear range</button>}
      <small>{startDate && endDate ? `Questions will use ${startDate} to ${endDate} (Asia/Kolkata).` : "Optional: set a custom date range, or leave blank and say today, yesterday, this week, this month or last 30 days in your question."}</small>
      {rangeError && <small className="agent-input-error" role="alert">{rangeError}</small>}
    </section>

    <section className="agent-panel" ref={panelRef}>
      <div className="agent-messages" ref={scrollRef} aria-live="polite">
        {messages.length === 0 && <div className="agent-empty">
          <span><MessageSquare size={24} /></span>
          <strong>What do you want to check?</strong>
          <p>Ask like you would ask an analyst: find all problems, pinpoint why profit is low, check product margins, dead stock, leakage or data issues. Answers use verified RetailIQ data and state the period.</p>
          <div className="agent-suggestions">{suggestions.map(text => <button key={text} onClick={() => send(text)} disabled={busy}>{text}</button>)}</div>
        </div>}
        {messages.map((message, index) => <article key={index} className={`agent-message ${message.role}`}>
          <span className="agent-avatar">{message.role === "assistant" ? <MessageSquare size={14} /> : <User size={14} />}</span>
          <div className="agent-bubble">{message.role === "assistant" ? <AnswerText text={message.text} /> : <p>{message.text}</p>}</div>
        </article>)}
        {busy && <article className="agent-message assistant"><span className="agent-avatar"><MessageSquare size={14} /></span><div className="agent-bubble agent-thinking"><span className="spinner" /> {plan.isPending ? "Preparing the change for your confirmation…" : "Checking your RetailIQ records…"}</div></article>}
        {proposal && <div className="proposal-card">
          <span><ClipboardList size={14} /> {intentLabels[proposal.intent] ?? "Proposed change"} - confirmation needed</span>
          <pre>{proposal.summary}</pre>
          <p>Nothing has been saved yet. This proposal expires in 10 minutes. If you confirm, the change is written immediately and logged in the audit log as done through the agent.</p>
          {proposalError && <p className="proposal-result error" role="alert">{proposalError}</p>}
          <div className="proposal-actions">
            <button type="button" className="proposal-confirm" onClick={() => execute.mutate(proposal.id)} disabled={execute.isPending}><Check size={15} /> {execute.isPending ? "Saving…" : "Confirm"}</button>
            <button type="button" className="proposal-cancel" onClick={() => cancel.mutate(proposal.id)} disabled={cancel.isPending || execute.isPending}><X size={15} /> Cancel</button>
          </div>
        </div>}
        <div ref={bottomRef} aria-hidden="true" />
      </div>

      {meta && <div className="agent-meta">
        <span><Clock3 size={13} /> {meta.period_label}</span>
        <span><ShieldCheck size={13} /> {meta.scope_label}</span>
        <span><Database size={13} /> {meta.freshness.last_bill_at ? `Last bill recorded ${formatDateTime(meta.freshness.last_bill_at)}` : "No bills recorded yet"}</span>
        {meta.tools_used.length > 0 && <span className="agent-tools">{meta.tools_used.map(tool => <i key={tool}>{toolLabels[tool] ?? tool}</i>)}</span>}
      </div>}
      {failure && <div className="inline-error agent-failure" role="alert">{failure}</div>}

      <form className="agent-composer" onSubmit={submit}>
        <div className="agent-input-wrap">
          <input {...FIELDS.askOperationsAgent.message} aria-label="Ask RetailIQ" value={input} onChange={event => { setInput(event.target.value); if (inputError) setInputError(""); }} placeholder={role === "owner" ? "Ask a question, or command: Bill 2 Cafe Latte at Domlur, cash" : "e.g. Compare all outlets this month"} disabled={busy} />
          {inputError && <small className="agent-input-error">{inputError}</small>}
        </div>
        <button type="submit" className="agent-send" disabled={busy}><Send size={16} /> {busy ? "Working…" : "Send"}</button>
      </form>
      {messages.length > 0 && !proposal && <div className="agent-suggestions below">{suggestions.slice(0, 4).map(text => <button key={text} onClick={() => send(text)} disabled={busy}>{text}</button>)}</div>}
    </section>
  </main>;
}
