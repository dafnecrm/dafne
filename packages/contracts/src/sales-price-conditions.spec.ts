import {
  listSalesPriceConditionsQuerySchema,
  salesPriceConditionBodySchema,
} from "./sales-price-conditions.ts";

describe("salesPriceConditionBodySchema", () => {
  it("parses a price condition with its sales order type", () => {
    expect(
      salesPriceConditionBodySchema.parse({
        name: "Type 1, Q1",
        priority: 1,
        discountPercent: "10",
        validFrom: "2027-01-01",
        validTo: "2027-03-01",
        salesOrderTypeId: "T1",
      }),
    ).toMatchObject({ discountPercent: 10, salesOrderTypeId: "T1", customerId: null });
  });

  it("turns a blank type into null (any type)", () => {
    expect(
      salesPriceConditionBodySchema.parse({ name: "N", priority: 1, discountPercent: 5, salesOrderTypeId: "" })
        .salesOrderTypeId,
    ).toBeNull();
  });

  it("checks the rules of a price condition", () => {
    const result = salesPriceConditionBodySchema.safeParse({
      name: "N",
      priority: 1,
      discountPercent: 150,
    });
    expect(result.success ? [] : result.error.issues.map((issue) => issue.path.join("."))).toEqual([
      "discountPercent",
    ]);
  });

  it("rejects unknown properties", () => {
    expect(
      salesPriceConditionBodySchema.safeParse({ name: "N", priority: 1, discountPercent: 5, conditionId: 1 })
        .success,
    ).toBe(false);
  });
});

describe("listSalesPriceConditionsQuerySchema", () => {
  it("takes the type as a filter and a sort field", () => {
    expect(
      listSalesPriceConditionsQuerySchema.parse({ salesOrderTypeId: "T1", sortBy: "salesOrderTypeId" }),
    ).toEqual({ salesOrderTypeId: "T1", sortBy: "salesOrderTypeId" });
  });
});
