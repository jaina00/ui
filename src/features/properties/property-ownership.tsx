"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWorkspaceSelection } from "@/features/auth/dashboard-layout";
import {
  assignOwnership,
  correctOwnership,
  listOwnershipHistory,
  listOwnershipCorrections,
  listOwnershipStructures,
  type OwnershipAssignment,
  type OwnershipStructure,
} from "./api";
import { CreateOwnershipPage, StructureShares } from "./ownership-pages";
import {
  formatPercentage,
  formatUkDate,
  formatUkTimestamp,
  ukToday,
} from "./property-formatting";

type Action =
  { kind: "change" } | { kind: "correct"; assignment: OwnershipAssignment };

function status(assignment: OwnershipAssignment, today: string) {
  if (assignment.effectiveFrom > today) return "Scheduled";
  if (assignment.effectiveTo && assignment.effectiveTo <= today)
    return "Historical";
  return "Current";
}

function Shares({ shares }: { shares: OwnershipAssignment["shares"] }) {
  return (
    <div className="mt-3 space-y-2">
      <p className="text-app-secondary text-xs">Income &amp; expense split</p>
      <StructureShares shares={shares} />
      {shares.some((share) => share.ownershipPercentage !== null) && (
        <p className="text-app-secondary text-xs">
          Ownership:{" "}
          {shares
            .map(
              (share) =>
                `${share.ownerDisplayName} ${share.ownershipPercentage === null ? "—" : `${formatPercentage(share.ownershipPercentage)}%`}`,
            )
            .join(" · ")}
        </p>
      )}
    </div>
  );
}

