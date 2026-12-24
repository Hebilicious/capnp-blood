<script setup lang="ts" vapor>
import { onUnmounted } from "vue";
import { mute, sound } from "../sound.ts";

onUnmounted(mute);
</script>

<template>
  <button class="sound" type="button" aria-label="Sound" :aria-pressed="sound.enabled" :title="sound.enabled ? 'Mute sound' : 'Enable sound'" @click="sound.toggle()">
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
      <path d="M3 9h4l5-4v14l-5-4H3Z" />
      <path v-if="sound.enabled" d="M15 8q4 4 0 8m3-11q7 7 0 14" />
      <path v-else d="m16 9 6 6m0-6-6 6" />
    </svg>
  </button>
</template>
