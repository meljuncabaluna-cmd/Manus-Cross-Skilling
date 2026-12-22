-- Red Line Arena answer events. Store only hashed participant codes and QA metrics.
CREATE TABLE IF NOT EXISTS answer_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  participant_code_hash TEXT NOT NULL,
  session_date TEXT NOT NULL,
  streak_day INTEGER,
  checkpoint_number INTEGER,
  mission_title TEXT NOT NULL,
  codes_json TEXT NOT NULL,
  selected_answer_index INTEGER NOT NULL,
  correct_answer_index INTEGER NOT NULL,
  is_correct INTEGER NOT NULL CHECK (is_correct IN (0, 1)),
  response_time_seconds INTEGER NOT NULL CHECK (response_time_seconds >= 0 AND response_time_seconds <= 90),
  timed_out INTEGER NOT NULL DEFAULT 0 CHECK (timed_out IN (0, 1)),
  completed_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (participant_code_hash, completed_at, mission_title, checkpoint_number)
);

CREATE INDEX IF NOT EXISTS idx_answer_events_participant
  ON answer_events (participant_code_hash, session_date);

CREATE INDEX IF NOT EXISTS idx_answer_events_completed
  ON answer_events (completed_at);
