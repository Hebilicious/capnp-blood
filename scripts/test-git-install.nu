#!/usr/bin/env nu

def main [] {
  let repo_root = $env.PWD
  let work_dir = ($repo_root | path join ".tmp/smoke-git-install")
  let upstream_dir = ($work_dir | path join "upstream")
  let consumer_dir = ($work_dir | path join "consumer")

  rm -rf $work_dir
  mkdir $upstream_dir
  mkdir ($consumer_dir | path join "src")

  try {
    let files = (^git -C $repo_root ls-files --cached --others --exclude-standard | lines | where { |p| ($p | str length) > 0 })
    for rel in $files {
      let src_path = ($repo_root | path join $rel)
      let dst_path = ($upstream_dir | path join $rel)
      if ($src_path | path exists) or ((^test -L $src_path | complete).exit_code == 0) {
        mkdir ($dst_path | path dirname)
        ^cp -a $src_path $dst_path
      }
    }

    do {
      cd $upstream_dir
      ^git init -q -b main
      ^git config user.name "capnp-blood smoke"
      ^git config user.email "smoke@example.invalid"
      ^git add -A
      ^git commit -q --no-verify -m "chore(smoke): snapshot working tree"
      ^git tag v0.1.0-smoke
    }

    let git_url = $"file://($upstream_dir)"

    "Package {
    name: \"consumer_smoke\"
    deps: []
}
" | save -f ($consumer_dir | path join "package.blood")

    let test_src = 'namespace consumer_smoke

test "external .Git consumer builds, reads, canonicalizes, packs, and runs RPC" {
    let b: capnp.MessageBuilder = capnp.MessageBuilder.new()
    let root: capnp.StructBuilder = b.init_root_struct(2u16, 1u16)?
    root.set_u64(mut b, 0u64, 42u64)?
    root.set_text(mut b, 0u16, "from-git-dep")?
    let wire: Vec<u8> = b.to_bytes()

    let packed: Vec<u8> = capnp.pack_frame(wire.view_of())?
    let unpacked: Vec<u8> = capnp.unpack_frame(packed.view_of(), capnp.DEFAULT_MAX_MESSAGE_BYTES)?
    assert unpacked == wire

    let m: capnp.Message = capnp.Message.from_bytes(wire.view_of(), capnp.Limits.default())?
    let .Ok(canon) = capnp.canonicalize_message(m) else {
        assert false
        return
    }
    let mc: capnp.Message = capnp.Message.from_bytes(canon.view_of(), capnp.Limits.default())?
    let sr: capnp.StructReader = mc.read_root_struct()?
    assert sr.data_words == 1u16
    assert sr.get_u64(mc, 0u64)? == 42u64
    assert sr.get_text(mut mc, 0u16)? == "from-git-dep"

    let client: capnp.RpcEndpoint = capnp.RpcEndpoint.new(capnp.Limits.default())
    let server: capnp.RpcEndpoint = capnp.RpcEndpoint.new(capnp.Limits.default())
    let cap_id: u32 = server.export_cap()
    server.set_bootstrap(cap_id)
    let (_, _): (u32, capnp.RpcCapHandle) = client.bootstrap()?
    for frame in client.take_outgoing() {
        server.receive_frame(frame.view_of())
    }
    assert server.take_outgoing().len() == 1u64
}

priv fn bootstrap_over_tcp() needs { std.sys.Net, std.sys.Poll } fails { capnp.CapnpError } {
    let ip: std.sys.Ipv4Addr = std.sys.Ipv4Addr.from_octets([127u8, 0u8, 0u8, 1u8])
    let listener: capnp.io.TcpListener = capnp.io.TcpListener.bind(std.sys.SocketAddr.V4 { ip, port: 0u16 })?
    defer listener.close()
    let port: u16 = listener.local_port()?
    let mode: capnp.io.FramingMode = capnp.io.FramingMode.Unpacked
    let near: capnp.io.FdTransport = capnp.io.FdTransport.connect_tcp(std.sys.SocketAddr.V4 { ip, port }, mode, capnp.DEFAULT_MAX_MESSAGE_BYTES)?
    defer near.shutdown_and_close()
    let far: capnp.io.FdTransport = listener.accept(mode, capnp.DEFAULT_MAX_MESSAGE_BYTES)?
    defer far.close()

    let client: capnp.RpcEndpoint = capnp.RpcEndpoint.new(capnp.Limits.default())
    let server: capnp.RpcEndpoint = capnp.RpcEndpoint.new(capnp.Limits.default())
    let cap_id: u32 = server.export_cap()
    server.set_bootstrap(cap_id)
    let (question, _): (u32, capnp.RpcCapHandle) = client.bootstrap()?
    assert near.flush_endpoint(mut client)? == 1u64
    assert far.pump_endpoint_once(mut server, .Some(2_000_000_000u64))?
    assert far.flush_endpoint(mut server)? == 1u64
    assert near.pump_endpoint_once(mut client, .Some(2_000_000_000u64))?
    let returned: bool = false
    for event in client.take_events() {
        if event is .QuestionReturned { question_id, .. } {
            returned = question_id == question
        }
    }
    assert returned
}

test "external .Git consumer calls bootstrap over TCP with capnp.io" {
    provide { std.sys.Host } {
        bootstrap_over_tcp()?
    }
}
'
    $test_src | save -f ($consumer_dir | path join "src/smoke_tests.blood")

    do {
      cd $consumer_dir
      $env.BLOOD_PKG_ALLOW_LOCAL = "1"
      ^blood pkg add $git_url --tag=v0.1.0-smoke --path=packages/capnp
      ^blood pkg add $git_url --tag=v0.1.0-smoke --path=packages/capnp-io --name=capnp.io --caps=Net
      ^blood --db .blood/check check
      ^blood --db .blood/test test consumer_smoke
    }

    print "ok: external .Git consumer smoke test passed for capnp and capnp.io"
  } catch { |err|
    rm -rf $work_dir
    error make { msg: $err.msg }
  }
  rm -rf $work_dir
}
