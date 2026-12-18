import { accountUrl, authWebUrl, isAllowedRedirect, parseHosts, passwordUrl, signInUrl } from "./redirect.ts";

const hosts = parseHosts(" *.dafne.localhost, sales.cliente.it ,localhost:4000");

describe("isAllowedRedirect", () => {
  it("allows the apps' hosts, wildcards and ports", () => {
    expect(isAllowedRedirect("https://sales-web.dafne.localhost/customers?page=2", hosts)).toBe(true);
    expect(isAllowedRedirect("http://sales-web.dafne.localhost:8443/", hosts)).toBe(true);
    expect(isAllowedRedirect("https://SALES.cliente.it/", hosts)).toBe(true);
    expect(isAllowedRedirect("http://localhost:4000/invoices", hosts)).toBe(true);
  });

  it("refuses other hosts, lookalikes and the wildcard's own domain", () => {
    expect(isAllowedRedirect("https://evil.com/", hosts)).toBe(false);
    expect(isAllowedRedirect("https://dafne.localhost.evil.com/", hosts)).toBe(false);
    expect(isAllowedRedirect("https://evildafne.localhost/", hosts)).toBe(false);
    expect(isAllowedRedirect("https://dafne.localhost/", hosts)).toBe(false);
    expect(isAllowedRedirect("https://x.sales.cliente.it/", hosts)).toBe(false);
    expect(isAllowedRedirect("http://localhost:4001/", hosts)).toBe(false);
    expect(isAllowedRedirect("http://localhost/", hosts)).toBe(false);
  });

  it("refuses relative, protocol-relative and non-http URLs", () => {
    expect(isAllowedRedirect("/customers", hosts)).toBe(false);
    expect(isAllowedRedirect("//evil.com/", hosts)).toBe(false);
    expect(isAllowedRedirect("javascript:alert(1)", hosts)).toBe(false);
    expect(isAllowedRedirect("data:text/html,x", hosts)).toBe(false);
    expect(isAllowedRedirect("https:/\\evil.com", hosts)).toBe(false);
    expect(isAllowedRedirect("", hosts)).toBe(false);
    expect(isAllowedRedirect(null, hosts)).toBe(false);
  });

  it("refuses credentials in the URL", () => {
    expect(isAllowedRedirect("https://sales-web.dafne.localhost@evil.com/", hosts)).toBe(false);
    expect(isAllowedRedirect("https://user:pw@sales-web.dafne.localhost/", hosts)).toBe(false);
  });

  it("refuses everything without hosts", () => {
    expect(isAllowedRedirect("https://sales-web.dafne.localhost/", [])).toBe(false);
  });
});

describe("signInUrl, accountUrl and passwordUrl", () => {
  it("carry the return URL, encoded", () => {
    expect(signInUrl("https://auth.dafne.localhost", "https://sales-web.dafne.localhost/a?b=1&c=2")).toBe(
      "https://auth.dafne.localhost/sign-in?redirect=https%3A%2F%2Fsales-web.dafne.localhost%2Fa%3Fb%3D1%26c%3D2",
    );
    expect(accountUrl("https://auth.dafne.localhost/", "https://sales-web.dafne.localhost")).toBe(
      "https://auth.dafne.localhost/account?redirect=https%3A%2F%2Fsales-web.dafne.localhost",
    );
    expect(passwordUrl("https://auth.dafne.localhost", "https://sales-web.dafne.localhost")).toBe(
      "https://auth.dafne.localhost/account/password?redirect=https%3A%2F%2Fsales-web.dafne.localhost",
    );
    expect(signInUrl("https://auth.dafne.localhost")).toBe("https://auth.dafne.localhost/sign-in");
  });

  it("authWebUrl links any of auth-web's pages", () => {
    expect(authWebUrl("https://auth.dafne.localhost", "/admin/users", "https://sales-web.dafne.localhost")).toBe(
      "https://auth.dafne.localhost/admin/users?redirect=https%3A%2F%2Fsales-web.dafne.localhost",
    );
  });
});
