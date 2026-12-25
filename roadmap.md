# Current tasks

- [x] Apply the uploaded encrypted-payload columns and managed-key protection SQL; verify all nine columns and the enabled trigger. Root build passed.
- [x] Deploy plaid-exchange-token and encrypt-saved-data from GitHub main `388e844a`; stage unchanged function sources and required helpers. Both unsigned requests returned 401; root build passed.
- [ ] Authorized use of encrypt-saved-data awaits ENCRYPT_SAVED_DATA_SECRET in Project Settings → Secrets. Deployment only; no encryption run was requested or performed.

The SQL review found that the older local web client can attempt to replace a managed key during new-device setup. GitHub main `388e844a` contains account-key reuse and new-device loading changes, but those web changes are not present in this local checkout or verified as published. No unrelated web code was changed for these SQL/deployment requests.

- [x] Apply the supplied own-record deletion policies for zakat years and hawl settings; verify their roles and conditions.
- [x] Deploy fetch-daily-nisab, delete-account, disconnect-banks, and get-referral-stats from verified latest main (`60734e6`), without editing function implementations. Three functions and their shared helpers were copied byte-for-byte into the root deployment folder.
- [x] Verify deployments: all four preflights returned 200; unsigned deletion/disconnection requests returned 401, and empty referral requests returned 400. Root build passed; preserve migration tooling and its dependency repair.

Actual account deletion, bank disconnection, referral results, daily price refresh, and scheduled execution were not exercised. No user records were deleted during verification.