---
title: RPC and pipelining
description: "How RpcEndpoint works: calls, answers, promise pipelining, cancellation, promise resolution, embargoes and streams."
---

# RPC and pipelining

`RpcEndpoint` is one side of a two-party Cap'n Proto connection. It does no I/O. Frames from the peer go in through `receive_frame`, frames for the peer come out of `take_outgoing`, and `take_events` tells your program what happened. You can run both sides in one test with no socket, and that is what the code on this page does.

The blocks on this page run in order, as one program.

## Bootstrap

The server exports a capability and names it as the bootstrap. The client asks for it.

```blood
let client: capnp.RpcEndpoint = capnp.RpcEndpoint.new(capnp.Limits.default())
let server: capnp.RpcEndpoint = capnp.RpcEndpoint.new(capnp.Limits.default())
let gate_id: u32 = server.export_cap()
server.set_bootstrap(gate_id)

let (_, gate): (u32, capnp.RpcCapHandle) = client.bootstrap()?
```

`bootstrap` returns at once. `gate` is a `Promised` handle, and you can call it before the server answers.

## Pipeline calls

`call` takes the target, the interface ID and method number from the schema, the params as a message, and the capabilities that the params carry. It returns a question ID. `RpcEndpoint.pipeline` turns that ID and a pointer field of the future result into a handle:

```blood
let auth: u32 = client.call(gate, 0x1001u64, 0u16, Vec.new(), Vec.new())?
let session: capnp.RpcCapHandle = capnp.RpcEndpoint.pipeline(auth, 0u16)
let work: u32 = client.call(session, 0x1002u64, 1u16, Vec.new(), Vec.new())?

let burst: Vec<Vec<u8>> = client.take_outgoing()
assert burst.len() == 3u64
```

The three frames are `Bootstrap`, `Call` and `Call`. The second `Call` says "the capability in pointer 0 of the answer to `auth`", and the server fills it in. Without pipelining, the client would wait for each `Return` before it could send the next frame, which costs three round trips.

`pipeline` takes one pointer field. For a capability deeper in the result, build `RpcCapHandle.Promised` yourself with the path in `transform`.

## Answer calls

Give the frames to the server. Each call that has a target becomes an `IncomingCall` event:

```blood
for frame in burst {
    server.receive_frame(frame.view_of())
}

let session_id: u32 = server.export_cap()
for ev in server.take_events() {
    if ev is .IncomingCall { answer_id, export_id, send_results_to, .. } {
        assert export_id == gate_id
        let results: capnp.MessageBuilder = capnp.MessageBuilder.new()
        let root: capnp.StructBuilder = results.init_root_struct(0u16, 1u16)?
        root.set_cap(mut results, 0u16, 0u32)?

        let caps: Vec<capnp.RpcCapHandle> = Vec.with_capacity(1u64)
        caps.push(capnp.RpcCapHandle.Exported { export_id: session_id })
        server.return_results(answer_id, results.to_bytes(), caps, send_results_to)?
    }
}
```

`set_cap` stores an index into `caps`, not an export ID. This loop sees one event, because the endpoint holds the second call until the first has an answer. `return_results` then releases it, aimed at the session:

```blood
for ev in server.take_events() {
    if ev is .IncomingCall { answer_id, export_id, method_id, send_results_to, .. } {
        assert export_id == session_id && method_id == 1u16
        let results: capnp.MessageBuilder = capnp.MessageBuilder.new()
        let root: capnp.StructBuilder = results.init_root_struct(1u16, 0u16)?
        root.set_u64(mut results, 0u64, 42u64)?
        server.return_results(answer_id, results.to_bytes(), Vec.new(), send_results_to)?
    }
}
```

Keep calling `take_events` until it returns nothing, because an answer can release more calls. To refuse a call, use `return_exception`. The calls pipelined on it then fail with the same exception.

## Read the results

```blood
for frame in server.take_outgoing() {
    client.receive_frame(frame.view_of())
}

let answer: u64 = 0u64
for ev in client.take_events() {
    if ev is .QuestionReturned { question_id, outcome } {
        if question_id == work && outcome is .Results { content, .. } {
            let msg: capnp.Message = capnp.Message.from_bytes(content.view_of(), capnp.Limits.default())?
            answer = msg.read_root_struct()?.get_u64(msg, 0u64)?
        }
    }
}
assert answer == 42u64
```

A `QuestionReturned` outcome is `Results`, `Exception`, `Canceled`, `ResultsSentElsewhere` or `TakeFromOtherQuestion`.

## Finish and cancel

When a `Return` arrives, the endpoint sends `Finish` for you. To give up on a call before it returns, cancel it:

```blood
let session_cap: capnp.RpcCapHandle = capnp.RpcCapHandle.Imported { import_id: session_id }
let slow: u32 = client.call(session_cap, 0x1002u64, 2u16, Vec.new(), Vec.new())?
client.cancel_question(slow)?
```

The server gets `AnswerCanceled` and should stop the work. It still has to answer, with `return_canceled` or with results if they were ready, so that both sides can forget the call.

`release_import` tells the peer that you no longer need a capability. The side that exported it holds a reference too, and gives it up with `drop_export`. When both are gone, that side gets `ExportReleased`.

## Resolve

A server can hand out a capability before it knows which one it is. Export it with `export_promise`, and settle it later:

```blood
let pending_id: u32 = server.export_promise()
server.resolve_promise_cap(pending_id, capnp.RpcCapHandle.Exported { export_id: session_id })?
```

A client that holds the promise gets `PromiseResolved`, and its later calls on the same handle go to the new target. If the promise resolves to one of the client's own exports, the resolution is `Export`. `RpcEndpoint` only sends calls to the peer, so from then on call that object in your own program.

## Disembargo

When a promise resolves to a capability that lives on your own side, calls you sent earlier are still on their way through the peer. A call made directly to the local object could overtake them. `Disembargo` is the marker that tells you the old path is empty.

`send_disembargo` sends the marker and returns an embargo ID. The peer's endpoint echoes it without involving its program, and you get `DisembargoCompleted`:

```blood
let embargo: u32 = client.send_disembargo(capnp.RpcMessageTarget.ImportedCap { id: pending_id })?
```

The endpoint does not hold your calls in between. Queue them yourself until the event arrives.

## Streams

A method declared `-> stream` in the schema sends many small calls without waiting for each. A stream counts the calls in flight, so you can stop at a window of your choice:

```blood
let upload: u32 = client.new_stream()
for _ in 0u64..3u64 {
    client.call_stream(upload, session_cap, 0x1002u64, 3u16, Vec.new(), Vec.new())?
}
assert client.stream_in_flight(upload) == 3u64
```

Each answer gives a `StreamAck` event and lowers the count. After the first error, `stream_error` returns it, and `call_stream` fails later calls on that stream without sending them.

## Close

`send_abort` tells the peer why and closes the endpoint. A frame that does not decode does the same. Each open question then returns an `Exception`, and the last event is `Aborted`.
