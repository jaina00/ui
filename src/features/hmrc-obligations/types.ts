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
}

export interface TaxEntity {
  id: string;
  entityType: "individual";
  displayName: string;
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
