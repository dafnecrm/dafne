import { hiddenFields, isFieldHidden } from "./hidden-fields";

describe("isFieldHidden", () => {
  it("hides the fields listed and what's inside them", () => {
    const hidden = ["assignedToId", "addresses"];
    expect(isFieldHidden(hidden, "assignedToId")).toBe(true);
    expect(isFieldHidden(hidden, "addresses[0].street")).toBe(true);
    expect(isFieldHidden(hidden, "addresses.street")).toBe(true);
  });

  it("leaves the others, prefixes included", () => {
    expect(isFieldHidden(["assignedTo"], "assignedToId")).toBe(false);
    expect(isFieldHidden(["assignedToId"], "name")).toBe(false);
    expect(isFieldHidden(["assignedToId"], undefined)).toBe(false);
    expect(isFieldHidden([], "name")).toBe(false);
  });
});

describe("hiddenFields", () => {
  it("returns the fields as they are", () => {
    expect(hiddenFields<{ name: string; assignedToId: string }>(["assignedToId"])).toEqual(["assignedToId"]);
  });
});
