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
  <div class="body" :data-home="page.path === '/' ? '' : undefined">
    <aside v-if="page.path === '/docs/'" class="toc" aria-label="On this page">
      <a v-for="heading in page.headings" :key="heading.slug" :href="`#${heading.slug}`">{{ heading.title }}</a>
    </aside>
    <main id="content" class="content" tabindex="-1">
      <RouterView />
    </main>
  </div>
  <footer class="footer">
    <a href="https://github.com/Hebilicious/capnp-blood/blob/main/LICENSE">MIT license</a>
    <a href="https://capnproto.org">Cap'n Proto</a>
    <a href="https://blood-lang.org">Blood</a>
  </footer>
</template>
