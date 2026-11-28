# Editor Extension Boundaries

## Purpose

`@markwhen/editor` is the shared CodeMirror foundation for Meridiem web and
iOS. This document describes where editor features belong as that package is
extracted further.

The goal is one implementation of portable Markwhen editing behaviour without
turning the package into a second application host. A feature is portable when
it depends only on editor state and explicitly supplied data or policy. It is
host-specific when it reaches into a product store, persistence, network,
native bridge, or platform UI.

## Decision

Use three layers:

```text
@markwhen/editor core
  editor construction, document formats, parser field, syntax, diagnostics
             |
shared Markwhen extensions
  date completions, language-aware commands, portable decorations
             |
web or iOS host extensions
  workspace data, settings, collaboration, bridge, platform interaction
```

The core remains deliberately small. Shared extensions are normal CodeMirror
extension factories, not an unbounded plugin runtime. Each host chooses which
of those factories to install and supplies its own configuration.

## Extension placement

| Feature | Home | Reason |
| --- | --- | --- |
| Editor view, text replacement, selection | editor core | Fundamental host-neutral primitives. |
| Markwhen parse state, syntax ranges, parse diagnostics | editor core | Derived only from Markwhen text and parser output. |
| Natural-language date completion | shared Markwhen extension | Its input is the current editor text plus a clock, timezone, and formatting policy. |
| Tags, user snippets, wiki links, file search | web host for now | They require account/workspace data and web settings. |
| Collaboration, storage syncing, uploads | host | They own document truth, networking, and failure recovery. |
| Keybindings, toolbar actions, native bridge messages | host | They vary by platform and input model. |

Date completion is the immediate extraction candidate. Meridiem iOS currently
builds its WebKit bundle from this package, while the web app installs the date
completion source from its own editor configuration. Moving the portable source
here lets both hosts opt in without moving Vue stores or workspace behaviour
into the shared package.

## Contract for shared extensions

Shared factories receive data and policy explicitly. They do not import host
stores or read browser storage themselves.

```ts
export type DateCompletionOptions = {
  now?: () => Date;
};

export const createDateCompletionSource = (
  options?: DateCompletionOptions,
): CompletionSource;

export const createDateCompletionExtension = (
  options?: DateCompletionOptions,
): Extension;
```

The initial source owns the existing Markwhen/Chrono parsing and concrete date
formatting. Its clock is injected so tests can be deterministic. Future host
policy, such as an explicit document timezone, should likewise be passed as a
small value or callback rather than read from a host store.

The exact types can evolve, but these constraints should not:

- no Vue, UIKit, storage, network, account, or document-service imports;
- deterministic results for a supplied text, time, and timezone;
- no hidden global configuration; and
- no persistence or bridge messages as a side effect of computing suggestions.

The host remains responsible for installing the extension and for platform
interaction. On web that includes the `Tab` acceptance keybinding. On iOS,
the completion UI must be usable through touch; it must not depend on a
hardware-keyboard shortcut.

## Composition

Hosts compose the editor from the same core plus an intentionally selected
feature set:

```ts
const sharedMarkwhenExtensions = [
  createMarkwhenSyntaxExtension(),
  createParseMessagesExtension(),
  createDateCompletionExtension(dateCompletionOptions),
];

const webExtensions = [
  ...sharedMarkwhenExtensions,
  createTagCompletions(webTags),
  createWikiLinkCompletions(webWorkspace),
  createSnippetCompletions(webSettings),
];

const iosExtensions = [
  ...sharedMarkwhenExtensions,
  // iOS-only keymaps and WebKit bridge behaviour.
];
```

This is composition inside trusted first-party code, not an extension
capability API. The broader product extension model remains separate: product
extensions must use host-owned, revision-checked document operations and do
not receive a raw `EditorView`.

## Extraction sequence

1. Move the pure Markwhen/Chrono date search and concrete date formatting into
   `@markwhen/editor`, then have both Jump and autocomplete consume it.
2. Add focused tests for the shared helpers and completion source; inject the
   clock so relative-date tests do not depend on the current day.
3. Install it in the iOS WebKit entrypoint and verify that a typed `tomorrow`
   offers and inserts the same concrete date string as web.
4. Retain web-only completion sources in the web host. Extract another source
   only after its dependencies can be represented by a small explicit
   contract.

## Acceptance criteria for date completion

- A fixed clock and timezone yield identical suggestions in web and iOS.
- Choosing a suggestion replaces the typed date phrase and preserves the
  current Markwhen insertion syntax (including `: `).
- The completion list is reachable and selectable on an iPhone touch keyboard.
- Markdown documents do not receive Markwhen date completions.
- The source has no dependency on Vue stores, `localStorage`, native messages,
  or persistence.
