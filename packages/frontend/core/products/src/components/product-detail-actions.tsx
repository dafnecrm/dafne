"use client";

import { useTranslations } from "next-intl";
import { Can } from "@dafne/frontend-permissions";
import {
  EllipsisVerticalIcon,
  PencilIcon,
  Trash2Icon,
  HistoryIcon,
} from "lucide-react";
import Link from "next/link";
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
import { DeleteProductDialog, type ProductRef } from "./product-dialogs.tsx";
import { ProductChangelogSheet } from "./product-changelog.tsx";

/**
 * Actions on the product's page, in a menu: edit (`<path>/<id>/edit`) and
 * delete, then back to the list at `path`.
 */
export function ProductDetailActions({
  product,
  path,
}: {
  product: ProductRef;
  path: string;
}) {
  const [deleting, setDeleting] = useState(false);
  const [history, setHistory] = useState(false);
  const t = useTranslations("common");
  const tChangelog = useTranslations("changelog");
  const href = `${path}/${encodeURIComponent(product.id)}`;

  return (
    <>
      <Can I="update" a="Product">
        <Button 
          variant="outline"
          size="sm"
          nativeButton={false} 
          className="hidden sm:inline-flex"
          render={<Link href={`${href}/edit`} />}>
          <PencilIcon />
          {t("edit")}
        </Button>
      </Can>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t("actionsFor", { name: product.name })}
            />
          }
        >
          <EllipsisVerticalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup className="sm:hidden">
            <DropdownMenuLabel>{t("actions")}</DropdownMenuLabel>
            <Can I="update" a="Product">
              <DropdownMenuItem render={<Link href={`${href}/edit`} />}>
                <PencilIcon />
                {t("edit")}
              </DropdownMenuItem>
            </Can>
            <DropdownMenuSeparator />
          </DropdownMenuGroup>
          <DropdownMenuItem onClick={() => setHistory(true)}>
            <HistoryIcon />
            {tChangelog("open")}
          </DropdownMenuItem>
          <Can I="delete" a="Product">
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setDeleting(true)}
            >
              <Trash2Icon />
              {t("delete")}
            </DropdownMenuItem>
          </Can>
        </DropdownMenuContent>
      </DropdownMenu>
      <ProductChangelogSheet
        productId={product.id}
        open={history}
        onOpenChange={setHistory}
      />
      {/* Outside the menu, which closes when an item is clicked. */}
      {deleting && (
        <DeleteProductDialog
          product={product}
          path={path}
          then="list"
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}