export function PropertyOwnership({
  propertyId,
  current,
}: {
  propertyId: string;
  current: OwnershipAssignment | null;
}) {
  const workspace = useWorkspaceSelection();
  const workspaceId = workspace?.id;
  const client = useQueryClient();
  const today = ukToday();
  const [action, setAction] = useState<Action | null>(null);
  const [creatingStructure, setCreatingStructure] = useState(false);
  const [selectedVersionId, setSelectedVersionId] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [dateTouched, setDateTouched] = useState(false);
  const [error, setError] = useState("");
  const [menuId, setMenuId] = useState<string | null>(null);
  const history = useQuery({
    queryKey: ["ownership-history", workspaceId, propertyId],
    queryFn: () => listOwnershipHistory(workspaceId!, propertyId),
    enabled: !!workspaceId,
  });
  const corrections = useQuery({
    queryKey: ["ownership-corrections", workspaceId, propertyId],
    queryFn: () => listOwnershipCorrections(workspaceId!, propertyId),
    enabled: !!workspaceId,
  });
  const structures = useQuery({
    queryKey: ["ownership-structures", workspaceId],
    queryFn: () => listOwnershipStructures(workspaceId!),
    enabled: !!workspaceId,
  });
  const selected = structures.data?.find(
    (structure) => structure.versionId === selectedVersionId,
  );
  const affectedPeriod = history.data?.find(
    (assignment) =>
      assignment.effectiveFrom <= effectiveFrom &&
      (!assignment.effectiveTo || assignment.effectiveTo > effectiveFrom),
  );
  const original =
    action?.kind === "correct" ? action.assignment : affectedPeriod;
  const change = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: () =>
      action?.kind === "correct"
        ? correctOwnership(
            workspaceId!,
            propertyId,
            action.assignment.id,
            selectedVersionId,
          )
        : assignOwnership(workspaceId!, {
            propertyIds: [propertyId],
            versionId: selectedVersionId,
            effectiveFrom,
          }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({
          queryKey: ["property", workspaceId, propertyId],
        }),
        client.invalidateQueries({
          queryKey: ["ownership-history", workspaceId, propertyId],
        }),
        client.invalidateQueries({
          queryKey: ["ownership-corrections", workspaceId, propertyId],
        }),
        client.invalidateQueries({ queryKey: ["properties", workspaceId] }),
        client.invalidateQueries({
          queryKey: ["ownership-structures", workspaceId],
        }),
      ]);
      setAction(null);
      setReviewing(false);
      setError("");
    },
    onError: () =>
      setError(
        "We couldn't save this ownership change. Check the date and try again.",
      ),
  });
  const start = (next: Action) => {
    setAction(next);
    setSelectedVersionId("");
    setEffectiveFrom("");
    setReviewing(false);
    setCreatingStructure(false);
    setDateTouched(false);
    setError("");
    setMenuId(null);
  };
  const valid =
    history.isSuccess &&
    !!selected &&
    selectedVersionId !== original?.versionId &&
    (action?.kind === "correct" || !!effectiveFrom);
  return (
    <div className="space-y-6">
      {current ? (
        <section>
          <h2 className="text-base font-medium">Current ownership</h2>
          <p className="mt-2 text-sm">{current.structureName}</p>
          <p className="text-app-secondary mt-1 text-sm">
            Effective from {formatUkDate(current.effectiveFrom)}
          </p>
          <Shares shares={current.shares} />
        </section>
      ) : (
        <p className="text-app-secondary text-sm">
          No current ownership assignment.
        </p>
      )}
      {!action && (
        <Button onClick={() => start({ kind: "change" })}>
          Change ownership
        </Button>
      )}
      {action && (
        <section className="border-app-border border-t pt-5">
          <h2 className="text-lg font-semibold">
            {action.kind === "correct"
              ? "Correct ownership"
              : "Change ownership"}
          </h2>
          {creatingStructure ? (
            <CreateOwnershipPage
              inline
              onCancel={() => setCreatingStructure(false)}
              onCreated={(structure: OwnershipStructure) => {
                setSelectedVersionId(structure.versionId);
                setCreatingStructure(false);
              }}
            />
          ) : reviewing && selected ? (
            <div className="mt-4 space-y-5">
              <p className="text-sm">
                {action.kind === "correct"
                  ? `Correcting the period from ${formatUkDate(action.assignment.effectiveFrom)}${action.assignment.effectiveTo ? ` to ${formatUkDate(action.assignment.effectiveTo)}` : " onwards"}.`
                  : `The change takes effect on ${formatUkDate(effectiveFrom)}.`}
              </p>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <h3 className="font-semibold">
                    {action.kind === "correct"
                      ? "Recorded ownership"
                      : "Ownership on this date"}
                  </h3>
                  <p className="mt-2 text-sm">
                    {original?.structureName ?? "Not assigned"}
                  </p>
                  {original && <Shares shares={original.shares} />}
                </div>
                <div>
                  <h3 className="font-semibold">Proposed ownership</h3>
                  <p className="mt-2 text-sm">{selected.name}</p>
                  <Shares shares={selected.shares} />
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <Button variant="outline" onClick={() => setReviewing(false)}>
                  Back
                </Button>
                <Button
                  disabled={change.isPending}
                  onClick={() => change.mutate()}
                >
                  {change.isPending ? "Saving…" : "Confirm ownership"}
                </Button>
              </div>
            </div>
          ) : (
            <form
              noValidate
              className="mt-4 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                setDateTouched(true);
                if (valid) setReviewing(true);
              }}
            >
              <label className="block text-sm font-semibold">
                Ownership structure <span className="text-destructive">*</span>
                <select
                  className="border-app-border mt-1.5 h-10 w-full rounded-lg border bg-white px-3 font-normal"
                  value={selectedVersionId}
                  required
                  aria-required="true"
                  onChange={(event) => setSelectedVersionId(event.target.value)}
                >
                  <option value="">Select a structure</option>
                  {(structures.data ?? []).map((structure) => (
                    <option key={structure.id} value={structure.versionId}>
                      {structure.name}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreatingStructure(true)}
              >
                Create new ownership structure
              </Button>
              {action.kind === "change" && (
                <label className="block text-sm font-semibold">
                  Effective date <span className="text-destructive">*</span>
                  <input
                    type="date"
                    required
                    aria-required="true"
                    aria-invalid={dateTouched && !effectiveFrom}
                    className="border-app-border aria-invalid:border-destructive mt-1.5 block h-10 rounded-lg border px-3 font-normal"
                    value={effectiveFrom}
                    onBlur={() => setDateTouched(true)}
                    onChange={(event) => setEffectiveFrom(event.target.value)}
                  />
                  {dateTouched && !effectiveFrom && (
                    <span className="text-destructive mt-1 block text-xs">
                      Enter an effective date.
                    </span>
                  )}
                </label>
              )}
              {error && (
                <p role="alert" className="text-destructive text-sm">
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-3 border-t pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAction(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={!valid}>
                  Review ownership
                </Button>
              </div>
            </form>
          )}
          {error && reviewing && (
            <p role="alert" className="text-destructive mt-3 text-sm">
              {error}
            </p>
          )}
        </section>
      )}
      <section className="border-app-border border-t pt-5">
        <h2 className="text-base font-semibold">Ownership history</h2>
        {history.isPending ? (
          <p role="status" className="mt-3 text-sm">
            Loading ownership history…
          </p>
        ) : history.isError ? (
          <p role="alert" className="text-destructive mt-3 text-sm">
            Unable to load ownership history.
          </p>
        ) : !history.data?.length ? (
          <p className="text-app-secondary mt-3 text-sm">
            No ownership history available.
          </p>
        ) : (
          <div className="mt-3 space-y-4">
            {history.data.map((assignment) => (
              <article
                key={assignment.id}
                className="border-app-border rounded-lg border p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">
                      {assignment.structureName}
                    </h3>
                    <p className="text-app-secondary mt-1 text-xs">
                      From {formatUkDate(assignment.effectiveFrom)} ·{" "}
                      {assignment.effectiveTo
                        ? `Before ${formatUkDate(assignment.effectiveTo)}`
                        : "Ongoing"}{" "}
                      · {status(assignment, today)}
                    </p>
                  </div>
                  <div className="relative">
                    <button
                      type="button"
                      aria-label={`Actions for ${assignment.structureName} from ${formatUkDate(assignment.effectiveFrom)}`}
                      aria-expanded={menuId === assignment.id}
                      onClick={() =>
                        setMenuId(
                          menuId === assignment.id ? null : assignment.id,
                        )
                      }
                      className="hover:bg-app-subtle rounded-md p-2"
                    >
                      <MoreHorizontal className="size-4" />
                    </button>
                    {menuId === assignment.id && (
                      <div className="border-app-border bg-card absolute right-0 z-10 min-w-40 rounded-lg border p-1 shadow-sm">
                        <button
                          type="button"
                          className="hover:bg-app-subtle w-full rounded px-3 py-2 text-left text-sm"
                          onClick={() => start({ kind: "correct", assignment })}
                        >
                          Correct ownership
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <Shares shares={assignment.shares} />
              </article>
            ))}
          </div>
        )}
      </section>
      {!!corrections.data?.length && (
        <section className="border-app-border border-t pt-5">
          <h2 className="text-base font-semibold">Corrections</h2>
          <p className="text-app-secondary mt-1 text-sm">
            Earlier incorrect records are kept here for audit purposes.
          </p>
          <div className="mt-3 space-y-4">
            {corrections.data.map((correction) => (
              <article
                key={correction.id}
                className="border-app-border rounded-lg border p-4"
              >
                <p className="text-app-secondary text-xs">
                  Corrected by {correction.correctedByName} on{" "}
                  {formatUkTimestamp(correction.correctedAt)}
                </p>
                <p className="text-app-secondary mt-1 text-xs">
                  Period from {formatUkDate(correction.effectiveFrom)}{" "}
                  {correction.effectiveTo
                    ? `to before ${formatUkDate(correction.effectiveTo)}`
                    : "onwards"}
                </p>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <div>
                    <h3 className="text-sm font-semibold">
                      Previous record: {correction.previousStructureName}
                    </h3>
                    <Shares shares={correction.previousShares} />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">
                      Corrected record: {correction.correctedStructureName}
                    </h3>
                    <Shares shares={correction.correctedShares} />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
