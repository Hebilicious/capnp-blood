# Agent instructions for this repository

## Source of truth
- **Single source of truth over ADRs:** Code, wire-interop tests against the reference `capnp` compiler (`testdata/`), `AGENTS.md`, and `README.md` own what `capnp` does. Never duplicate them in an ADR.
- **Keep docs and skills in sync:** Any change that adds, removes, or alters wire codecs, framing, RPC semantics, or transport APIs updates `README.md` and `AGENTS.md` in the same change set.
- **Anti-ADR-slop rules (`context/decisions/NNNN-title.md`):**
  - **Never create an ADR unasked.** Offer an ADR in chat when a decision is hard to reverse and resolves a real trade-off, and write nothing until the owner approves.
  - **Owner-reviewed only on `main`.** Unreviewed AI-written ADRs, session diaries, commit logs, and WIP status notes never go on `main`.

## Architecture
- **Core package (`capnp`, root `package.blood`):** Pure-Blood, zero-dependency, capability-free sans-I/O Cap'n Proto wire format (multi-segment messages, struct/list/far/capability pointers, canonicalization), unpacked and packed framing, `rpc.capnp` codecs, and Level 1 two-party RPC state machine (`RpcEndpoint` with 1-RTT multi-hop promise pipelining and `-> stream`).
- **Optional transport package (`capnp.io`, `packages/capnp-io/`):** Linear `FdTransport` (TCP and Unix sockets) and `FrameCodec` over `std.sys.Net` / `std.sys.Poll`, keeping the core `capnp` package free of OS/network capabilities.
- **Correctness bar:** Zero runtime traps on malformed, truncated, cyclic, or hostile inputs; strict `max_message_bytes`, `traversal_limit_words`, and `nesting_limit` enforcement; byte-for-byte interop verified against `capnp encode` / `capnp decode` (`--packed` and unpacked).

## Toolchain
- **proto installs tools (`.prototools`); Moon runs every check and test (`moon run <task>`).** Never install dev toolchains outside proto.
- **Write repository scripts in Nushell (`.nu`, pinned in `.prototools`) instead of bash whenever possible**, and run every script through Moon.
- Blood checks and lints must pass with zero warnings and zero findings (`ok: 0 lint findings`). Never silence or disable a lint rule to make code pass.

## Worktrees and branches
- Every session works in its own worktree (`.worktrees/<branch>`) on its own branch.
- The main worktree (`/home/heb/GitHub/capnp-blood`) always stays clean.

## Branches and pull requests
- Repository: `Hebilicious/capnp-blood` (public). Never work directly on `main`: every change reaches `main` through a squash-merged pull request with a semantic title (`type(scope): subject`).
- **One issue = one branch and one pull request.** Stack dependent layers with `gh stack`.
- Push the branch and open a pull request before handoff; its body states the evidence and ends with `Refs: <issue id>`.
- Merge only after the owner accepts the work, or when the owner's current message says to merge without review.
- **"Merge" is atomic:** merge the pull request, pull `main` (`git -C /home/heb/GitHub/capnp-blood pull --ff-only origin main`), verify CI is green on `main`, and remove the worktree.

## Releases
- Releases are managed by **Kazix** (`kazix.pkl`, hosted `kazix-app` webhook mode). Never edit `version` in `package.blood` or `CHANGELOG.md` by hand; merge the Kazix release pull request (`kazix-release/main`).

## Projects
- Keep `README.md` focused on what a user needs: install, examples, public API, Level 1 RPC scope, and entry commands. Never mirror `moon.yml` or enumerate every source file in `README.md`.

## Conventions
- Check changes against `.agents/skills/` guidance (`implement`, `integrate`, `pr`, `gh-stack`, `testing`, `code-review`, `razor`, `no-comments`, `writing-for-agents`, `unslop`).

## Temporary files
- Put scratch files in `.tmp/` at the repository root (git-ignored) and delete only the paths you created when done.

We use Quadratique for issues: every task is an issue there. Use the `quadratique` skill (`.agents/skills/quadratique/SKILL.md`) for anything about tasks.
