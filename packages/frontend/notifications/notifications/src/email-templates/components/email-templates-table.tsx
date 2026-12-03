"use client";

import { MailIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import {
  createDataTableColumnHelper,
  DataTable,
  useDescribeFilters,
} from "@dafne/frontend-data-table/table";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@dafne/frontend-ui/components/empty";
import { useOptionLabel } from "@dafne/frontend-ui/hooks/use-option-labels";
import type { TableParams } from "@dafne/frontend-data-table";
import {
  type EmailTemplatesTableConfig,
  EMAIL_TEMPLATE_EVENT_OPTIONS,
  EMAIL_TEMPLATE_LANGUAGE_OPTIONS,
} from "../email-templates-table.ts";
import type { ListedEmailTemplate } from "../types.ts";
import { EmailTemplateTableActions } from "./email-template-table-actions.tsx";
import Link from "next/link";

/*
 * Columns of the email templates table. Column ids double as the backend's
 * sort fields, so they must match `sortable` in ../email-templates-table.ts.
 */

const col = createDataTableColumnHelper<ListedEmailTemplate>();

/**
 * Translated per language; memoized, so the table sees the same columns on
 * every render. Ids link to `<path>/<id>`, the detail page.
 */
function useEmailTemplateColumns(path: string) {
  const t = useTranslations();
  // Labels of enum values, for their columns.
  const optionLabel = useOptionLabel();
  return useMemo(
    () =>
      col.columns([
        col.accessor("id", {
          header: t("emailTemplates.fields.id"),
          meta: { mobile: "subtitle" },
          cell: ({ row }) => (
            <Link
              href={`${path}/${encodeURIComponent(row.original.id)}`}
              className="font-medium underline-offset-4 hover:underline"
            >
              {row.original.id}
            </Link>
          ),
        }),
        col.accessor("event", {
          header: t("emailTemplates.fields.event"),
          cell: (info) =>
            optionLabel(EMAIL_TEMPLATE_EVENT_OPTIONS, info.getValue()),
        }),
        col.accessor("language", {
          header: t("emailTemplates.fields.language"),
          cell: (info) =>
            optionLabel(EMAIL_TEMPLATE_LANGUAGE_OPTIONS, info.getValue()),
        }),
        col.accessor("resendTemplateId", {
          header: t("emailTemplates.fields.resendTemplateId"),
          cell: (info) => (
            <code className="font-sans text-xs">{info.getValue()}</code>
          ),
        }),
        col.accessor("description", {
          header: t("emailTemplates.fields.description"),
          cell: (info) => info.getValue() ?? "—",
        }),
        col.accessor("createdAt", {
          header: t("emailTemplates.fields.createdAt"),
          meta: { className: "text-right", mobile: "aside" },
          cell: (info) => (
            <LocalDate
              value={info.getValue()}
              className="text-muted-foreground tabular-nums font-medium"
            />
          ),
        }),
      ]),
    [t, optionLabel, path],
  );
}

const getRowId = (emailTemplate: ListedEmailTemplate) =>
  String(emailTemplate.id);

/**
 * Email templates list; the server page passes the app's config and one page
 * of email templates.
 */
export function EmailTemplatesTable({
  config,
  emailTemplates,
  total,
  params,
}: {
  config: EmailTemplatesTableConfig;
  emailTemplates: ListedEmailTemplate[];
  total: number;
  params: TableParams;
}) {
  const t = useTranslations();
  const describeFilters = useDescribeFilters();
  const columns = useEmailTemplateColumns(config.path);
  // Stable per path, so the table sees the same function on every render.
  const emailTemplateActions = useCallback(
    (emailTemplate: ListedEmailTemplate) => (
      <EmailTemplateTableActions
        emailTemplate={emailTemplate}
        path={config.path}
      />
    ),
    [config.path],
  );
  return (
    <DataTable
      columns={columns}
      data={emailTemplates}
      getRowId={getRowId}
      config={config}
      rowActions={emailTemplateActions}
      params={params}
      total={total}
      noun={t("emailTemplates.noun")}
      empty={
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MailIcon />
            </EmptyMedia>
            <EmptyTitle>{t("emailTemplates.empty.title")}</EmptyTitle>
            <EmptyDescription>
              {Object.keys(params.filters).length
                ? t("emailTemplates.empty.filtered", {
                    filter: describeFilters(params.filters, config.filters),
                  })
                : t("emailTemplates.empty.none")}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      }
    />
  );
}
