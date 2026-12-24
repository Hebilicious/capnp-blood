---
title: Transports
description: "capnp.io connects an RpcEndpoint to TCP and Unix sockets: FdTransport, TcpListener, UnixListener and FrameCodec."
---

# Transports

`capnp.io` is a separate package, so that `capnp` can keep `caps: []`. It moves frames over a file descriptor and needs `std.sys.Net` and `std.sys.Poll`, plus `std.sys.Unix` for Unix sockets.

## Install

Blood %BLOOD_VERSION% does not support a `.Path` dependency inside a package that it fetched from Git, and `capnp.io` depends on `capnp` that way. So you cannot add `capnp.io` as a Git dependency. Check out the repository inside your project, and add its two packages to `workspace.blood`:

```blood
Workspace {
    members: [
        ".",
        "capnp-blood",
        "capnp-blood/packages/capnp-io",
    ]
}
```

Then depend on both packages by path in your `package.blood`:

```blood
Package {
    name: "my_app"
    deps: [
        Dep { name: "capnp", source: .Path { path: "capnp-blood" } },
        Dep { name: "capnp.io", source: .Path { path: "capnp-blood/packages/capnp-io" } },
    ]
}
```

## Serve over TCP

`TcpListener.accept` returns an `FdTransport`. `pump_endpoint_once` waits for one frame and gives it to the endpoint. `flush_endpoint` writes what the endpoint has queued.

```blood
fn serve(
    mut conn: capnp.io.FdTransport,
    mut server: capnp.RpcEndpoint,
) needs { std.sys.Net, std.sys.Poll } fails { capnp.CapnpError } {
    while conn.pump_endpoint_once(mut server, .None)? {
        loop {
            let events: Vec<capnp.RpcEvent> = server.take_events()
            if events.len() == 0u64 {
                break
            }
            for ev in events {
                if ev is .IncomingCall { answer_id, send_results_to, .. } {
                    server.return_results(answer_id, Vec.new(), Vec.new(), send_results_to)?
                }
            }
        }
        let _ = conn.flush_endpoint(mut server)?
    }
}
```

The inner loop runs until there are no events, because an answer can release calls that were pipelined on it.

`pump_endpoint_once` returns `false` when the peer closes the connection. The second argument is a timeout in nanoseconds. With `.None` it waits for as long as the peer takes, and with a timeout it fails with `IoError` when the time runs out.

## Connect

```blood
let loopback: std.sys.SocketAddr = std.sys.SocketAddr.V4 {
    ip: std.sys.Ipv4Addr.from_octets([127u8, 0u8, 0u8, 1u8]),
    port: 0u16,
}
let listener: capnp.io.TcpListener = capnp.io.TcpListener.bind(loopback)?
defer listener.close()

let address: std.sys.SocketAddr = std.sys.SocketAddr.V4 {
    ip: std.sys.Ipv4Addr.from_octets([127u8, 0u8, 0u8, 1u8]),
    port: listener.local_port()?,
}
let conn: capnp.io.FdTransport = capnp.io.FdTransport.connect_tcp(address, capnp.io.FramingMode.Packed, capnp.DEFAULT_MAX_MESSAGE_BYTES)?
defer conn.shutdown_and_close()
let peer: capnp.io.FdTransport = listener.accept(capnp.io.FramingMode.Packed, capnp.DEFAULT_MAX_MESSAGE_BYTES)?
defer peer.close()
```

Both sides must use the same `FramingMode`: `Unpacked`, which is what other implementations use by default, or `Packed`.

`FdTransport` and the listeners are `linear`, so the compiler rejects a program that forgets to close one.

## Unix sockets

`UnixListener.bind(path)` and `FdTransport.connect_unix(path, mode, max)` work the same way over a socket file. For two ends in one process, use a pair:

```blood
let (left, right): (capnp.io.FdTransport, capnp.io.FdTransport) =
    capnp.io.FdTransport.socketpair(capnp.io.FramingMode.Unpacked, capnp.DEFAULT_MAX_MESSAGE_BYTES)?
defer left.close()
defer right.close()
```

## Frames without RPC

`send_frame` and `recv_frame` carry any message:

```blood
let b: capnp.MessageBuilder = capnp.MessageBuilder.new()
let root: capnp.StructBuilder = b.init_root_struct(1u16, 0u16)?
root.set_u64(mut b, 0u64, 42u64)?
left.send_frame(b.to_bytes().view_of())?

let received: Option<Vec<u8>> = right.recv_frame(.Some(2_000_000_000u64))?
assert received is .Some(_)
```

`recv_frame` returns `.None` at the end of the stream. A stream that ends in the middle of a frame fails with `MalformedFrame`. `try_recv_frame` does not wait, and returns `Frame`, `WouldBlock` or `Eof`, for a program that has its own event loop.

## Other byte streams

`FrameCodec` is the framing with no socket. Use it to run Cap'n Proto over a pipe, a file or a TLS library:

```blood
let codec: capnp.io.FrameCodec = capnp.io.FrameCodec.new(capnp.io.FramingMode.Packed, capnp.DEFAULT_MAX_MESSAGE_BYTES)
let wire: Vec<u8> = codec.encode(b.to_bytes().view_of())?
let decoded: Vec<Vec<u8>> = codec.push_bytes(wire.view_of())?
assert decoded.len() == 1u64
```
