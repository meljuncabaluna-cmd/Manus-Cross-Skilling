import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  ChevronDown,
  Clipboard,
  Command,
  Copy,
  FileText,
  Menu,
  Search,
  ShieldAlert,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { articles, categories, macros, triageOutcomes, type CategoryId } from "@/data/knowledge";

const categoryLabels = Object.fromEntries(categories.map(category => [category.id, category.label])) as Record<CategoryId, string>;

function SectionTitle({ eyebrow, title, detail }: { eyebrow: string; title: string; detail?: string }) {
  return (
    <div className="section-heading">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      {detail && <p>{detail}</p>}
    </div>
  );
}

function SourceChip({ source }: { source: string }) {
  return <span className="source-chip"><span className="source-dot" />{source}</span>;
}

function ArticleCard({ article, expanded, onToggle }: { article: (typeof articles)[number]; expanded: boolean; onToggle: () => void }) {
  return (
    <article className={cn("article-card", expanded && "article-card-expanded")}>
      <button className="article-head" onClick={onToggle} aria-expanded={expanded}>
        <div className="article-head-copy">
          <div className="card-kicker"><span>{article.type}</span><span>Updated {article.updated}</span></div>
          <h3>{article.title}</h3>
          <p>{article.summary}</p>
        </div>
        <span className="article-chevron"><ChevronDown size={18} /></span>
      </button>
      {expanded && (
        <div className="article-body">
          {article.warning && <div className="warning-box"><AlertTriangle size={17} /><span>{article.warning}</span></div>}
          <ol className="step-list">
            {article.bullets.map((bullet, index) => <li key={bullet}><span>{String(index + 1).padStart(2, "0")}</span><p>{bullet}</p></li>)}
          </ol>
          <div className="article-footer"><SourceChip source={article.source} /><div className="tag-row">{article.tags.map(tag => <span key={tag} className="tag">{tag}</span>)}</div></div>
        </div>
      )}
    </article>
  );
}

function TriageWizard() {
  const [issue, setIssue] = useState("technical");
  const [evidence, setEvidence] = useState("yes");
  const [paid, setPaid] = useState("no");
  const [submitted, setSubmitted] = useState(false);
  const outcomeKey = issue === "feedback" ? "feedback" : issue === "ai" ? "ai" : issue === "product" ? "product" : "bug";
  const outcome = triageOutcomes[outcomeKey];
  const outcomeDetail = issue === "technical" && paid === "yes"
    ? "The paid feature failure is persistent: start with Simple Bug, verify the task link and evidence, issue the approved refund first when eligible, then transfer to Bug T2."
    : outcome.detail;
  return (
    <div className="tool-card">
      <div className="tool-card-top"><div className="tool-icon blue"><Zap size={19} /></div><div><div className="card-kicker"><span>Agent tool</span><span>3 questions</span></div><h3>Triage Wizard</h3></div></div>
      <p className="tool-intro">Classify the issue, then route it with the evidence rules from the Master Triage matrix.</p>
      <div className="form-stack">
        <label>What is the primary signal?
          <select value={issue} onChange={e => { setIssue(e.target.value); setSubmitted(false); }}><option value="technical">Technical failure / explicit error</option><option value="ai">Natural AI capability limit</option><option value="product">Plan, usage, or architecture limit</option><option value="feedback">Feedback or feature request</option></select>
        </label>
        <label>Is a task link or visual evidence available?
          <select value={evidence} onChange={e => setEvidence(e.target.value)}><option value="yes">Yes — accessible and verified</option><option value="no">No / inaccessible</option></select>
        </label>
        {issue === "technical" && <label>Is the paid feature failure reproducible after troubleshooting?
          <select value={paid} onChange={e => setPaid(e.target.value)}><option value="no">Not yet / unclear</option><option value="yes">Yes — persistent paid failure</option></select>
        </label>}
      </div>
      <Button className="tool-action" onClick={() => setSubmitted(true)}>Get handling instructions <ArrowRight size={16} /></Button>
      {submitted && <div className={cn("tool-result", outcome.tone)}><div className="result-title"><span>{outcome.label}</span><Check size={16} /></div><p>{evidence === "no" && issue === "technical" ? "First request or verify the task link/evidence. Do not escalate to T2 without it. " : ""}{outcomeDetail}</p></div>}
    </div>
  );
}

