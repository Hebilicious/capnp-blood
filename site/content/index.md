---
title: "capnp: Cap'n Proto for Blood"
description: "A Cap'n Proto implementation in pure Blood: wire format, framing, canonicalization and Level 1 RPC, with no dependencies and no I/O in the core."
---

<script setup>
import PipelineDiagram from "../src/components/PipelineDiagram.vue";
</script>

<section class="hero">

# Cap'n Proto for Blood

`capnp` reads and writes Cap'n Proto messages and runs Level 1 RPC. It is written in Blood, has no dependencies, and declares `caps: []`: it turns bytes into messages and leaves the socket to you. `capnp.io` adds TCP and Unix sockets for programs that want them.

<p class="actions"><a class="primary" href="/getting-started/">Get started</a> <a href="https://github.com/Hebilicious/capnp-blood">GitHub</a></p>

</section>

<PipelineDiagram />

## Three requests, one round trip

A call returns a promise, and the next call can use that promise as its target before the answer arrives. Here the client asks for the bootstrap capability, authenticates against it, and calls the session it has not received yet. All three frames leave together.

```blood
let client: capnp.RpcEndpoint = capnp.RpcEndpoint.new(capnp.Limits.default())
let (_, gate): (u32, capnp.RpcCapHandle) = client.bootstrap()?
let auth: u32 = client.call(gate, 0x1001u64, 0u16, Vec.new(), Vec.new())?
let session: capnp.RpcCapHandle = capnp.RpcEndpoint.pipeline(auth, 0u16)
let work: u32 = client.call(session, 0x1002u64, 1u16, Vec.new(), Vec.new())?

let burst: Vec<Vec<u8>> = client.take_outgoing()
assert burst.len() == 3u64
```

[How pipelining works](/rpc/)

## Read one field, skip the rest

A Cap'n Proto struct has the same layout in memory as on the wire, so there is no parsing step. `StructReader` takes the offset that the schema assigns, checks it, and loads the field from the segment.

```blood
let b: capnp.MessageBuilder = capnp.MessageBuilder.new()
let root: capnp.StructBuilder = b.init_root_struct(2u16, 1u16)?
root.set_u64(mut b, 0u64, 42u64)?
root.set_text(mut b, 0u16, "hello capnp")?
let frame: Vec<u8> = b.to_bytes()

let msg: capnp.Message = capnp.Message.from_bytes(frame.view_of(), capnp.Limits.default())?
let reader: capnp.StructReader = msg.read_root_struct()?
assert reader.get_u64(msg, 0u64)? == 42u64
assert reader.get_text(mut msg, 0u16)? == "hello capnp"
```

[The wire format](/wire-format/)

## Checked against the C++ tool

CI runs the reference `capnp` command in both directions. It decodes what Blood writes, Blood decodes what it writes, and `canonicalize_message` has to match `capnp convert binary:canonical` byte for byte. The messages cover each list element size, unions, XOR defaults, far pointers and packed streams.

[What the tests cover](/limits/)

## Install

Add the dependency to `package.blood`:

```blood
Dep {
    name: "capnp"
    source: .Git { url: "https://github.com/Hebilicious/capnp-blood", tag: "v%CAPNP_VERSION%" }
},
```

Then lock and fetch it:

```sh
blood pkg lock && blood pkg fetch
```
