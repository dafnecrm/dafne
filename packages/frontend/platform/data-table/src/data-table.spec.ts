import { defineDataTable } from "./data-table";

describe("defineDataTable", () => {
  const base = {
    path: "/customers",
    sortable: ["id", "name", "salesRepId"],
    defaultSort: { id: "id", desc: true },
    filters: [
      { field: "name", label: "customers.fields.name" },
      { field: "salesRepId", label: "customers.fields.salesRepId" },
    ],
  };

  it("hides nothing by default", () => {
    const config = defineDataTable(base);
    expect(config.hidden).toEqual([]);
    expect(config.filters.map((f) => f.field)).toEqual(["name", "salesRepId"]);
  });

  it("drops the filters and sorts of the hidden fields", () => {
    const config = defineDataTable({ ...base, hidden: ["salesRepId"] });
    expect(config.hidden).toEqual(["salesRepId"]);
    expect(config.filters.map((f) => f.field)).toEqual(["name"]);
    expect(config.sortable).toEqual(["id", "name"]);
  });
});
