import { CODE_LABELS, DAILY_CHECKPOINTS, MISSIONS, MODES, RED_LINE_CODES } from "./data.js?v=sample-responses-4";

const STORAGE_KEY = "red-line-arena-progress-v1";
const ANSWER_QUEUE_KEY = "red-line-arena-answer-queue-v1";
const ANSWERS_ENDPOINT = "/api/answers";
const ANONYMOUS_ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const app = document.querySelector("#app");
const headerPoints = document.querySelector("#header-points");
const headerLevel = document.querySelector("#header-level");

let data = loadProgress();
let screen = "dashboard";
let currentMissionIndex = 0;
let activeMissions = MISSIONS;
let isDailyRun = false;
let answered = false;
let selectedOption = null;
let lastResult = null;
let newlyUnlocked = [];
let dailyRunPoints = 0;
let dailyRunHadRisk = false;
let dailyRotationId = "";
const CHECKPOINT_TIME_LIMIT_SECONDS = 90;
let checkpointStartedAt = 0;
let checkpointTimerId = null;
let checkpointTimedOut = false;
const sessionSeed = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function defaultProgress() {
  return {
    points: 0,
    missions: 0,
    correct: 0,
    attempts: 0,
    streak: 0,
    lastDay: "",
    dailyHistory: {},
    ahtSeconds: [],
    timeoutCount: 0,
    participantId: "",
    answerHistory: [],
    badges: [],
    codeStats: Object.fromEntries(RED_LINE_CODES.map((code) => [code, { correct: 0, total: 0 }])),
  };
}

function loadProgress() {
  const fresh = defaultProgress();
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!parsed || typeof parsed !== "object") return fresh;
    const merged = { ...fresh, ...parsed };
    merged.dailyHistory = parsed.dailyHistory && typeof parsed.dailyHistory === "object" ? parsed.dailyHistory : {};
    merged.ahtSeconds = Array.isArray(parsed.ahtSeconds) ? parsed.ahtSeconds.filter((seconds) => Number.isFinite(seconds) && seconds >= 0).slice(-100) : [];
    merged.timeoutCount = Number.isFinite(parsed.timeoutCount) ? parsed.timeoutCount : 0;
    merged.participantId = typeof parsed.participantId === "string" ? parsed.participantId.slice(0, 32) : (typeof parsed.participantCode === "string" ? parsed.participantCode.slice(0, 32) : "");
    delete merged.participantCode;
    merged.answerHistory = Array.isArray(parsed.answerHistory) ? parsed.answerHistory.slice(-500) : [];
    merged.badges = Array.isArray(parsed.badges) ? parsed.badges : [];
    merged.codeStats = { ...fresh.codeStats };
    for (const code of RED_LINE_CODES) {
      if (parsed.codeStats?.[code]) merged.codeStats[code] = { ...fresh.codeStats[code], ...parsed.codeStats[code] };
    }
    return merged;
  } catch {
    return fresh;
  }
}

function saveProgress() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function loadAnswerQueue() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ANSWER_QUEUE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.slice(-250) : [];
  } catch {
    return [];
  }
}

function saveAnswerQueue(queue) {
  localStorage.setItem(ANSWER_QUEUE_KEY, JSON.stringify(queue.slice(-250)));
}

