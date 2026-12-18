# LIBRA Dewey Advisor V2 — External ISBN & Metadata Fallback

Scope: frontend-only, staged feature branch. It does not modify the deployed Google Apps Script, Sheets data, or private catalogue.

## Why this exists

Old LIBRA (libra.js) depended on a private reference catalogue, so unregistered books often returned "Tiada padanan". Old Auto DDC used broad word matching and might guess class 700 without adequate evidence.

## Changes

- libra-external-ddc.js: validate ISBN, use Open Library ISBN/title and Google Books metadata, keep provenance and warnings, infer conservatively where no catalogue DDC is available.
- libra.js: add "Cari Buku Luar", synopsis, fiction/nonfiction and language fields, provide manual DDC application with confirmation.
- libra-register-ddc.js: replace broad Auto DDC button behaviour, add optional synopsis entry, never silently overwrite a teacher's DDC.
- index.html and libra.css: load and style the new module.
- tests/libra-external-ddc.test.mjs: 7 offline regression cases.

## Decision hierarchy

1. Exact ISBN Open Library DDC -> high-confidence candidate with source, still requires GPM review.
2. Title-matching bibliographic DDC -> medium-confidence candidate requiring author/edition review.
3. No bibliographic DDC -> rule-based subject/synopsis suggestion marked inference.
4. Ambiguous information -> no automatic number; request synopsis and manual review.
5. Never save DDC until the teacher clicks "Guna Cadangan" and saves the book.

Example Dapur Emak: title alone has no safe automatic DDC. If teacher identifies Malay children's fiction, a broad local literature suggestion is 899.23 (some catalogues use a more specific code such as 899.283). For a cookbook with recipes, consider 641.5. Choose based on contents, not the word 'dapur'.

## Tests

Command: node tests/libra-external-ddc.test.mjs

Seven offline tests use mocked bibliographic API responses and do not represent a live integration test. After reviewing the feature branch, manually check ISBN searches, bad ISBN, title-only ambiguity, synopsis classification, registration field preservation, existing-book review, offline behavior and Android layout.

## Deployment and safeguards

Review draft PR first. Merge to deployed branch only after live testing on a browser. This release needs no Gemini key or Apps Script redeployment. Network/CORS/rate limits at Open Library or Google Books may cause graceful fallback to manual cataloguing.

OCLC owns rights to DDC. This change uses bibliographic references and a small local rule list, without downloading or republishing licensed WebDewey schedules.