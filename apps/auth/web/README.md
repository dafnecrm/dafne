# @dafne/auth-web

The central sign-in of every Dafne app (Next.js): sign-in, sign-up, email
verification, the second factor, the account (profile, avatar, passkeys,
password), and a home listing the user's apps. The apps send their
signed-out users to `/sign-in?redirect=<their page>`, and it sends them
back once signed in, only to `REDIRECT_HOSTS`. Its API is `apps/auth/api`.
See `../../../docs/auth-sign-in.md` ("Central sign-in").

```bash
cp apps/auth/web/.env.example apps/auth/web/.env
pnpm dafne dev        # with the other apps: https://auth.dafne.localhost
```

It needs `COOKIE_DOMAIN` in `apps/auth/api` (`dafne.localhost` in
development): the session cookie it gets must reach the apps on their own
hosts.
