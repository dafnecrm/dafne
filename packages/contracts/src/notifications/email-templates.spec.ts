import {
  emailTemplateBodySchema,
  listEmailTemplatesQuerySchema,
} from "./email-templates.ts";

/** Paths of the fields that failed, e.g. ['email']. */
function failedFields(body: unknown) {
  const result = emailTemplateBodySchema.safeParse(body);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join(".") || issue.code);
}

describe("emailTemplateBodySchema", () => {
  it("parses a body", () => {
    expect(
      emailTemplateBodySchema.parse({
        event: "quotation.sent",
        language: "en",
        resendTemplateId: "Resend template id",
      }),
    ).toEqual({
      event: "quotation.sent",
      language: "en",
      resendTemplateId: "Resend template id",
      description: null,
    });
  });

  it("rejects unknown properties such as deletedAt", () => {
    expect(
      failedFields({
        deletedAt: "2026-01-01",
        event: "quotation.sent",
        language: "en",
        resendTemplateId: "Resend template id",
      }),
    ).toEqual(["unrecognized_keys"]);
  });
});

describe("listEmailTemplatesQuerySchema", () => {
  it("turns limit and offset into numbers", () => {
    expect(
      listEmailTemplatesQuerySchema.parse({ limit: "10", offset: "20" }),
    ).toEqual({ limit: 10, offset: 20 });
  });

  it("rejects an unknown sort field and a limit over 100", () => {
    const result = listEmailTemplatesQuerySchema.safeParse({
      sortBy: "password",
      limit: "500",
    });
    expect(result.success).toBe(false);
  });
});
