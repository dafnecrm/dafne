import { hiddenFields, isFieldHidden } from "./hidden-fields";

describe("isFieldHidden", () => {
  it("hides the fields listed and what's inside them", () => {
    const hidden = ["salesRepId", "addresses"];
    expect(isFieldHidden(hidden, "salesRepId")).toBe(true);
    expect(isFieldHidden(hidden, "addresses[0].street")).toBe(true);
    expect(isFieldHidden(hidden, "addresses.street")).toBe(true);
  });

  it("leaves the others, prefixes included", () => {
    expect(isFieldHidden(["salesRep"], "salesRepId")).toBe(false);
    expect(isFieldHidden(["salesRepId"], "name")).toBe(false);
    expect(isFieldHidden(["salesRepId"], undefined)).toBe(false);
    expect(isFieldHidden([], "name")).toBe(false);
  });
});

describe("hiddenFields", () => {
  it("returns the fields as they are", () => {
    expect(hiddenFields<{ name: string; salesRepId: string }>(["salesRepId"])).toEqual(["salesRepId"]);
  });
});
