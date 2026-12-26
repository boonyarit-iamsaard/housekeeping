# Chromium is the only supported browser engine

The app's one user runs it in Chrome or Edge on desktop and phone, all of which
are Chromium, so we support only the Chromium engine. The browser tests run in
Chromium alone, and a failure that appears only in WebKit or Firefox is not a
defect to fix. This matches the sibling project `bookkeeping` (its ADR 0007).

## Considered options

- Testing in WebKit and Firefox too: rejected. It guards engines nobody uses, and
  in `bookkeeping` WebKit was the suite's only source of intermittent failures.

## Consequences

- Revisit if the app is used on an iPhone or iPad, where a Home Screen install
  runs on WebKit, or in desktop Safari or Firefox.
