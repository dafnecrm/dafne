import { SalesOrderStatus } from "@dafne/contracts"
import { STATUS_ICONS, STATUS_OPTIONS } from "../schema.ts";
import { Badge } from "@dafne/frontend-ui/components/badge"
import { useOptionLabel } from "@dafne/frontend-ui/hooks/use-option-labels"

export function SalesOrderStatusBadge({ status }: { status: SalesOrderStatus }) {
    const optionLabel = useOptionLabel();
    const Icon = STATUS_ICONS[status];

    return <Badge variant="outline">
        <Icon />
        {optionLabel(STATUS_OPTIONS, status)}
    </Badge>
}