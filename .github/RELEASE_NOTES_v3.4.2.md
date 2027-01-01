# ChaKhata v3.4.2 Release Notes

- **Live Manual Update Check Fix**: Tapping **Check for Updates** now passes `{ force: true }` to bypass the 6-hour background cache and runs a live `no-store` GitHub Releases request (with zero custom headers and a 10-second timeout) so newly published releases are detected immediately.
- **Clearer In-Flight & Error Feedback**: The **Check for Updates** button disables with a spinning icon and `"Checking..."` label while checking, stamps `"Checked just now"` on fresh success, dynamically resolves `ChaKhata-v*.apk` (with `html_url` fallback) across **Download APK**, **Copy APK Link**, and **Share App Link**, and displays a clear retry message instead of stale timestamps when offline or rate-limited.
- **Background Cache Preserved**: Silent startup update checks continue reusing the 6-hour `localStorage` cache to respect unauthenticated GitHub API limits.
- **Full Data & Signing Continuity**: Kept `com.chakhata.ledger` package ID, strict release keystore signing, all `localStorage` keys, store IDs (`"tea"`, `"grocery"`), JSON/CSV Drive backups, Monthly Report & Excel (`.xlsx`) exports, safe-area layout, and v1 teacup branding intact.
