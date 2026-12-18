import { localeCookie, localeCookieWrites } from "./cookies.ts";

describe("localeCookie", () => {
  it("is shared under the domain, when there is one", () => {
    expect(localeCookie("dafne.localhost")).toEqual({
      name: "NEXT_LOCALE",
      sameSite: "lax",
      maxAge: 31536000,
      domain: "dafne.localhost",
    });
  });

  it("stays on this host without a domain", () => {
    expect(localeCookie()).not.toHaveProperty("domain");
    expect(localeCookie("")).not.toHaveProperty("domain");
  });
});

describe("localeCookieWrites", () => {
  it("drops this host's cookie, then saves the shared one", () => {
    expect(localeCookieWrites("it", "dafne.localhost")).toEqual([
      "NEXT_LOCALE=; path=/; max-age=0",
      "NEXT_LOCALE=it; path=/; max-age=31536000; samesite=lax; domain=dafne.localhost",
    ]);
  });

  it("saves it on this host without a domain", () => {
    expect(localeCookieWrites("en")).toEqual(["NEXT_LOCALE=en; path=/; max-age=31536000; samesite=lax"]);
  });
});
