/**
 * The one audio context of a page (chantier audio v2, A1-A2): the game's sound player, the
 * mini-games' beeps and the Lab's tries all play through it, instead of one context each (a
 * context holds an audio thread and its own output buffers). Made on the first sound, after a
 * user gesture (browsers refuse audio before one); closed when the last user lets it go.
 */
let shared: AudioContext | undefined;
let users = 0;
/** The browser refused a context once: stay silent rather than retry on every sound. */
let refused = false;

/** Contexts made since the page opened (diagnostics and tests: one is the goal). */
export let audioContextsMade = 0;

/** The shared context, made if needed; undefined in a browser without audio. Count it with `holdAudioContext`. */
export function audioContext(): AudioContext | undefined {
  const Context = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
  // Another class than the one that made it (a test stubbing the browser): a new one.
  if (shared && shared.state !== 'closed' && Context && shared instanceof Context) return shared;
  if (refused || !Context) return undefined;
  try {
    shared = new Context();
    audioContextsMade++;
  } catch {
    refused = true;
    shared = undefined;
  }
  return shared;
}

/** One more user of the shared context; the function returned lets it go (once). */
export function holdAudioContext(): () => void {
  users++;
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    users--;
    if (users > 0 || !shared) return;
    const context = shared;
    shared = undefined;
    void context.close().catch(() => undefined);
  };
}

/** Resumes the context after a gesture when the browser suspended it. */
export function wake(context: AudioContext) {
  if (context.state === 'suspended') void context.resume().catch(() => undefined);
}

/** Tests: forget the shared context and the refusal. */
export function resetAudioContext() {
  shared = undefined;
  users = 0;
  refused = false;
}