function generateAnonymousId() {
  const values = new Uint32Array(12);
  if (window.crypto?.getRandomValues) window.crypto.getRandomValues(values);
  const chars = Array.from(values, (value) => ANONYMOUS_ID_ALPHABET[value % ANONYMOUS_ID_ALPHABET.length]).join("");
  return `RLA-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

function participantId() {
  if (!data.participantId) {
    data.participantId = generateAnonymousId();
    saveProgress();
  }
  return String(data.participantId).trim().toUpperCase();
}

function enqueueAnswer(payload) {
  const queue = loadAnswerQueue();
  queue.push({ ...payload, queuedAt: new Date().toISOString() });
  saveAnswerQueue(queue);
  flushAnswerQueue();
}

async function flushAnswerQueue() {
  const id = participantId();
  if (!id || !navigator.onLine) return;
  const queue = loadAnswerQueue();
  if (!queue.length) return;
  const remaining = [];
  for (const payload of queue) {
    try {
      const response = await fetch(ANSWERS_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, participantId: payload.participantId || payload.participantCode || id }),
      });
      if (!response.ok) throw new Error(`sync ${response.status}`);
    } catch {
      remaining.push(payload);
    }
  }
  saveAnswerQueue(remaining);
}

function recordAnswerForSync(mission, correct, elapsedSeconds) {
  const answer = {
    participantId: participantId(),
    sessionDate: today(),
    streakDay: data.streak,
    checkpointNumber: isDailyRun ? currentMissionIndex + 1 : null,
    missionTitle: mission.title,
    codes: mission.codes,
    selectedAnswerIndex: selectedOption,
    correctAnswerIndex: mission.correct,
    isCorrect: correct,
    responseTimeSeconds: elapsedSeconds,
    timedOut: checkpointTimedOut,
    completedAt: new Date().toISOString(),
  };
  data.answerHistory = [...data.answerHistory, answer].slice(-500);
  if (isDailyRun && answer.participantId) enqueueAnswer(answer);
}

function stopCheckpointTimer() {
  if (checkpointTimerId) window.clearInterval(checkpointTimerId);
  checkpointTimerId = null;
}

function elapsedCheckpointSeconds() {
  return checkpointStartedAt ? Math.min(CHECKPOINT_TIME_LIMIT_SECONDS, Math.max(0, Math.ceil((Date.now() - checkpointStartedAt) / 1000))) : 0;
}

function remainingCheckpointSeconds() {
  return Math.max(0, CHECKPOINT_TIME_LIMIT_SECONDS - elapsedCheckpointSeconds());
}

function beginCheckpointTimer() {
  stopCheckpointTimer();
  checkpointStartedAt = Date.now();
  checkpointTimedOut = false;
  const tick = () => {
    const timer = document.querySelector("#checkpoint-timer");
    const remaining = remainingCheckpointSeconds();
    if (timer) {
      timer.textContent = `TIME ${formatSeconds(remaining)}`;
      timer.classList.toggle("urgent", remaining <= 15);
    }
    if (remaining <= 0) {
      stopCheckpointTimer();
      answer(-1, true);
    }
  };
  tick();
  checkpointTimerId = window.setInterval(tick, 250);
}

function recordCheckpointTime() {
  const seconds = elapsedCheckpointSeconds();
  data.ahtSeconds = [...data.ahtSeconds, seconds].slice(-100);
  if (checkpointTimedOut) data.timeoutCount += 1;
}

function level() {
  const points = Number(data.points) || 0;
  if (points >= 3000) return 7;
  if (points >= 2000) return 6;
  if (points >= 1400) return 5;
  if (points >= 900) return 4;
  if (points >= 500) return 3;
  if (points >= 200) return 2;
  return 1;
}

function accuracy() {
  return data.attempts ? Math.round((data.correct / data.attempts) * 100) : 0;
}

function averageAhtSeconds() {
  return data.ahtSeconds.length ? Math.round(data.ahtSeconds.reduce((sum, seconds) => sum + seconds, 0) / data.ahtSeconds.length) : 0;
}

function formatSeconds(seconds) {
  const safeSeconds = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = String(safeSeconds % 60).padStart(2, "0");
  return minutes ? `${minutes}:${remainder}` : `0:${remainder}`;
}

function codeAccuracy(code) {
  const stats = data.codeStats[code];
  return stats?.total ? Math.round((stats.correct / stats.total) * 100) : 0;
}

function weakCode() {
  let selected = "05";
  let lowest = 101;
  for (const code of RED_LINE_CODES) {
    const stats = data.codeStats[code];
    if (stats.total > 0 && codeAccuracy(code) < lowest) {
      lowest = codeAccuracy(code);
      selected = code;
    }
  }
  return selected;
}

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function hashString(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledDailySequence() {
  const dateKey = today();
  const history = Array.isArray(data.dailyHistory[dateKey]) ? data.dailyHistory[dateKey] : [];
  let selected = DAILY_CHECKPOINTS.map((_, index) => index);
  let rotationKey = "";
  for (let attempt = 0; attempt < 240; attempt += 1) {
    const random = seededRandom(hashString(`${sessionSeed}|${dateKey}|${history.length}|${attempt}`));
    selected = DAILY_CHECKPOINTS.map((_, index) => index);
    for (let index = selected.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(random() * (index + 1));
      [selected[index], selected[swapIndex]] = [selected[swapIndex], selected[index]];
    }
    rotationKey = selected.join("-");
    if (!history.includes(rotationKey)) break;
  }
  data.dailyHistory[dateKey] = [...history, rotationKey].slice(-120);
  dailyRotationId = hashString(`${dateKey}|${rotationKey}`).toString(16).toUpperCase().padStart(8, "0").slice(0, 6);
  saveProgress();
  return selected.map((index) => DAILY_CHECKPOINTS[index]);
}

function prepareMissions(sequence, salt) {
  let previousCorrectPosition = -1;
  return sequence.map((mission, missionIndex) => {
    const random = seededRandom(hashString(`${sessionSeed}|${salt}|${mission.title}|${missionIndex}`));
    const variant = mission.variants?.length ? mission.variants[Math.floor(random() * mission.variants.length)] : null;
    const missionContent = variant ? { ...mission, ...variant } : mission;
    const wrongOptions = missionContent.options.filter((_, optionIndex) => optionIndex !== missionContent.correct);
    for (let index = wrongOptions.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(random() * (index + 1));
      [wrongOptions[index], wrongOptions[swapIndex]] = [wrongOptions[swapIndex], wrongOptions[index]];
    }
    let correctPosition = Math.floor(random() * missionContent.options.length);
    if (correctPosition === previousCorrectPosition) correctPosition = (correctPosition + 1) % missionContent.options.length;
    previousCorrectPosition = correctPosition;
    const options = [...wrongOptions];
    options.splice(correctPosition, 0, missionContent.options[missionContent.correct]);
    return { ...missionContent, options, correct: correctPosition };
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function accentClass(accent) {
  return accent ? ` ${accent}` : "";
}

function updateHeader() {
  headerPoints.textContent = `${data.points} SP`;
  headerLevel.textContent = String(level());
}

function render() {
  updateHeader();
  if (screen === "mission") renderMission();
  else if (screen === "results") renderResults();
  else renderDashboard();
  app.focus({ preventScroll: true });
}

function button(label, action, className = "button button-ghost", extra = "") {
  return `<button type="button" class="${className}" data-action="${action}" ${extra}>${label}</button>`;
}

function renderDashboard() {
  const dailyIndex = getDailyMissionIndex();
  app.innerHTML = `
    <div class="dashboard">
      <section class="hero-layout">
        <article class="panel hero-panel">
          <p class="eyebrow amber">SELF-GUIDED QA PRACTICE · 5-CHECKPOINT DAILY RUN</p>
          <h1>Train the moment before you send.</h1>
          <p class="hero-copy">Five checkpoints use redacted excerpts from actual Intercom conversations to gauge context reading, issue mapping, evidence discipline, and send judgment — without waiting for a classroom session. Every run gets a fresh local rotation and question variant pack, with a 90-second send window per checkpoint.</p>
          <div class="hero-actions">
            ${button("Start 5-checkpoint run", "daily", "button button-primary")}
            <span class="streak-callout">STREAK · ${String(data.streak).padStart(2, "0")} DAYS</span>
          </div>
        </article>
        <aside class="panel status-panel">
          <p class="eyebrow">PROGRESS SIGNAL</p>
          <h2>Your shield status</h2>
          <div class="stat-chips">
            ${statChip("RUNS", data.missions, "cyan")}
            ${statChip("ACC", `${accuracy()}%`, "mint")}
            ${statChip("STREAK", data.streak, "amber")}
            ${statChip("AHT", data.ahtSeconds.length ? formatSeconds(averageAhtSeconds()) : "—", "violet")}
          </div>
          <div class="mastery-title">CODE MASTERY · ADAPTIVE TARGET: CODE ${weakCode()}</div>
          ${RED_LINE_CODES.map(codeBar).join("")}
        </aside>
      </section>

      ${data.streak >= 5 ? personalResultsCard() : ""}

      <section>
        <div class="section-heading">
          <div><p class="eyebrow">CHOOSE A SKILL MISSION</p><h2>Practice by failure pattern</h2></div>
          <p>Every answer gives immediate feedback and updates your private practice signal in this browser.</p>
        </div>
        <div class="mode-grid">${MODES.map(modeCard).join("")}</div>
      </section>

      <section class="lower-grid">
        <article class="panel queue-panel">
      <div class="section-heading" style="margin-top:0"><div><p class="eyebrow">MISSION QUEUE</p><h2>Six cases · one shield habit</h2></div><p>Daily run: 5 checkpoints from actual Intercom threads, redacted for privacy. The order and question wording change every session in this browser.</p></div>
          <div class="queue-list">${MISSIONS.map((mission, index) => queueRow(mission, index, index === dailyIndex)).join("")}</div>
        </article>
        <aside class="panel badges-panel">
          <p class="eyebrow amber">BADGES</p>
          <h2>Earn proof of the habit.</h2>
          ${data.badges.length ? `<ul class="badge-list">${data.badges.slice(-5).map((badge) => `<li class="badge-item">◆ &nbsp;${escapeHtml(badge)}</li>`).join("")}</ul>` : `<p class="badge-empty">Your first badge unlocks after a clean mission. Keep the evidence in view and protect the send.</p>`}
          <div class="next-target">NEXT TARGET · <strong>CODE ${weakCode()} · ${escapeHtml(CODE_LABELS[weakCode()])}</strong></div>
          ${button("Reset local progress", "reset", "button button-danger button-small")}
        </aside>
      </section>
    </div>`;
}

function statChip(label, value, accent) {
  return `<div class="stat-chip ${accent}"><span>${label}</span><strong>${value}</strong></div>`;
}

function codeBar(code) {
  const stats = data.codeStats[code];
  const value = stats.total ? codeAccuracy(code) : 0;
  const display = stats.total ? `${value}%` : "READY";
  return `<div class="mastery-row"><div class="mastery-head"><span>CODE ${code} · ${escapeHtml(CODE_LABELS[code])}</span><span>${display}</span></div><div class="track" role="progressbar" aria-label="Code ${code} mastery" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}" aria-valuetext="${display}"><span aria-hidden="true" style="width:${value}%"></span></div></div>`;
}

