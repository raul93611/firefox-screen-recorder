const pad = (n) => String(n).padStart(2, "0");

/** Elapsed time as mm:ss, or h:mm:ss from one hour on. */
export function formatElapsed(ms) {
  const total = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** screen-recording-YYYY-MM-DD_HH-MM-SS.webm, in local time. Sorts chronologically. */
export function buildFilename(date) {
  const d = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const t = `${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
  return `screen-recording-${d}_${t}.webm`;
}
