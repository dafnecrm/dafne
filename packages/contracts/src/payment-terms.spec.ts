import {
  paymentTermBodySchema,
  listPaymentTermsQuerySchema,
} from "./payment-terms.ts";

/** Paths of the fields that failed, e.g. ['email']. */
function failedFields(body: unknown) {
  const result = paymentTermBodySchema.safeParse(body);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join(".") || issue.code);
}

describe("paymentTermBodySchema", () => {
  it("parses a body", () => {
    expect(
      paymentTermBodySchema.parse({
        id: "Id",
        description: "Description",
        days: 1,
      }),
    ).toEqual({
      id: "Id",
      description: "Description",
      days: 1,
      active: null,
      translations: [],
    });
  });

  it("rejects unknown properties such as deletedAt", () => {
    expect(
      failedFields({
        deletedAt: "2026-01-01",
        id: "Id",
        description: "Description",
        days: 1,
      }),
    ).toEqual(["unrecognized_keys"]);
  });
});

describe("listPaymentTermsQuerySchema", () => {
  it("turns limit and offset into numbers", () => {
    expect(
      listPaymentTermsQuerySchema.parse({ limit: "10", offset: "20" }),
    ).toEqual({ limit: 10, offset: 20 });
  });

  it("rejects an unknown sort field and a limit over 100", () => {
    const result = listPaymentTermsQuerySchema.safeParse({
      sortBy: "password",
      limit: "500",
    });
    expect(result.success).toBe(false);
  });
});