function fiveDayFocus() {
  const dailyAnswers = data.answerHistory.filter((answer) => answer.checkpointNumber).slice(-25);
  const stats = Object.fromEntries(RED_LINE_CODES.map((code) => [code, { correct: 0, total: 0 }]));
  for (const answer of dailyAnswers) {
    for (const code of answer.codes || []) {
      if (!stats[code]) continue;
      stats[code].total += 1;
      if (answer.isCorrect) stats[code].correct += 1;
    }
  }
  const ranked = RED_LINE_CODES.filter((code) => stats[code].total).sort((left, right) => {
    const accuracyGap = (stats[left].correct / stats[left].total) - (stats[right].correct / stats[right].total);
    return accuracyGap || stats[right].total - stats[left].total;
  });
  const focus = ranked[0] || weakCode();
  const secondary = ranked[1] || RED_LINE_CODES.find((code) => code !== focus) || focus;
  const focusAccuracy = stats[focus].total ? Math.round((stats[focus].correct / stats[focus].total) * 100) : codeAccuracy(focus);
  return { dailyAnswers, stats, focus, secondary, focusAccuracy };
}

function personalResultsCard() {
  if (data.streak < 5) return "";
  const focus = fiveDayFocus();
  const total = focus.dailyAnswers.length;
  const correct = focus.dailyAnswers.filter((answer) => answer.isCorrect).length;
  const overallAccuracy = total ? Math.round((correct / total) * 100) : accuracy();
  return `<section class="personal-results-card"><div><p class="eyebrow mint">5-DAY STREAK COMPLETE</p><h2>Your Red Line focus signal</h2><p>Based on ${total || "your"} saved daily checkpoint answers, keep your next practice centered on the weakest area.</p></div><div class="focus-grid"><div class="focus-primary"><span>PRIMARY FOCUS</span><strong>CODE ${focus.focus}</strong><b>${escapeHtml(CODE_LABELS[focus.focus])}</b><small>${focus.focusAccuracy}% accuracy in this five-day window</small></div><div class="focus-secondary"><span>SECONDARY FOCUS</span><strong>CODE ${focus.secondary}</strong><b>${escapeHtml(CODE_LABELS[focus.secondary])}</b></div></div><div class="result-stats"><div class="result-stat"><span>5-DAY ACCURACY</span><strong>${overallAccuracy}%</strong></div><div class="result-stat"><span>CHECKPOINTS</span><strong>${total}</strong></div><div class="result-stat"><span>AHT</span><strong>${formatSeconds(averageAhtSeconds())}</strong></div><div class="result-stat"><span>TIMEOUTS</span><strong>${data.timeoutCount}</strong></div></div><p class="focus-coaching"><strong>Next practice:</strong> ${escapeHtml(focus.focus === "03" ? "Map every customer concern before drafting one complete reply." : focus.focus === "02" || focus.focus === "05" ? "Reuse evidence already in the thread before asking for anything else." : focus.focus === "04" ? "Verify the workflow and facts before promising an outcome." : "Read the full thread, handoffs, and attachments before replying.")}</p></section>`;
}

