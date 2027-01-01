# КВИП · NEON · SETTINGS & GAMES 01
Stage 1 only. Current production baseline: v136, cdc26172f4a0f7542832957f54c7e7ccc451fb2b.
Open QUIP-NEON-Settings-Games-01.html locally. A/B/C for settings and games are independently selectable. The future catalog and recovery/error/empty states are demonstrative only. No requests, production storage, real file operations, or gameplay edits. Main/Pages unchanged.
## Source audit and action mapping
| Existing control | Prototype action |
|---|---|
| sound-toggle / setSoundIcon | Sound row, one toggle, actual persistence retained in later implementation |
| preferences-rules / rules-backdrop | Rules; approved production help retained |
| preferences-dictionary injected in words-view.js | Words (existing single editor; no duplicate) |
| backup-export | Backup → Create backup |
| backup-import, backup-file | Backup → Restore from file → preview, error, cancel |
| backup-confirm-check, backup-apply, backup-cancel, backup-close | Centered preview and explicit acknowledgment; restore disabled without confirmation |
| backup-open-results | Existing blocked-active-game resolution retained during actual implementation |
| backup-recovery-export, backup-recovery-saved, backup-recovery-clear | Protective copy, export, acknowledgment and separated destructive action |
| backup-status | Context-specific result/error text |
| approvals-count, reports-count | Ratings metrics (same counts and limits) |
| reports-view, reports-export | Ratings → View / Export remarks |
| feedback-share, feedback-download | Ratings → Share / Download JSON; cancel and unsupported states |
| approvals-clear | Ratings → explicit confirmation; remarks remain |
| preferences-back / menu-navigation.js | Header back, Escape and browser back; focus restoration |
| other-games-menu → scene-other-games → other-games-back | Header, current empty illustration, separate future preview only |
The actual profile backup is profiles, confirmed results, achievement facts, showcase, completed tournament history. No active parties, unfinished tournament or settings. Dictionary has a separate backup. Source: profile-backup.js, profile-backup-view.js, card-feedback-view.js, card-reports-view.js, words-view.js. No dynamic other-games-grid population found in production JS; only app.js navigation and six static placeholders in index.html. 
## Visual variants
A thin dividers / left outlined icons; B soft rounded rows matching actual WORDS 01, center confirmations; C frequent controls + collapsible Data/Feedback and two-column future catalog with long card spanning a row. B recommended for settings and games; the owner may choose different variants. Current Others has no launch buttons or fake links.
## QA
150 geometry combinations (A/B/C, five viewports, 100/200%, five screens), three full interaction flows, source reference captures at 390×844 and 320×568. Chromium local passed, zero external requests and page errors. WebKit tested by isolated design-only Actions workflow because cloud shell lacks libgtk-4 and libgraphene. No physical phone.
No production edit or release authorized until owner selection.
