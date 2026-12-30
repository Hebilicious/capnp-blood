# The capnp-blood site

The homepage and the docs page at <https://capnp-blood.hebilicious.workers.dev>, built with [VapoPress](https://github.com/Hebilicious/vaporpress) and [cssforge](https://github.com/Hebilicious/cssforge).

```sh
pnpm install
moon run site:dev         # live reload
moon run site:build       # dist/ and .cloudflare/output/
moon run site:typecheck
moon run site:test        # the WebAssembly module
moon run site:wasm        # build src/vein.wasm from vein/ (also runs automatically for dev, test, and build)
```

- `content/` holds the pages. `%CAPNP_VERSION%` and `%BLOOD_VERSION%` in a page become the versions of `package.blood` and `.prototools`.
- `cssforge.config.ts` holds the design tokens, and `src/` the layout, the styles and the components.
- `src/vein/` draws the homepage demo with WebGL2 and handles the pointer, and `vein/` is the Blood side of it: a client and a server that exchange real frames. `src/wire.ts` runs it in the browser from `src/vein.wasm`.
- `art/banner.svg` is the header of the repository's `README.md`.

## Deployment

Workers Builds is connected to the Worker `capnp-blood` and runs `scripts/cloudflare-workers-builds.sh` from the root of the repository. It starts when a commit changes the site or a file that the site reads.

| Branch | Commands | URL |
| --- | --- | --- |
| `main` | `build`, then `deploy` | <https://capnp-blood.hebilicious.workers.dev> |
| any other | `preview-build`, then `preview` | `https://<branch>-capnp-blood.hebilicious.workers.dev` |

To deploy a preview by hand, set `CLOUDFLARE_ACCOUNT_ID` and run `bash site/scripts/cloudflare-workers-builds.sh preview-build && bash site/scripts/cloudflare-workers-builds.sh preview`.
