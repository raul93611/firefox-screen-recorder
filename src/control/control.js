// Control window entry point: wires the page to the view.
import { loadAudioMode, saveAudioMode } from "./settings.js";
import { viewModel, applyView } from "./view.js";

const $ = (id) => document.getElementById(id);
const els = {
  root: $("app"),
  titleText: $("title-text"),
  timer: $("timer"),
  detail: $("detail"),
  folder: $("folder"),
  retry: $("retry"),
  mic: $("mic"),
  both: $("both"),
  primary: $("primary"),
  primaryLabel: $("primary-label"),
};

const state = { phase: "ready", audioMode: await loadAudioMode(browser.storage.local) };
const render = () => applyView(viewModel(state), els);

function chooseAudio(mode) {
  state.audioMode = mode;
  render();
  saveAudioMode(browser.storage.local, mode);
}
els.mic.addEventListener("click", () => chooseAudio("mic"));
els.both.addEventListener("click", () => chooseAudio("mic+system"));

render();
