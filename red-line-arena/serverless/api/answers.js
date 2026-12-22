const CODE_PATTERN = /^[A-Z0-9][A-Z0-9-]{3,31}$/;
const RED_LINE_CODES = new Set(["01", "02", "03", "04", "05"]);

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function sha256(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function validPayload(payload) {
  const code = String(payload.participantId || payload.participantCode || "").trim().toUpperCase();
  const codes = Array.isArray(payload.codes) ? payload.codes.filter((codeValue) => RED_LINE_CODES.has(String(codeValue))) : [];
  const selected = Number(payload.selectedAnswerIndex);
  const correct = Number(payload.correctAnswerIndex);
  const seconds = Number(payload.responseTimeSeconds);
  return {
    code,
    codes,
    selected,
    correct,
    seconds,
    valid: CODE_PATTERN.test(code)
      && codes.length > 0 && codes.length <= 5
      && Number.isInteger(selected) && selected >= -1 && selected <= 2
      && Number.isInteger(correct) && correct >= 0 && correct <= 2
      && Number.isInteger(seconds) && seconds >= 0 && seconds <= 90
      && typeof payload.missionTitle === "string" && payload.missionTitle.length > 0 && payload.missionTitle.length <= 160
      && typeof payload.completedAt === "string" && !Number.isNaN(Date.parse(payload.completedAt)),
  };
}

export async function onRequestPost({ request, env }) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return json({ error: "application/json required" }, 415);
  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "invalid JSON" }, 400);
  }
  const parsed = validPayload(payload);
  if (!parsed.valid) return json({ error: "invalid answer payload" }, 422);
  const participantCodeHash = await sha256(parsed.code);
  const statement = env.DB.prepare(`
    INSERT OR IGNORE INTO answer_events
      (participant_code_hash, session_date, streak_day, checkpoint_number, mission_title, codes_json,
       selected_answer_index, correct_answer_index, is_correct, response_time_seconds, timed_out,
       completed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    participantCodeHash,
    String(payload.sessionDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
    Number.isInteger(payload.streakDay) ? payload.streakDay : null,
    Number.isInteger(payload.checkpointNumber) ? payload.checkpointNumber : null,
    payload.missionTitle,
    JSON.stringify(parsed.codes),
    parsed.selected,
    parsed.correct,
    parsed.selected === parsed.correct ? 1 : 0,
    parsed.seconds,
    payload.timedOut ? 1 : 0,
    new Date(payload.completedAt).toISOString(),
  );
  await statement.run();
  return json({ ok: true });
}
