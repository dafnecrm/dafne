import { mergeMessages } from "./messages";

describe("mergeMessages", () => {
  it("lays the app's texts over the libs', key by key", () => {
    const libs = {
      customers: { title: "Customers", fields: { name: "Name", assignedToId: "Assigned to" } },
      geo: { country: "Country" },
    };
    const app = { nav: { home: "Home" }, customers: { fields: { assignedToId: "Sales rep" } } };
    expect(mergeMessages(app, libs)).toEqual({
      nav: { home: "Home" },
      customers: { title: "Customers", fields: { name: "Name", assignedToId: "Sales rep" } },
      geo: { country: "Country" },
    });
  });

  it("leaves the libs' catalogs untouched", () => {
    const libs = { customers: { fields: { assignedToId: "Assigned to" } } };
    mergeMessages({ customers: { fields: { assignedToId: "Sales rep" } } }, libs);
    expect(libs.customers.fields.assignedToId).toBe("Assigned to");
  });
});
