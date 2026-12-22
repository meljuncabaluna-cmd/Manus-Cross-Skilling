const app = document.querySelector("#facilitator-app");
const REPORT_ENDPOINT = "/api/report";
const TOKEN_KEY = "red-line-arena-facilitator-token";
const ROSTER_KEY = "red-line-arena-facilitator-roster";
const ROSTER_LIMIT = 200;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LABELS = {
  "01": "Did not read context",
  "02": "Asked for provided info",
  "03": "Missed questions",
  "04": "Incorrect or irrelevant answer",
  "05": "Unnecessary requests",
};

let report = null;
let errorMessage = "";
let rosterNotice = "";
let loading = false;
let roster = readRoster();

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatSeconds(seconds) {
  const safe = Math.max(0, Math.round(Number(seconds) || 0));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

function readRoster() {
  try {
    const saved = JSON.parse(localStorage.getItem(ROSTER_KEY) || "[]");
    if (!Array.isArray(saved)) return [];
    return saved
      .filter((entry) => entry && typeof entry.code === "string")
      .slice(0, ROSTER_LIMIT)
      .map((entry) => ({
        id: String(entry.id || `${Date.now()}-${Math.random()}`),
        alias: String(entry.alias || "Participant").slice(0, 48),
        code: entry.code.trim().toUpperCase().slice(0, 32),
        status: entry.status === "archived" ? "archived" : "active",
        createdAt: entry.createdAt || new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

function saveRoster() {
  roster = roster.slice(0, ROSTER_LIMIT);
  localStorage.setItem(ROSTER_KEY, JSON.stringify(roster));
}

function randomChars(length) {
  const values = new Uint32Array(length);
  if (window.crypto?.getRandomValues) window.crypto.getRandomValues(values);
  return Array.from(values, (value) => CODE_ALPHABET[value % CODE_ALPHABET.length]).join("");
}

function makeParticipantCode() {
  const used = new Set(roster.map((entry) => entry.code));
  let code = "";
  do {
    code = `RLA-${randomChars(4)}-${randomChars(4)}`;
  } while (used.has(code));
  return code;
}

function createRosterEntry(alias) {
  const safeAlias = String(alias || "").trim().slice(0, 48) || `Participant ${roster.length + 1}`;
  const entry = {
    id: window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    alias: safeAlias,
    code: makeParticipantCode(),
    status: "active",
    createdAt: new Date().toISOString(),
  };
  roster = [entry, ...roster].slice(0, ROSTER_LIMIT);
  saveRoster();
  return entry;
}

function rosterEntry(id) {
  return roster.find((entry) => entry.id === id);
}

function formatIssuedDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown issue date" : `Issued ${date.toLocaleDateString()}`;
}

function renderRoster() {
  const activeCount = roster.filter((entry) => entry.status === "active").length;
  const entries = roster.length
    ? roster.map((entry) => `<article class="roster-row ${entry.status === "active" ? "" : "archived"}"><div class="roster-identity"><strong>${escapeHtml(entry.alias)}</strong><small>${formatIssuedDate(entry.createdAt)}</small></div><code>${escapeHtml(entry.code)}</code><span class="roster-status ${entry.status}">${entry.status === "active" ? "ACTIVE" : "ARCHIVED"}</span><div class="roster-row-actions"><button type="button" class="button button-ghost button-small" data-action="copy-code" data-roster-id="${escapeHtml(entry.id)}">Copy code</button><button type="button" class="button button-danger button-small" data-action="toggle-roster" data-roster-id="${escapeHtml(entry.id)}">${entry.status === "active" ? "Archive" : "Restore"}</button></div></article>`).join("")
    : `<div class="roster-empty"><strong>No participant codes issued yet.</strong><span>Generate a code, then share it with the participant. The participant only needs the code to sync answers.</span></div>`;
  return `<section class="panel facilitator-roster-panel"><div class="panel-heading"><div><p class="eyebrow violet">PARTICIPANT CODES</p><h2>Issue and manage access codes</h2></div><span class="panel-caption">${activeCount} active · ${roster.length} total</span></div><div class="roster-toolbar"><form class="roster-form" id="roster-form"><label for="roster-alias">Participant alias <span>(optional)</span></label><div class="participant-input-row"><input id="roster-alias" maxlength="48" autocomplete="off" placeholder="e.g. Team A / Agent 07" /><button class="button button-primary button-small" type="submit">Generate code</button></div><p class="form-note">Use a non-sensitive alias. Do not enter a name, email, or employee ID.</p></form><div class="roster-tools"><button type="button" class="button button-ghost button-small" data-action="download-roster">Download CSV</button><button type="button" class="button button-danger button-small" data-action="clear-roster">Clear local roster</button></div></div>${rosterNotice ? `<p class="roster-notice" role="status">${escapeHtml(rosterNotice)}</p>` : ""}<div class="roster-list">${entries}</div><p class="roster-privacy">Codes and aliases are stored only in this facilitator browser. Answer events are hashed server-side, and the report API exposes only an anonymous hash prefix. Archive removes a code from this local distribution list; it does not revoke a code already accepted by a serverless endpoint.</p></section>`;
}

function button(label, action, className = "button button-ghost button-small") {
  return `<button type="button" class="${className}" data-action="${action}">${label}</button>`;
}

function validReportPayload(value) {
  return Boolean(value && typeof value === "object" && Array.isArray(value.participants) && value.codeTotals && typeof value.codeTotals === "object");
}

function reportFetchError(response) {
  if (response.status === 404) return "Report API not found at /api/report. The static dashboard is loaded, but the serverless report handler is not deployed to this site yet.";
  if (response.status === 401 || response.status === 403) return "The report token was not accepted. Check the facilitator token and the FACILITATOR_REPORT_TOKEN deployment secret.";
  if (response.status >= 500) return `Report API server error (${response.status}). Check the API runtime, database binding, and schema deployment.`;
  return `Report request failed (${response.status}).`;
}

function render() {
  if (loading) {
    app.innerHTML = `<section class="facilitator-loading panel"><p class="eyebrow violet">REPORT CHANNEL</p><h1>Reading participant signals…</h1><p>Loading the authorized facilitator report.</p></section>`;
    return;
  }
  if (!report) {
    app.innerHTML = `<section class="facilitator-gate panel"><div><p class="eyebrow violet">FACILITATOR CONTROL</p><h1>See where the team needs practice.</h1><p>Enter the facilitator report token to load five-day streak completion, Red Line focus areas, AHT, timeouts, and participant-level signals. The token stays in this browser tab only.</p></div><form class="facilitator-token-form" id="facilitator-token-form"><label for="facilitator-token">Report token</label><div class="participant-input-row"><input id="facilitator-token" type="password" autocomplete="off" required placeholder="Paste facilitator token" /><button class="button button-primary button-small" type="submit">Load report</button></div><p class="form-note ${errorMessage ? "form-error" : ""}" role="status">${escapeHtml(errorMessage || "No participant names, emails, or conversation text are displayed here.")}</p></form></section>`;
    return;
  }
  app.innerHTML = renderReport(report);
}

function renderReport(data) {
  const participants = Array.isArray(data.participants) ? data.participants : [];
  const completed = participants.filter((participant) => participant.fiveDayStreak).length;
  const averageAccuracy = participants.length ? Math.round(participants.reduce((sum, participant) => sum + participant.accuracyPercent, 0) / participants.length) : 0;
  const averageAht = participants.length ? Math.round(participants.reduce((sum, participant) => sum + participant.averageHandlingSeconds, 0) / participants.length) : 0;
  const totals = data.codeTotals || {};
  const codeRows = Object.keys(CODE_LABELS).map((code) => {
    const total = Number(totals[code]?.total || 0);
    const correct = Number(totals[code]?.correct || 0);
    const score = total ? Math.round((correct / total) * 100) : 0;
    return `<div class="facilitator-code-row"><div class="facilitator-code-head"><span><strong>CODE ${code}</strong> · ${CODE_LABELS[code]}</span><b>${total ? `${score}%` : "NO DATA"}</b></div><div class="track" role="progressbar" aria-label="Code ${code} accuracy" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${score}"><span style="width:${score}%"></span></div><small>${correct} correct of ${total} scored checkpoints</small></div>`;
  }).join("");
  const participantRows = participants.length ? participants.map((participant) => `<tr><td><strong>${escapeHtml(participant.participantId)}</strong></td><td><span class="status-pill ${participant.fiveDayStreak ? "complete" : "active"}">${participant.fiveDayStreak ? "5-DAY COMPLETE" : `${participant.activeDays} ACTIVE DAYS`}</span></td><td>${participant.accuracyPercent}%</td><td>CODE ${escapeHtml(participant.focusCode || "—")}<small>${escapeHtml(participant.focusArea || "No focus yet")}</small></td><td>${formatSeconds(participant.averageHandlingSeconds)}</td><td>${participant.timeouts}</td></tr>`).join("") : `<tr><td colspan="6" class="empty-cell">No participant answers have been synced yet.</td></tr>`;
  return `<div class="facilitator-dashboard"><section class="facilitator-header"><div><p class="eyebrow violet">FACILITATOR REPORT · ${escapeHtml(data.generatedAt ? new Date(data.generatedAt).toLocaleString() : "LIVE")}</p><h1>Red Line team signal</h1><p>Use the weakest code and the five-day completion view to target the next coaching huddle.</p></div><div class="facilitator-actions">${button("Refresh report", "refresh", "button button-primary button-small")} ${button("Clear token", "clear", "button button-ghost button-small")}</div></section><section class="facilitator-kpis"><div class="panel facilitator-kpi"><span>PARTICIPANTS</span><strong>${participants.length}</strong><small>${completed} completed five-day streak</small></div><div class="panel facilitator-kpi"><span>GROUP FOCUS</span><strong>CODE ${escapeHtml(data.groupFocusCode || "—")}</strong><small>${escapeHtml(data.groupFocusArea || "Waiting for data")}</small></div><div class="panel facilitator-kpi"><span>AVG ACCURACY</span><strong>${averageAccuracy}%</strong><small>Across synced participant answers</small></div><div class="panel facilitator-kpi"><span>AVG AHT</span><strong>${formatSeconds(averageAht)}</strong><small>Timeouts included in risk signal</small></div></section>${renderRoster()}<section class="facilitator-main-grid"><article class="panel facilitator-panel"><div class="panel-heading"><div><p class="eyebrow amber">CODE HEATMAP</p><h2>Where the team loses the send</h2></div><span class="panel-caption">Lower accuracy = higher focus</span></div><div class="facilitator-code-list">${codeRows}</div></article><article class="panel facilitator-panel facilitator-priority"><p class="eyebrow coral">NEXT HUDDLE</p><h2>Focus on Code ${escapeHtml(data.groupFocusCode || "—")}</h2><p>${escapeHtml(data.groupFocusArea || "Once answers arrive, the lowest-performing code will appear here.")}</p><div class="priority-rule"><span>COACHING MOVE</span><strong>${coachingMove(data.groupFocusCode)}</strong></div><div class="priority-rule"><span>REPORT SCOPE</span><strong>Hashed participant IDs · no case text</strong></div></article></section><section class="panel facilitator-panel participant-table-panel"><div class="panel-heading"><div><p class="eyebrow cyan">PARTICIPANT SIGNALS</p><h2>Anonymous focus signals</h2></div><span class="panel-caption">Raw codes stay in the roster above</span></div><div class="table-wrap"><table><thead><tr><th>Participant</th><th>Progress</th><th>Accuracy</th><th>Focus area</th><th>AHT</th><th>Timeouts</th></tr></thead><tbody>${participantRows}</tbody></table></div></section></div>`;
}

function coachingMove(code) {
  if (code === "03") return "Map every customer concern before drafting one complete reply.";
  if (code === "02" || code === "05") return "Reuse evidence already in the thread before asking for more.";
  if (code === "04") return "Verify the workflow and facts before promising an outcome.";
  return "Read the full thread, handoffs, and attachments before replying.";
}

async function loadReport(token = sessionStorage.getItem(TOKEN_KEY) || "") {
  loading = true;
  errorMessage = "";
  render();
  try {
    const response = await fetch(REPORT_ENDPOINT, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    if (!response.ok) throw new Error(reportFetchError(response));
    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error("Report API returned invalid JSON. Confirm that /api/report is connected to the serverless handler.");
    }
    if (!validReportPayload(payload)) throw new Error("Report API returned an unexpected shape. It must include participants and codeTotals.");
    report = payload;
    sessionStorage.setItem(TOKEN_KEY, token);
  } catch (error) {
    report = null;
    errorMessage = error instanceof TypeError ? "Cannot reach /api/report. Check the API deployment and same-origin/CORS configuration." : error.message || "The report could not be loaded.";
  } finally {
    loading = false;
    render();
  }
}

document.addEventListener("submit", (event) => {
  if (event.target?.id === "roster-form") {
    event.preventDefault();
    const alias = document.querySelector("#roster-alias")?.value || "";
    const entry = createRosterEntry(alias);
    rosterNotice = `${entry.alias} issued ${entry.code}. Copy it before sharing.`;
    render();
    document.querySelector(`[data-roster-id="${entry.id}"] [data-action="copy-code"]`)?.focus();
    return;
  }
  if (event.target?.id !== "facilitator-token-form") return;
  event.preventDefault();
  const token = document.querySelector("#facilitator-token")?.value.trim();
  if (token) loadReport(token);
});

document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  if (target.dataset.action === "copy-code") {
    const entry = rosterEntry(target.dataset.rosterId);
    if (!entry) return;
    const copy = async () => {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(entry.code);
        } else {
          const helper = document.createElement("textarea");
          helper.value = entry.code;
          document.body.appendChild(helper);
          helper.select();
          document.execCommand("copy");
          helper.remove();
        }
        rosterNotice = `${entry.code} copied to the clipboard.`;
      } catch {
        rosterNotice = `Copy was blocked. Select and copy ${entry.code} manually.`;
      }
      render();
    };
    copy();
    return;
  }
  if (target.dataset.action === "toggle-roster") {
    const entry = rosterEntry(target.dataset.rosterId);
    if (!entry) return;
    entry.status = entry.status === "active" ? "archived" : "active";
    saveRoster();
    rosterNotice = `${entry.code} is now ${entry.status}.`;
    render();
    return;
  }
  if (target.dataset.action === "download-roster") {
    const rows = [["alias", "participant_code", "status", "issued_at"], ...roster.map((entry) => [entry.alias, entry.code, entry.status, entry.createdAt])];
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "red-line-arena-participant-codes.csv";
    link.click();
    URL.revokeObjectURL(link.href);
    rosterNotice = "Roster CSV downloaded. Keep the file private.";
    render();
    return;
  }
  if (target.dataset.action === "clear-roster") {
    if (!roster.length || !window.confirm("Clear all locally stored participant codes from this browser?")) return;
    roster = [];
    saveRoster();
    rosterNotice = "Local participant roster cleared.";
    render();
    return;
  }
  if (target.dataset.action === "refresh") loadReport();
  if (target.dataset.action === "clear") {
    sessionStorage.removeItem(TOKEN_KEY);
    report = null;
    errorMessage = "Token cleared from this browser tab.";
    render();
  }
});

render();
if (sessionStorage.getItem(TOKEN_KEY)) loadReport();
