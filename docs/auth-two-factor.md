# Two-factor authentication

Admins can make a user prove a **second factor** at sign-in, after the
password. Two **channels** are offered:

| Channel | What the user does |
| ------- | ------------------ |
| `email` | Types a 6-digit code sent to their email; it is valid for the minutes admins set (default 10) |
| `passkey` | Confirms with a passkey they enrolled (fingerprint, face or device PIN) |

Both are a second factor: a passkey never signs anyone in on its own,
and neither does a code. Users can't turn 2FA on or off themselves.

## The flow

1. **Password**: `POST /api/auth/sign-in/email`. For a user with
   `twoFactorEnabled`, Better Auth's `twoFactor` plugin drops the session
   it made, sets the signed `two_factor` cookie (the *pending sign-in*,
   35 minutes) and answers `{ twoFactorRedirect: true }`. The frontend
   goes to `/two-factor`.
2. **The page asks what is available**: `GET /api/auth/two-factor/challenge`
   → `{ channels, trustDeviceAllowed, codeTtlMinutes }` (401 without a
   pending sign-in: back to sign-in). With two channels the user picks;
   passkey comes first.
3. **Email**: `POST /two-factor/send-otp` emails the code (Resend, in the
   browser's language, not awaited), then `POST /two-factor/verify-otp
   { code, trustDevice }`. **Passkey**: `POST /two-factor/passkey/options`
   (a WebAuthn challenge over the user's passkeys, 5 minutes), the browser
   signs it, `POST /two-factor/passkey/verify { response, trustDevice }`.
4. **Signed in**: the session cookie is set, the pending sign-in is gone.

Limits: 5 wrong answers per pending sign-in (code and passkey together),
then the password again; Better Auth's rate limit on `/two-factor/*`. Codes
are stored hashed; a new code replaces the previous one.

## What admins set

Per user, on the user's page (**⋯ → Two-factor…**, `PUT
/users/:id/two-factor`, admins only; only a super-admin sets a
super-admin's):

| Field | Column of `auth.user` | What |
| ----- | --------------------- | ---- |
| `enabled` | `two_factor_enabled` | Sign-in asks for a second factor |
| `channels` | `two_factor_channels` (`email,passkey`) | The channels the user may use, at least one |
| `trustDevice` | `two_factor_trust_device` | "Trust this device for 30 days" is offered: that browser skips the second factor |

- **Fallback**: while `passkey` is the only channel and the user has no
  passkey yet, email is offered, so they can sign in once and enroll one.
- **Turning trust (or 2FA) off** deletes the user's trusted devices
  (`trust-device-*` rows of `auth.verification`): every browser asks again.
- **A lost device**: the admin removes the passkey from the user's page
  (`DELETE /users/:id/passkeys/:passkeyId`).
- The change log records the three fields ([Users and roles](auth-users.md)).

For everyone (**Settings → Access → Security**, `GET`/`PUT
/security-settings`, global admins): how long an emailed code is valid,
1 to 30 minutes (`auth.setting`, key `security`). A change applies to the
next code: the plugin stores each code for 30 minutes and the sender
narrows it to the setting.

## Passkeys

Users enroll them on their **Account** page, when the admins allow the
passkey channel (Better Auth's `@better-auth/passkey`, table
`auth.passkey`; enrolling is refused otherwise). The relying party is
`PASSKEY_RP_ID`, default `COOKIE_DOMAIN`: a passkey made on
`sales.cliente.it` works on every app under `cliente.it`. They need
HTTPS (in development, `https://*.dafne.localhost`). Passkey sign-in on
its own (`/sign-in/passkey`, `/passkey/generate-authenticate-options`,
`/passkey/verify-authentication`) is refused: Dafne's own endpoints
check passkeys against the pending sign-in.

## The pieces

| Piece | Where |
| ----- | ----- |
| `twoFactorPluginOptions`, the user fields | `@dafne/auth-options` (`two-factor.ts`) |
| `twoFactorPlugins()`: twoFactor (codes), passkey, `dafneTwoFactor` | `@dafne/backend-auth` (`src/two-factor/`) |
| `dafneTwoFactor`: the challenge, the passkey channel, `twoFactorGuard` | `src/two-factor/plugin.ts` |
| The channel registry (`TWO_FACTOR_CHANNEL_REGISTRY`, `availableChannels`) | `src/two-factor/channels.ts` |
| `getSecuritySettings`, `saveSecuritySettings` | `src/security-settings.ts` |
| `PUT /users/:id/two-factor`, `/security-settings` | `@dafne/backend-users` |
| The contracts | `@dafne/contracts` (`two-factor.ts`, `security-settings.ts`) |
| The `/two-factor` page, Account → Passkeys | `apps/sales-web` |
| `getTwoFactorChallenge`, `verifyTwoFactorPasskey` | `@dafne/frontend-auth/client` |
| The user's 2FA section and dialog, the Security page | `@dafne/frontend-users` |

**`twoFactorGuard`** (a before hook of `dafneTwoFactor`) refuses what users
may not do: `/two-factor/enable` and `/disable` (403
`TWO_FACTOR_ADMIN_MANAGED`; with a session, `send-otp` and `verify-otp`
too, since they would turn 2FA on), TOTP apps and backup codes, passkey
sign-in, enrolling a passkey when not allowed, `send-otp` when email isn't
available (`TWO_FACTOR_CHANNEL_NOT_ALLOWED`), and `trustDevice` when not
allowed (dropped).

`src/two-factor/complete.ts` mirrors what the plugin does once a factor is
proven (its `verifyTwoFactor`, not exported, better-auth 1.7.12): check it
when upgrading Better Auth. `flow.spec.ts` runs the whole flow on Better
Auth's memory adapter.

## Email codes and password resets

An emailed code proves the user can read their mailbox. Dafne has no
"forgot password" by email; if one is added, the mailbox alone would
reset the password and receive the code, and email would no longer be a
second factor: then make passkey the channel of the users who need it.
