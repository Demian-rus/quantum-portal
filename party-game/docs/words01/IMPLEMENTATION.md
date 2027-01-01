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
- PWA v135→v136 verified locally with a real service worker: 157 cached responses including the inventory; failed partial update kept v135 offline, both duel and team RAW were identical after successful update, both resumed offline, the catalogue edited offline, and thematic priority played offline. All three native tournament legs retained the snapshot after restoring the original card. Full GitHub regression and WebKit remain pending.

## Personal categories (owner supplement, Jan 1)
- Permanent default «Мои слова» automatically contains every personal and legacy card; existing built-in cards can also be added by stable ID.
- Create, rename, delete user categories; one card may belong to multiple categories. Removing a category never removes cards.
- View category alone; add a new card from the filtered view or search the whole bank from the category's ＋ action. Full card and editor permit membership changes.
- Categories are local organization, separate from official gameplay categories and theme pools. Existing snapshots are unchanged. Category memberships and drafts are included in backups; old backup schemas migrate to the default group without loss, repeated import is idempotent.
- Locally verified exact new catalogue membership, cross-category same ID, default My Words, duplicate category-name normalization, rename, delete, backup roundtrip, prior snapshot validation and actual Chromium flow including reload.
- Final local PWA test also created a personal category and added the original snow card while offline, then reloaded offline and reopened the category. All 157 verified cache responses and the old duel/team byte-exact checks passed.
- Compact home fit: with both duel and team slots present, all six visible controls stayed inside 320×568, 390×844, and 844×390 and remained ≥44 CSS pixels. Historical UI diagnostics now traverse the actual unified Continue chooser (native tap where applicable), still checking the original RAW and all cache resources.
