// Turns controller state into what the control window shows (viewModel),
// then writes that onto the page's elements (applyView). Both are pure enough
// to unit-test without a DOM.
import { AUDIO_BOTH } from "./settings.js";

export function viewModel(state) {
  const both = state.audioMode === AUDIO_BOTH;
  return {
    phase: state.phase,
    titleText: "Ready",
    timerText: "",
    detailText: "",
    showFolder: false,
    showRetry: false,
    primaryMode: "start",
    primaryLabel: "Start",
    primaryDisabled: false,
    audioDisabled: false,
    micPressed: !both,
    bothPressed: both,
  };
}

export function applyView(vm, els) {
  els.root.dataset.phase = vm.phase;
  els.titleText.textContent = vm.titleText;
  els.timer.textContent = vm.timerText;
  els.timer.hidden = !vm.timerText;
  els.detail.textContent = vm.detailText;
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
