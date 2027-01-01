# WORDS 01 — Variant Б, implementation candidate

- Base: published v135 / quip@10, `1a40e86fd98aa11a76c8ffbbbff2dc74ca4ca545`.
- Candidate PWA v136. This is a review branch, not authorization to deploy.
- Catalogue: 30,000 general, 20,079 ordinary single words, 30,237 total distinct stable IDs across general and thematic collections. Projection is gzip-compressed and loaded on demand, 60 list rows per page.
- Existing shipped dictionaries, historical editions, manifest and original task IDs remain unchanged. Variant Б uses list, inline mode indicators, centered card and dedicated editor.
- `kvip:words-local:v1` stores sparse local patches, personal cards, and independent drafts. Core entries retain the base edition digest; existing device dictionary and queue retained. Personal cards require explicit activation. A newly started duel, normal team game or whole tournament pins the overlay; previous saves never fall through to the live layer. No overlay is sent to GitHub.
- Backup validates digest, entire catalogue duplicates and conflicting IDs before merging; repeat import does not add entries. Export the original raw data if storage is damaged. Limits prevent unexpectedly oversized saved games.
- Source-contract manifest preserves exact v135 bytes and allows only the reviewed new delta; prior source-contract mutation controls remain active.
- Future catalogue bump: preserve v10 snapshot validation and old projection before adding another base edition. Treat unmatched original IDs or newly conflicting names as repairable conflicts, never silently remap or delete.
- Local proof: production Chromium opened 30,237 records, changed the exact snow word, restored original, blocked the two exact normalized duplicates, and checked 320×568, 360×800, 390×844, 430×932 and 844×390 viewports. New/old pinned regular and mixed thematic pools, backup repeat, hash corruption and personal enable verified in real production VM. This is not physical-phone acceptance.
- Full regression and WebKit/PWA acceptance are pending until the candidate checks finish.
