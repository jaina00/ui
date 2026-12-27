import type { Workspace } from "./api";

const rolePresentation = {
  owner: {
    label: "Owner",
    className: "bg-app-subtle text-app-foreground",
  },
  full_access: {
    label: "Full access",
    className: "bg-member-full-surface text-member-full-foreground",
  },
  restricted_access: {
    label: "Restricted access",
    className: "bg-member-restricted-surface text-member-restricted-foreground",
  },
} as const;

export function MembershipRoleTag({ role }: { role: Workspace["role"] }) {
  const { label, className } = rolePresentation[role];

  return (
    <span
      className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${className}`}
    >
      {label}
    </span>
  );
}
