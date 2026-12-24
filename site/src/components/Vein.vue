<script setup lang="ts" vapor>
import { computed, onMounted, onUnmounted, ref, shallowRef, useTemplateRef } from "vue";
import { steps, type Status } from "../vein/race.ts";
import type { mount } from "../vein/scene.ts";
import heartImage from "../vein/heart.svg";
import serverImage from "../vein/server.svg";
import "../vein/vein.css";

declare const __VEIN_RESULTS__: Status[];
const results = __VEIN_RESULTS__;
const names = ["Wait for each answer", "Ask for all three at once"];
const track = useTemplateRef<HTMLElement>("track");
const canvas = useTemplateRef<HTMLCanvasElement>("canvas");
const heart = useTemplateRef<HTMLElement>("heart");
const server = useTemplateRef<HTMLElement>("server");
const cells = useTemplateRef<HTMLElement>("cells");
const player = shallowRef<Awaited<ReturnType<typeof mount>>>();
const lanes = shallowRef<Status[]>(results);
const lifetime = new AbortController();
const still = ref(false);

onMounted(async () => {
  try {
    const { mount } = await import("../vein/scene.ts");
    if (lifetime.signal.aborted) return;
    player.value = await mount({
      stage: track.value!, canvas: canvas.value!, heart: heart.value!, server: server.value!, cells: cells.value!,
      report: status => (lanes.value = status ?? results),
    }, lifetime.signal);
  } catch {
    lifetime.abort();
  }
  still.value = !player.value;
});
onUnmounted(() => lifetime.abort());

const count = (n: number) => `${n} trip${n === 1 ? "" : "s"}`;
const announcement = computed(() => {
  const [wait, ask] = lanes.value;
  if (lanes.value === results || !wait?.done || !ask?.done) return "";
  return `Waiting for each answer took ${count(wait.trips)}. Asking for all three at once took ${count(ask.trips)}.`;
});
</script>

<template>
  <figure class="vein">
    <figcaption>
      <span v-for="(step, i) in steps" :key="step"><b>{{ i + 1 }}</b> {{ step }}</span>
    </figcaption>
    <div class="stage">
      <div class="track" ref="track" :data-still="still ? '' : undefined">
        <svg class="drawing" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <path id="paths" d="M0 138C170 138 330 88 500 88S830 138 1000 138M0 262C170 262 330 312 500 312S830 262 1000 262"/>
          </defs>
          <g fill="none">
            <use href="#paths" stroke="#ae1630"/>
            <use href="#paths" stroke="#ff9f98"/>
            <use href="#paths" stroke="#67091c"/>
            <use href="#paths" stroke="#300610"/>
          </g>
        </svg>
        <canvas ref="canvas" aria-hidden="true" />
        <div ref="cells" class="cells" aria-hidden="true"></div>
        <button type="button" class="pump" ref="heart" aria-label="Send the requests from your app" :disabled="!player" @click="player?.press()">
          <span class="print"><img :src="heartImage" alt="" draggable="false"></span>
          <span class="endpoint">your app<em>press to send</em></span>
        </button>
        <div ref="server" class="server" :role="player ? 'slider' : undefined" aria-label="Distance to the server" aria-valuemin="0" aria-valuemax="100" aria-valuenow="82" :tabindex="player ? 0 : -1">
          <span class="print"><img :src="serverImage" alt="" draggable="false"></span>
          <span class="endpoint">server<em>drag to move</em></span>
        </div>
      </div>
      <div v-for="(name, i) in names" :key="name" class="caption" :class="{ bottom: i === 1 }">
        <strong>{{ name }}</strong>
        <span class="status">
          <svg v-if="lanes[i]?.done" class="photo" viewBox="0 0 40 40" aria-hidden="true">
            <path fill="#fff1dc" d="M1 1h38v38H1z"/>
            <path fill="#e8324c" d="M4 4h32v27H4z"/>
            <circle cx="25" cy="12" r="5" fill="#fff1dc"/>
            <path fill="#210812" d="M4 29l10-15 10 12 6-7 6 8v4H4z"/>
            <path fill="#fff1dc" d="m10 20 4-6 5 6-4-2-1 2-1-2z"/>
          </svg>
          <svg v-else-if="lanes[i]" class="wait" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4">
            <circle cx="16" cy="16" r="13"/><path d="M16 16h8"/><path d="M16 17V6"/>
          </svg>
          <output aria-live="off">
            <template v-if="lanes[i]?.done"><span>photo in</span> {{ count(lanes[i]!.trips) }}</template>
            <template v-else-if="lanes[i]"><span>trip {{ lanes[i]!.trips + 1 }}</span> of {{ results[i]!.trips }}</template>
          </output>
        </span>
      </div>
      <span class="announcement" aria-live="polite">{{ announcement }}</span>
    </div>
  </figure>
</template>
