const CODE_LABELS = {
  "01": "Did not read context",
  "02": "Asked for provided info",
  "03": "Missed questions",
  "04": "Incorrect or irrelevant answer",
  "05": "Unnecessary requests",
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function authorized(request, env) {
  const expected = String(env.FACILITATOR_REPORT_TOKEN || "");
  const supplied = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") || new URL(request.url).searchParams.get("token") || "";
  return expected.length >= 16 && supplied === expected;
}

export async function onRequestGet({ request, env }) {
  if (!authorized(request, env)) return json({ error: "facilitator authorization required" }, 401);
  const rows = await env.DB.prepare(`
    SELECT participant_code_hash, session_date, checkpoint_number, codes_json,
           is_correct, response_time_seconds, timed_out, completed_at
    FROM answer_events
    ORDER BY participant_code_hash, completed_at
  `).all();
  const participants = new Map();
  for (const row of rows.results || []) {
    const entry = participants.get(row.participant_code_hash) || {
      participantId: row.participant_code_hash.slice(0, 10),
      dates: new Set(), answers: 0, correct: 0, timeouts: 0, seconds: 0,
      codes: Object.fromEntries(Object.keys(CODE_LABELS).map((code) => [code, { total: 0, correct: 0 }])),
    };
    entry.answers += 1;
    entry.correct += row.is_correct ? 1 : 0;
    entry.timeouts += row.timed_out ? 1 : 0;
    entry.seconds += Number(row.response_time_seconds) || 0;
    entry.dates.add(row.session_date);
    for (const code of JSON.parse(row.codes_json || "[]")) {
      if (!entry.codes[code]) continue;
      entry.codes[code].total += 1;
      entry.codes[code].correct += row.is_correct ? 1 : 0;
    }
    participants.set(row.participant_code_hash, entry);
  }
  const participantRows = [...participants.values()].map((entry) => {
    const ranked = Object.keys(CODE_LABELS).filter((code) => entry.codes[code].total).sort((left, right) => {
      const leftRate = entry.codes[left].correct / entry.codes[left].total;
      const rightRate = entry.codes[right].correct / entry.codes[right].total;
      return leftRate - rightRate || entry.codes[right].total - entry.codes[left].total;
    });
    const focusCode = ranked[0] || null;
    return {
      participantId: entry.participantId,
      fiveDayStreak: entry.dates.size >= 5,
      activeDays: entry.dates.size,
      answers: entry.answers,
      accuracyPercent: entry.answers ? Math.round((entry.correct / entry.answers) * 100) : 0,
      focusCode,
      focusArea: focusCode ? CODE_LABELS[focusCode] : null,
      averageHandlingSeconds: entry.answers ? Math.round(entry.seconds / entry.answers) : 0,
      timeouts: entry.timeouts,
    };
  });
  const codeTotals = Object.fromEntries(Object.keys(CODE_LABELS).map((code) => [code, { total: 0, correct: 0 }]));
  for (const entry of participants.values()) for (const code of Object.keys(CODE_LABELS)) {
    codeTotals[code].total += entry.codes[code].total;
    codeTotals[code].correct += entry.codes[code].correct;
  }
  const groupFocusCode = Object.keys(CODE_LABELS).filter((code) => codeTotals[code].total).sort((left, right) => (codeTotals[left].correct / codeTotals[left].total) - (codeTotals[right].correct / codeTotals[right].total))[0] || null;
  return json({ generatedAt: new Date().toISOString(), participantCount: participantRows.length, groupFocusCode, groupFocusArea: groupFocusCode ? CODE_LABELS[groupFocusCode] : null, participants: participantRows, codeTotals });
}
