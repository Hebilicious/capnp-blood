---
title: "capnp: Cap'n Proto for Blood"
description: "Cap'n Proto messages and RPC in pure Blood, with no dependencies and no I/O."
---

<script setup>
import Vein from "../src/components/Vein.vue";
</script>

<section class="screen">

<h1>Cap'n Proto <span>for Blood</span></h1>

Binary messages and remote calls for the [Blood](https://blood-lang.org) programming language.

Your app needs three answers to get a photo, each one based on the last. <span class="instruction">Press the hearts to get it both ways.</span>

<div class="pumps">
  <Vein :pipelined="false" />
  <Vein :pipelined="true" />
</div>

<p class="fact">Cap'n Proto can do both. This demo runs the real library. <a href="/docs/">Read the docs</a></p>

</section>
