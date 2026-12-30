"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarClock, ChevronRight, House, Landmark } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useWorkspaceSelection } from "@/features/auth/dashboard-layout";
import {
  getMortgage,
  linkMortgageProperty,
  listAllProperties,
  listMortgages,
  unlinkMortgageProperty,
  updateMortgage,
  type MortgageInput,
  type MortgageRecord,
} from "./api";
import { MortgageFields, mortgageValidationMessage } from "./property-forms";
import { mortgageDealInfo } from "./mortgage-deal";
import { ukToday } from "./property-formatting";

const address = (mortgage: MortgageRecord) =>
  mortgage.properties[0]
    ? [mortgage.properties[0].addressLine1, mortgage.properties[0].postcode]
        .filter(Boolean)
        .join(", ")
    : "Unlinked mortgage";
const typeName = (value: string) =>
  value.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());

export function MortgagesPage() {
  const workspace = useWorkspaceSelection();
  const workspaceId = workspace?.id;
  const {
    data: mortgages = [],
    isPending,
    error,
  } = useQuery({
    queryKey: ["mortgages", workspaceId],
    queryFn: () => listMortgages(workspaceId!),
    enabled: !!workspaceId && workspace?.role !== "restricted_access",
  });
  if (workspace?.role === "restricted_access")
    return (
      <main className="px-8 py-10" role="alert">
        Mortgage management is unavailable for your workspace access level.
      </main>
    );
  const mortgagedPropertyCount = new Set(
    mortgages.flatMap((mortgage) =>
      mortgage.properties.map((property) => property.id),
    ),
  ).size;
  const today = ukToday();
  const endingSoonCount = mortgages.filter(
    (mortgage) => mortgageDealInfo(mortgage, today).withinSixMonths,
  ).length;
  return (
    <main className="mx-auto max-w-5xl px-5 py-8 sm:px-8">
      <h1 className="text-[29px] font-medium">Mortgages</h1>
      <p className="text-app-secondary mt-1 text-sm">
        Manage mortgages across your properties.
      </p>
      {isPending ? (
        <p role="status" className="mt-6 text-sm">
          Loading mortgages…
        </p>
      ) : error ? (
        <p role="alert" className="text-destructive mt-6 text-sm">
          Unable to load mortgages.
        </p>
      ) : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              {
                label: "Total mortgages",
                value: mortgages.length,
                icon: Landmark,
              },
              {
                label: "Mortgaged properties",
                value: mortgagedPropertyCount,
                icon: House,
              },
              {
                label: "Deals ending within 6 months",
                value: endingSoonCount,
                icon: CalendarClock,
              },
            ].map(({ label, value, icon: Icon }) => (
              <div
                key={label}
                className="border-app-border rounded-xl border p-4"
              >
                <div className="text-app-secondary flex items-center gap-2 text-xs">
                  <Icon className="size-4" aria-hidden="true" />
                  <span>{label}</span>
                </div>
                <p className="mt-2 text-[28px] font-medium tabular-nums">
                  {value}
                </p>
              </div>
            ))}
          </div>
          {mortgages.length === 0 ? (
            <p className="text-app-secondary mt-6 text-sm">
              No mortgages recorded yet. You can add one when registering a
              property.
            </p>
          ) : (
            <ul className="mt-5 grid gap-3 md:grid-cols-2">
              {mortgages.map((mortgage) => {
                const deal = mortgageDealInfo(mortgage, today);
                const remainingColour =
                  deal.urgency === "urgent"
                    ? "text-destructive"
                    : deal.urgency === "warning"
                      ? "text-warning-foreground"
                      : "text-app-foreground";
                return (
                  <li
                    key={mortgage.id}
                    className="border-app-border rounded-xl border"
                  >
                    <Link
                      href={`/properties/mortgages/${mortgage.id}`}
                      className="hover:bg-app-subtle focus-visible:outline-app-accent block h-full rounded-xl p-4 transition-colors focus-visible:outline-2"
                    >
                      <div className="flex items-start gap-3">
                        <Landmark
                          className="text-app-secondary mt-0.5 size-4 shrink-0"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <h2 className="truncate text-sm font-medium">
                            {address(mortgage)}
                          </h2>
                          <p className="text-app-secondary mt-1 text-sm">
                            {mortgage.lender || "Lender not provided"}
                          </p>
                        </div>
                        <ChevronRight
                          className="text-app-secondary size-4 shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                      <div className="text-app-secondary mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                        <div>
                          <p>Mortgage type</p>
                          <p className="text-app-foreground mt-1 text-sm">
                            {typeName(mortgage.repaymentType)}
                          </p>
                        </div>
                        <div>
                          <p>Deal ends</p>
                          <p className="text-app-foreground mt-1 text-sm">
                            {deal.endDate}
                          </p>
                        </div>
                        <div>
                          <p>Time remaining</p>
                          <p className={`mt-1 text-sm ${remainingColour}`}>
                            {deal.remaining}
                          </p>
                        </div>
                        {mortgage.properties.length > 1 && (
                          <div>
                            <p>Shared mortgage</p>
                            <p className="text-app-foreground mt-1 text-sm">
                              {mortgage.properties.length} linked properties
                            </p>
                          </div>
                        )}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </main>
  );
}

export function MortgageDetailPage({ id }: { id: string }) {
  const workspace = useWorkspaceSelection();
  const workspaceId = workspace?.id;
  const queryClient = useQueryClient();
  const {
    data: mortgage,
    isPending,
    error,
  } = useQuery({
    queryKey: ["mortgage", workspaceId, id],
    queryFn: () => getMortgage(workspaceId!, id),
    enabled: !!workspaceId && workspace?.role !== "restricted_access",
  });
  const { data: propertyPage } = useQuery({
    queryKey: ["properties", workspaceId],
    queryFn: () => listAllProperties(workspaceId!),
    enabled: !!workspaceId && workspace?.role !== "restricted_access",
  });
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<MortgageInput | null>(null);
  const [propertyId, setPropertyId] = useState("");
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["mortgage", workspaceId, id],
      }),
      queryClient.invalidateQueries({ queryKey: ["mortgages", workspaceId] }),
      queryClient.invalidateQueries({ queryKey: ["property", workspaceId] }),
    ]);
  };
  const save = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: () => updateMortgage(workspaceId!, id, form!),
    onSuccess: async () => {
      await refresh();
      setEditing(false);
    },
  });
  const link = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: () => linkMortgageProperty(workspaceId!, id, propertyId),
    onSuccess: async () => {
      await refresh();
      setPropertyId("");
    },
  });
  const unlink = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: (selected: string) =>
      unlinkMortgageProperty(workspaceId!, id, selected),
    onSuccess: refresh,
  });
  if (workspace?.role === "restricted_access")
    return (
      <main className="px-8 py-10" role="alert">
        Mortgage management is unavailable for your workspace access level.
      </main>
    );
  if (isPending)
    return (
      <main className="px-8 py-10" role="status">
        Loading mortgage…
      </main>
    );
  if (error || !mortgage)
    return (
      <main className="text-destructive px-8 py-10" role="alert">
        Mortgage not found or unavailable.
      </main>
    );
  const available = (propertyPage?.properties || []).filter(
    (property) =>
      !mortgage.properties.some((linked) => linked.id === property.id),
  );
  return (
    <main className="mx-auto max-w-4xl px-5 py-8 sm:px-8">
      <Link href="/properties/mortgages" className="text-app-accent text-sm">
        ← Mortgages
      </Link>
      <div className="mt-5 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[29px] font-medium">{address(mortgage)}</h1>
          <p className="text-app-secondary mt-1 text-sm">
            {typeName(mortgage.repaymentType)}
            {mortgage.lender ? ` · ${mortgage.lender}` : ""}
          </p>
        </div>
        {!editing && (
          <Button
            variant="outline"
            onClick={() => {
              setForm({
                hasMortgage: true,
                existingMortgageId: null,
                lender: mortgage.lender,
                repaymentType: mortgage.repaymentType,
                dealEndMonth: mortgage.dealEndMonth,
                dealEndYear: mortgage.dealEndYear,
              });
              setEditing(true);
            }}
          >
            Edit mortgage
          </Button>
        )}
      </div>
      {mortgage.properties.length > 1 && (
        <p className="bg-app-subtle mt-5 rounded-lg p-3 text-sm">
          Shared mortgage: changes to these details affect every linked
          property.
        </p>
      )}
      {editing && form ? (
        <section className="mt-6">
          <MortgageFields
            value={form}
            answered
            showMortgageQuestion={false}
            onAnswer={() => {}}
            onChange={setForm}
          />
          <div className="mt-5 flex justify-end gap-3">
            <Button variant="outline" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button
              disabled={
                !!mortgageValidationMessage(form, true) || save.isPending
              }
              onClick={() => save.mutate()}
            >
              {save.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
          {save.error && (
            <p role="alert" className="text-destructive mt-2 text-sm">
              Unable to update mortgage.
            </p>
          )}
        </section>
      ) : (
        <section className="border-app-border mt-6 rounded-xl border p-5 text-sm">
          <p>Mortgage type: {typeName(mortgage.repaymentType)}</p>
          <p className="mt-2">Lender: {mortgage.lender || "—"}</p>
          <p className="mt-2">
            Mortgage deal end date: {mortgageDealInfo(mortgage).endDate}
          </p>
        </section>
      )}
      <section className="mt-8">
        <h2 className="text-lg font-medium">Linked properties</h2>
        <ul className="border-app-border mt-3 divide-y rounded-lg border">
          {mortgage.properties.map((property) => (
            <li
              key={property.id}
              className="flex items-center justify-between gap-3 p-3 text-sm"
            >
              <Link
                className="text-app-accent"
                href={`/properties/${property.id}`}
              >
                {property.addressLine1}
                {property.postcode ? `, ${property.postcode}` : ""}
              </Link>
              <Button
                variant="outline"
                size="sm"
                disabled={unlink.isPending}
                onClick={() => {
                  if (
                    window.confirm(
                      "Unlink this property from the mortgage? The mortgage will be kept.",
                    )
                  )
                    unlink.mutate(property.id);
                }}
              >
                Unlink
              </Button>
            </li>
          ))}
        </ul>
        {available.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            <select
              aria-label="Property to link"
              className="border-app-border h-10 rounded-lg border px-3 text-sm"
              value={propertyId}
              onChange={(event) => setPropertyId(event.target.value)}
            >
              <option value="">Select a property</option>
              {available.map((property) => (
                <option key={property.id} value={property.id}>
                  {property.addressLine1}
                </option>
              ))}
            </select>
            <Button
              disabled={!propertyId || link.isPending}
              onClick={() => link.mutate()}
            >
              Link property
            </Button>
          </div>
        )}
        {(link.error || unlink.error) && (
          <p role="alert" className="text-destructive mt-2 text-sm">
            Unable to update linked properties.
          </p>
        )}
      </section>
    </main>
  );
}
