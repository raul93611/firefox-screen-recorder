// The only remembered setting: which audio to record. Lives in storage.local
// so it survives closing the window and restarting Firefox.

export const AUDIO_MIC = "mic";
export const AUDIO_BOTH = "mic+system";
const MODES = [AUDIO_MIC, AUDIO_BOTH];
const KEY = "audioMode";

export async function loadAudioMode(local) {
  try {
    const { [KEY]: mode } = await local.get(KEY);
    return MODES.includes(mode) ? mode : AUDIO_MIC;
  } catch {
    return AUDIO_MIC;
  }
}

export async function saveAudioMode(local, mode) {
  if (!MODES.includes(mode)) throw new Error(`Unknown audio mode: ${mode}`);
  await local.set({ [KEY]: mode });
}
