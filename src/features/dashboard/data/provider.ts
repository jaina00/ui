import {
  getAllHmrcObligations,
  getHmrcBusinesses,
  getHmrcEnrolments,
} from "@/features/hmrc-obligations/api";
import type {
  BusinessObligations,
  HmrcBusiness,
  HmrcEnrolment,
} from "@/features/hmrc-obligations/types";

export interface IncomeTaxDashboardDataProvider {
  readonly mode: "real" | "mock";
  readonly referenceDate?: string;
  getEnrolments(): Promise<HmrcEnrolment[]>;
  getBusinesses(enrolmentId: string): Promise<HmrcBusiness[]>;
  getObligations(enrolmentId: string): Promise<BusinessObligations[]>;
}

export const realIncomeTaxDashboardData: IncomeTaxDashboardDataProvider = {
  mode: "real",
  getEnrolments: getHmrcEnrolments,
  getBusinesses: getHmrcBusinesses,
  getObligations: getAllHmrcObligations,
};
