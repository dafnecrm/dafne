/**
 * Global roles (Better Auth's admin plugin, `user.role`). Admins and
 * super-admins see every app and manage users; only super-admins manage
 * what's above that (e.g. the AI assistant's providers, models and agents)
 * and may grant or touch the super-admin role. Back-office staff and sales
 * reps are plain users whose role says what they do (user pickers offer
 * them by role); what they may do comes from their user groups.
 */
export const USER_ROLES = ['user', 'backoffice', 'salesrep', 'admin', 'super-admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Roles with every admin permission. */
export const ADMIN_ROLES = ['admin', 'super-admin'] as const satisfies readonly UserRole[];

export const SUPER_ADMIN_ROLE = 'super-admin' satisfies UserRole;

/** A role as Better Auth gives it: one, several comma-separated, or a list. */
export type RoleValue = string | readonly string[] | null | undefined;

const rolesOf = (role: RoleValue): string[] =>
  (typeof role === 'string' ? role.split(',') : (role ?? [])).map((r) => r.trim());

/** Admin or super-admin: every admin permission. */
export const isGlobalAdmin = (role: RoleValue): boolean =>
  rolesOf(role).some((r) => (ADMIN_ROLES as readonly string[]).includes(r));

/** Super-admin only. */
export const isSuperAdmin = (role: RoleValue): boolean =>
  rolesOf(role).includes(SUPER_ADMIN_ROLE);

/**
 * Roles that see only their own sales records (customers they created or
 * are the sales rep of, those customers' quotations, orders and invoices,
 * activities they created or are assigned): docs/architecture.md, "Data
 * scope". Reference data (products, payment terms…) stays visible.
 */
export const OWN_DATA_ROLES = ['salesrep'] as const satisfies readonly UserRole[];

/** Has an own-data role and no admin one: their sales records are scoped. */
export const seesOnlyOwnData = (role: RoleValue): boolean =>
  !isGlobalAdmin(role) && rolesOf(role).some((r) => (OWN_DATA_ROLES as readonly string[]).includes(r));
