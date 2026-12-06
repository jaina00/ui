import { Badge } from "@/components/ui/badge";
import { formatUkDate, isOverdue } from "../model";
import type { IncomeTaxObligation } from "../types";

export function ObligationsTable({
  obligations,
  today,
}: {
  obligations: IncomeTaxObligation[];
  today: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <caption className="sr-only">Income tax reporting obligations</caption>
        <thead>
          <tr className="bg-muted/40 text-muted-foreground border-b text-xs tracking-wide uppercase">
            <th scope="col" className="px-5 py-3.5 font-medium">
              Reporting period start
            </th>
            <th scope="col" className="px-5 py-3.5 font-medium">
              Reporting period end
            </th>
            <th scope="col" className="px-5 py-3.5 font-medium">
              Due date
            </th>
            <th scope="col" className="px-5 py-3.5 font-medium">
              Status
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
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
