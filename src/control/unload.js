// Firefox shows its own "Leave page?" prompt when beforeunload is cancelled.
// Only while recording: closing the window then loses the recording.
export function guardUnload(event, recording) {
  if (!recording) return;
  event.preventDefault();
  event.returnValue = ""; // older engines need this to show the prompt
}
