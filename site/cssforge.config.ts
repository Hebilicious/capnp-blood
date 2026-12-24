import { defineConfig } from "@hebilicious/cssforge";

export default defineConfig({
  colors: {
    palette: { value: {} },
    theme: {
      value: {
        dark: {
          value: {
            site: {
              value: { background: "#090909", surface: "#141311", line: "#2b2926", text: "#e3e1dd", muted: "#a39f98", accent: "#e8324c", ink: "#dc1f3a" },
              settings: { variantNameOnly: true },
            },
          },
        },
      },
    },
  },
});
