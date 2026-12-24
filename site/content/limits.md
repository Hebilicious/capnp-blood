---
title: Limits and interop
description: The limits that protect a reader from hostile input, the RPC level that capnp implements, and what the tests compare with the C++ tool.
---

# Limits and interop

## Reading untrusted bytes

A Cap'n Proto message can point to the same words many times, or to itself. A small message can then ask for an unbounded amount of work. Each reader takes a `Limits` and stops with an error when the message goes over it:

| Field | Default | What it bounds |
| --- | --- | --- |
| `max_message_bytes` | 8,388,608 bytes | The size of a frame, checked against the segment table before the reader allocates the frame |
| `traversal_limit_words` | 8,388,608 words | The words that a `Message` lets you reach through pointers. Reading an object twice counts twice, and an empty struct counts as one word |
| `nesting_limit` | 64 | The depth of nested pointers, which also ends a cycle |

A message can have 512 segments at most (`MAX_SEGMENTS`).

```blood
let tight: capnp.Limits = capnp.Limits {
    max_message_bytes: 65_536u64,
    traversal_limit_words: 32_768u64,
    nesting_limit: 16u64,
}
```

An `RpcEndpoint` applies the limits of its constructor to each frame it receives.

## Errors

Malformed, truncated and cyclic input fails with a `CapnpError`, which the caller handles as any other error in Blood. The readers do not trap.

| Error | Cause |
| --- | --- |
| `MessageTooBig` | The frame is larger than `max_message_bytes` |
| `MalformedFrame` | The segment table or the packed data is wrong, or bytes are missing or left over |
| `OutOfBounds` | A pointer leads outside its segment, or to a segment that does not exist |
| `TraversalLimitExceeded`, `NestingLimitExceeded` | The message went over a limit |
| `InvalidPointer` | The pointer has another kind than the field, or text has no NUL at its end |
| `InvalidUtf8` | `Text` is not UTF-8. Read it with `get_data` to get the bytes |

`InvalidArgument`, `IoError` and `RpcError` complete the enum.

## RPC level

`capnp` implements Level 1 of the [Cap'n Proto RPC protocol](https://capnproto.org/rpc.html) between two parties.

| Supported | Not supported |
| --- | --- |
| `Bootstrap`, `Call`, `Return`, `Finish` | `Provide`, `Accept`, `Join` (Level 3 and above) |
| Pipelining over several hops | Connections between three parties |
| `Resolve`, `Release`, `Disembargo` | Persistent capabilities (`Save`, `Restore`) |
| `Abort`, and `Unimplemented` for unknown messages | |
| Streams with a count of calls in flight | |

When a peer sends a capability that a third party hosts, the endpoint uses the vine, so calls go through that peer.

## Tests against the C++ tool

`moon run interop` builds a small Blood program and runs it against the reference `capnp` command. CI runs it on each pull request.

- `capnp decode` reads what Blood writes, and Blood reads what `capnp encode` writes: single segment, multiple segments, packed and unpacked.
- `pack_frame` gives the bytes of `capnp encode --packed`.
- `canonicalize_message` gives the bytes of `capnp convert binary:canonical`.

The [schema](https://github.com/Hebilicious/capnp-blood/blob/main/testdata/interop.capnp) has integers and floats of each size, defaults, a union, text, data, nested structs, and lists of each element size. The RPC tests run Blood against Blood. RPC is not tested against another implementation yet.
