"use client";

import {
  EllipsisVerticalIcon,
  HistoryIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@dafne/frontend-ui/components/button";
import { Can } from "@dafne/frontend-permissions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@dafne/frontend-ui/components/dropdown-menu";
import {
  DeletePriceConditionDialog,
  type PriceConditionRef,
} from "./price-condition-dialogs.tsx";
import { PriceConditionChangelogSheet } from "./price-condition-changelog.tsx";

/**
 * Actions on the price condition's page, in a menu: edit (`<path>/<id>/edit`),
 * its history (in a sheet) and delete, then back to the list at `path`.
 */
export function PriceConditionDetailActions({
  priceCondition,
  path,
}: {
  priceCondition: PriceConditionRef;
  path: string;
}) {
  const [deleting, setDeleting] = useState(false);
  const [history, setHistory] = useState(false);
  const t = useTranslations();
  const href = `${path}/${encodeURIComponent(priceCondition.id)}`;

  return (
    <>
      <Can I="update" a="PriceCondition">
        <Button
          variant="outline"
          size="sm"
          className="hidden sm:inline-flex"
          nativeButton={false}
          render={<Link href={`${href}/edit`} />}
        >
          <PencilIcon />
          {t("common.edit")}
        </Button>
      </Can>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t("common.actionsFor", {
                name: `${t("priceConditions.singular")} ${priceCondition.id}`,
              })}
            />
          }
        >
          <EllipsisVerticalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup className="sm:hidden">
            <DropdownMenuLabel>{t("common.actions")}</DropdownMenuLabel>
            <Can I="update" a="PriceCondition">
              <DropdownMenuItem render={<Link href={`${href}/edit`} />}>
                <PencilIcon />
                {t("common.edit")}
              </DropdownMenuItem>
            </Can>
            <DropdownMenuSeparator />
          </DropdownMenuGroup>
          <DropdownMenuItem onClick={() => setHistory(true)}>
            <HistoryIcon />
            {t("changelog.open")}
          </DropdownMenuItem>
          <Can I="delete" a="PriceCondition">
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setDeleting(true)}
            >
              <Trash2Icon />
              {t("common.delete")}
            </DropdownMenuItem>
          </Can>
        </DropdownMenuContent>
      </DropdownMenu>
      {/* Outside the menu, which closes when an item is clicked. */}
      <PriceConditionChangelogSheet
        priceConditionId={priceCondition.id}
        open={history}
        onOpenChange={setHistory}
      />
      {deleting && (
        <DeletePriceConditionDialog
          priceCondition={priceCondition}
          path={path}
          then="list"
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}
