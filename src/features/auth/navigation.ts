import {
  BookOpenText,
  Building2,
  ClipboardCheck,
  CreditCard,
  FileText,
  Home,
  Landmark,
  ReceiptText,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { AuthenticatedUser } from "./api";

export type NavigationItem = { label: string; href?: string };
export type NavigationGroup = {
  label: string;
  icon: LucideIcon;
  items: readonly NavigationItem[];
};

export const navigationGroups: readonly NavigationGroup[] = [
  {
    label: "Properties",
    icon: Building2,
    items: [
      { label: "All properties", href: "/properties" },
      { label: "Ownership", href: "/properties/ownership" },
      { label: "Mortgages", href: "/properties/mortgages" },
    ],
  },
  {
    label: "Tenancies",
    icon: UsersRound,
    items: [
      { label: "All tenancies" },
      { label: "Tenants" },
      { label: "Agreements" },
      { label: "Rent" },
      { label: "Deposits" },
      { label: "Renewals" },
    ],
  },
  {
    label: "Compliance",
    icon: ClipboardCheck,
    items: [
      { label: "Overview" },
      { label: "Gas safety" },
      { label: "EPC" },
      { label: "EICR" },
      { label: "Licences" },
    ],
  },
  {
    label: "Bookkeeping",
    icon: ReceiptText,
    items: [
      { label: "Income" },
      { label: "Expenses" },
      { label: "Bank accounts" },
      { label: "Reconciliation" },
    ],
  },
  {
    label: "Tax",
    icon: Landmark,
    items: [
      { label: "MTD for Income Tax", href: "/dashboard" },
      { label: "Self Assessment" },
      { label: "VAT" },
    ],
  },
  {
    label: "Documents",
    icon: FileText,
    items: [
      { label: "All documents" },
      { label: "Templates" },
      { label: "Electronic signatures" },
    ],
  },
  {
    label: "Payments",
    icon: CreditCard,
    items: [
      { label: "Rent collection" },
      { label: "Invoices" },
      { label: "Payment history" },
    ],
  },
  {
    label: "Reports",
    icon: BookOpenText,
    items: [
      { label: "Cash flow" },
      { label: "Profitability" },
      { label: "Property performance" },
      { label: "Business performance" },
    ],
  },
];

export const homeNavigation = {
  label: "Home",
  href: "/home",
  icon: Home,
} as const;
export const transactionsNavigation = {
  label: "Transactions",
  href: "/transactions",
  icon: ReceiptText,
} as const;
export const pageNames: Record<string, readonly string[]> = {
  "/home": ["Home"],
  "/transactions": ["Transactions"],
  "/transactions/new": ["Transactions", "Add transaction"],
  "/dashboard": ["Tax", "MTD for Income Tax"],
  "/hmrc/obligations": ["Tax", "Returns"],
  "/properties/portfolio": ["Properties", "Portfolio"],
  "/properties": ["Properties", "All properties"],
  "/properties/new": ["Properties", "Add property"],
  "/properties/owners": ["Properties", "Owners"],
  "/properties/ownership": ["Properties", "Ownership"],
  "/properties/mortgages": ["Properties", "Mortgages"],
  "/properties/ownership/new": [
    "Properties",
    "Ownership",
    "Create ownership structure",
  ],
  "/properties/owners/new": ["Properties", "Owners", "Add owner"],
  "/properties/owners/personal/new": [
    "Properties",
    "Owners",
    "Your owner identity",
  ],
  "/settings/members": ["Settings", "Members"],
};

export function activeNavigationGroup(pathname: string): string | null {
  if (pathname.startsWith("/properties")) return "Properties";
  if (pathname === "/hmrc/obligations") return "Tax";
  return (
    navigationGroups.find((group) =>
      group.items.some((item) => item.href === pathname),
    )?.label ?? null
  );
}

export function accountInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0].toLocaleUpperCase("en-GB"))
    .join("");
}

export function userDisplayName(user: AuthenticatedUser): string {
  return [user.first_name, user.middle_names, user.last_name]
    .filter(Boolean)
    .join(" ");
}
