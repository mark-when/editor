import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  if (mode === "library") {
    return {
      build: {
        outDir: "dist",
        emptyOutDir: true,
        target: "es2020",
        lib: {
          entry: resolve(import.meta.dirname, "src/index.ts"),
          formats: ["es"],
          fileName: "index",
        },
        rollupOptions: {
          external: [
            "@codemirror/autocomplete",
            "@codemirror/state",
            "@codemirror/view",
            "@codemirror/lang-markdown",
            "@markwhen/parser",
            "chrono-node",
            "luxon",
          ],
        },
      },
    };
  }

  return {
    base: "./",
    build: {
      outDir: "dist-ios",
      emptyOutDir: true,
      target: "es2020",
    },
  };
});
