---
title: Wire format
description: Segments, pointers, defaults, lists, packed framing and canonical form, with the capnp functions that read and write each one.
---

# Wire format

A Cap'n Proto message is one or more segments of 8-byte words. A struct has a data section, which holds numbers and booleans at fixed offsets, and a pointer section, which leads to text, lists and other structs. Reading a field needs its offset and nothing else, so a program can read one field of a large message and skip the rest.

`Message.from_bytes` copies each segment out of the frame once. After that, a reader loads each field from the segment when you ask for it.

## A message, byte by byte

This is the `Greeting` message of [Getting started](/getting-started/), as `capnp encode` and `MessageBuilder` both write it:

```text
00 00 00 00  05 00 00 00   one segment, five words long
00 00 00 00  01 00 01 00   struct pointer: 1 data word, 1 pointer
2a 00 00 00  00 00 00 00   id = 42
01 00 00 00  62 00 00 00   list pointer: 12 bytes
68 65 6c 6c  6f 20 63 61   "hello ca"
70 6e 70 00  00 00 00 00   "pnp", NUL, padding
```

The first line is the segment table. It is part of the frame and not of the segment, so the five words start on the second line.

## Build

`MessageBuilder` owns the segments. `StructBuilder` and `ListBuilder` are small copyable values that say where a struct or a list is, so each setter also takes the builder.

```blood
let b: capnp.MessageBuilder = capnp.MessageBuilder.new()
let root: capnp.StructBuilder = b.init_root_struct(1u16, 3u16)?
root.set_u32_with_default(mut b, 0u64, 8080u32, 80u32)?
root.set_text(mut b, 0u16, "edge-1")?

let ports: capnp.ListBuilder = root.init_list(mut b, 1u16, capnp.ELEM_TWO_BYTES, 2u32)?
ports.set_u16(mut b, 0u32, 80u16)?
ports.set_u16(mut b, 1u32, 443u16)?

let routes: capnp.ListBuilder = root.init_composite_list(mut b, 2u16, 1u32, 1u16, 1u16)?
let route: capnp.StructBuilder = routes.get_struct(0u32)?
route.set_u64(mut b, 0u64, 7u64)?
route.set_text(mut b, 0u16, "/health")?

let frame: Vec<u8> = b.to_bytes()
```

The wire stores a field with a default as `value XOR default`, so a field that keeps its default is all zeros. Give the default from the schema to `set_*_with_default` and to `get_*_with_default`.

`MessageBuilder.with_segment_limit(bytes)` starts a new segment when the current one is full, and writes the far pointers between them.

## Read

```blood
let msg: capnp.Message = capnp.Message.from_bytes(frame.view_of(), capnp.Limits.default())?
let sr: capnp.StructReader = msg.read_root_struct()?
assert sr.get_u32_with_default(msg, 0u64, 80u32)? == 8080u32
assert sr.get_text(mut msg, 0u16)? == "edge-1"

let port_list: capnp.ListReader = sr.get_list(mut msg, 1u16, capnp.ELEM_TWO_BYTES)?
assert port_list.len() == 2u32
assert port_list.get_u16(msg, 1u32)? == 443u16

let route_list: capnp.ListReader = sr.get_list(mut msg, 2u16, capnp.ELEM_COMPOSITE)?
let first: capnp.StructReader = route_list.get_struct(0u32)?
assert first.get_text(mut msg, 0u16)? == "/health"
```

The getters that follow a pointer take `mut msg`, because each one spends some of the message's traversal limit.

A field that lies past the end of the struct reads as its default. That is how a newer reader accepts a message from an older writer:

```blood
assert sr.get_u64_with_default(msg, 64u64, 555u64)? == 555u64
assert sr.get_text(mut msg, 9u16)? == ""
```

## Pack

Packing drops the zero bytes of each word, which suits messages with small numbers and unset fields. `pack_frame` and `unpack_frame` work on a whole frame:

```blood
let packed: Vec<u8> = capnp.pack_frame(frame.view_of())?
let unpacked: Vec<u8> = capnp.unpack_frame(packed.view_of(), capnp.DEFAULT_MAX_MESSAGE_BYTES)?
assert unpacked == frame
```

From a socket, bytes arrive in pieces. `UnpackedFrameReader` and `PackedFrameReader` keep the incomplete part, and `push` returns the frames that are complete:

```blood
let frames: capnp.PackedFrameReader = capnp.PackedFrameReader.new(capnp.DEFAULT_MAX_MESSAGE_BYTES)
let none_yet: Vec<Vec<u8>> = frames.push(packed.view_range(0u64, 4u64))?
assert none_yet.len() == 0u64
assert frames.has_pending_bytes()

let complete: Vec<Vec<u8>> = frames.push(packed.view_range(4u64, packed.len()))?
assert complete.len() == 1u64
```

## Canonicalize

Two messages with the same content can have different bytes: segments can split anywhere, and objects can be in any order. The canonical form has one segment, objects in pre-order, and no trailing zero words in a struct. Use it before you hash or sign a message.

```blood
let canonical: Vec<u8> = capnp.canonicalize_message(msg)?
let again: capnp.Message = capnp.Message.from_bytes(canonical.view_of(), capnp.Limits.default())?
assert capnp.canonicalize_message(again)? == canonical
```

The result has a segment table in front, so `Message.from_bytes` can read it. `capnp convert binary:canonical` writes the same segment without the table: skip the first 8 bytes to compare the two.

A message that contains a capability has no canonical form, and `canonicalize_message` returns `InvalidPointer` for it.
