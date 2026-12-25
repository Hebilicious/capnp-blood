<script setup lang="ts" vapor>
import { computed, onMounted, onUnmounted, ref, shallowRef, useTemplateRef } from "vue";
import { steps, type Status } from "../vein/lane.ts";
import type { mount } from "../vein/scene.ts";
import heartImage from "../vein/heart.svg";
import syringe from "../vein/syringe.svg?raw";
import serverImage from "../vein/server.svg";
import "../vein/vein.css";

declare const __VEIN_RESULTS__: Status[];
const { pipelined } = defineProps<{ pipelined: boolean }>();
const title = pipelined ? "Ask for all three at once" : "Wait for each answer";
const serverImageURL = pipelined ? serverImage : serverImage + "#single";
const result = __VEIN_RESULTS__[Number(pipelined)]!;
const track = useTemplateRef<HTMLElement>("track");
const canvas = useTemplateRef<HTMLCanvasElement>("canvas");
const pump = useTemplateRef<HTMLElement>("pump");
const server = useTemplateRef<HTMLElement>("server");
const cells = useTemplateRef<HTMLElement>("cells");
const player = shallowRef<Awaited<ReturnType<typeof mount>>>();
const status = shallowRef<Status>(result);
const still = ref(false);
const lifetime = new AbortController();

onMounted(async () => {
  try {
    const { mount } = await import("../vein/scene.ts");
    if (lifetime.signal.aborted) return;
    player.value = await mount({
      stage: track.value!, canvas: canvas.value!, pump: pump.value!, server: server.value!, cells: cells.value!,
      report: state => (status.value = state ?? result),
    }, pipelined, lifetime.signal);
  } catch {
    lifetime.abort();
  }
  still.value = !player.value;
});
onUnmounted(() => lifetime.abort());

const cue = computed(() => {
  const { ready, sent, done, trips } = status.value;
  if (done) return pipelined && trips > 1 ? "don't wait: try again" : "press to go again";
  if (ready) return "press to " + steps[sent];
  return pipelined ? "waiting for the photo" : "waiting for answer " + sent;
});
const score = computed(() => {
  const { trips } = status.value;
  return `photo in ${trips} trip${trips === 1 ? "" : "s"}`;
});
const announcement = computed(() => {
  const { answered, done } = status.value;
  if (status.value === result || !answered) return "";
  return done ? score.value : `Answer ${answered}. ${steps[answered - 1]}.`;
});
</script>

<template>
  <figure class="vein" :data-still="still ? '' : undefined" :class="{ syringe: !pipelined, waiting: !status.ready && !status.done, complete: status.done }">
    <figcaption>
      <strong>{{ title }}</strong>
      <svg class="trace" viewBox="0 0 100 24" aria-hidden="true" preserveAspectRatio="none">
        <path :d="pipelined ? 'M0 13H32L37 10L41 14L45 2L50 22L54 9L58 13H68L72 11L76 13H100' : 'M0 13H43V5H55V13H100'" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke"/>
      </svg>
      <output v-if="status.done" aria-live="off">{{ score }}</output>
      <output v-else-if="status.trips" aria-live="off">trip {{ status.trips }}</output>
    </figcaption>
    <div class="track" ref="track">
      <svg class="drawing" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true">
        <path v-if="!pipelined" d="M0 400C160 500 320 0 480 0H1000" fill="none" stroke="#ddd3c6" vector-effect="non-scaling-stroke"/>
        <path v-else v-for="color in ['#ec2842', '#ffa19c', '#870f26', '#430917']" :key="color"
          d="M0 138C200 138 230 72 500 72S800 138 1000 138M0 262C200 262 230 328 500 328S800 262 1000 262"
          fill="none" :stroke="color" vector-effect="non-scaling-stroke"/>
      </svg>
      <canvas ref="canvas" aria-hidden="true" />
      <div class="directions"><span>{{ pipelined ? 'questions' : 'question' }}</span><span>{{ pipelined ? 'answers' : 'answer' }}</span></div>
      <svg v-if="status.done" class="photo" viewBox="0 0 40 40" aria-hidden="true">
        <path fill="#fff1dc" d="M1 1h38v38H1z"/>
        <path fill="#e8324c" d="M4 4h32v27H4z"/>
        <circle cx="25" cy="12" r="5" fill="#fff1dc"/>
        <path fill="#210812" d="M4 29l10-15 10 12 6-7 6 8v4H4z"/>
        <path fill="#fff1dc" d="m10 20 4-6 5 6-4-2-1 2-1-2z"/>
      </svg>
      <div ref="cells" class="cells" aria-hidden="true"></div>
      <button type="button" class="pump" ref="pump" :disabled="!player" @click="player?.press()">
        <span v-if="!pipelined" class="print" v-html="syringe"></span>
        <span v-else class="print"><img :src="heartImage" alt="" draggable="false"></span>
        <svg v-if="pipelined" class="clock" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5">
          <circle cx="16" cy="16" r="14"/><path d="M16 16h8"/><path d="M16 17V6"/>
        </svg>
        <span class="endpoint">your app<em><span>{{ cue }}</span></em></span>
      </button>
      <div ref="server" class="server" :role="player ? 'slider' : undefined" aria-label="Distance to the server" aria-valuemin="0" aria-valuemax="100" aria-valuenow="82" :tabindex="player ? 0 : -1">
        <span class="print"><img :src="serverImageURL" alt="" draggable="false"></span>
        <span class="endpoint">server<em>drag to move</em></span>
      </div>
    </div>
    <div class="slots">
      <span v-for="(step, i) in steps" :key="step" :class="{ asked: status.sent > i, answered: status.answered > i }">
        <b>{{ i + 1 }}</b>{{ step }}
      </span>
    </div>
    <span class="announcement" aria-live="polite" aria-atomic="true">{{ announcement }}</span>
  </figure>
</template>
