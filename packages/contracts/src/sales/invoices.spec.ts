import { invoiceBodySchema, listInvoicesQuerySchema } from "./invoices.ts";

/** Paths of the fields that failed, e.g. ['email']. */
function failedFields(body: unknown) {
  const result = invoiceBodySchema.safeParse(body);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join(".") || issue.code);
}

describe("invoiceBodySchema", () => {
  it("parses a body", () => {
    expect(
      invoiceBodySchema.parse({
        customerId: 1,
        salesOrderId: 1,
        dueAt: "2026-01-01",
      }),
    ).toEqual({ customerId: 1, salesOrderId: 1, dueAt: new Date("2026-01-01"), items: [], notes: null, paymentTermId: null });
  });

  it("rejects unknown properties such as deletedAt", () => {
    expect(
      failedFields({
        deletedAt: "2026-01-01",
        customerId: 1,
        salesOrderId: 1,
        dueAt: "2026-01-01",
      }),
    ).toEqual(["unrecognized_keys"]);
  });
});

describe("listInvoicesQuerySchema", () => {
  it("turns limit and offset into numbers", () => {
    expect(
      listInvoicesQuerySchema.parse({ limit: "10", offset: "20" }),
    ).toEqual({ limit: 10, offset: 20 });
  });

  it("rejects an unknown sort field and a limit over 100", () => {
    const result = listInvoicesQuerySchema.safeParse({
      sortBy: "password",
      limit: "500",
    });
    expect(result.success).toBe(false);
  });
});
