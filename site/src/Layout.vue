<script setup lang="ts" vapor>
import { computed, useTemplateRef } from "vue";
import { RouterView, usePage } from "vaporpress/client";
import SoundToggle from "./components/SoundToggle.vue";
import { docsPages } from "./pages.ts";

const page = usePage();
const menu = useTemplateRef<HTMLDetailsElement>("menu");
const index = computed(() => docsPages.findIndex((entry) => entry.path === page.value.path));
const previous = computed(() => docsPages[index.value - 1]);
const next = computed(() => (index.value === -1 ? undefined : docsPages[index.value + 1]));
</script>

<template>
  <a class="skip" href="#content">Skip to content</a>
  <header class="header">
    <a class="brand" href="/"><img src="/favicon.svg" alt="" width="30" height="30">capnp</a>
    <details class="menu" ref="menu">
      <summary aria-controls="docs-nav">Menu</summary>
    </details>
    <nav id="docs-nav" class="nav" aria-label="Documentation" @click="menu && (menu.open = false)">
      <a v-for="entry in docsPages" :key="entry.path" :href="entry.path" :aria-current="page.path === entry.path ? 'page' : undefined">{{ entry.title }}</a>
    </nav>
    <a class="github" href="https://github.com/Hebilicious/capnp-blood">GitHub</a>
    <SoundToggle />
  </header>
  <div class="body" :data-home="page.path === '/' ? '' : undefined">
    <aside v-if="index !== -1" class="toc" aria-label="On this page">
      <details class="menu"><summary aria-controls="headings">On this page</summary></details>
      <div id="headings">
        <strong>On this page</strong>
        <a v-for="heading in page.headings" :key="heading.slug" :class="`level-${heading.level}`" :href="`#${heading.slug}`">{{ heading.title }}</a>
      </div>
    </aside>
    <main id="content" class="content" tabindex="-1">
      <RouterView />
      <nav v-if="index !== -1" class="pagination" aria-label="Previous and next page">
        <a v-if="previous" rel="prev" :href="previous.path">{{ previous.title }}</a>
        <a v-if="next" rel="next" :href="next.path">{{ next.title }}</a>
      </nav>
    </main>
  </div>
  <footer class="footer">
    <a href="https://github.com/Hebilicious/capnp-blood/blob/main/LICENSE">MIT license</a>
    <a href="https://capnproto.org">Cap'n Proto</a>
    <a href="https://blood-lang.org">Blood</a>
  </footer>
</template>
