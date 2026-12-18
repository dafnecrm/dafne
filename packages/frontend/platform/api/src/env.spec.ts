import { parseAppUrls } from "./env.ts";

describe("parseAppUrls", () => {
  it("reads name=URL pairs, trimmed, without trailing slashes", () => {
    expect(parseAppUrls(" sales = http://localhost:3001/ ,hr=https://hr-api.example.com")).toEqual({
      sales: "http://localhost:3001",
      hr: "https://hr-api.example.com",
    });
  });

  it("leaves out incomplete or non-http entries", () => {
    expect(parseAppUrls("")).toEqual({});
    expect(parseAppUrls("sales,=http://x,hr=ftp://x")).toEqual({});
  });
});
