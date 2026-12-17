/**
 * User texts in English. The source of truth: it.ts must have the same
 * keys (UsersMessages), and the apps merge them under `users`.
 */
export const en = {
  adminsOnly: "Only admins can create users.",
  all: "All users",
  create: "Create user",
  empty: {
    filtered: "No user where {filter}.",
    none: "Nobody has signed up yet.",
    title: "No users found",
  },
  fields: {
    accounts: "Accounts",
    banExpires: "Ban expires",
    banReason: "Ban reason",
    createdAt: "Joined",
    email: "Email",
    emailVerified: "Email verified",
    firstname: "First name",
    groups: "Groups",
    id: "User ID",
    lastActive: "Last active",
    lastname: "Last name",
    name: "Name",
    password: "Password",
    role: "Role",
    status: "Status",
    confirmPassword: "Confirm password"
  },
  linked: "Linked",
  /** UserSelect, the user picker. */
  select: {
    loading: "Searching users…",
    none: "No users found.",
    placeholder: "Choose a user…",
  },
  listDescription: "Everyone with an account. Filter by a field, or click a column to sort.",
  never: "Never",
  ban: {
    action: "Ban",
    confirm: "Ban user",
    description: "They can't sign in until you unban them, and they're signed out now. Their data and groups stay.",
    reasonPlaceholder: "e.g. Left the company",
    title: "Ban {name}?",
  },
  unban: {
    action: "Unban",
    confirm: "Unban user",
    description: "They can sign in again.",
    title: "Unban {name}?",
  },
  deleteDescription: "This can't be undone: they lose their sign-in, sessions, groups and AI conversations, and the records they created or are assigned keep no user.",
  editDescription: "Saving replaces the user's names and role. The email and the password stay as they are.",
  editMeta: "Edit user",
  new: "New user",
  newDescription: "The user gets an email with a verification link, and can sign in once they click it.",
  none: "None",
  notAllowed: {
    create: "You need the admin role to create users.",
    detail: "You need the admin role to see user details.",
    edit: "You need the admin role to edit users, and the super-admin role to edit a super-admin.",
    list: "You need the admin role to see the list of users.",
    title: "Admins only",
  },
  notVerified: "Not verified",
  noun: "users",
  passwordHint: "The user signs in with this password once they verify their email: share it with them securely.",
  providers: {
    credential: "Email and password",
  },
  role: {
    admin: "Admin",
    backoffice: "Back office",
    salesrep: "Sales Rep",
    "super-admin": "Super admin",
    user: "User",
  },
  sections: {
    access: "Access",
    details: "Details",
    password: "Password",
    profile: "Profile",
    sessions: "Active sessions ({count})",
    signInMethods: "Sign-in methods",
  },
  sessions: {
    browserOn: "{browser} on {os}",
    device: "Device",
    expires: "Expires",
    impersonated: "Impersonated",
    ip: "IP address",
    lastActive: "Last active",
    none: "No active sessions.",
    signedIn: "Signed in",
    unknownDevice: "Unknown device",
  },
  singular: "User",
  status: {
    active: "Active",
    banned: "Banned",
  },
  apps: {
    action: "Apps…",
    admin: "Admin",
    adminOf: "{app} (admin)",
    description: "The apps the user can sign in to, and their role in each. Global admins can use every app anyway.",
    field: "Apps",
    none: "No app",
    role: "Role in {app}",
    save: "Save",
    title: "Apps",
  },
  twoFactor: {
    action: "Two-factor…",
    allowTrust: "Allow trusted devices",
    allowTrustHint: "The user may skip the second step for 30 days on a device they trust. Turning this off makes every device ask again.",
    channels: "Channels",
    channelsHint: "The user picks one of these at sign-in. Email is offered while they have no passkey yet.",
    channel: {
      email: "Email code",
      passkey: "Passkey",
    },
    description: "Ask for a second step after the password, at every sign-in.",
    enabled: "Require two-factor authentication",
    field: "Two-factor",
    off: "Off",
    on: "On",
    passkeys: "Passkeys",
    passkeysNone: "No passkeys enrolled.",
    removePasskey: "Remove passkey",
    removePasskeyDescription: "The user can't use this passkey anymore, e.g. after losing the device.",
    removePasskeyTitle: "Remove {name}?",
    save: "Save",
    title: "Two-factor authentication",
    trustedDevices: "Trusted devices",
    trustAllowed: "Allowed (30 days)",
    trustNotAllowed: "Not allowed",
    unnamedPasskey: "Passkey",
  },
  securitySettings: {
    codeTtl: "Sign-in code validity (minutes)",
    codeTtlHint: "How long a code sent by email stays valid, from 1 to 30 minutes. A change applies to the next code sent.",
    description: "Settings of the sign-in that apply to every user.",
    lastChange: "Last changed {date} by {name}.",
    notAllowed: "You need the admin role to change the security settings.",
    save: "Save",
    saved: "Saved.",
    title: "Security",
  },
  title: "Users",
  validation: {
    passwordMismatch: "The passwords don't match."
  },
  verified: "Verified",
};

/** The shape every language must have: same keys, any text. */
type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };
export type UsersMessages = Shape<typeof en>;

type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}`;
}[keyof T & string];

/** A full key of these texts, e.g. "users.fields.email". */
export type UsersMessageKey = `users.${Paths<UsersMessages>}`;
