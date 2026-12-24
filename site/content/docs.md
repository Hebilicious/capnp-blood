---
title: Docs
description: Install capnp, read and write Cap'n Proto messages, and make pipelined RPC calls in Blood.
---

# Docs

New to Cap'n Proto? Read about its [encoding](https://capnproto.org/encoding.html) and its [RPC protocol](https://capnproto.org/rpc.html) first.

## Install

You need Blood %BLOOD_VERSION%. Add `capnp` to `package.blood`, then run `blood pkg lock && blood pkg fetch`.

```blood
Dep {
    name: "capnp"
    source: .Git { url: "https://github.com/Hebilicious/capnp-blood", tag: "v%CAPNP_VERSION%" }
},
```

## Messages

There is no code generator. Take the struct sizes and field offsets from `capnp compile -ocapnp`.

```blood
let b: capnp.MessageBuilder = capnp.MessageBuilder.new()
let root: capnp.StructBuilder = b.init_root_struct(1u16, 1u16)?
root.set_u64(mut b, 0u64, 42u64)?
root.set_text(mut b, 0u16, "hello capnp")?
let frame: Vec<u8> = b.to_bytes()

let msg: capnp.Message = capnp.Message.from_bytes(frame.view_of(), capnp.Limits.default())?
let reader: capnp.StructReader = msg.read_root_struct()?
assert reader.get_u64(msg, 0u64)? == 42u64
assert reader.get_text(mut msg, 0u16)? == "hello capnp"
```

`Limits` caps the size, the traversal and the nesting of a message. A message that is broken or over a limit gives you a `CapnpError`.

## RPC

`RpcEndpoint` is one side of a connection. It never opens a socket: you send the bytes from `take_outgoing`, and pass what you receive to `receive_frame`.

This sends three requests in one trip. `album` stands for an answer that has not arrived yet:

```blood
fn request_photo(mut client: capnp.RpcEndpoint) -> Vec<Vec<u8>> fails { capnp.CapnpError } {
    let (_, server) = client.bootstrap()?
    let opened = client.call(server, 1u64, 0u16, Vec.new(), Vec.new())?
    let album = capnp.RpcEndpoint.pipeline(opened, 0u16)
    let _ = client.call(album, 2u64, 0u16, Vec.new(), Vec.new())?
    client.take_outgoing()
}
```

On the other side, `take_events` gives you each `IncomingCall`, and `return_results` answers it. An answer can release the calls that wait for it, so call `take_events` until it returns nothing.

For TCP and Unix sockets, use [`capnp.io`](https://github.com/Hebilicious/capnp-blood/tree/main/packages/capnp-io) from a clone of the repository. Blood %BLOOD_VERSION% cannot fetch it from Git.
