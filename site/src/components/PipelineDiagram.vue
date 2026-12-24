<script setup lang="ts" vapor>
import { ref } from "vue";

const pipelined = ref(true);
const requests = ["Bootstrap", "Call authenticate", "Call work"];
</script>

<template>
  <figure class="pipeline">
    <figcaption>
      <button type="button" :aria-pressed="pipelined" @click="pipelined = true">Pipelined</button>
      <button type="button" :aria-pressed="!pipelined" @click="pipelined = false">Sequential</button>
      <output>{{ pipelined ? "1 RTT" : "3 RTT" }}</output>
    </figcaption>
    <svg viewBox="0 0 420 360" role="img" aria-labelledby="diagram-title diagram-desc">
      <title id="diagram-title">Promise pipelining</title>
      <desc id="diagram-desc">{{ pipelined
        ? "The client sends Bootstrap, Call authenticate and Call work together, targeting promised answers. Three Returns arrive in one round trip."
        : "The client waits for each Return before sending the next request. Bootstrap, Call authenticate and Call work take three round trips."
      }}</desc>
      <path class="rail" d="M32 35V350M388 35V350" />
      <path class="ticks" d="M25 35h14m342 0h14M25 350h14m342 0h14" />
      <text class="peer" x="32" y="19">CLIENT</text>
      <text class="peer" x="388" y="19">SERVER</text>
      <g v-for="(request, i) in requests" :key="request">
        <g :transform="pipelined ? `translate(36 ${54 + i * 30}) rotate(11)` : `translate(36 ${51 + i * 99}) rotate(3)`">
          <path class="send" d="M0-12H326V-14L350 0 326 14V12H0Z" />
          <text x="173" y="5">{{ request }}</text>
        </g>
        <g :transform="pipelined ? `translate(384 ${207 + i * 30}) rotate(-11)` : `translate(384 ${101 + i * 99}) rotate(-3)`">
          <path class="reply" d="M0-12H-326V-14L-350 0-326 14V12H0Z" />
          <text x="-173" y="5">Return</text>
        </g>
      </g>
    </svg>
  </figure>
</template>
