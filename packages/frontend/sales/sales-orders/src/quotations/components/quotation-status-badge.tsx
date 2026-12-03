import { QuotationStatus } from "@dafne/contracts";
import { Badge } from "@dafne/frontend-ui/components/badge";
import { useOptionLabel } from "@dafne/frontend-ui/hooks/use-option-labels";
import { STATUS_ICONS, STATUS_OPTIONS } from "../schema.ts";

export function QuotationStatusBadge({ status }: { status: QuotationStatus }) {
    const optionLabel = useOptionLabel();
    const Icon = STATUS_ICONS[status];

    return <Badge variant="outline">
        <Icon />
        {optionLabel(STATUS_OPTIONS, status)}
    </Badge>
}