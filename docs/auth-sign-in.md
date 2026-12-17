# Sign-in and sessions

The [auth app](auth.md) signs users in with Better Auth's email and
password, for every app. The options are split in two:
`@dafne/auth-options` holds those that need no database nor environment
(shared with the frontend, which imports only their type), and
`createAuth` (`@dafne/backend-auth`) adds the database, the secret, the
URLs and the hooks.

## Signing up and in

- **Email and password**, with a verified email: sign-in fails with
  `EMAIL_NOT_VERIFIED` until the user clicks the link.
- **The verification email** is sent with Resend (`RESEND_API_KEY`), in the
  language of the browser that asked (`en`, `it`), on sign-up and again on
  each sign-in of an unverified user. It isn't awaited, so the response
  time doesn't tell whether the email exists. Clicking the link signs the
  user in, on the frontend's `/verify-email`.
- **A second factor**, for the users admins choose: a code by email or a
  passkey, after the password ([Two-factor authentication](auth-two-factor.md)).
- **A new user** (signed up, or created by an admin without an app) gets
  the apps of `DEFAULT_APPS` in `app_access`, as `admin` if they're a
  global admin, else `user`. One an admin creates from a web app gets
  only that app ([App access](auth-users.md#app-access)).
- **Profile**: `firstname` and `lastname` (required, up to 127
  characters; `name` is both), and an avatar in `user.image`: a PNG, JPEG
  or WebP data URL of at most 60,000 characters (the frontend shrinks it),
  since every session read carries it.

## Cookies and several frontends

- The cookie is `dafne.session_token` (`cookiePrefix: 'dafne'`;
  `__Secure-dafne.session_token` over `https://`).
- **The frontends proxy `/api/auth/*`** to the auth app, so the cookie is
  theirs. With `COOKIE_DOMAIN` (e.g. `cliente.it`, or `dafne.localhost` in
  development) it belongs to the parent domain, and every app under it
  (`sales.cliente.it`, `reporting.cliente.it`) shares the sign-in.
- **`AUTH_ALLOWED_HOSTS`** lists the frontends' hosts: each request's base
  URL is its own frontend's (its proxy's `x-forwarded-host`, trusted only
  for those hosts), so the email links go back to the app that asked. They
  are trusted origins too; `BETTER_AUTH_URL` is the fallback, for calls with
  no request. Without it, every link uses `BETTER_AUTH_URL`.

## What the session carries

A `customSession` plugin adds, to every session read:

| Field | What |
| ----- | ---- |
| `user.apps` | The user's apps and their role in each, from `app_access` (e.g. `{ sales: "admin" }`) |
| `user.groups` | The ids of the user's groups (not deleted); the all-users groups aren't listed, they apply to whoever can use the app |

So each app's `SessionGuard` (`@dafne/backend-session`) knows, without
another query, whether the user can use it (403 otherwise) and with which
role, and its permissions which groups to read
([Permissions](auth-permissions.md)).
