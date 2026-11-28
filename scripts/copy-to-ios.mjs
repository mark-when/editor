import { cp, mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const editorRoot = path.resolve(here, "..");
const source = path.join(editorRoot, "dist-ios");
const destination = path.resolve(editorRoot, "../../private/meridiem-ios/Meridiem/Resources/Editor");
const fontSource = path.join(editorRoot, "ios-assets/fonts");
const fontDestination = path.join(destination, "fonts");

await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
await cp(source, destination, { recursive: true });
await cp(fontSource, fontDestination, {
  recursive: true,
  filter: (sourcePath) => path.basename(sourcePath) !== ".DS_Store",
});
