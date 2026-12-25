# Security Policy

## Reporting a Vulnerability

Report security issues privately through GitHub Security Advisories for this repository:

<https://github.com/Hebilicious/capnp-blood/security/advisories/new>

Do not open a public issue for an unpatched vulnerability. Include a minimal reproducer (message bytes, frame sequence, or RPC call), the `capnp-blood` release or commit, and the Blood compiler version.

## Supported Versions

Security fixes target the latest `v0.2.x` release on `main`.

## Scope and Caveats

- `capnp-blood` is pre-1.0 (`v0.2.0`) and targets pre-alpha Blood (`0.0.21`).
- Neither this library nor the Blood compiler has undergone an independent security audit.
- The core `capnp` package declares `caps: []` and zero dependencies; `capnp.io` uses Blood's pre-alpha networking stack for TCP and Unix sockets.
