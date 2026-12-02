// Phases in which a recording is being set up, running, or being saved:
// Start and the audio toggle are locked during these.
const BUSY = new Set(["starting", "recording", "saving"]);
export const isBusy = (phase) => BUSY.has(phase);
