import type { Workspace } from "./api";

type WorkspacePerson = {
  role: Workspace["role"];
  firstName: string;
  middleNames?: string | null;
  lastName: string;
  email: string;
};

const roleOrder = { owner: 0, full_access: 1, restricted_access: 2 } as const;
const nameOrder = new Intl.Collator("en-GB", { sensitivity: "base" });

export function compareWorkspacePeople(a: WorkspacePerson, b: WorkspacePerson) {
  const roleDifference = roleOrder[a.role] - roleOrder[b.role];
  if (roleDifference !== 0) return roleDifference;

  const aName = [a.firstName, a.middleNames, a.lastName]
    .filter(Boolean)
    .join(" ");
  const bName = [b.firstName, b.middleNames, b.lastName]
    .filter(Boolean)
    .join(" ");
  return nameOrder.compare(aName, bName) || nameOrder.compare(a.email, b.email);
}
