---
title: Getting started
description: Add capnp to a Blood package, build a message, read it back and check it with the C++ capnp tool.
---

# Getting started

You need Blood %BLOOD_VERSION%, the version that CI builds and tests with. Blood is pre-alpha, so another version may not compile the package.

## Install

Add `capnp` to the `deps` of your `package.blood`:

```blood
Package {
    name: "my_app"
    deps: [
        Dep {
            name: "capnp"
            source: .Git { url: "https://github.com/Hebilicious/capnp-blood", tag: "v%CAPNP_VERSION%" }
        },
    ]
}
```

Then lock and fetch it:

```sh
blood pkg lock && blood pkg fetch
```

This gives you the `capnp` package: messages, framing and RPC. The socket transports are in a second package, `capnp.io`, which you cannot fetch this way yet. [Transports](/transports/) explains why and what to do.

## Build a message

There is no code generator. You give the size of each struct and the offset of each field, which come from the schema. This page uses one struct:

```capnp
struct Greeting {
  id @0 :UInt64;
  text @1 :Text;
}
```

`Greeting` has one 8-byte word of data and one pointer, so the root struct is `(1, 1)`. The offset of a number is in bytes from the start of the data section. A pointer field is an index into the pointer section.

```blood
let b: capnp.MessageBuilder = capnp.MessageBuilder.new()
let greeting: capnp.StructBuilder = b.init_root_struct(1u16, 1u16)?
greeting.set_u64(mut b, 0u64, 42u64)?
greeting.set_text(mut b, 0u16, "hello capnp")?

let frame: Vec<u8> = b.to_bytes()
```

`frame` is a complete message with its segment table. You can write it to a file or a socket as it is.

If you have the C++ tool, `capnp compile -ocapnp greeting.capnp` prints the schema with the offset of each field and the size of each struct in comments.

## Read it back

```blood
let msg: capnp.Message = capnp.Message.from_bytes(frame.view_of(), capnp.Limits.default())?
let reader: capnp.StructReader = msg.read_root_struct()?

assert reader.get_u64(msg, 0u64)? == 42u64
assert reader.get_text(mut msg, 0u16)? == "hello capnp"
```

`from_bytes` takes a `Limits` because the bytes may come from someone else. The defaults allow a message of 8 MiB. [Limits and interop](/limits/) describes each one.

## Check it with the C++ tool

Write `frame` to `greeting.bin`, and the reference tool decodes it:

```sh
capnp decode greeting.capnp Greeting < greeting.bin
```

```text
(id = 42, text = "hello capnp")
```