function modeCard(mode) {
  return `<article class="mode-card ${mode.accent}" style="--accent:var(--${mode.accent})"><span class="eyebrow ${mode.accent}">${mode.codes}</span><h3>${mode.title}</h3><p>${mode.description}</p>${button("Open mission →", `mode:${mode.key}`, `button button-ghost button-small`)}</article>`;
}

function queueRow(mission, index, isDaily) {
  return `<div class="queue-row"><span class="queue-number">${String(index + 1).padStart(2, "0")}</span><div><strong>${escapeHtml(mission.title)} ${isDaily ? `<span class="eyebrow amber" style="display:inline-block;margin-left:6px">DAILY</span>` : ""}</strong><small>${escapeHtml(mission.mode)} · ${escapeHtml(mission.difficulty)}</small></div><span class="queue-codes">${mission.codes.join("  ")}</span>${button("Play", `mission:${index}`, "button button-ghost button-small")}</div>`;
}

function getDailyMissionIndex() {
  const target = weakCode();
  const match = MISSIONS.findIndex((mission) => mission.codes.includes(target));
  return match >= 0 ? match : 0;
}

function renderMission() {
  const mission = activeMissions[currentMissionIndex];
  const progress = ((currentMissionIndex + 1) / activeMissions.length) * 100;
  const runLabel = isDailyRun ? "DAILY CASE FILE" : "MISSION";
  const countLabel = isDailyRun ? `CHECKPOINT ${String(currentMissionIndex + 1).padStart(2, "0")} / 05` : `MISSION ${String(currentMissionIndex + 1).padStart(2, "0")} / ${String(activeMissions.length).padStart(2, "0")}`;
  const correct = answered && selectedOption === mission.correct;
  app.innerHTML = `
    <div class="mission-page">
      <div class="mission-toolbar">${button("← Back to dashboard", "dashboard", "button button-ghost button-small")}<span class="checkpoint-timer" id="checkpoint-timer" role="timer" aria-live="polite">TIME ${formatSeconds(answered ? elapsedCheckpointSeconds() : remainingCheckpointSeconds())}</span><span class="mission-count">${countLabel}</span></div>
      <div class="progress-line" role="progressbar" aria-label="${countLabel}" aria-valuemin="1" aria-valuemax="${activeMissions.length}" aria-valuenow="${currentMissionIndex + 1}" aria-valuetext="${countLabel}"><span aria-hidden="true" style="width:${progress}%"></span></div>
      ${isDailyRun ? `<div class="daily-segments" role="group" aria-label="Daily case progress, checkpoint ${currentMissionIndex + 1} of ${activeMissions.length}">${activeMissions.map((_, index) => `<span aria-hidden="true" class="${index <= currentMissionIndex ? "active" : ""} ${index < currentMissionIndex ? "complete" : ""}"></span>`).join("")}</div><p class="daily-context"><strong>${runLabel}</strong> · Rotation ${dailyRotationId} · Fresh five-checkpoint order and question variant pack for this browser session. You have 90 seconds to read, verify, and choose each reply; average handling time is tracked privately in this browser.</p>` : ""}
      <div class="mission-grid">
        <article class="panel case-panel">
          <div class="case-head"><p class="eyebrow">${mission.mode}</p><span class="code-pill">CODE ${mission.codes.join(" · ")}</span></div>
          <h1>${escapeHtml(mission.title)}</h1>
          <p class="difficulty">DIFFICULTY / ${escapeHtml(mission.difficulty)}</p>
          ${isDailyRun ? evidenceBlock("SOURCE TRACE", `${mission.source}  •  ${mission.threadStats}`, "violet") : ""}
          ${evidenceBlock("CASE BRIEF", mission.scenario, "cyan")}
          ${evidenceBlock("ACTUAL THREAD EXCERPT", mission.conversation, "text", "conversation")}
          ${evidenceBlock("PRIOR NOTES", mission.notes, "amber")}
          ${evidenceBlock("ATTACHMENT CHECK", mission.attachment, "mint")}
        </article>
        <aside class="panel decision-panel">
          <p class="eyebrow amber">DECISION CONSOLE</p>
          <h2>${escapeHtml(mission.prompt)}</h2>
          <p class="decision-copy">Draft the next agent reply that protects the case from a Red Line failure. Press 1, 2, or 3 as a keyboard shortcut.</p>
          <div class="option-list">${mission.options.map((option, index) => optionButton(option, index, mission)).join("")}</div>
          ${answered ? feedbackPanel(mission, correct) : ""}
        </aside>
      </div>
    </div>`;
  if (answered) stopCheckpointTimer();
  else beginCheckpointTimer();
}

