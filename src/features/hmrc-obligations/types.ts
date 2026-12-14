export type ObligationStatus = "open" | "fulfilled";

export interface IncomeTaxObligation {
  period_start: string;
  period_end: string;
  due_date: string;
  status: ObligationStatus;
  received_date: string | null;
}

export interface HmrcEnrolment {
  id: string;
  taxEntityId: string;
  displayName: string;
  serviceType: "mtd_income_tax" | "mtd_vat" | "paye" | "corporation_tax";
  businessDiscoveryStatus: "not_attempted" | "failed" | "succeeded";
  managementConfigured: boolean;
  obligationSyncStatus: "pending" | "failed" | "succeeded";
  legacyBusinessTypes: string[];
  connected: boolean;
}

export interface HmrcBusiness {
  id: string;
  businessId: string;
  businessType:
    | "uk-property"
    | "foreign-property"
    | "self-employment"
    | "property-unspecified";
  businessName: string | null;
  tradingName: string | null;
  managed: boolean;
}

export interface BusinessObligations {
  businessId: string;
  businessType: string;
  obligations: IncomeTaxObligation[];
}

export type ObligationFilter = "all" | "outstanding" | "fulfilled";

export interface TaxYearRange {
  fromDate: string;
  toDate: string;
  label: string;
}
