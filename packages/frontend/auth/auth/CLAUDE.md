# @dafne/frontend-auth

Better Auth for the frontends (`apps/auth/web`, the sign-in pages, and the
apps, e.g. `apps/sales/web`). Ships TypeScript sources:
Next compiles them (`transpilePackages`). Relative imports end in `.ts`.

- `.`: shared by browser and server: `SESSION_COOKIES`, `isAdmin`,
  `authErrorKey`, `authErrorField`, types `Session` / `User`, and the
  central sign-in's links (`src/redirect.ts`): `signInUrl` / `accountUrl`
  (`<auth-web>/sign-in?redirect=<app URL>`) and `isAllowedRedirect`, the
  check auth-web makes before going back (only to the apps' hosts, never
  an open redirect; keep its spec in line).
- `./client`: `authClient` (browser), `useAuthErrorMessage` and
  `useAuthServerError` (a form's `setServerError` argument: message,
  status, field), and the second factor's `getTwoFactorChallenge` and
  `verifyTwoFactorPasskey` (`src/two-factor.ts`, see
  `docs/auth-two-factor.md`). Never import `./server` from client code.
- `./server`: `createSessionHelpers({ backendUrl, appUrl })` →
  `getCurrentUser` / `requireUser` (uses `next/headers`). The app creates
  them once (`apps/sales/web/lib/session.ts`).
- User fields and plugins are inferred from `@dafne/auth-options`
  (type only). When the backend adds a server plugin, add its client
  counterpart in `src/plugins.ts`.
- Error messages are the app's: `auth.errors.*` and `common.errors.generic`
  in each app's `messages/*.json` (the sign-in's in `apps/auth/web`).
