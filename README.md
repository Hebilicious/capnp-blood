<p align="center">
  <a href="https://capnp-blood.hebilicious.workers.dev">
    <img src="site/art/banner.svg" alt="Cap'n Proto for Blood. An app gets a photo from a server: 3 trips when it waits for each answer, 1 trip when it asks for all three at once." width="100%">
  </a>
</p>

<p align="center">
  <a href="https://capnp-blood.hebilicious.workers.dev"><img alt="Documentation" src="https://img.shields.io/badge/docs-capnp--blood-dc1f3a?labelColor=090909"></a>
  <a href="https://github.com/Hebilicious/capnp-blood/actions/workflows/ci.yml"><img alt="CI status" src="https://img.shields.io/github/actions/workflow/status/Hebilicious/capnp-blood/ci.yml?branch=main&label=CI&labelColor=090909"></a>
  <a href="https://github.com/Hebilicious/capnp-blood/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Hebilicious/capnp-blood?color=dc1f3a&labelColor=090909"></a>
  <a href="https://blood-lang.org"><img alt="Blood version" src="https://img.shields.io/badge/dynamic/toml?url=https%3A%2F%2Fraw.githubusercontent.com%2FHebilicious%2Fcapnp-blood%2Fmain%2F.prototools&query=%24.blood&label=Blood&color=dc1f3a&labelColor=090909"></a>
  <a href="package.blood"><img alt="No dependencies, no capabilities" src="https://img.shields.io/badge/deps%20%5B%5D-caps%20%5B%5D-dc1f3a?labelColor=090909"></a>
  <a href="#verification--reference-interop"><img alt="Tested against the C++ capnp tool" src="https://img.shields.io/badge/interop-C%2B%2B%20capnp-dc1f3a?labelColor=090909"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/Hebilicious/capnp-blood?color=dc1f3a&labelColor=090909"></a>
</p>

# capnp-blood

Binary messages and remote calls for the [Blood](https://blood-lang.org) programming language, with no dependencies and no I/O. You need Blood `0.0.21`. See the [demo](https://capnp-blood.hebilicious.workers.dev) and the [docs](https://capnp-blood.hebilicious.workers.dev/docs/).

## Packages

- **`capnp`** (root `package.blood`): zero-dependency, capability-free (`caps: []`) sans-I/O implementation of the Cap'n Proto wire format, unpacked and packed stream framing, canonicalization, `rpc.capnp` codecs, and the Level 1 `RpcEndpoint` state machine.
- **`capnp.io`** (`packages/capnp-io/`): optional transport package providing linear `FdTransport` (`TcpListener`, `UnixListener`, TCP/Unix connect, Unix `socketpair`) and `FrameCodec` (`Unpacked` / `Packed`) over `std.sys.Net`, `std.sys.Unix`, and `std.sys.Poll`.

## Install

Add `capnp` to your `package.blood` via Git:

```blood
Package {
    name: "my_app"
    deps: [
        Dep {
            name: "capnp"
            source: .Git { url: "https://github.com/Hebilicious/capnp-blood", tag: "v0.1.0" }
        },
    ]
}
```

Then lock and fetch dependencies:

```sh
blood pkg lock && blood pkg fetch
```

To use the optional `capnp.io` transport package inside a workspace checkout of this repository, add `packages/capnp-io` as a workspace dependency (Blood `0.0.21` does not yet support cross-package `.Path` dependencies inside fetched Git subdirectories).

## Quick Examples

### Build, read, pack, and canonicalize a message

```blood
let b: capnp.MessageBuilder = capnp.MessageBuilder.new()
let root: capnp.StructBuilder = b.init_root_struct(2u16, 1u16)?
root.set_u64(mut b, 0u64, 42u64)?
root.set_text(mut b, 0u16, "hello capnp")?

let frame: Vec<u8> = b.to_bytes()
let packed: Vec<u8> = capnp.pack_frame(frame.view_of())?
let unpacked: Vec<u8> = capnp.unpack_frame(packed.view_of(), capnp.DEFAULT_MAX_MESSAGE_BYTES)?

let msg: capnp.Message = capnp.Message.from_bytes(unpacked.view_of(), capnp.Limits.default())?
let sr: capnp.StructReader = msg.read_root_struct()?
let n: u64 = sr.get_u64(msg, 0u64)?
let s: str = sr.get_text(mut msg, 0u16)?

let canonical: Vec<u8> = capnp.canonicalize_message(msg)?
```

### Sans-I/O Level 1 RPC with 1-RTT promise pipelining

```blood
let client: capnp.RpcEndpoint = capnp.RpcEndpoint.new(capnp.Limits.default())
let server: capnp.RpcEndpoint = capnp.RpcEndpoint.new(capnp.Limits.default())
let root_id: u32 = server.export_cap()
server.set_bootstrap(root_id)

let (_, gate_cap): (u32, capnp.RpcCapHandle) = client.bootstrap()?
let q_auth: u32 = client.call(gate_cap, 0x1001u64, 0u16, Vec.new(), Vec.new())?
let session_cap: capnp.RpcCapHandle = capnp.RpcEndpoint.pipeline(q_auth, 0u16)
let q_work: u32 = client.call(session_cap, 0x1002u64, 1u16, Vec.new(), Vec.new())?

// All three frames (Bootstrap + 2 pipelined Calls) leave in a single burst.
let burst: Vec<Vec<u8>> = client.take_outgoing()
```

With `capnp.io`, attach an `RpcEndpoint` to a TCP or Unix socket via `FdTransport.flush_endpoint` and `FdTransport.pump_endpoint_once`.

## RPC Scope & Resource Limits

`capnp` implements **Cap'n Proto RPC Level 1** (two-party):

- Supported: `Bootstrap`, `Call`, `Return`, `Finish` (including cancellation), `Resolve`, `Release`, `Disembargo` (`SenderLoopback` / `ReceiverLoopback`), `Abort`, `Unimplemented` echoing for unknown message tags, multi-hop 1-RTT promise pipelining, capability reference counting, and ordered `-> stream` backpressure tracking (`new_stream`, `call_stream`, `stream_in_flight`, `stream_error`).
- Out of scope (Level 3+): three-party handoffs (`Provide` / `Accept` / `Join` / `ThirdPartyCapId` vine resolution) and persistence (`Save` / `Restore`).

All wire decoders, frame readers, and `canonicalize_message` enforce `capnp.Limits` without runtime traps on malformed, truncated, cyclic, or hostile inputs:

- `max_message_bytes` (default `8_388_608` bytes): checked before allocating frame buffers in `UnpackedFrameReader`, `PackedFrameReader`, `Message.from_bytes`, and `canonicalize_message`.
- `traversal_limit_words` (default `8_388_608` words): bounds total words read, including zero-sized structs and `List(Void)` amplification attacks.
- `nesting_limit` (default `64`): bounds pointer dereference depth and rejects pointer cycles.
- `MAX_SEGMENTS` (`512`): caps segment table count.

## Verification & Reference Interop

`testdata/interop.capnp` and the reference C++ `capnp` CLI verify bidirectional wire compatibility across primitives, signed/unsigned integers, floats, booleans, default XOR values, `Text`, `Data`, nested structs, unions, all 8 list element sizes (`0`–`7`, including inline composite struct lists), multi-segment far pointers, unpacked and `--packed` streams, and byte-for-byte canonicalization parity against `capnp convert binary:canonical`.

Run the full check, zero-finding lint, unit/transport tests, C++ `capnp` interop suite, external `.Git` install smoke test, and release metadata check:

```sh
moon run verify
```
