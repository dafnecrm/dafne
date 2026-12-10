"use client";

import {
  EllipsisVerticalIcon,
  EyeIcon,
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@dafne/frontend-ui/components/dropdown-menu";
import {
  DeleteSalesPriceConditionDialog,
  type SalesPriceConditionRef,
} from "./sales-price-condition-dialogs.tsx";

/**
 * Actions of a row of the sales price conditions table, in a menu: view (`<path>/<id>`),
 * edit (`<path>/<id>/edit`), delete.
 */
export function SalesPriceConditionTableActions({
  salesPriceCondition,
  path,
}: {
  salesPriceCondition: SalesPriceConditionRef;
  path: string;
}) {
  const [deleting, setDeleting] = useState(false);
  const t = useTranslations();
  const href = `${path}/${encodeURIComponent(salesPriceCondition.id)}`;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("common.actionsFor", {
                name: `${t("salesPriceConditions.singular")} ${salesPriceCondition.id}`,
              })}
            />
          }
        >
          <EllipsisVerticalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuItem render={<Link href={href} />}>
              <EyeIcon />
              {t("common.viewDetails")}
            </DropdownMenuItem>
            <Can I="update" a="SalesPriceCondition">
              <DropdownMenuItem render={<Link href={`${href}/edit`} />}>
                <PencilIcon />
                {t("common.edit")}
              </DropdownMenuItem>
            </Can>
          </DropdownMenuGroup>
          <Can I="delete" a="SalesPriceCondition">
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
      {deleting && (
        <DeleteSalesPriceConditionDialog
          salesPriceCondition={salesPriceCondition}
          path={path}
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}
