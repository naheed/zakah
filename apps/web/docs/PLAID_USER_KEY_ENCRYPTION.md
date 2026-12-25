# Encryption of Saved Assets, Bank Data and Donations

**Last updated:** December 2026
**Related:** [SECURITY.md](SECURITY.md), [ENGINEERING_DESIGN.md](ENGINEERING_DESIGN.md), [COPY_FRAMING.md](COPY_FRAMING.md)

## What is encrypted

The browser encrypts these rows before it saves them, with AES-256-GCM. The values are together in `encrypted_payload`, and the columns that used to hold them get a stand-in, such as `🔒` or `0`. The list of columns is `HIDDEN_COLUMNS` in `supabase/functions/_shared/savedData.ts`.

| Table | Hidden |
|---|---|
| `asset_accounts` | Bank, account name, number, type |
| `asset_snapshots` | Statement date, total |
| `asset_line_items` | Description, amount, categories |
| `plaid_items` | Bank |
| `plaid_accounts`, `plaid_holdings` | Names, types, number, balances, prices, quantities |
| `donations` | Amount, recipient, date, notes, receipt |
| `zakat_years`, `hawl_settings` | Dates, amount due |

These stay readable: ids, owner, the times when a row was saved, currency, calendar type, how an account was added, and status. The server therefore can't sort or filter by a hidden value. The browser does.

The Plaid `access_token` is separate. The server encrypts it with `PLAID_ENCRYPTION_KEY`, because the server must use it to end the connection.

Saved calculations have their own key, which stays in the browser (`useEncryptionKeys`).

## The key

Each account has one key, in `user_profiles`. `src/lib/accountKey.ts` is the only code that writes it.

- **Managed (default):** `managed_key` holds the key. Row level security limits it to the owner. We store the key, so we must not say that we are unable to read the data.
- **Recovery phrase (Sovereign):** `encrypted_master_key` holds the same key, locked with 12 words. We can't open it. A device keeps the opened key until sign-out.

Losing or replacing the key loses the data, so:

- A key that exists is never replaced. A database trigger enforces this for `managed_key`.
- A failed request never counts as "no key yet".
- A phrase takes effect only when the person confirms that they saved it.
- The key is deleted only by "Delete All Data", after the data itself.

## Bank connection

1. The browser gets the account's key. Without it, the connection does not start.
2. `plaid-exchange-token` stores the encrypted token, and returns accounts and holdings. It stores and logs none of them, nor the bank's name.
3. The browser encrypts and saves them.

## Rows from before encryption

- The website reads both forms. After sign-in it encrypts the person's earlier rows. It opens each result again and compares it before it replaces a readable value.
- `encrypt-saved-data` does the same for people who have not come back. Run it by hand. It only counts unless the body is `{"apply": true}`, and it is safe to run again:

  ```bash
  curl -X POST "https://<project-ref>.supabase.co/functions/v1/encrypt-saved-data" \
    -H "x-encrypt-secret: <ENCRYPT_SAVED_DATA_SECRET>" -H "Content-Type: application/json" -d '{}'
  ```

- People with a recovery phrase are skipped there (`waitingForPhrase`). Their rows are encrypted when they sign in and enter it.
- Database backups keep readable values until they expire.
