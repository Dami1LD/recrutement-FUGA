import { Badge } from "@/components/ui/badge";
import type { Statut } from "@/domain/types/statut";
import { STATUT_LABEL, STATUT_STYLE } from "./labels";

export function StatutBadge({ statut }: { statut: Statut }) {
  return <Badge className={`${STATUT_STYLE[statut]} border-0`}>{STATUT_LABEL[statut]}</Badge>;
}
