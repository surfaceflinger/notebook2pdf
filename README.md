# Notebook to PDF

An open-source, local-first browser extension that exports Google NotebookLM
conversations, notes and sources to a clean PDF. It is an independent
replacement for the paid "NotebookLM to PDF" extension: no account, no
subscription, no telemetry, no remote code.

## Features

- Adds an **Export PDF** button to the NotebookLM chat header.
- Exports the current conversation, an open note/report, or an open source.
- Optional user messages and citations.
- Keeps headings, lists, tables, code blocks, links, images and KaTeX math.
- Turns NotebookLM citation chips into numbered links and appends a Sources
  list with the cited document names.
- Uses the browser's own print engine, so the PDF matches what the browser
  renders (A4 landscape, same as the original).
- Everything is processed in the browser. Nothing leaves the machine.

## Install

### Chrome, Edge, Brave, Vivaldi

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this directory.
4. Open a notebook on [notebooklm.google.com](https://notebooklm.google.com)
   and click **Export PDF** in the chat header. The toolbar icon opens the same
   dialog if the in-page button is not visible.

### Firefox

Requires Firefox 140 or newer.

Temporary install (disappears when Firefox closes):

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and select `manifest.json`.
3. When Firefox asks for access to `notebooklm.google.com`, allow it.
   Content scripts do not run without that permission.

For a permanent install, package and sign the extension with
[`web-ext`](https://extensionworkshop.com/documentation/develop/getting-started-with-web-ext/)
or submit it to addons.mozilla.org.

## Usage

1. Open a conversation in NotebookLM.
2. Click **Export PDF**.
3. Pick what to export. For chat exports you can include or exclude user
   messages and citations.
4. Click **Export**. A new tab opens with the formatted document and the print
   dialog. Choose **Save as PDF**.
5. If the dialog does not open automatically, click **Print / Save as PDF** in
   that tab.

Only content that NotebookLM has rendered is exported. For long conversations,
scroll up first so older messages are loaded.

## Differences from the paid extension

- No Google sign-in, subscription checks, paywall, analytics or error reporting.
- PDF generation goes through the browser print dialog instead of a silent
  automatic download.
- Not implemented: DOCX, Markdown, HTML, TXT, CSV, Anki, PPTX, SVG/PNG,
  mindmap/slides/flashcard/quiz exports, batch export of many notes or sources,
  and citation hover previews. Citations are still numbered and listed.
- Images that exist only as page-scoped `blob:` URLs, or source pages rendered
  inside a canvas/iframe, may not appear in the PDF.

## How it works

This is a Manifest V3 extension without a background worker, so the same
manifest loads in Chrome and Firefox.

- `src/content.js` runs on NotebookLM, injects the button and dialog, extracts
  the rendered DOM into a clean standalone document, and stores it in
  `chrome.storage.local`.
- The extension then opens `src/print.html`, a web-accessible extension page.
  That page renders the document with KaTeX styles and calls `window.print()`.
- `src/print.css` contains the print layout.

No code from the proprietary extension was copied. Its DOM selectors and
export flow were inspected only to understand how NotebookLM exposes the
content.

## Development notes

The scrapers depend on NotebookLM's current DOM:

- Chat: `section.chat-panel`, `.chat-message-pair`,
  `.from-user-container`, `.to-user-container`
- Citations: `button.citation-marker` with `span[aria-label="N: Source title"]`
- Notes/reports: `section.studio-panel form.note-form`,
  `artifact-viewer .artifact-content`
- Sources: `section.source-panel source-viewer .elements-container`

If Google changes the markup, update `src/content.js`. The extension has no
build step; reload it from the extensions page after editing.

The export flow was tested end-to-end in Chromium 158 and Firefox 161 against a
mock of NotebookLM's rendered DOM (chat, note and source modes, citations,
KaTeX, tables, code and images).

## License

MIT. See `LICENSE`.

KaTeX is bundled under the MIT license; see `vendor/katex/LICENSE`.
