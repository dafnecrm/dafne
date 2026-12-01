"use client";

import { EllipsisVerticalIcon, PencilIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Can } from "@dafne/frontend-permissions";
import { useState } from "react";
import { Button } from "@dafne/frontend-ui/components/button";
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
  DeleteUomConversionDialog,
  type UomConversionRef,
} from "./uom-conversion-dialogs.tsx";

/**
 * Actions on the uom conversion's page, in a menu: edit (`<path>/<id>/edit`) and delete, then back to the list at `path`.
 */
export function UomConversionDetailActions({
  uomConversion,
  path,
}: {
  uomConversion: UomConversionRef;
  path: string;
}) {
  const [deleting, setDeleting] = useState(false);
  const t = useTranslations();
  const href = `${path}/${encodeURIComponent(uomConversion.id)}`;

  return (
    <>
      <Can I="update" a="UomConversion">
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          className="hidden sm:inline-flex"
          render={<Link href={`${href}/edit`} />}>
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
                name: `${t("uomConversions.singular")} ${uomConversion.id}`,
              })}
            />
          }
        >
          <EllipsisVerticalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup className="sm:hidden">
            <DropdownMenuLabel>{t("common.actions")}</DropdownMenuLabel>
            <Can I="update" a="UomConversion">
              <DropdownMenuItem render={<Link href={`${href}/edit`} />}>
                <PencilIcon />
                {t("common.edit")}
              </DropdownMenuItem>
            </Can>
            <DropdownMenuSeparator />
          </DropdownMenuGroup>
          <Can I="delete" a="UomConversion">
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
        <DeleteUomConversionDialog
          uomConversion={uomConversion}
          path={path}
          then="list"
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}