function evidenceBlock(title, copy, accent, extraClass = "") {
  if (extraClass === "conversation") {
    const transcript = String(copy).split(/\n+/).filter(Boolean).map((line) => {
      const match = line.match(/^(Customer|Agent handoff|Previous agent|Agent):\s*(.*)$/);
      if (!match) return `<div class="thread-line"><p>${escapeHtml(line)}</p></div>`;
      const speaker = match[1];
      const speakerClass = speaker.toLowerCase().replaceAll(" ", "-");
      return `<div class="thread-line ${speakerClass}"><span class="thread-speaker">${escapeHtml(speaker)}</span><p>${escapeHtml(match[2])}</p></div>`;
    }).join("");
    return `<section class="evidence-block ${extraClass}" style="--block-accent:var(--${accent})"><div class="thread-heading"><h3>${title}</h3><span>REDACTED EXCERPT</span></div><div class="thread-transcript">${transcript}</div></section>`;
  }
  return `<section class="evidence-block ${extraClass}" style="--block-accent:var(--${accent})"><h3>${title}</h3><p>${escapeHtml(copy)}</p></section>`;
}

function optionButton(option, index, mission) {
  let state = "";
  if (answered && index === mission.correct) state = " correct";
  if (answered && index === selectedOption && index !== mission.correct) state = " wrong";
  return `<button type="button" class="option-button${state}" data-action="answer:${index}" ${answered ? "disabled" : ""}><span class="option-key">${index + 1}</span><span class="option-text"><small>SAMPLE AGENT RESPONSE ${index + 1}</small>${escapeHtml(option)}</span></button>`;
}

