<script setup lang="ts" vapor>
import { computed, onMounted, onUnmounted, ref, shallowRef, useTemplateRef } from "vue";
import { steps, type Status } from "../vein/race.ts";
import type { mount } from "../vein/scene.ts";
import heartImage from "../vein/heart.svg";
import serverImage from "../vein/server.svg";
import "../vein/vein.css";

const stage = useTemplateRef<HTMLElement>("stage");
const canvas = useTemplateRef<HTMLCanvasElement>("canvas");
const heart = useTemplateRef<HTMLElement>("heart");
const server = useTemplateRef<HTMLElement>("server");
const cells = useTemplateRef<HTMLElement>("cells");
const player = shallowRef<Awaited<ReturnType<typeof mount>>>();
const lanes = ref<Status[]>([]);
const lifetime = new AbortController();

onMounted(() => {
  requestAnimationFrame(async () => {
    try {
      const { mount } = await import("../vein/scene.ts");
      if (lifetime.signal.aborted) return;
      player.value = await mount({
        stage: stage.value!, canvas: canvas.value!, heart: heart.value!, server: server.value!, cells: cells.value!,
        report: (status) => (lanes.value = status),
      }, lifetime.signal);
    } catch {
      lifetime.abort();
    }
  });
});
onUnmounted(() => lifetime.abort());

const finished = computed(() => lanes.value.length > 0 && lanes.value.every((lane) => lane.answered === steps.length));
const state = (lane: Status | undefined, i: number) => (!lane || i >= lane.asked ? "unasked" : i < lane.answered ? "answered" : "asked");
const trips = ({ trips }: Status) => `${trips} trip${trips === 1 ? "" : "s"}`;
const outcome = (lane: Status | undefined) => {
  if (!lane) return "";
  if (lane.answered < steps.length) return `trip ${lane.trips + 1}`;
  return `photo after ${trips(lane)}`;
};
const veins = [
  { name: "The usual way", how: "ask, wait, ask again" },
  { name: "Cap'n Proto's shortcut", how: "ask for it all at once" },
];
</script>

<template>
  <figure class="vein">
    <figcaption aria-live="polite">
      <template v-if="finished">Same photo, a third of the travelling. Press the heart to ask again, or drag the server further away.</template>
      <template v-else>Your app wants one photo from a server. Every trip there and back takes time.</template>
    </figcaption>
    <div class="stage" ref="stage">
      <svg class="drawing" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <path id="paths" d="M140 170C302 155 331 29 497 101S665 122 828 159M140 230C312 249 416 358 549 295S703 288 828 241" />
        </defs>
        <g fill="none">
          <use href="#paths" stroke="#a51a2f" stroke-width="43"/>
          <use href="#paths" stroke="#ed4958" stroke-width="35" transform="translate(0 -2)"/>
          <use href="#paths" stroke="#350612" stroke-width="30"/>
        </g>
      </svg>
      <canvas ref="canvas" aria-hidden="true" />
      <button type="button" class="pump print" ref="heart" aria-label="Press the heart to pump" :disabled="!player" @click="player?.press()">
        <img :src="heartImage" alt="" draggable="false">
      </button>
      <span class="who">your app</span>
      <div ref="cells" class="cells"></div>
      <div class="server print" ref="server" :role="player ? 'slider' : undefined" aria-label="Server distance" aria-valuemin="0" aria-valuemax="100" aria-valuenow="82" :tabindex="player ? 0 : -1">
        <img :src="serverImage" alt="" draggable="false">
      </div>
      <div v-for="(vein, i) in veins" :key="vein.name" class="caption" :class="{ bottom: i === 1 }">
        <strong>{{ vein.name }}</strong>
        <span>{{ vein.how }}</span>
        <ol>
          <li v-for="(name, n) in steps" :key="name" :data-state="state(lanes[i], n)">{{ name }}</li>
        </ol>
        <output aria-live="off">{{ outcome(lanes[i]) }}</output>
      </div>
    </div>
  </figure>
</template>
