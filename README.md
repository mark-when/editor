# Markwhen editor

A shared CodeMirror foundation for Meridiem web and iOS. It deliberately contains no Vue, application stores, network access, persistence, or collaboration transport.

See [Editor Extension Boundaries](EXTENSIONS.md) for the intended separation
between the common editor, portable Markwhen extensions, and host-specific
features.

`src/index.ts` is the host-facing library surface. It creates editor views, applies document changes, and provides the Markwhen parse field plus syntax and parse-message decorations. `npm run build` produces its ESM package and declarations in `dist`; web hosts install the versioned package from npm. CodeMirror stays in peer dependencies so the host and editor share compatible state and view instances. iOS consumes the standalone bundle in `src/main.ts`.

The host sends commands through `window.meridiemEditor.receive(command)`. The bundle emits `ready`, `textChanged`, `selectionChanged`, `parseResult`, and `state` through the WebKit `meridiemEditor` message handler.

```sh
npm install
npm run build
npm run bundle:ios
```

`bundle:ios` creates a separate WebKit bundle in `dist-ios` and copies it into `../../private/meridiem-ios/Meridiem/Resources/Editor` for inclusion in the Xcode target.

`npm pack` runs the checked build through `prepack`. The npm payload contains
only the library, declarations, package metadata, and this README; the iOS
standalone build remains a source-development command.
