---
title: "capnp: Cap'n Proto for Blood"
description: "Cap'n Proto lets programs talk to each other. This is the implementation in pure Blood: messages and RPC, with no dependencies and no I/O."
---

<script setup>
import Vein from "../src/components/Vein.vue";
</script>

<section class="screen">

<h1>Cap'n Proto <span>for Blood</span></h1>

Cap'n Proto lets programs talk without waiting around. This is the Blood version.

<Vein />

</section>

<section class="proof">

## Use an answer before it arrives

The all-at-once vein runs this function. `room` stands for an answer the server has not sent yet, and you can already call it.

```blood mark=room
%ASK_ALL_AT_ONCE%
```

Everything you just played with is the real library, compiled to WebAssembly. It has no dependencies and never touches the network: it gives you bytes, and you send them. A damaged message comes back as an error, not a crash.

</section>
