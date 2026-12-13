// The shop works on Indian time, but servers (Vercel) run on UTC.
// "Today" must therefore be the Indian calendar day, not the server's.
const IST_OFFSET_MS = 330 * 60 * 1000;

export function istDayRange(now: Date = new Date()): { start: Date; end: Date } {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const startMs = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - IST_OFFSET_MS;
  return { start: new Date(startMs), end: new Date(startMs + 24 * 60 * 60 * 1000 - 1) };
}
