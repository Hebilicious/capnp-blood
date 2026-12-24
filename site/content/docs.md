---
title: Docs
description: Install capnp, read and write Cap'n Proto messages, make RPC calls, connect a socket and set limits.
---

# Docs

This page assumes you know Cap'n Proto. If not, read about its [encoding](https://capnproto.org/encoding.html) and [RPC protocol](https://capnproto.org/rpc.html) first.

## Install

You need Blood %BLOOD_VERSION%. Add `capnp` to `package.blood`, then run `blood pkg lock && blood pkg fetch`.

```blood
Dep {
    name: "capnp"
    source: .Git { url: "https://github.com/Hebilicious/capnp-blood", tag: "v%CAPNP_VERSION%" }
},
```

## Messages

There is no code generator. You pass the struct sizes and field offsets, which `capnp compile -ocapnp` prints for your schema.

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

let packed: Vec<u8> = capnp.pack_frame(frame.view_of())?
let canonical: Vec<u8> = capnp.canonicalize_message(msg)?
```

## RPC

`RpcEndpoint` is one side of a connection and does no I/O. Pass it frames with `receive_frame`, send what `take_outgoing` returns, and handle what `take_events` reports.

```blood
let server: capnp.RpcEndpoint = capnp.RpcEndpoint.new(capnp.Limits.default())
server.set_bootstrap(server.export_cap())

let client: capnp.RpcEndpoint = capnp.RpcEndpoint.new(capnp.Limits.default())
let (_, gate): (u32, capnp.RpcCapHandle) = client.bootstrap()?
let question: u32 = client.call(gate, 0x1001u64, 0u16, Vec.new(), Vec.new())?

for frame in client.take_outgoing() {
    server.receive_frame(frame.view_of())
}
for event in server.take_events() {
    if event is .IncomingCall { answer_id, send_results_to, .. } {
        server.return_results(answer_id, Vec.new(), Vec.new(), send_results_to)?
    }
}
```

An answer can release calls that were pipelined on it, so call `take_events` until it returns nothing.

The endpoint implements Level 1: pipelining, cancellation, promise resolution, embargoes and streams. It does not support three-party handoff or persistent capabilities.

## Sockets

`capnp.io` connects an endpoint to a TCP or Unix socket:

```blood
let (left, right): (capnp.io.FdTransport, capnp.io.FdTransport) =
    capnp.io.FdTransport.socketpair(capnp.io.FramingMode.Unpacked, capnp.DEFAULT_MAX_MESSAGE_BYTES)?
defer left.close()
defer right.close()

let _ = left.flush_endpoint(mut server)?
let open: bool = right.pump_endpoint_once(mut client, .None)?
```

Blood %BLOOD_VERSION% cannot fetch this package from Git. Clone the repository into your workspace, and depend on both packages by path.

## Limits

Each reader takes a `Limits` and returns a `CapnpError` when a message goes over it.

| Field | Default |
| --- | --- |
| `max_message_bytes` | 8 MiB |
| `traversal_limit_words` | 8,388,608 words |
| `nesting_limit` | 64 |
