import { defineEmailTemplatesTable } from "@dafne/frontend-notifications/email-templates";

/*
 * This app's configuration of @dafne/frontend-notifications: its tables (path,
 * links) and the fields it hides, one of each per resource, added by
 * `dafne g frontend-resource`. A hidden field, e.g.
 * `hiddenFields<CustomerDetail>(["assignedToId"])`, is left out of the
 * table, the detail and the form (<HiddenFields>).
 */

/** This app's email templates table (@dafne/frontend-notifications/email-templates), on /email-templates. */
export const emailTemplatesTable = defineEmailTemplatesTable({
  path: "/email-templates",
});
