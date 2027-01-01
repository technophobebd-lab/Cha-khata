# ChaKhata v3.3.0 Release Notes

- **Collapsed Danger Zone & Auto-Backup Safety**: Moved *Restore Defaults* and *Clear All Entries* into a collapsed-by-default **Danger Zone** with type-to-confirm (`RESET` / `CLEAR`) and automatic `.json` safety backup snapshots before clearing or resetting.
- **7-Day Recently Deleted Recovery & Backup Freshness**: Added a 7-day **Recently Deleted** soft-delete bin inside Danger Zone so removed entries can be restored after the undo toast expires, plus a **Last backup** freshness indicator next to Drive export.
- **Smarter Undo Stack & Two-Tier Feedback**: Added an in-memory **10-step Undo stack** triggered from the top header, kept the 5.5s countdown Undo toast (with swipe-to-dismiss) for Edit and Delete actions, and replaced Add notifications with a slim 2.5s top pill and row highlight so bottom buttons stay unobstructed.
- **Cleaner Daily Ledger & Compact All-Stores Quick-Tap**: Removed exposed row pencil/trash buttons in favor of tap-to-edit (with Delete inside the sheet) and swipe-left-to-delete, collapsed Quick-Tap Items into a horizontal strip on **All Stores**, added optional **Short Display Names** per store, and enabled 2-line wrapping on item titles.
- **Inline Preset Editing & Variable Prices**: Added store filter pills and inline editing for existing presets inside Manage, plus an optional `askPriceOnTap` toggle for variable-price items that opens the expense keypad focused on the amount field.
- **Rate-Limit-Resilient Update Checker**: Cached GitHub Releases checks in `localStorage` for 6 hours and added a zero-token public Releases redirect/page fallback when GitHub REST API rate limits (`403` / `429`) occur.

> Installs seamlessly over `ChaKhata-v3.2.3.apk` (`com.chakhata.ledger`) and preserves full compatibility with all existing local ledger entries and `v3.2.3` JSON backups.