function feedbackPanel(mission, correct) {
  const points = correct ? mission.points : -15;
  const finalLabel = isDailyRun ? "Finish daily debrief →" : "View results →";
  const nextLabel = isDailyRun ? `Next checkpoint ${String(currentMissionIndex + 2).padStart(2, "0")} →` : "Complete mission →";
  const timeoutCopy = checkpointTimedOut ? `The ${CHECKPOINT_TIME_LIMIT_SECONDS}-second window expired before a response was selected. AHT recorded: ${formatSeconds(elapsedCheckpointSeconds())}. Treat the checkpoint as a Red Line risk and use the remaining feedback to improve the next send.` : "";
  return `<div class="feedback ${correct ? "" : "risk"}" aria-live="polite"><strong>${checkpointTimedOut ? `✕ TIMEOUT · RED LINE RISK · ${points} SP` : (correct ? `✓ CORRECT · +${points} SP` : `✕ RED LINE RISK · ${points} SP`)}</strong>${timeoutCopy ? `<p>${timeoutCopy}</p>` : ""}<p>${escapeHtml(mission.feedback)}</p>${button(currentMissionIndex === activeMissions.length - 1 ? finalLabel : nextLabel, "continue", "button button-mint button-small")}</div>`;
}

function renderResults() {
  const result = lastResult;
  const accent = result.correct ? "mint" : "coral";
  const headline = result.correct ? "SHIELD HOLDING" : "RED LINE RISK CAUGHT";
  const label = result.daily ? "DAILY CASE DEBRIEF · 05 / 05 COMPLETE" : "MISSION DEBRIEF";
  const summary = result.daily ? "Five connected checkpoints completed. Your accuracy signal includes each decision in the case file." : "One focused case completed. Your answer has been added to the private browser practice signal.";
  app.innerHTML = `<div class="results-page"><article class="panel result-card ${accent}" style="--result-accent:var(--${accent})"><p class="eyebrow ${accent}">${label}</p><h1>${headline}</h1><div class="result-score">${result.points > 0 ? "+" : ""}${result.points} SP</div><p class="result-summary"><strong>${escapeHtml(result.title)}</strong><br />${summary}<br />Codes in focus: ${escapeHtml(result.codes)}</p><div class="result-stats"><div class="result-stat"><span>ACCURACY</span><strong>${accuracy()}%</strong></div><div class="result-stat"><span>LEVEL</span><strong>${level()}</strong></div><div class="result-stat"><span>STREAK</span><strong>${data.streak}</strong></div><div class="result-stat"><span>AHT</span><strong>${formatSeconds(averageAhtSeconds())}</strong></div><div class="result-stat"><span>TIMEOUTS</span><strong>${data.timeoutCount}</strong></div></div>${newlyUnlocked.length ? `<div class="badge-unlocked">◆ BADGE UNLOCKED · ${newlyUnlocked.map(escapeHtml).join(" · ")}</div>` : ""}<div class="result-actions">${button("Run daily case again", "daily", "button button-primary")} ${button("Dashboard", "dashboard", "button button-ghost")}</div></article>${result.daily ? personalResultsCard() : ""}</div>`;
}