function RefundCalculator() {
  const [region, setRegion] = useState("eu");
  const [platform, setPlatform] = useState("stripe");
  const [unused, setUnused] = useState("40");
  const [amount, setAmount] = useState("20");
  const [planCredits, setPlanCredits] = useState("100");
  const [date, setDate] = useState("");
  const [result, setResult] = useState<{ title: string; detail: string; amount: string } | null>(null);
  const calculate = () => {
    const today = new Date("2026-11-04T00:00:00");
    const purchase = date ? new Date(`${date}T00:00:00`) : today;
    const rawDays = Math.floor((today.getTime() - purchase.getTime()) / 86400000);
    const paid = Number(amount) || 0;
    const credits = Number(unused) || 0;
    const totalCredits = Number(planCredits) || 0;
    const fullWindow = region === "eu" ? 14 : region === "br" ? 7 : 0;
    const isSanctioned = region === "sanctioned";
    if (rawDays < 0) return setResult({ title: "Check purchase date", detail: "The purchase date cannot be in the future.", amount: "—" });
    const days = rawDays;
    if (paid < 0 || credits < 0 || totalCredits <= 0) return setResult({ title: "Check calculator inputs", detail: "Use non-negative amounts and enter the total monthly credits received for the plan.", amount: "—" });
    if (isSanctioned) return setResult({ title: "Not eligible — sanctioned region", detail: "Do not process a refund. Follow the documented risk/payment route.", amount: "$0.00" });
    if (region === "ru") return setResult({ title: "Transfer to T2", detail: "Russia/Belarus cases should not be processed directly by T1.", amount: "T2 review" });
    if (fullWindow && days <= fullWindow) return setResult({ title: "Eligible for full refund", detail: `${platform === "stripe" ? "Stripe/Web" : platform === "google" ? "Google Play" : "App Store"}: confirm explicit consent, process the refund first, then cancel immediately if requested.`, amount: `$${paid.toFixed(2)}` });
    if (credits <= 0) return setResult({ title: "Not eligible — no remaining credits", detail: "Current-cycle refunds are calculated from remaining monthly credits. Yearly-plan exceptions require the yearly formula and SME review.", amount: "$0.00" });
    const prorated = paid * Math.min(1, credits / totalCredits);
    setResult({ title: "Prorated refund candidate", detail: `Formula: remaining credits / total plan credits × paid amount. Verify the transaction in backend and attach the mandatory internal-note evidence. Platform: ${platform === "stripe" ? "Stripe/Web" : platform === "google" ? "Google Play" : "App Store"}.`, amount: `$${prorated.toFixed(2)}` });
  };
  return (
    <div className="tool-card">
      <div className="tool-card-top"><div className="tool-icon amber"><Calculator size={19} /></div><div><div className="card-kicker"><span>Agent tool</span><span>Policy-aware</span></div><h3>Refund Calculator</h3></div></div>
      <p className="tool-intro">Estimate eligibility from the sourced regional rules. Always verify the backend transaction before promising or processing.</p>
      <div className="form-grid">
        <label>Region<select value={region} onChange={e => setRegion(e.target.value)}><option value="eu">EU / UK / Turkey</option><option value="br">Brazil</option><option value="kr">Korea / Taiwan</option><option value="other">Other</option><option value="ru">Russia / Belarus</option><option value="sanctioned">Sanctioned region</option></select></label>
        <label>Platform<select value={platform} onChange={e => setPlatform(e.target.value)}><option value="stripe">Stripe / Web</option><option value="apple">Apple App Store</option><option value="google">Google Play</option></select></label>
        <label>Unused credits<input type="number" value={unused} onChange={e => setUnused(e.target.value)} min="0" /></label>
        <label>Purchase amount<input type="number" value={amount} onChange={e => setAmount(e.target.value)} min="0" step="0.01" /></label>
        <label>Total plan credits<input type="number" value={planCredits} onChange={e => setPlanCredits(e.target.value)} min="1" /></label>
        <label className="full-field">Purchase date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      </div>
      <Button variant="outline" className="tool-action" onClick={calculate}>Calculate eligibility <ArrowRight size={16} /></Button>
      {result && <div className="tool-result amber"><div className="result-title"><span>{result.title}</span><strong>{result.amount}</strong></div><p>{result.detail}</p></div>}
    </div>
  );
}

