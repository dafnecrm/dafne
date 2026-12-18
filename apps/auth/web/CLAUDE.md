@AGENTS.md

# auth-web

The central sign-in of every Dafne app (Next.js), part of the monorepo
(see `../../../CLAUDE.md`), at `https://auth.dafne.localhost` under
`dafne dev`. Its API is `../api` (`@dafne/auth-api`, Better Auth):
`next.config.ts` proxies `/api/auth/*` to `AUTH_URL`, and `lib/session.ts`
reads sessions there (no `app`: any signed-in user gets in). It has no API
of its own (no `BACKEND_URL`). Docs: `../../../docs/auth-sign-in.md`
("Central sign-in").

## Pages

- `app/[locale]/(auth)`: sign-in, sign-up, verify-email, two-factor
  (public; a signed-in user is sent on, through `/continue`).
- `app/[locale]/(app)`: `/` (the user's apps: `userApps` among
  `APP_URLS`, `lib/redirect.ts`), `/account` (profile, avatar, passkeys),
  `/account/password`. Laid out as the apps: a sidebar
  (`components/app-sidebar.tsx`, the pages in `lib/navigation.ts`, "Back
  to the app" when there's a return URL; the user in its footer,
  `components/nav-user.tsx`) and a header with the breadcrumb
  (`components/page-breadcrumb.tsx`).
- `app/continue/route.ts`: the only way back to an app.

## The return URL (`?redirect=`)

- The apps link here with `?redirect=<their page>` (`signInUrl`,
  `accountUrl`, `passwordUrl` of `@dafne/frontend-auth`). Every step keeps
  it (`lib/return-to.ts`: `useReturnTo`, `withReturnTo`;
  `components/return-to-link.tsx`), including the verification links'
  `callbackURL`. Components that read it need a `<Suspense>`.
- **Leaving goes through `/continue`** (`continueToApp()`, or a link to
  it): only there is the URL checked, `safeRedirect` (`lib/redirect.ts`,
  `isAllowedRedirect` against `REDIRECT_HOSTS`), else home. Never
  navigate to a `redirect` value directly: that would be an open redirect.
- The proxy sends a signed-in user away from the public pages to
  `/continue` (keeping `redirect`), and a signed-out one to `/sign-in`.

## Texts and libs

As in `../../sales/web` (next-intl, English and Italian, typed messages
checked by `i18n/messages.check.ts`). Its own: `app`, `nav`, `apps`,
`account`, `auth`; the libs' catalogs `users` and `userGroups` (the
account page) are merged in `i18n/request.ts`. The libs it compiles are
in `transpilePackages` and `nx.sync.ignoredDependencies`.
