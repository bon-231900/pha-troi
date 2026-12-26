CREATE TABLE IF NOT EXISTS daily_trials (
  day TEXT NOT NULL,
  device TEXT NOT NULL,
  token TEXT,
  started INTEGER NOT NULL,
  name TEXT,
  score INTEGER,
  perfect INTEGER,
  parries INTEGER,
  PRIMARY KEY (day, device)
);
CREATE INDEX IF NOT EXISTS daily_best ON daily_trials(day, score DESC);
