import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import cssforge from "@hebilicious/cssforge-unplugin/vite";
import { cloudflare } from "@vaporpress/cloudflare";
import { defineConfig } from "vite";
import { siteFiles, vaporpress } from "vaporpress/vite";
import { Lane } from "./src/vein/lane.ts";
import { instantiate } from "./src/wire.ts";
import { highlight } from "./src/highlight.ts";

const path = (file: string) => fileURLToPath(new URL(file, import.meta.url));

const capture = (file: string, pattern: RegExp) => {
  const value = pattern.exec(readFileSync(path(file), "utf8"))?.[1];
  if (value === undefined) throw new Error(`${file} has no match for ${pattern}.`);
  return value;
};

const inserts = {
  "%CAPNP_VERSION%": capture("../packages/capnp/package.blood", /version:\s*"([^"]+)"/),
  "%BLOOD_VERSION%": capture("../.prototools", /^blood = "([^"]+)"/m),
};

const replay = await instantiate(readFileSync(path("src/vein.wasm")));
const results = [false, true].map(pipelined => {
  const lane = new Lane(replay, pipelined);
  while (lane.press()) {
    while (lane.status.ready) lane.press();
    while (lane.cells.length) lane.advance(1);
  }
  if (!lane.status.done) throw new Error("The demo did not return a photo.");
  return lane.status;
});

export default defineConfig({
  define: { __VEIN_RESULTS__: JSON.stringify(results) },
  plugins: [
    cssforge({ config: path("cssforge.config.ts") }),
    vaporpress({
      root: path("."),
      app: "src/app.ts",
      pages: "content",
      disablePlugins: ["acidcat"],
      site: "https://capnp-blood.hebilicious.workers.dev",
      markdown: {
        highlight,
        transformSource: (source) => Object.entries(inserts).reduce((text, [name, value]) => text.replaceAll(name, value), source),
      },
      headHtml: '<meta name="color-scheme" content="dark"><meta name="theme-color" content="#090909"><link rel="icon" href="/favicon.svg" type="image/svg+xml">',
      plugins: [
        siteFiles({ strict: true, cards: false, image: "src/card-image.ts" }),
        cloudflare({ worker: { name: "capnp-blood", compatibilityDate: "2026-12-01", workersDev: true } }),
      ],
    }),
  ],
});
