import { canUseApp, userAppLinks, userApps } from "./index.ts";
import type { User } from "./client.ts";

const user = (fields: Record<string, unknown>) => fields as unknown as User;

describe("canUseApp", () => {
  it("lets in the users with the app in app_access", () => {
    expect(canUseApp(user({ role: "user", apps: { hr: "user" } }), "hr")).toBe(true);
    expect(canUseApp(user({ role: "user", apps: { sales: "admin" } }), "hr")).toBe(false);
  });

  it("lets in global admins without app_access", () => {
    expect(canUseApp(user({ role: "admin" }), "hr")).toBe(true);
    expect(canUseApp(user({ role: "super-admin", apps: {} }), "hr")).toBe(true);
  });

  it("refuses no user, or one without apps", () => {
    expect(canUseApp(null, "hr")).toBe(false);
    expect(canUseApp(user({ role: "user" }), "hr")).toBe(false);
    expect(userApps(user({ role: "user" }))).toEqual({});
  });
});

describe("userAppLinks", () => {
  const urls = { sales: "https://sales-web.example.com", hr: "https://hr-web.example.com" };

  it("lists the user's apps that have a URL", () => {
    expect(userAppLinks(user({ role: "user", apps: { hr: "user", crm: "user" } }), urls)).toEqual([
      { name: "hr", url: "https://hr-web.example.com" },
    ]);
  });

  it("lists every app for a global admin", () => {
    expect(userAppLinks(user({ role: "admin" }), urls).map((app) => app.name)).toEqual(["sales", "hr"]);
  });

  it("lists none for no user", () => {
    expect(userAppLinks(null, urls)).toEqual([]);
  });
});
