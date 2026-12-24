<script setup lang="ts" vapor>
import { onUnmounted, shallowRef } from "vue";

const audio = shallowRef<AudioContext>();

function tone(frequency: number, delay = 0) {
  const context = audio.value;
  if (!context) return;
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(0.035, start + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.15);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + 0.16);
}

function click(event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest("a, button:not(.sound), summary")) tone(440);
}

function mute() {
  document.removeEventListener("click", click);
  document.removeEventListener("visibilitychange", mute);
  window.removeEventListener("pagehide", mute);
  void audio.value?.close();
  audio.value = undefined;
}

function toggle() {
  if (audio.value) return mute();
  audio.value = new AudioContext();
  tone(440);
  tone(660, 0.065);
  document.addEventListener("click", click);
  document.addEventListener("visibilitychange", mute);
  window.addEventListener("pagehide", mute);
}

onUnmounted(mute);
</script>

<template>
  <button class="sound" type="button" aria-label="Sound" :aria-pressed="!!audio" :title="audio ? 'Mute sound' : 'Enable sound'" @click="toggle">
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
      <path d="M3 9h4l5-4v14l-5-4H3Z" />
      <path v-if="audio" d="M15 8q4 4 0 8m3-11q7 7 0 14" />
      <path v-else d="m16 9 6 6m0-6-6 6" />
    </svg>
  </button>
</template>
