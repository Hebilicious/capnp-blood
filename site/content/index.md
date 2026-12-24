---
title: "capnp: Cap'n Proto for Blood"
description: "Cap'n Proto lets programs talk to each other. This is the implementation in pure Blood: messages and RPC, with no dependencies and no I/O."
---

<script setup>
import Breaker from "../src/components/Breaker.vue";
import Vein from "../src/components/Vein.vue";
</script>

<section class="screen">

<h1>Cap'n Proto <span>for Blood</span></h1>

Cap'n Proto lets programs talk without waiting around. This is the Blood version.

<Vein />

</section>

<section class="proof">

## Use an answer before it arrives

Both veins use Cap'n Proto. The first one waits for each answer, as most APIs make you do. The second one takes a shortcut called pipelining: `album` stands for an answer the server has not sent yet, and you can already ask it for the photo.

```blood mark=album
%GET_PHOTO%
```

## Break a message

Data gets damaged on the way, and attackers send bad data on purpose. This is the "open album" message from the demo. Click any byte to corrupt it, and the library tells you what happens.

<Breaker />

Everything on this page runs the real library, compiled to WebAssembly. It has no dependencies and never touches the network: it gives you bytes, and you send them.

</section>
