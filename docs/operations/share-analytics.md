# Share analytics operations

## Privacy gate and rollout

The reviewed scope and approved notice are recorded in
[`../privacy/share-analytics-review.md`](../privacy/share-analytics-review.md).
The implementation uses only a random first-party browser UUID, and only on an
explicit playback-start event. It does not collect the approved-but-unneeded
URL, User-Agent, IP-derived country, or other browser signals. It stores a
versioned keyed hash for no more than 30 days.

`DEVICE_ANALYTICS_ENABLED` defaults to `false`. Keep it false until the
privacy-review record and public notice are approved for the deployment. The
feature also requires a separate `DEVICE_ANALYTICS_HMAC_KEY`; the service
refuses to start with the flag enabled and no valid HMAC key. To roll out:

1. Provision the two server-only secrets below.
2. Deploy with `DEVICE_ANALYTICS_ENABLED=false` and verify ordinary link-open
   and playback-start counts.
3. Confirm the approved notice is available on `/watch` and `/privacy`, and
   verify opt-out in a clean browser profile.
4. Set `DEVICE_ANALYTICS_ENABLED=true` only after the review gate is satisfied.
   Restart the Node API and verify that opting out still records playback
   without a device hash.

The first-party UUID is kept in local browser storage for at most 30 days. A
storage failure or opt-out omits the identifier; neither blocks playback.

## Secret setup

Generate each key independently:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

- `SHARE_TOKEN_ENCRYPTION_KEY` protects recoverable share URLs with AES-256-GCM.
- `DEVICE_ANALYTICS_HMAC_KEY` protects browser UUIDs with HMAC-SHA-256.
- `DEVICE_ANALYTICS_KEY_VERSION` labels the HMAC version; start at `v1`.

Store secrets in the deployment secret manager or a private server-side `.env`
file. Never commit them, expose them as `VITE_*`, print them in deployment
logs, or reuse one key for both purposes. Limit the database and secret files
to the service account. Keep a protected backup of the token-encryption key
alongside each database backup.

If the token-encryption key is absent or invalid, existing public links still
validate by digest, but new share creation, copy, and replacement fail closed.
Do not restore a database backup without the matching token key.

## Token-encryption key rotation

Rotation re-encrypts all stored token ciphertext without changing digests,
share IDs, labels, or events. The script updates all rows in one SQLite
transaction and writes no plaintext tokens to disk or logs.

1. Stop the Node API so no share mutation can race the rotation.
2. Back up the database and current key securely.
3. Generate a new 32-byte base64url key.
4. Run the rotation script with both keys supplied through the process
   environment (do not paste secrets into shell history):

   ```sh
   APP_DATA_DIR="$APP_DATA_DIR" \
   SHARE_TOKEN_ENCRYPTION_KEY_OLD="$OLD_KEY" \
   SHARE_TOKEN_ENCRYPTION_KEY_NEW="$NEW_KEY" \
   node scripts/rotate-share-token-key.mjs
   ```

5. On success, update `SHARE_TOKEN_ENCRYPTION_KEY` in the secret manager and
   restart the service. Confirm an owner can copy a link and that its public
   URL still resolves.
6. Keep the old key with the protected backups that still require it. If the
   script fails authentication, it rolls back the transaction; leave the
   configured key unchanged and investigate before retrying.

`token_key_version` identifies the ciphertext format, not a key-ring entry.
The rotation script therefore re-encrypts every row before the configured key
is changed.

## HMAC-key rotation

Disable device analytics before changing the HMAC key. Configure a new,
independent key and increment `DEVICE_ANALYTICS_KEY_VERSION` (for example,
`v1` to `v2`), then restart and re-enable only after verification. Existing
hashes remain non-identifying and expire within 30 days; during that window the
same browser may be counted once under each version. A privacy-driven rotation
can instead purge all existing hashes using the rollback procedure below.

## Rollback and privacy deletion

To stop correlation, set `DEVICE_ANALYTICS_ENABLED=false` and restart the API.
Link opens and playback starts continue to be recorded without browser hashes.
Keep the token-encryption key and additive SQLite columns so encrypted links
remain copyable and older digest-only code can still validate public links.

For a privacy rollback that requires immediate deletion, stop the API and run:

```sh
APP_DATA_DIR="$APP_DATA_DIR" node scripts/purge-device-analytics-hashes.mjs
```

The purge removes every device hash, key version, and expiry timestamp in one
transaction. It keeps event rows and their permitted aggregate counts. The
30-day cleanup also runs at API startup and every six hours.

When rolling back application code, retain the encryption key for any later
redeployment. Do not remove ciphertext or additive columns as part of rollback;
older code ignores them and continues digest validation. If restoring a
database backup, restore its matching token-encryption key as well.
