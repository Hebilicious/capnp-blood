import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import cssforge from "@hebilicious/cssforge-unplugin/vite";
import { cloudflare } from "@vaporpress/cloudflare";
import { defineConfig } from "vite";
import { siteFiles, vaporpress } from "vaporpress/vite";
import { highlight } from "./src/highlight.ts";

const path = (file: string) => fileURLToPath(new URL(file, import.meta.url));

const capture = (file: string, pattern: RegExp) => {
  const value = pattern.exec(readFileSync(path(file), "utf8"))?.[1];
  if (value === undefined) throw new Error(`${file} has no match for ${pattern}.`);
  return value;
};

const inserts = {
  "%CAPNP_VERSION%": capture("../package.blood", /version:\s*"([^"]+)"/),
  "%BLOOD_VERSION%": capture("../.prototools", /^blood = "([^"]+)"/m),
  "%ASK_ALL_AT_ONCE%": capture("vein/src/vein.blood", /^(fn ask_all_at_once[\s\S]*?^\})$/m),
};

export default defineConfig({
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