function startMission(index) {
  stopCheckpointTimer();
  activeMissions = prepareMissions(MISSIONS, `mission-${index}`);
  isDailyRun = false;
  currentMissionIndex = index;
  answered = false;
  selectedOption = null;
  newlyUnlocked = [];
  checkpointTimedOut = false;
  screen = "mission";
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function startDailyRun() {
  stopCheckpointTimer();
  activeMissions = prepareMissions(shuffledDailySequence(), "daily");
  isDailyRun = true;
  currentMissionIndex = 0;
  answered = false;
  selectedOption = null;
  newlyUnlocked = [];
  dailyRunPoints = 0;
  dailyRunHadRisk = false;
  checkpointTimedOut = false;
  screen = "mission";
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function answer(index, timedOutAnswer = false) {
  if (answered) return;
  const mission = activeMissions[currentMissionIndex];
  stopCheckpointTimer();
  checkpointTimedOut = timedOutAnswer;
  answered = true;
  selectedOption = index;
  const correct = index === mission.correct;
  const previousBadges = [...data.badges];
  const earned = correct ? mission.points : -15;
  recordCheckpointTime();
  data.points = Math.max(0, Number(data.points) + earned);
  if (isDailyRun) {
    dailyRunPoints += earned;
    if (!correct) dailyRunHadRisk = true;
  }
  data.attempts += 1;
  if (!isDailyRun || currentMissionIndex === activeMissions.length - 1) data.missions += 1;
  if (correct) data.correct += 1;
  if ((!isDailyRun || currentMissionIndex === activeMissions.length - 1) && data.lastDay !== today()) {
    data.streak += 1;
    data.lastDay = today();
  }
  for (const code of mission.codes) {
    data.codeStats[code].total += 1;
    if (correct) data.codeStats[code].correct += 1;
  }
  recordAnswerForSync(mission, correct, data.ahtSeconds[data.ahtSeconds.length - 1] || 0);
  refreshBadges();
  newlyUnlocked = data.badges.filter((badge) => !previousBadges.includes(badge));
  saveProgress();
  render();
  window.setTimeout(() => document.querySelector("[data-action='continue']")?.focus(), 0);
}

function refreshBadges() {
  const badges = [...data.badges];
  if (data.missions >= 1 && !badges.includes("First Shield")) badges.push("First Shield");
  if (data.missions >= 3 && !badges.includes("Three Mission Run")) badges.push("Three Mission Run");
  for (const code of RED_LINE_CODES) {
    const stats = data.codeStats[code];
    const badge = `Code ${code} Clean`;
    if (stats.total >= 2 && codeAccuracy(code) >= 100 && !badges.includes(badge)) badges.push(badge);
  }
  data.badges = badges;
}

function resetProgress() {
  if (!window.confirm("Reset all Red Line Arena progress stored in this browser?")) return;
  data = defaultProgress();
  localStorage.removeItem(ANSWER_QUEUE_KEY);
  saveProgress();
  screen = "dashboard";
  render();
}

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const [action, value] = target.dataset.action.split(":");
  if (action === "dashboard") { stopCheckpointTimer(); screen = "dashboard"; render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
  if (action === "daily") startDailyRun();
  if (action === "mode") startMission(MISSIONS.findIndex((mission) => mission.modeKey === value));
  if (action === "mission") startMission(Number(value));
  if (action === "answer") answer(Number(value));
  if (action === "continue") {
    const mission = activeMissions[currentMissionIndex];
    const correct = selectedOption === mission.correct;
    if (currentMissionIndex < activeMissions.length - 1) {
      currentMissionIndex += 1;
      answered = false;
      selectedOption = null;
      checkpointStartedAt = 0;
      checkpointTimedOut = false;
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      stopCheckpointTimer();
      lastResult = { correct: isDailyRun ? !dailyRunHadRisk : correct, points: isDailyRun ? dailyRunPoints : (correct ? mission.points : -15), codes: isDailyRun ? "01 · 02 · 03 · 04 · 05" : mission.codes.join(", "), title: isDailyRun ? "Five-checkpoint daily case file" : mission.title, daily: isDailyRun };
      screen = "results";
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }
  if (action === "reset") resetProgress();
});

document.addEventListener("keydown", (event) => {
  if (screen !== "mission" || answered) return;
  if (["1", "2", "3"].includes(event.key)) {
    event.preventDefault();
    answer(Number(event.key) - 1);
  }
  if (event.key === "Escape") {
    event.preventDefault();
    screen = "dashboard";
    render();
  }
});

window.addEventListener("online", flushAnswerQueue);
window.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") flushAnswerQueue();
});

participantId();
render();
