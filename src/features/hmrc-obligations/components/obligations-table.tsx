import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatUkDate, isOverdue } from "../model";
import type { PropertyObligation } from "../types";

export function ObligationsTable({
  obligations,
  today,
}: {
  obligations: PropertyObligation[];
  today: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-left text-sm">
        <caption className="sr-only">
          Property income reporting obligations
        </caption>
        <thead>
          <tr className="bg-muted/40 text-muted-foreground border-b text-xs tracking-wide uppercase">
            <th scope="col" className="px-5 py-3.5 font-medium">
              Reporting period start
            </th>
            <th scope="col" className="px-5 py-3.5 font-medium">
              Reporting period end
            </th>
            <th scope="col" className="px-5 py-3.5 font-medium">
              Submission deadline
            </th>
            <th scope="col" className="px-5 py-3.5 font-medium">
              Status
            </th>
            <th scope="col" className="px-5 py-3.5 text-right font-medium">
              Action
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {obligations.map((obligation) => {
            const overdue = isOverdue(obligation, today);
            return (
              <tr
                key={`${obligation.period_start}-${obligation.period_end}-${obligation.due_date}`}
                className="hover:bg-muted/30"
              >
                <td className="px-5 py-4 whitespace-nowrap">
                  {formatUkDate(obligation.period_start)}
                </td>
                <td className="px-5 py-4 whitespace-nowrap">
                  {formatUkDate(obligation.period_end)}
                </td>
                <td className="px-5 py-4 font-medium whitespace-nowrap">
                  {formatUkDate(obligation.due_date)}
                </td>
                <td className="px-5 py-4">
                  <Badge
                    variant={
                      overdue
                        ? "destructive"
                        : obligation.status === "fulfilled"
                          ? "success"
                          : "outline"
                    }
                  >
                    {overdue
                      ? "Overdue"
                      : obligation.status === "fulfilled"
                        ? "Fulfilled"
                        : "Outstanding"}
                  </Badge>
                </td>
                <td className="px-5 py-4 text-right">
                  {obligation.status === "open" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled
                      aria-label={`Prepare submission for period ending ${formatUkDate(obligation.period_end)} (not available yet)`}
                    >
                      Prepare submission
                    </Button>
                  ) : (
                    <span aria-label="No action available">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
