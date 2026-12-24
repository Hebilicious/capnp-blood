<script setup lang="ts" vapor>
import { computed, onMounted, ref, useTemplateRef } from "vue";
import { words as wordsIn, type Cell } from "../vein/race.ts";
import { sound } from "../sound.ts";

const props = defineProps<{ cell: Cell }>();
defineEmits<{ release: [] }>();
const dialog = useTemplateRef<HTMLDialogElement>("editor");
const bytes = ref(Array.from(props.cell.frame.bytes));
const hex = (n: number) => n.toString(16).padStart(2, "0");
const printable = (n: number) => n >= 32 && n < 127 ? String.fromCharCode(n) : "·";
const words = computed(() => wordsIn(bytes.value));
const inWord = (i: number) => words.value.some(word => i >= word.index && i < word.index + word[0].length);
const selected = ref(words.value[0]?.index ?? 0);

function flip(i: number) {
  const value = props.cell.frame.bytes[i]! ^ 32;
  props.cell.frame.bytes[i] = bytes.value[i] = value;
  selected.value = i;
  sound.tick();
}

function navigate(e: KeyboardEvent) {
  const grid = e.currentTarget as HTMLElement;
  const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
  const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols };
  const step = moves[e.key];
  if (step === undefined) return;
  e.preventDefault();
  selected.value = Math.max(0, Math.min(bytes.value.length - 1, selected.value + step));
  grid.querySelectorAll("button")[selected.value]?.focus();
}

function dismiss(e: MouseEvent) {
  if (e.target !== dialog.value) return;
  const { left, right, top, bottom } = dialog.value.getBoundingClientRect();
  if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) dialog.value.close();
}

onMounted(() => dialog.value?.showModal());
</script>

<template>
  <dialog ref="editor" class="editor" aria-labelledby="frame" @click="dismiss" @close="$emit('release')">
    <header>
      <strong id="frame">{{ cell.says ? `“${cell.says}”` : cell.frame.label }}, as bytes</strong>
      <button type="button" @click="dialog?.close()">Let it go →</button>
    </header>
    <div>Click a letter to change it, then see what the server says. <output>{{ words.join(" ") }}</output></div>
    <div class="hex" @keydown="navigate">
      <button v-for="(byte, i) in bytes" :key="i" type="button" :tabindex="i === selected ? 0 : -1"
        :aria-label="'Byte ' + i + ', ' + hex(byte) + ' ' + printable(byte)"
        :aria-pressed="cell.original[i] !== byte" :class="{ letter: inWord(i) }"
        @click="flip(i)">{{ hex(byte) }}<small>{{ printable(byte) }}</small></button>
    </div>
  </dialog>
</template>
