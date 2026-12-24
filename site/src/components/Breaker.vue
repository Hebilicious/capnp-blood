<script setup lang="ts" vapor>
import { computed, onMounted, ref, shallowRef } from "vue";
import { sound } from "../sound.ts";
import wasm from "../vein.wasm?url";
import { connect, instantiate, type Replay } from "../wire.ts";
import "../vein/breaker.css";

const replay = shallowRef<Replay>();
const original = shallowRef<readonly number[]>([]);
const bytes = ref<number[]>([]);
const focused = ref(0);

onMounted(async () => {
  replay.value = await instantiate(fetch(wasm));
  original.value = Array.from(connect(replay.value, true).start().frames[1]?.bytes ?? []);
  bytes.value = [...original.value];
  focused.value = words.value[0]?.index ?? 0;
});

const printable = (byte: number) => (byte >= 32 && byte < 127 ? String.fromCharCode(byte) : "·");
const hex = (byte: number) => byte.toString(16).padStart(2, "0");
const words = computed(() => [...bytes.value.map(printable).join("").matchAll(/[ -~]{3,}/g)]);
const inWord = (i: number) => words.value.some((word) => i >= word.index && i < word.index + word[0].length);
const intact = computed(() => bytes.value.every((byte, i) => byte === original.value[i]));

const verdict = computed(() => {
  if (!replay.value) return { kind: "fine", says: "", means: "" };
  const connection = connect(replay.value, true);
  let frames = connection.start().frames;
  frames[1]?.bytes.set(bytes.value);
  while (frames.length > 0) {
    const replies = frames.map((frame) => connection.deliver(frame));
    const error = replies.find((reply) => reply.error !== undefined)?.error;
    if (error?.startsWith("there is no")) return { kind: "refused", says: error, means: "Still a valid message, but it asks for something else. The server says no." };
    if (error !== undefined) return { kind: "caught", says: error, means: "Not a valid message any more. The library noticed and closed the connection." };
    const result = replies.find((reply) => reply.result !== undefined)?.result;
    if (result !== undefined) return { kind: "fine", says: result, means: intact.value ? "The message is intact, so the server sends the photo." : "That change made no difference to the server." };
    frames = replies.flatMap((reply) => reply.frames);
  }
  return { kind: "refused", says: "no answer", means: "The answer went to a question your app never asked, so the photo does not come." };
});

function flip(i: number) {
  bytes.value[i] = (bytes.value[i] ?? 0) ^ 32;
  focused.value = i;
  if (verdict.value.kind === "caught") sound.clot();
  else sound.tick();
}

function navigate(event: KeyboardEvent) {
  const grid = event.currentTarget as HTMLElement;
  const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
  if (step === undefined) return;
  event.preventDefault();
  focused.value = Math.max(0, Math.min(bytes.value.length - 1, focused.value + step));
  grid.querySelectorAll("button")[focused.value]?.focus();
}
</script>

<template>
  <div class="breaker">
    <div class="hex" role="group" aria-label="The bytes of the message" @keydown="navigate">
      <button v-for="(byte, i) in bytes" :key="i" type="button" :tabindex="i === focused ? 0 : -1"
        :aria-label="`Byte ${i}, ${hex(byte)} ${printable(byte)}`" :aria-pressed="byte !== original[i]"
        :class="{ letter: inWord(i) }" @click="flip(i)">{{ hex(byte) }}<small>{{ printable(byte) }}</small></button>
    </div>
    <div class="verdict" :data-kind="verdict.kind" aria-live="polite">
      <strong>{{ verdict.says }}</strong>
      <span>{{ verdict.means }}</span>
      <button type="button" :disabled="intact" @click="bytes = [...original]">Undo</button>
    </div>
  </div>
</template>
