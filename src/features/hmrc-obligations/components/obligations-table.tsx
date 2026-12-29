import { Badge } from "@/components/ui/badge";
import { formatUkDate, getQuarterlyStatus } from "../model";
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
        <caption className="sr-only">Income Tax returns</caption>
        <thead>
          <tr className="bg-muted/40 text-muted-foreground border-b text-xs tracking-wide uppercase">
            <th scope="col" className="px-5 py-3.5 font-semibold">
              Reporting period start
            </th>
            <th scope="col" className="px-5 py-3.5 font-semibold">
              Reporting period end
            </th>
            <th scope="col" className="px-5 py-3.5 font-semibold">
              Due date
            </th>
            <th scope="col" className="px-5 py-3.5 font-semibold">
              Status
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {obligations.map((obligation) => {
            const status = getQuarterlyStatus(obligation, today);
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
                      status === "overdue"
                        ? "destructive"
                        : status === "submitted"
                          ? "success"
                          : "outline"
                    }
                    className={
                      status === "due-today" || status === "due-soon"
                        ? "bg-warning/10 text-warning-foreground border-transparent"
                        : status === "upcoming" || status === "unknown"
                          ? "bg-background text-muted-foreground"
                          : undefined
                    }
                  >
                    {status === "submitted"
                      ? "Submitted"
                      : status === "overdue"
                        ? "Overdue"
                        : status === "due-today"
                          ? "Due today"
                          : status === "due-soon"
                            ? "Due soon"
                            : status === "upcoming"
                              ? "Upcoming"
                              : "Unknown"}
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
