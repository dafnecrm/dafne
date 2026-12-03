import {
  containsUrl,
  findActiveUrl,
  findNavPath,
  isNavGroup,
  type NavGroup,
  type NavItem,
  type NavNode,
} from "./nav-items.ts";

const admin = {
  label: "Admin",
  url: "/admin",
  children: [
    { label: "Users", url: "/admin/users" },
    {
      label: "Settings",
      children: [{ label: "Mail", url: "/admin/settings/mail" }],
    },
  ],
} satisfies NavGroup<NavNode> & NavItem;

const items: NavItem[] = [
  { label: "Home", url: "/" },
  { label: "Sales", children: [{ label: "Customers", url: "/customers" }] },
  admin,
];

describe("findActiveUrl", () => {
  it("matches / only exactly", () => {
    expect(findActiveUrl(items, "/")).toBe("/");
    expect(findActiveUrl(items, "/unknown")).toBeUndefined();
  });

  it("matches sub-paths, not prefixes of words", () => {
    expect(findActiveUrl(items, "/customers/42")).toBe("/customers");
    expect(findActiveUrl(items, "/customers-old")).toBeUndefined();
  });

  it("picks the most specific url, at any level", () => {
    expect(findActiveUrl(items, "/admin")).toBe("/admin");
    expect(findActiveUrl(items, "/admin/users/1")).toBe("/admin/users");
    expect(findActiveUrl(items, "/admin/settings/mail")).toBe(
      "/admin/settings/mail",
    );
  });

  it("finds nothing without a path", () => {
    expect(findActiveUrl(items, null)).toBeUndefined();
  });
});

describe("containsUrl", () => {
  it("looks through the descendants", () => {
    expect(containsUrl(admin, "/admin/users")).toBe(true);
    expect(containsUrl(admin, "/admin/settings/mail")).toBe(true);
    expect(containsUrl(admin, "/admin")).toBe(false);
    expect(containsUrl(admin, undefined)).toBe(false);
  });
});

describe("NavItem", () => {
  it("allows at most 3 levels", () => {
    const tooDeep: NavItem = {
      label: "1",
      children: [
        {
          label: "2",
          // @ts-expect-error a group can't be on level 3
          children: [{ label: "3", children: [{ label: "4", url: "/4" }] }],
        },
      ],
    };
    expect(tooDeep.label).toBe("1");
  });
});

describe("isNavGroup", () => {
  it("tells groups from leaves", () => {
    expect(isNavGroup(admin)).toBe(true);
    expect(isNavGroup({ label: "Home", url: "/" })).toBe(false);
  });
});

describe("findNavPath", () => {
  it("goes from the top level down to the active page", () => {
    expect(findNavPath(items, "/admin/settings/mail/1").map((n) => n.label)).toEqual([
      "Admin",
      "Settings",
      "Mail",
    ]);
    expect(findNavPath(items, "/customers").map((n) => n.label)).toEqual([
      "Sales",
      "Customers",
    ]);
  });

  it("stops at a group when it is the most specific match", () => {
    expect(findNavPath(items, "/admin/other").map((n) => n.label)).toEqual(["Admin"]);
  });

  it("goes down to a page sharing its group's url", () => {
    const shared: NavItem[] = [
      { label: "Products", url: "/products", children: [{ label: "List", url: "/products" }] },
    ];
    expect(findNavPath(shared, "/products/1").map((n) => n.label)).toEqual(["Products", "List"]);
  });

  it("is empty when nothing matches", () => {
    expect(findNavPath(items, "/unknown")).toEqual([]);
    expect(findNavPath(items, null)).toEqual([]);
  });
});

describe("app labels and fields", () => {
  it("keeps the label type and the app's fields on every node", () => {
    type Key = "home" | "admin" | "users";
    const nav: NavItem<Key, { adminOnly?: boolean }>[] = [
      { label: "home", url: "/" },
      { label: "admin", adminOnly: true, children: [{ label: "users", url: "/users" }] },
    ];
    const [section, page] = findNavPath(nav, "/users/1");
    const label: Key | undefined = page?.label;
    expect(label).toBe("users");
    expect(section?.adminOnly).toBe(true);
    // @ts-expect-error not a key
    const wrong: NavItem<Key> = { label: "other", url: "/" };
    expect(wrong.url).toBe("/");
  });
});
