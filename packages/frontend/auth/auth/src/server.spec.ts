import type { Mock } from "vitest";

const getSession: Mock = vi.fn();
const redirect: Mock = vi.fn((path: string) => {
  throw new Error(`redirect:${path}`);
});

vi.mock("better-auth/client", () => ({ createAuthClient: () => ({ getSession }) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ cookie: "s=1" }) }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => redirect(path) }));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("react", () => ({ cache: <T>(fn: T) => fn }));
vi.mock("./plugins.ts", () => ({ authPlugins: () => [] }));

const { createSessionHelpers } = await import("./server.ts");

describe("requireUser", () => {
  const options = { backendUrl: "http://auth", appUrl: "https://hr-web.dafne.localhost" };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns a user who can use the app", async () => {
    getSession.mockResolvedValue({ data: { user: { role: "user", apps: { hr: "user" } } } });
    const { requireUser } = createSessionHelpers({ ...options, app: "hr" });

    await expect(requireUser()).resolves.toMatchObject({ apps: { hr: "user" } });
  });

  it("sends a user without the app to the no-access page", async () => {
    getSession.mockResolvedValue({ data: { user: { role: "user", apps: { sales: "user" } } } });
    const { requireUser } = createSessionHelpers({ ...options, app: "hr" });

    await expect(requireUser()).rejects.toThrow("redirect:/no-access");
  });

  it("lets any signed-in user in without an app", async () => {
    getSession.mockResolvedValue({ data: { user: { role: "user", apps: {} } } });
    const { requireUser } = createSessionHelpers(options);

    await expect(requireUser()).resolves.toBeTruthy();
  });

  it("sends no session to the expired page", async () => {
    getSession.mockResolvedValue({ data: null });
    const { requireUser } = createSessionHelpers({ ...options, app: "hr" });

    await expect(requireUser()).rejects.toThrow("redirect:/session-expired");
  });
});
