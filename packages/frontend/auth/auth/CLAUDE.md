# @dafne/frontend-auth

Better Auth for the frontend (`apps/sales/web`). Ships TypeScript sources:
Next compiles them (`transpilePackages`). Relative imports end in `.ts`.

- `.`: shared by browser and server: `SESSION_COOKIES`, `isAdmin`,
  `authErrorKey`, `authErrorField`, types `Session` / `User`.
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
  in `apps/sales/web/messages/*.json`.
