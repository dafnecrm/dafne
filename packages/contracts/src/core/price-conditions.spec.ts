import {
  priceConditionBodySchema,
  listPriceConditionsQuerySchema,
} from "./price-conditions.ts";

/** Paths of the fields that failed, e.g. ['email']. */
function failedFields(body: unknown) {
  const result = priceConditionBodySchema.safeParse(body);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join(".") || issue.code);
}

describe("priceConditionBodySchema", () => {
  it("parses a body", () => {
    expect(
      priceConditionBodySchema.parse({
        name: "Name",
        priority: 1,
        discountPercent: "1.00",
      }),
    ).toEqual({
      name: "Name",
      priority: 1,
      discountPercent: 1,
      validFrom: null,
      validTo: null,
      customerId: null,
      productId: null,
      uomKind: null,
      minQuantity: null,
      minQuantityUomId: null,
    });
  });

  it("rejects unknown properties such as deletedAt", () => {
    expect(
      failedFields({
        deletedAt: "2026-01-01",
        name: "Name",
        priority: 1,
        discountPercent: "1.00",
      }),
    ).toEqual(["unrecognized_keys"]);
  });

  it("turns blank optional fields into null", () => {
    expect(
      priceConditionBodySchema.parse({
        name: "Name",
        priority: 1,
        discountPercent: 5,
        uomKind: "",
        minQuantity: "",
        minQuantityUomId: "",
      }),
    ).toMatchObject({ uomKind: null, minQuantity: null, minQuantityUomId: null });
  });

  it("parses a minimum quantity with its unit", () => {
    expect(
      priceConditionBodySchema.parse({
        name: "Over 10 kg",
        priority: 1,
        discountPercent: "5.5",
        uomKind: "weight",
        minQuantity: "10",
        minQuantityUomId: "kg",
      }),
    ).toMatchObject({ discountPercent: 5.5, minQuantity: 10, minQuantityUomId: "kg" });
  });

  it("takes the priority as a form's text", () => {
    expect(
      priceConditionBodySchema.parse({ name: "N", priority: " 10 ", discountPercent: "5" }).priority,
    ).toBe(10);
    expect(failedFields({ name: "N", priority: "", discountPercent: 5 })).toEqual(["priority"]);
    expect(failedFields({ name: "N", priority: "1.5", discountPercent: 5 })).toEqual(["priority"]);
  });

  it("checks the rules across fields", () => {
    const base = { name: "Name", priority: 1, discountPercent: 5 };
    expect(failedFields({ ...base, discountPercent: 0 })).toEqual(["discountPercent"]);
    expect(failedFields({ ...base, discountPercent: 101 })).toEqual(["discountPercent"]);
    expect(
      failedFields({ ...base, validFrom: "2027-03-01", validTo: "2027-01-01" }),
    ).toEqual(["validTo"]);
    expect(failedFields({ ...base, minQuantity: 10 })).toEqual(["minQuantityUomId"]);
    expect(failedFields({ ...base, minQuantityUomId: "kg" })).toEqual(["minQuantity"]);
    expect(failedFields({ ...base, minQuantity: -1, minQuantityUomId: "kg" })).toEqual([
      "minQuantity",
    ]);
  });
});

describe("listPriceConditionsQuerySchema", () => {
  it("turns limit and offset into numbers", () => {
    expect(
      listPriceConditionsQuerySchema.parse({ limit: "10", offset: "20" }),
    ).toEqual({ limit: 10, offset: 20 });
  });

  it("rejects an unknown sort field and a limit over 100", () => {
    const result = listPriceConditionsQuerySchema.safeParse({
      sortBy: "password",
      limit: "500",
    });
    expect(result.success).toBe(false);
  });
});
