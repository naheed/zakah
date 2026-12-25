# Current tasks

- [x] Apply the supplied own-record deletion policies for zakat years and hawl settings; verify their roles and conditions.
- [x] Deploy fetch-daily-nisab, delete-account, disconnect-banks, and get-referral-stats from verified latest main (`60734e6`), without editing function implementations. Three functions and their shared helpers were copied byte-for-byte into the root deployment folder.
- [x] Verify deployments: all four preflights returned 200; unsigned deletion/disconnection requests returned 401, and empty referral requests returned 400. Root build passed; preserve migration tooling and its dependency repair.

Actual account deletion, bank disconnection, referral results, daily price refresh, and scheduled execution were not exercised. No user records were deleted during verification.