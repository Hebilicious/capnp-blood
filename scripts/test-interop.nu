#!/usr/bin/env nu

def assert-eq [actual, expected, label: string] {
  if $actual != $expected {
    let detail = if ($actual | describe) == "string" and ($expected | describe) == "string" {
      $"\n  expected: ($expected)\n  actual:   ($actual)"
    } else {
      $" (expected ($expected | describe) len=($expected | bytes length), got ($actual | describe) len=($actual | bytes length))"
    }
    error make {
      msg: $"interop mismatch for ($label)($detail)"
    }
  }
}

def main [] {
  if (which capnp | is-empty) {
    error make { msg: "capnp CLI not found in PATH; install capnproto" }
  }

  let work_dir = ($env.PWD | path join ".tmp/capnp-interop")
  mkdir $work_dir
  let driver = ($work_dir | path join "interop-driver")
  let db_dir = ($env.PWD | path join ".blood/interop")
  let schema = "testdata/interop.capnp"

  try {
    ^blood --db $db_dir build capnp_interop.main -o $driver

    let blood_full = (^$driver emit-full | into binary)
    let blood_full_packed = (^$driver emit-full --packed | into binary)
    let blood_multi = (^$driver emit-full --multi-segment | into binary)
    let blood_multi_packed = (^$driver emit-full --multi-segment --packed | into binary)

    let text_unpacked = ($blood_full | ^capnp decode --short $schema InteropMessage | str trim)
    let text_packed = ($blood_full_packed | ^capnp decode --packed --short $schema InteropMessage | str trim)
    let text_multi = ($blood_multi | ^capnp decode --short $schema InteropMessage | str trim)
    let text_multi_packed = ($blood_multi_packed | ^capnp decode --packed --short $schema InteropMessage | str trim)

    assert-eq $text_packed $text_unpacked "Blood packed vs unpacked decode text"
    assert-eq $text_multi $text_unpacked "Blood multi-segment vs single-segment decode text"
    assert-eq $text_multi_packed $text_unpacked "Blood multi-segment packed vs unpacked decode text"

    for needle in [
      'boolTrue = true'
      'boolDefaultTrue = false'
      'int8Val = -120'
      'uint8Val = 250'
      'int16Val = -30000'
      'uint16Val = 60000'
      'int32Val = -2000000000'
      'uint32Val = 3735928559'
      'int64Val = -5000000000000'
      'uint64Val = 81985529216486895'
      'float32Val = -12.5'
      'float64Val = 1234.625'
      'note = "union-text-payload"'
      'textVal = "hello capnp UTF-8 caf'
      'voidList = [void, void, void, void, void]'
      'boolList = [true, false, true, true, false, false, false, true, false, true, true]'
      'uint8List = [0, 1, 127, 128, 255]'
      'uint16List = [0, 256, 65535]'
      'uint32List = [10, 200000, 4294967295]'
      'uint64List = [0, 1, 9876543210123456]'
      'label = "child-one"'
      'label = "first"'
      'label = "second"'
    ] {
      if not ($text_unpacked | str contains $needle) {
        error make { msg: $"capnp decode output missing expected substring: ($needle)" }
      }
    }

    let cpp_full = ($text_unpacked | ^capnp encode $schema InteropMessage | into binary)
    let cpp_full_packed = ($text_unpacked | ^capnp encode --packed $schema InteropMessage | into binary)
    let cpp_multi = ($text_unpacked | ^capnp encode --segment-size=64 $schema InteropMessage | into binary)
    let cpp_multi_packed = ($text_unpacked | ^capnp encode --segment-size=64 --packed $schema InteropMessage | into binary)

    $cpp_full | ^$driver verify-full
    $cpp_full_packed | ^$driver verify-full --packed
    $cpp_multi | ^$driver verify-full
    $cpp_multi_packed | ^$driver verify-full --packed

    let cpp_flat_from_blood_pack = ($blood_full_packed | ^capnp convert packed:flat | into binary)
    let blood_full_flat = ($blood_full | bytes at 8..)
    assert-eq $cpp_flat_from_blood_pack $blood_full_flat "capnp convert packed:flat on Blood packed frame"

    let blood_unpacked_from_cpp_pack = ($cpp_full_packed | ^$driver unpack | into binary)
    assert-eq $blood_unpacked_from_cpp_pack $cpp_full "Blood unpack on C++ capnp packed frame"

    let blood_unpacked_from_cpp_multi_pack = ($cpp_multi_packed | ^$driver unpack | into binary)
    assert-eq $blood_unpacked_from_cpp_multi_pack $cpp_multi "Blood unpack on C++ capnp multi-segment packed frame"

    let blood_packed_from_cpp = ($cpp_full | ^$driver pack | into binary)
    assert-eq $blood_packed_from_cpp $cpp_full_packed "Blood pack vs C++ capnp encode --packed byte-for-byte"
    let blood_multi_packed_from_cpp = ($cpp_multi | ^$driver pack | into binary)
    assert-eq $blood_multi_packed_from_cpp $cpp_multi_packed "Blood multi-segment pack vs C++ capnp encode --packed byte-for-byte"
    let cpp_flat_roundtrip = ($blood_packed_from_cpp | ^capnp convert packed:flat | into binary)
    let cpp_full_flat = ($cpp_full | ^capnp convert binary:flat | into binary)
    assert-eq $cpp_flat_roundtrip $cpp_full_flat "Blood pack -> capnp convert packed:flat round-trip"

    let blood_defaults = (^$driver emit-defaults | into binary)
    let blood_defaults_packed = (^$driver emit-defaults --packed | into binary)
    let defaults_text = ($blood_defaults | ^capnp decode --short $schema InteropMessage | str trim)
    let defaults_text_packed = ($blood_defaults_packed | ^capnp decode --packed --short $schema InteropMessage | str trim)
    let expected_defaults = "(boolFalse = false, boolTrue = false, boolDefaultTrue = true, int8Val = -7, uint8Val = 42, int16Val = -1234, uint16Val = 54321, int32Val = -100000, uint32Val = 305419896, int64Val = -9876543210, uint64Val = 1147797409030816545, float32Val = 3.5, float64Val = -42.25, choice = (empty = void))"
    assert-eq $defaults_text_packed $defaults_text "Blood defaults packed vs unpacked"
    assert-eq $defaults_text $expected_defaults "Blood defaults decoded text"

    let cpp_defaults = ("()" | ^capnp encode $schema InteropMessage | into binary)
    let cpp_defaults_packed = ("()" | ^capnp encode --packed $schema InteropMessage | into binary)
    $cpp_defaults | ^$driver verify-defaults
    $cpp_defaults_packed | ^$driver verify-defaults --packed

    let blood_union = (^$driver emit-union-number | into binary)
    let blood_union_packed = (^$driver emit-union-number --packed | into binary)
    let union_text = ($blood_union | ^capnp decode --short $schema InteropMessage | str trim)
    let expected_union = "(boolFalse = false, boolTrue = false, boolDefaultTrue = true, int8Val = -7, uint8Val = 42, int16Val = -1234, uint16Val = 54321, int32Val = -100000, uint32Val = 305419896, int64Val = -9876543210, uint64Val = 1147797409030816545, float32Val = 3.5, float64Val = -42.25, choice = (number = 424242))"
    assert-eq $union_text $expected_union "Blood union number decoded text"
    let cpp_unpacked_union = ($blood_union_packed | ^capnp convert packed:binary | into binary)
    assert-eq $cpp_unpacked_union $blood_union "capnp convert packed:binary on single-segment Blood packed frame"
    let cpp_union = ("(choice = (number = 424242))" | ^capnp encode $schema InteropMessage | into binary)
    let cpp_union_packed = ("(choice = (number = 424242))" | ^capnp encode --packed $schema InteropMessage | into binary)
    $cpp_union | ^$driver verify-union-number
    $cpp_union_packed | ^$driver verify-union-number --packed

    for case in [
      { name: "multi-segment full payload", raw: $cpp_multi }
      { name: "Blood multi-segment full payload", raw: $blood_multi }
      { name: "defaults empty struct", raw: $blood_defaults }
      { name: "union number arm", raw: $blood_union }
    ] {
      let blood_canon_framed = ($case.raw | ^$driver canonicalize | into binary)
      let cpp_canon_flat = ($case.raw | ^capnp convert binary:canonical | into binary)

      let hdr_seg_count_minus_one = ($blood_canon_framed | bytes at 0..3)
      assert-eq $hdr_seg_count_minus_one 0x[00000000] $"($case.name): single-segment header"
      let blood_canon_flat = ($blood_canon_framed | bytes at 8..)
      assert-eq $blood_canon_flat $cpp_canon_flat $"($case.name): byte-for-byte canonical parity with capnp convert binary:canonical"

      let orig_decoded = ($case.raw | ^capnp decode --quiet --short $schema InteropMessage | str trim)
      let canon_decoded = ($blood_canon_framed | ^capnp decode --quiet --short $schema InteropMessage | str trim)
      assert-eq $canon_decoded $orig_decoded $"($case.name): canonical output decodes identically with capnp decode"
    }

    print "ok: bidirectional capnp C++ wire interop passed (unpacked, packed, multi-segment, defaults, unions, and byte-for-byte canonicalization)"
  } catch { |err|
    rm -rf $work_dir
    error make { msg: $err.msg }
  }
  rm -rf $work_dir
}
