// Persistent leaderboard backed by localStorage.

const KEY = "final_quiz_leaderboard";
const MAX_ENTRIES = 50;

export function getLeaderboard() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addScore(entry) {
  const board = getLeaderboard();
  const record = {
    name: entry.name || "Anonymous",
    score: entry.score,
    correct: entry.correct,
    total: entry.total,
    accuracy: entry.total ? Math.round((entry.correct / entry.total) * 100) : 0,
    date: new Date().toISOString(),
  };
  board.push(record);
  board.sort((a, b) => b.score - a.score);
  const trimmed = board.slice(0, MAX_ENTRIES);
  try {
    localStorage.setItem(KEY, JSON.stringify(trimmed));
  } catch {
    /* storage full or unavailable — fail silently */
  }
  // Return the rank (1-based) the new record landed at.
  return trimmed.findIndex((r) => r === record) + 1;
}

export function clearLeaderboard() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
