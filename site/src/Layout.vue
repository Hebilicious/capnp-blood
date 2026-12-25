<script setup lang="ts" vapor>
import { RouterView, usePage } from "vaporpress/client";
import SoundToggle from "./components/SoundToggle.vue";

const page = usePage();
const inks = [["ink", "0.055 0.085", 3.4], ["ink-large", "0.03 0.045", 9]] as const;
</script>

<template>
  <svg class="filters" aria-hidden="true">
    <filter v-for="[id, frequency, scale] in inks" :key="id" :id="id" x="-12%" y="-25%" width="124%" height="150%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" :baseFrequency="frequency" numOctaves="2" seed="7" result="noise"/>
      <feDisplacementMap in="SourceGraphic" in2="noise" :scale="scale" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
  </svg>
  <a class="skip" href="#content">Skip to content</a>
  <header class="header">
    <a class="brand" href="/"><img src="/favicon.svg" alt="" width="30" height="30">capnp</a>
    <a class="docs" href="/docs/" :aria-current="page.path === '/docs/' ? 'page' : undefined">Docs</a>
    <a class="github" href="https://github.com/Hebilicious/capnp-blood">GitHub</a>
    <SoundToggle />
  </header>
  <main id="content" tabindex="-1" :data-home="page.path === '/' ? '' : undefined">
    <RouterView />
  </main>
  <footer class="footer">
    <a href="https://github.com/Hebilicious/capnp-blood/blob/main/LICENSE">MIT license</a>
    <a href="https://capnproto.org">Cap'n Proto</a>
    <a href="https://blood-lang.org">Blood</a>
  </footer>
</template>
