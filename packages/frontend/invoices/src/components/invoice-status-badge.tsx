import { Badge } from "@dafne/frontend-ui/components/badge";
import { useOptionLabel } from "@dafne/frontend-ui/hooks/use-option-labels";
import { INVOICE_STATUS_ICONS, INVOICE_STATUS_OPTIONS } from "../invoice-status";
import { InvoiceStatus } from "@dafne/contracts";

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
    const optionLabel = useOptionLabel();
    const Icon = INVOICE_STATUS_ICONS[status];

    return <Badge variant="outline">
        <Icon />
        {optionLabel(INVOICE_STATUS_OPTIONS, status)}
    </Badge>
}