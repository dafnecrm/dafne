import { SalesOrderStatus } from "@dafne/contracts"
import { SALES_ORDER_STATUS_ICONS, SALES_ORDER_STATUS_OPTIONS } from "../sales-orders-status.ts"
import { Badge } from "@dafne/frontend-ui/components/badge"
import { useOptionLabel } from "@dafne/frontend-ui/hooks/use-option-labels"

export function SalesOrderStatusBadge({ status }: { status: SalesOrderStatus }) {
    const optionLabel = useOptionLabel();
    const Icon = SALES_ORDER_STATUS_ICONS[status];

    return <Badge variant="outline">
        <Icon />
        {optionLabel(SALES_ORDER_STATUS_OPTIONS, status)}
    </Badge>
}