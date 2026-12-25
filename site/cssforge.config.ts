import { defineConfig } from "@hebilicious/cssforge";

export default defineConfig({
  colors: {
    palette: { value: {} },
    theme: {
      value: {
        dark: {
          value: {
            site: {
              value: {
                background: "#090909",
                surface: "#141312",
                line: "#34312f",
                paper: "#f4efe6",
                text: "#d2cec8",
                muted: "#a6a19b",
                accent: "#dc1f3a",
                ink: "#dc1f3a",
                link: "#f4475f",
                sand: "#e5b587",
                straw: "#e4cf9c",
              },
              settings: { variantNameOnly: true },
            },
          },
        },
      },
    },
  },
});
