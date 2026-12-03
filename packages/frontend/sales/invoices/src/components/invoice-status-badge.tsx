import { Badge } from "@dafne/frontend-ui/components/badge";
import { useOptionLabel } from "@dafne/frontend-ui/hooks/use-option-labels";
import { STATUS_ICONS, STATUS_OPTIONS } from "../schema.ts";
import { InvoiceStatus } from "@dafne/contracts";

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
    const optionLabel = useOptionLabel();
    const Icon = STATUS_ICONS[status];

    return <Badge variant="outline">
        <Icon />
        {optionLabel(STATUS_OPTIONS, status)}
    </Badge>
}