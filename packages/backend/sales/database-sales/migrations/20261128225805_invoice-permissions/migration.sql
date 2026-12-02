-- "Tutti gli utenti" keeps doing everything, invoices included (as in group-permissions).
INSERT INTO "sales"."user_group_permission" ("group_id", "permission")
  SELECT "id", p FROM "auth"."user_group",
    unnest(ARRAY['Invoice.create','Invoice.update','Invoice.delete','Invoice.changeStatus']) AS p
  WHERE "all_users"
  ON CONFLICT DO NOTHING;
