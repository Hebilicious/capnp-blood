import { shallowRef } from "vue";

const audio = shallowRef<AudioContext>();
const reduced = typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : undefined;
export const sound = {
  get enabled() { return !!audio.value; },
  toggle() {
    if (audio.value) return mute();
    if (!window.AudioContext || reduced?.matches) return;
    audio.value = new AudioContext();
    tone(440, 660, .12);
    document.addEventListener("visibilitychange", mute);
    reduced?.addEventListener("change", mute);
  },
  pump() {
    tone(116, 39, .26, .085);
    tone(97, 45, .2, .07, .23);
  },
  tick() { tone(850, 280, .065); },
  clot() { tone(176, 28, .38, .07); },
  pluck(tension: number) {
    const hz = 120 + tension * 160;
    tone(hz * 1.08, hz, .59);
    tone(hz * 2, hz * 2, .24, .012);
  },
};

export function mute() {
  document.removeEventListener("visibilitychange", mute);
  reduced?.removeEventListener("change", mute);
  void audio.value?.close();
  audio.value = undefined;
}

function tone(from: number, to: number, duration: number, volume = .028, delay = 0) {
  const context = audio.value;
  if (!context) return;
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + .006);
  gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}
