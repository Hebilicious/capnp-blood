<script setup lang="ts" vapor>
import { RouterView, usePage } from "vaporpress/client";
import SoundToggle from "./components/SoundToggle.vue";

const page = usePage();
</script>

<template>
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
