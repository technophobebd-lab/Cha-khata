# ChaKhata v3.4.1 Release Notes

- **Patch Release Sequence Bump**: Advanced release metadata from `v3.4.0` to `v3.4.1` (`ChaKhata-v3.4.1.apk`) following the published immutable `v3.4.0` GitHub Release so subsequent builds publish cleanly without asset overwrite conflicts.
- **Includes All v3.4.0 Features**:
  - Read-only **Monthly Report** view (header **Report** button & Manage modal) with store breakdown, category shares, and item-wise spend summary.
  - One-tap 6-tab **Excel (`.xlsx`)** export (`Summary`, `Item-Wise`, `Tea Store`, `Grocery Store`, `Grocery Items`, `Cigarettes`).
  - Rate-limit-resilient GitHub Releases updater with 6-hour `localStorage` cache and `releases/latest` fallback.
- **Full Data Compatibility**: Preserved `com.chakhata.ledger` package ID, release keystore signing config, all `localStorage` keys, store IDs (`"tea"`, `"grocery"`), JSON backup/restore compatibility (`v3.2.3`, `v3.3.0`, `v3.4.0`), and Drive JSON/CSV exports.
