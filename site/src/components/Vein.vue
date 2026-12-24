<script setup lang="ts" vapor>
import { onMounted, onUnmounted, ref, shallowRef, useTemplateRef } from "vue";
import type { Cell } from "../vein/race.ts";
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
const labels = ref<string[]>([]);
const selected = shallowRef<Cell>();
const lifetime = new AbortController();

onMounted(() => {
  requestAnimationFrame(async () => {
    try {
      const { mount } = await import("../vein/scene.ts");
      if (lifetime.signal.aborted) return;
      player.value = await mount({
        stage: stage.value!, canvas: canvas.value!, heart: heart.value!, server: server.value!, cells: cells.value!,
        report: result => labels.value = result,
        inspect: cell => selected.value = cell,
      }, lifetime.signal);
    } catch {
      lifetime.abort();
    }
  });
});
onUnmounted(() => lifetime.abort());

function release() {
  selected.value = undefined;
  player.value?.release();
}
</script>

<template>
  <figure class="vein">
    <figcaption v-if="player">Press the heart, drag the server, pluck a vein or catch a cell.</figcaption>
    <figcaption v-else>Three requests take three round trips in sequence and one when pipelined.</figcaption>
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
      <div ref="cells" class="cells"></div>
      <div class="server print" ref="server" :role="player ? 'slider' : undefined" aria-label="Server distance" aria-valuemin="0" aria-valuemax="100" aria-valuenow="82" :tabindex="player ? 0 : -1">
        <img :src="serverImage" alt="" draggable="false">
      </div>
      <div v-for="(name, i) in ['Sequential', 'Pipelined']" :key="name" class="caption" :class="{ bottom: i === 1 }">
        <button type="button" :aria-label="'Pluck ' + name.toLowerCase() + ' vessel'" :disabled="!player" @click="player?.pluck(i)">{{ name }}</button>
        <output aria-live="polite">{{ labels[i] }}</output>
      </div>
    </div>
    <Inspector v-if="selected" :cell="selected" @release="release" />
  </figure>
</template>
