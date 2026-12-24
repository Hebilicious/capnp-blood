<script setup lang="ts" vapor>
import { computed, onMounted, onUnmounted, ref, shallowRef, useTemplateRef } from "vue";
import { questions, type Cell, type Status } from "../vein/race.ts";
import type { mount } from "../vein/scene.ts";
import heartImage from "../vein/heart.svg";
import serverImage from "../vein/server.svg";
import Inspector from "./Inspector.vue";
import "../vein/vein.css";

const stage = useTemplateRef<HTMLElement>("stage");
const canvas = useTemplateRef<HTMLCanvasElement>("canvas");
const heart = useTemplateRef<HTMLElement>("heart");
const server = useTemplateRef<HTMLElement>("server");
const cells = useTemplateRef<HTMLElement>("cells");
const player = shallowRef<Awaited<ReturnType<typeof mount>>>();
const lanes = ref<Status[]>([]);
const races = ref(0);
const selected = shallowRef<Cell>();
const lifetime = new AbortController();

onMounted(() => {
  requestAnimationFrame(async () => {
    try {
      const { mount } = await import("../vein/scene.ts");
      if (lifetime.signal.aborted) return;
      player.value = await mount({
        stage: stage.value!, canvas: canvas.value!, heart: heart.value!, server: server.value!, cells: cells.value!,
        report(status) {
          const wasDone = lanes.value.length > 0 && lanes.value.every(finished);
          lanes.value = status;
          if (!wasDone && status.every(finished)) races.value++;
        },
        inspect: cell => selected.value = cell,
      }, lifetime.signal);
    } catch {
      lifetime.abort();
    }
  });
});
onUnmounted(() => lifetime.abort());

const finished = (lane: Status) => lane.answered === questions.length;
const guide = computed(() => {
  const [top, bottom] = lanes.value;
  if (!top || !bottom) return "The heart is your program. It needs three answers from a server. Press it.";
  const reason = top.reason ?? bottom.reason;
  if (reason?.startsWith("the server")) return "The server read your change and said no. Press the heart to start again.";
  if (reason !== undefined) return "That message no longer makes sense, so the connection closed safely. Press the heart to start again.";
  if (finished(top) && finished(bottom)) {
    return races.value % 2
      ? "Same three questions: three trips or one. Drag the server further away and press the heart."
      : "Press the heart, then catch a cell and change what it says.";
  }
  if (finished(bottom)) return "One vein has all its answers. The other is still waiting.";
  return "One vein waits for each answer before it asks again. The other asks everything at once.";
});
const step = (lane: Status | undefined, i: number) => (!lane || i >= lane.asked ? "unasked" : i < lane.answered ? "answered" : "asked");
const outcome = (lane: Status | undefined) => lane?.reason ?? (lane?.trips ? `${lane.trips} trip${lane.trips === 1 ? "" : "s"}` : "");

function release() {
  selected.value = undefined;
  player.value?.release();
}
</script>

<template>
  <figure class="vein">
    <figcaption aria-live="polite">{{ guide }}</figcaption>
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
      <span class="who">your program</span>
      <div ref="cells" class="cells"></div>
      <div class="server print" ref="server" :role="player ? 'slider' : undefined" aria-label="Server distance" aria-valuemin="0" aria-valuemax="100" aria-valuenow="82" :tabindex="player ? 0 : -1">
        <img :src="serverImage" alt="" draggable="false">
      </div>
      <div v-for="(name, i) in ['One at a time', 'All at once']" :key="name" class="caption" :class="{ bottom: i === 1 }">
        <button type="button" :aria-label="name + '. Pluck this vein'" :disabled="!player" @click="player?.pluck(i)">{{ name }}</button>
        <ol>
          <li v-for="(question, n) in questions" :key="question" :data-state="step(lanes[i], n)">{{ question }}</li>
        </ol>
        <output aria-live="off">{{ outcome(lanes[i]) }}</output>
      </div>
    </div>
    <Inspector v-if="selected" :cell="selected" @release="release" />
  </figure>
</template>
