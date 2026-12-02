# src/backup — S-22 Backup & restore (S1, from A008 src/backup)

- `format.ts` — envelope: header (magic "TRPBAK", version, PBKDF2-SHA256 cost, salt, nonce, key check, header checksum) +
  AES-256-GCM (`@noble/ciphers`). Errors: `not_backup` · `newer_version` · `wrong_password` · `corrupt` · `no_password` ·
  `no_space` · `folder_gone`. `BACKUP_KDF.iterations` is written into each file — time it on the A13 (Phase 3).
- `kdf.ts` — PBKDF2-HMAC-SHA256: native `modules/terpbook-crypto` once it reproduces fixed vectors, else `@noble/hashes`.
- `pack.ts` — zip (fflate): `manifest.json` (schema = drizzle migrations count, SHA-256 per file) + `data.json` (1C `dumpAll`)
  + `files/invoices/…` (PDFs). Unpack checks everything before any write. `pack` / `unpack` (fflate) stay as the reference
  for tests; the app uses `packBackup` / `unpackBackup` (same entries) through `zip.ts` + `codec.ts`.
- perf2 (`codec.ts`, `zip.ts`): DEFLATE + CRC-32, AES-GCM, SHA-256 in native `modules/terpbook-crypto` (off the JS
  thread) once it passes a known-answer self-check, else JS. data.json is built by SQLite (`dumpJson`, byte-identical to
  `JSON.stringify(backupDump)`), checked / counted / restored by SQLite (`countDataJson`, `replaceAllDataJson`: json_each,
  async, one transaction) — never parsed in JS. Restore holds screen refreshes (`suspendLiveUpdates`); S-22 holds Back.
- `service.ts` — `buildBackup`, `recordBackup`, `openBackup` (decrypt + verify), `restoreBackup` (staging folder, rows in one
  transaction via 1C `replaceAllData`, then swap; "Last backup" = the file's date when newer). Phone-only settings
  (`deviceStore.ts`: onboarded, folder, last backup, `device.*` incl. the derived key and the Off / Weekly mode) never go into a
  file and survive a restore.
- `auto.ts` — weekly backup into the picked folder (keeps newest 3); `backupReminderFor(db)` (> 30 days) for S-22 and S3's
  §6 notification.
- `actions.ts` — S-22 buttons (`makeBackupActions(env)`); `index.ts` binds them to the phone (`backupActions`, `useBackupStatus`,
  `setBackupReminderHooks` for S3). `native.ts` — expo-file-system / SAF / picker / sharing / expo-crypto.
- `backgroundTask.ts` — `TaskManager.defineTask`; **import it from the app's `index.ts` above `expo-router/entry`**.
