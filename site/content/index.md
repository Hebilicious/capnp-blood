---
title: "capnp: Cap'n Proto for Blood"
description: "A Cap'n Proto implementation in pure Blood: wire format, framing, canonicalization and Level 1 RPC, with no dependencies and no I/O in the core."
---

<script setup>
import PipelineDiagram from "../src/components/PipelineDiagram.vue";
</script>

<section class="hero">

# Cap'n Proto for Blood

Messages and Level 1 RPC in pure Blood, with no dependencies and no I/O. CI checks it against the C++ `capnp` tool.

<p class="actions"><a class="primary" href="/docs/">Get started</a> <a href="https://github.com/Hebilicious/capnp-blood">GitHub</a></p>

</section>

<PipelineDiagram />

## Three requests, one round trip

The client calls a session it has not received yet, so all three frames leave together.

```blood
let client: capnp.RpcEndpoint = capnp.RpcEndpoint.new(capnp.Limits.default())
let (_, gate): (u32, capnp.RpcCapHandle) = client.bootstrap()?
let auth: u32 = client.call(gate, 0x1001u64, 0u16, Vec.new(), Vec.new())?
let session: capnp.RpcCapHandle = capnp.RpcEndpoint.pipeline(auth, 0u16)
let work: u32 = client.call(session, 0x1002u64, 1u16, Vec.new(), Vec.new())?

let burst: Vec<Vec<u8>> = client.take_outgoing()
assert burst.len() == 3u64
```
