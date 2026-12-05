export type ObligationStatus = "open" | "fulfilled";

export interface PropertyObligation {
  period_start: string;
  period_end: string;
  due_date: string;
  status: ObligationStatus;
  received_date: string | null;
}

export interface HmrcEnrolment {
  id: string;
  displayName: string;
}

export type ObligationFilter = "all" | "outstanding" | "fulfilled";

export interface TaxYearRange {
  fromDate: string;
  toDate: string;
  label: string;
}