function MacroHub() {
  const [query, setQuery] = useState("");
  const [name, setName] = useState("Alex");
  const [copied, setCopied] = useState<string | null>(null);
  const filtered = macros.filter(macro => `${macro.title} ${macro.category} ${macro.text}`.toLowerCase().includes(query.toLowerCase()));
  const copyMacro = async (id: string, text: string) => { const hydrated = text.replaceAll("{{customer_name}}", name || "customer"); try { await navigator.clipboard.writeText(hydrated); } catch { /* clipboard may be unavailable in embedded preview */ } setCopied(id); window.setTimeout(() => setCopied(null), 1600); };
  return <div className="macro-panel"><div className="macro-toolbar"><div><SectionTitle eyebrow="CR library" title="Macros & response templates" detail="Use official wording first. Fill the name, then copy." /></div><div className="macro-controls"><div className="mini-search"><Search size={15} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Filter macros" /></div><input className="name-input" value={name} onChange={e => setName(e.target.value)} placeholder="Customer name" /></div></div><div className="macro-list">{filtered.map(macro => <div className="macro-card" key={macro.id}><div className="macro-card-head"><div><span className="tag">{macro.category}</span><h3>{macro.title}</h3></div><button className="copy-button" onClick={() => copyMacro(macro.id, macro.text)}>{copied === macro.id ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy</>}</button></div><pre>{macro.text.replaceAll("{{customer_name}}", name || "{{customer_name}}")}</pre></div>)}{filtered.length === 0 && <div className="empty-state">No macros match “{query}”.</div>}</div></div>;
}

function InternalNoteGenerator() {
  const [values, setValues] = useState({ user: "", issue: "", goal: "", evidence: "", actions: "", route: "Bug T1" });
  const [copied, setCopied] = useState(false);
  const update = (key: keyof typeof values, value: string) => setValues(current => ({ ...current, [key]: value }));
  const note = `User ID: ${values.user || "[insert]"}\nIssue: ${values.issue || "[insert]"}\nDesired Goal: ${values.goal || "[insert]"}\nEvidence / Task Link: ${values.evidence || "[insert]"}\nActions Taken: ${values.actions || "[insert]"}\nRequested Resolution: [insert]\nRoute To: ${values.route}\nKB Link: [insert]`;
  const copy = async () => { try { await navigator.clipboard.writeText(note); } catch { /* embedded preview fallback */ } setCopied(true); window.setTimeout(() => setCopied(false), 1600); };
  return <div className="tool-card note-card"><div className="tool-card-top"><div className="tool-icon slate"><FileText size={19} /></div><div><div className="card-kicker"><span>Agent tool</span><span>Intercom-ready</span></div><h3>Internal Note Generator</h3></div></div><p className="tool-intro">Create the minimum structured note required for a clean transfer.</p><div className="form-grid"><label>User ID<input value={values.user} onChange={e => update("user", e.target.value)} placeholder="usr_..." /></label><label>Route to<select value={values.route} onChange={e => update("route", e.target.value)}><option>Bug T1</option><option>Bug T2</option><option>Generalist T1</option><option>Billing T2</option><option>Risk T2</option></select></label><label>Issue<input value={values.issue} onChange={e => update("issue", e.target.value)} placeholder="e.g. timeout after submit" /></label><label>Desired goal<input value={values.goal} onChange={e => update("goal", e.target.value)} placeholder="Refund / fix / explanation" /></label><label className="full-field">Evidence / task link<input value={values.evidence} onChange={e => update("evidence", e.target.value)} placeholder="Paste URL or note the screenshot" /></label><label className="full-field">Actions taken<textarea value={values.actions} onChange={e => update("actions", e.target.value)} placeholder="What did you verify, send, or change?" /></label></div><div className="note-preview"><div className="preview-label"><span>Preview</span><button onClick={copy}>{copied ? <><Check size={15} /> Copied</> : <><Clipboard size={15} /> Copy note</>}</button></div><pre>{note}</pre></div></div>;
}

