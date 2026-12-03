"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { SearchIcon } from "lucide-react";
import { TASK_RUN_STATUSES } from "@dafne/contracts";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import { Badge } from "@dafne/frontend-ui/components/badge";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@dafne/frontend-ui/components/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@dafne/frontend-ui/components/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@dafne/frontend-ui/components/table";
import { taskSlug } from "../index.ts";
import type { ListedTask, TaskRunStatus } from "../types.ts";
import { AutoRefresh } from "./auto-refresh.tsx";
import { RunStatusBadge } from "./run-status-badge.tsx";
import { useTaskTexts } from "./use-task-texts.ts";

/** The last run's status filter: any, one status, or never run. */
type LastRunFilter = "all" | "never" | TaskRunStatus;

/**
 * Every task: its schedule, next run and last run; each links to
 * `<path>/<slug>` (taskSlug). Filtered in the browser by name (or key)
 * and by the last run's status: the list is short and comes whole.
 */
export function TasksList({ tasks, path }: { tasks: ListedTask[]; path: string }) {
  const t = useTranslations("tasks");
  const texts = useTaskTexts();
  const [search, setSearch] = useState("");
  const [lastRun, setLastRun] = useState<LastRunFilter>("all");
  if (!tasks.length) {
    return <p className="text-sm text-muted-foreground">{t("empty")}</p>;
  }
  const active = tasks.some((task) => task.lastRun?.status === "queued" || task.lastRun?.status === "running");
  const needle = search.trim().toLocaleLowerCase();
  const shown = tasks.filter((task) => {
    if (needle) {
      const { name } = texts(task.key);
      if (!name.toLocaleLowerCase().includes(needle) && !task.key.toLocaleLowerCase().includes(needle)) {
        return false;
      }
    }
    if (lastRun === "never") {
      return !task.lastRun;
    }
    return lastRun === "all" || task.lastRun?.status === lastRun;
  });
  const lastRunOptions: { value: LastRunFilter; label: string }[] = [
    { value: "all", label: t("filters.anyStatus") },
    ...TASK_RUN_STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
    { value: "never", label: t("never") },
  ];
  return (
    <div className="flex flex-col gap-3">
      <AutoRefresh active={active} />
      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="w-full sm:w-72">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("filters.search")}
            aria-label={t("filters.search")}
          />
        </InputGroup>
        <Select
          items={lastRunOptions}
          value={lastRun}
          onValueChange={(value) => setLastRun((value ?? "all") as LastRunFilter)}
        >
          <SelectTrigger aria-label={t("fields.lastRun")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="start">
            {lastRunOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {shown.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("fields.task")}</TableHead>
              <TableHead>{t("fields.schedule")}</TableHead>
              <TableHead>{t("fields.nextRunAt")}</TableHead>
              <TableHead>{t("fields.lastRun")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((task) => {
              const { name, description } = texts(task.key);
              return (
                <TableRow key={task.key}>
                  <TableCell className="whitespace-normal">
                    <Link href={`${path}/${taskSlug(task.key)}`} className="font-medium hover:underline">
                      {name}
                    </Link>
                    {description && <p className="text-xs text-muted-foreground">{description}</p>}
                  </TableCell>
                  <TableCell>
                    {!task.enabled ? (
                      <Badge variant="ghost">{t("off")}</Badge>
                    ) : task.cron ? (
                      <code className="text-xs">{task.cron}</code>
                    ) : (
                      <span className="text-muted-foreground">{t("manualOnly")}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {task.nextRunAt ? <LocalDate value={task.nextRunAt} format="dateTime" /> : "—"}
                  </TableCell>
                  <TableCell>
                    {task.lastRun ? (
                      <div className="flex items-center gap-2">
                        <RunStatusBadge status={task.lastRun.status} />
                        <LocalDate value={task.lastRun.queuedAt} format="dateTime" className="text-xs text-muted-foreground" />
                      </div>
                    ) : (
                      <span className="text-muted-foreground">{t("never")}</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      ) : (
        <p className="text-sm text-muted-foreground">{t("filters.noMatch")}</p>
      )}
    </div>
  );
}
