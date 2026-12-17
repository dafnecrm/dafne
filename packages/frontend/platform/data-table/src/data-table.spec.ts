import { defineDataTable } from "./data-table";

describe("defineDataTable", () => {
  const base = {
    path: "/customers",
    sortable: ["id", "name", "assignedToId"],
    defaultSort: { id: "id", desc: true },
    filters: [
      { field: "name", label: "customers.fields.name" },
      { field: "assignedToId", label: "customers.fields.assignedToId" },
    ],
  };

  it("hides nothing by default", () => {
    const config = defineDataTable(base);
    expect(config.hidden).toEqual([]);
    expect(config.filters.map((f) => f.field)).toEqual(["name", "assignedToId"]);
  });

  it("drops the filters and sorts of the hidden fields", () => {
    const config = defineDataTable({ ...base, hidden: ["assignedToId"] });
    expect(config.hidden).toEqual(["assignedToId"]);
    expect(config.filters.map((f) => f.field)).toEqual(["name"]);
    expect(config.sortable).toEqual(["id", "name"]);
  });
});