export default function Home() {
  const [activeCategory, setActiveCategory] = useState<CategoryId | "all">("all");
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>("latest-do");
  const normalized = query.trim().toLowerCase();
  const filteredArticles = useMemo(() => articles.filter(article => {
    const categoryMatch = activeCategory === "all" || article.category === activeCategory;
    const textMatch = !normalized || `${article.title} ${article.summary} ${article.bullets.join(" ")} ${article.tags.join(" ")} ${article.source}`.toLowerCase().includes(normalized);
    return categoryMatch && textMatch;
  }), [activeCategory, normalized]);
  const featured = articles.find(article => article.id === "latest-do")!;
  const visibleArticles = filteredArticles.filter(article => article.id !== "latest-do");
  const globalMacroMatches = normalized ? macros.filter(macro => `${macro.title} ${macro.category} ${macro.text}`.toLowerCase().includes(normalized)) : [];
  const libraryCount = filteredArticles.length + globalMacroMatches.length;
  const selectCategory = (id: CategoryId | "all") => { setActiveCategory(id); setMobileOpen(false); window.setTimeout(() => (id === "all" ? document.getElementById("library") : document.querySelector(`[data-category="${id}"]`))?.scrollIntoView({ behavior: "smooth", block: "start" }), 20); };
  return <div className="kb-shell">
    <aside className={cn("sidebar", mobileOpen && "sidebar-open")}><div className="brand"><div className="brand-stamp">M<span>/</span>KB</div><div><div className="brand-name">Manus support</div><div className="brand-sub">Knowledge base · v2026.11</div></div><button className="mobile-close" onClick={() => setMobileOpen(false)}><X size={18} /></button></div><div className="rail-rule" /><nav className="side-nav"><button className={cn("side-item", activeCategory === "all" && "active")} onClick={() => selectCategory("all")}><span className="side-num">⌂</span><span><strong>Support desk</strong><small>Overview & tools</small></span></button>{categories.map(category => <button className={cn("side-item", activeCategory === category.id && "active")} key={category.id} onClick={() => selectCategory(category.id)}><span className="side-num">{category.icon}</span><span><strong>{category.label}</strong><small>{category.short}</small></span></button>)}</nav><div className="sidebar-bottom"><div className="sync-status"><span className="status-dot" /><div><strong>Sources synced</strong><small>12 Drive documents mapped</small></div></div><div className="side-foot"><span>Internal only</span><span className="mono">/support-desk</span></div></div></aside>
    <main className="main-area"><header className="topbar"><button className="mobile-menu" onClick={() => setMobileOpen(true)}><Menu size={19} /></button><div className="crumb"><span>Manus</span><ArrowRight size={14} /><strong>Support desk</strong></div><div className="global-search"><Search size={17} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search SOPs, error codes, response templates..." /><kbd>⌘ K</kbd>{query && <button onClick={() => setQuery("")}><X size={15} /></button>}</div><div className="top-actions"><span className="online-dot" /> <span>Ops live</span><div className="avatar">AG</div></div></header>
      <div className="workbench"><div className="page-intro"><div><div className="eyebrow">Support operations desk <span className="mono">/ 04 NOV 2026</span></div><h1>Route the case.<br /><em>Verify the evidence.</em></h1><p>One source of truth for Manus workflows, operational changes, and response-ready guidance.</p></div><div className="intro-note"><span className="intro-note-mark"><Sparkles size={17} /></span><div><strong>Start here</strong><span>Latest process changes are pinned below.</span></div></div></div>
        <section className="latest-banner"><div className="latest-accent" /><div className="latest-copy"><div className="banner-meta"><span className="live-label"><span /> Pinned update</span><span>02 Nov 2026</span><span className="mono">SOURCE / LATEST-DO</span></div><h2>Manus Process and Updates <span>— Latest Do</span></h2><p>Daily operations must follow the documented workflows and mandatory internal-note templates. If the evidence or route is unclear, stop and consult Support/SMEs.</p><div className="banner-actions"><button onClick={() => { setExpanded("latest-do"); document.getElementById("latest-do-card")?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>Read the latest update <ArrowRight size={16} /></button><span className="banner-warning"><ShieldAlert size={15} /> QA-critical</span></div></div><div className="banner-index"><span>01</span><span className="vertical-line" /><span>06</span></div></section>
        <div className="signal-row"><div><span className="signal-number">12</span><span><strong>source documents</strong><small>mapped from Google Drive</small></span></div><div><span className="signal-number">06</span><span><strong>routing lanes</strong><small>with named owners</small></span></div><div><span className="signal-number">04</span><span><strong>agent tools</strong><small>ready to use</small></span></div><div className="signal-caption">Fast retrieval, fewer assumptions.</div></div>
        <section id="latest-do-card" className="section-block"><SectionTitle eyebrow="Latest Do / source of truth" title="What changed & what is non-negotiable" detail="Open a card to expand the step-by-step handling guidance and source traceability." /><div className="latest-grid"><ArticleCard article={featured} expanded={expanded === featured.id} onToggle={() => setExpanded(expanded === featured.id ? null : featured.id)} /><div className="do-dont-card"><div className="do-dont-head"><span className="eyebrow">At a glance</span><span className="mono">OPS-01</span></div><div className="do-column"><span className="do-icon">DO</span><div><strong>Verify before you route</strong><p>Gather intent, output, intended design, and scope. Keep the internal note complete.</p></div></div><div className="dont-column"><span className="dont-icon">DON'T</span><div><strong>Guess on complex cases</strong><p>No backend evidence or unclear path? Consult Support/SMEs. Never close on assumptions.</p></div></div><div className="do-dont-footer"><span className="status-dot" />Strict QA requirement</div></div></div></section>
        <section id="library" className="section-block"><div className="library-heading"><SectionTitle eyebrow={activeCategory === "all" ? "Knowledge library" : categoryLabels[activeCategory]} title={activeCategory === "all" ? "Search the operating playbook" : categoryLabels[activeCategory]} detail={normalized ? `${libraryCount} matching result${libraryCount === 1 ? "" : "s"} across articles and response templates for “${query}”.` : "Source-backed guidance grouped by the way agents work."} /><span className="result-count">{libraryCount} records</span></div><div className="article-list">{globalMacroMatches.map(macro => <div className="macro-card" key={`global-${macro.id}`}><div className="macro-card-head"><div><span className="tag">CR library · {macro.category}</span><h3>{macro.title}</h3></div><span className="source-chip"><span className="source-dot" />Global search result</span></div><pre>{macro.text}</pre></div>)}{visibleArticles.map(article => <div data-category={article.category} id={`article-${article.id}`} key={article.id}><ArticleCard article={article} expanded={expanded === article.id} onToggle={() => setExpanded(expanded === article.id ? null : article.id)} /></div>)}{visibleArticles.length === 0 && globalMacroMatches.length === 0 && <div className="empty-state"><Search size={22} /><strong>No source-backed result</strong><span>Try “refund”, “error”, “task link”, or “AI limitation”.</span></div>}</div></section>
        <section id="tools" className="section-block tools-section"><SectionTitle eyebrow="Agent tools" title="Do the next right thing" detail="Small utilities for classification, money, macros, and clean handoffs." /><div className="tools-grid"><TriageWizard /><RefundCalculator /></div><div className="tools-grid lower-tools"><MacroHub /><InternalNoteGenerator /></div></section>
        <footer className="site-footer"><div><div className="brand-stamp footer-stamp">M<span>/</span>KB</div><p>Internal support operations · source-backed by Google Drive</p></div><div className="footer-links"><span><BookOpen size={14} />12 mapped documents</span><span><Command size={14} />Search with ⌘ K</span><span className="mono">SYNC / 04 NOV 2026</span></div></footer>
      </div></main>
    </div>;
}
