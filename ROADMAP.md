# Roadmap

🚧 Planned work, not yet implemented 🚧

## 2FA on other actions (step-up)

Later, an action of an app's API (completing a sales order, sending a
quotation) may ask for a second factor too. The APIs don't run Better
Auth, so the design is:

1. `apps/auth/api` exposes `POST /two-factor/challenges { purpose, ref }`
   (e.g. `salesOrder.complete`, the order's id) and `POST
   /two-factor/challenges/:id/verify`, for the signed-in user, with the
   same channels (the registry: `availableChannels`, `sendCodeEmail`, the
   passkey check).
2. A verified challenge answers a short-lived token signed by `apps/auth/api`,
   bound to the user, the purpose and the ref.
3. The API checks it with a guard of `@dafne/backend-session`
   (`@RequireTwoFactor('salesOrder.complete')`), reading the token from a
   header; the frontend shows the same code or passkey dialog first.
4. Which purposes ask for it, and for whom, is a setting of `auth.setting`.