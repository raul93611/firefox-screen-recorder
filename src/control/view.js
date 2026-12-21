// Turns controller state into what the control window shows (viewModel),
// then writes that onto the page's elements (applyView). Both are pure enough
// to unit-test without a DOM.
import { AUDIO_BOTH } from "./settings.js";
import { formatElapsed } from "./format.js";
import { isBusy } from "./phases.js";

const AUDIO_NOTES = {
  mic: "mic only",
  both: "mic + system",
  fallback: "mic only — system audio unavailable",
};

export function viewModel(state) {
  const both = state.audioMode === AUDIO_BOTH;
  const vm = {
    phase: state.phase,
    titleText: "Ready",
    timerText: "",
    detailText: "",
    detailEmphasis: false,
    detailTooltip: "",
    showFolder: false,
    showRetry: false,
    primaryMode: "start",
    primaryLabel: "Start",
    primaryDisabled: state.phase === "starting" || state.phase === "saving",
    audioDisabled: isBusy(state.phase),
    micPressed: !both,
    bothPressed: both,
  };

  switch (state.phase) {
    case "starting":
      vm.titleText = "Starting…";
      vm.detailText = "Choose a screen or window to share.";
      break;
    case "recording":
      vm.titleText = "Recording";
      vm.timerText = formatElapsed(state.elapsedMs);
      vm.detailText = AUDIO_NOTES[state.audioNote] ?? "";
      vm.detailEmphasis = state.audioNote === "fallback";
      vm.primaryMode = "stop";
      vm.primaryLabel = "Stop";
      break;
    case "saving":
      vm.titleText = "Saving…";
      break;
    case "saved":
      vm.titleText = "Saved:";
      vm.detailText = state.savedFilename;
      vm.detailTooltip = state.savedFilename; // full name behind the ellipsis
      vm.showFolder = true;
      break;
    case "savefail":
      vm.titleText = state.error.title;
      vm.detailText = `${state.error.detail.replace(/\.$/, "")}. Keep this window open so it isn’t lost.`;
      vm.showRetry = true;
      break;
    case "empty":
      vm.titleText = "Nothing was recorded";
      vm.detailText = "Press Start to try again.";
      break;
    case "error":
      vm.titleText = state.error.title;
      vm.detailText = state.error.detail;
      break;
  }
  return vm;
}

export function applyView(vm, els) {
  els.root.dataset.phase = vm.phase;
  els.root.dataset.emphasis = vm.detailEmphasis;
  els.titleText.textContent = vm.titleText;
  els.timer.textContent = vm.timerText;
  els.timer.hidden = !vm.timerText;
  els.detail.textContent = vm.detailText;
  els.detail.title = vm.detailTooltip;
  els.detail.hidden = !vm.detailText;
  els.folder.hidden = !vm.showFolder;
  els.retry.hidden = !vm.showRetry;
  els.primary.dataset.mode = vm.primaryMode;
  els.primary.disabled = vm.primaryDisabled;
  els.primaryLabel.textContent = vm.primaryLabel;
  for (const [el, pressed] of [[els.mic, vm.micPressed], [els.both, vm.bothPressed]]) {
    el.setAttribute("aria-pressed", pressed);
    el.disabled = vm.audioDisabled;
  }
}
