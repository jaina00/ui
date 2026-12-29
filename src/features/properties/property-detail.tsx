"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getProperty,
  updateMortgage,
  updatePropertyDetails,
  type PropertyRecord,
} from "./api";
import {
  DetailsFields,
  MortgageFields,
  detailsValidationMessage,
  mortgageValidationMessage,
} from "./property-forms";
import { formatPercentage, formatUkDate } from "./allocation-fields";
import { useWorkspaceSelection } from "@/features/auth/dashboard-layout";

type Tab = "overview" | "ownership" | "mortgage";
const readable = (value: string) =>
  value.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());
function ownerName(record: PropertyRecord, id: string) {
  const owner = record.owners.find((item) => item.id === id);
  return (
    owner?.companyName ||
    [owner?.firstName, owner?.middleNames, owner?.lastName]
      .filter(Boolean)
      .join(" ") ||
    "Owner"
  );
}
export function PropertyDetail({ id }: { id: string }) {
  const workspace = useWorkspaceSelection();
  const workspaceId = workspace?.id;
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<Tab>("overview");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<PropertyRecord | null>(null);
  const [answered, setAnswered] = useState(true);
  const { data, error, isPending } = useQuery({
    queryKey: ["property", workspaceId, id],
    queryFn: () => getProperty(workspaceId!, id),
    enabled: !!workspaceId,
  });
  const save = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: async () => {
      if (!form) return;
      if (tab === "overview")
        await updatePropertyDetails(workspaceId!, id, form.property);
      if (tab === "mortgage")
        await updateMortgage(workspaceId!, id, form.mortgage);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["property", workspaceId, id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["properties", workspaceId],
        }),
      ]);
      setEditing(false);
    },
  });
  if (isPending)
    return (
      <main className="px-8 py-10" role="status">
        Loading property…
      </main>
    );
  if (error || !data)
    return (
      <main role="alert" className="text-destructive px-8 py-10">
        Property not found or unavailable.
      </main>
    );
  if (!("mortgage" in data)) {
    const property = data.property;
    return (
      <main className="mx-auto w-full max-w-6xl px-5 py-9 sm:px-8">
        <Link
          href="/properties/portfolio"
          className="text-app-accent text-sm hover:underline"
        >
          Property portfolio
        </Link>
        <h1 className="text-app-foreground mt-5 text-[29px] font-medium">
          {property.name || property.addressLine1}
        </h1>
        <p className="text-app-secondary mt-2 text-sm">
          {[
            property.addressLine1,
            property.addressLine2,
            property.townCity,
            property.postcode,
          ]
            .filter(Boolean)
            .join(", ")}
        </p>
        <section className="border-app-border mt-7 rounded-xl border p-5 text-sm">
          <p>Property type: {readable(property.propertyType)}</p>
        </section>
      </main>
    );
  }
  const beginEdit = () => {
    setForm(structuredClone(data));
    setAnswered(true);
    setEditing(true);
  };
  const record = editing && form ? form : data;
  const property = record.property;
  const formValid =
    !!form &&
    (tab === "overview"
      ? !detailsValidationMessage(form.property)
      : tab === "mortgage"
        ? !mortgageValidationMessage(form.mortgage, answered)
        : true);
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-9 sm:px-8 lg:py-12">
      <Link
        href="/properties/portfolio"
        className="text-app-secondary inline-flex items-center gap-2 text-sm hover:underline"
      >
        <ArrowLeft className="size-4" />
        Property portfolio
      </Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-app-foreground text-[29px] font-medium tracking-tight">
            {property.name || property.addressLine1}
          </h1>
          <p className="text-app-secondary mt-1 text-sm">
            {[
              property.addressLine1,
              property.addressLine2,
              property.townCity,
              property.countyRegion,
              property.postcode,
              property.country,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        </div>
        {!editing && tab !== "ownership" && (
          <Button variant="outline" onClick={beginEdit}>
            Edit {tab === "overview" ? "property" : tab}
          </Button>
        )}
      </div>
      {searchParams.get("created") === "1" && (
        <p
          role="status"
          className="bg-app-selected text-app-accent mt-5 rounded-lg px-4 py-3 text-sm"
        >
          Property added successfully.
        </p>
      )}
      <div
        role="tablist"
        aria-label="Property sections"
        className="border-app-border mt-8 flex gap-5 border-b"
      >
        {(["overview", "ownership", "mortgage"] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            className={`min-h-11 border-b-2 px-1 text-sm ${tab === item ? "border-app-accent text-app-accent font-medium" : "text-app-secondary border-transparent"}`}
            onClick={() => {
              setTab(item);
              setEditing(false);
            }}
          >
            {readable(item)}
          </button>
        ))}
      </div>
      <section
        role="tabpanel"
        className="border-app-border bg-card mt-6 rounded-xl border p-5 sm:p-7"
      >
        {tab === "overview" &&
          (editing ? (
            <DetailsFields
              value={property}
              onChange={(details) =>
                setForm(
                  (previous) =>
                    previous && {
                      ...previous,
                      property: { ...previous.property, ...details },
                    },
                )
              }
            />
          ) : (
            <dl className="grid gap-5 text-sm sm:grid-cols-2">
              <Item
                label="Address"
                value={[
                  property.addressLine1,
                  property.addressLine2,
                  property.townCity,
                  property.countyRegion,
                  property.postcode,
                ]
                  .filter(Boolean)
                  .join(", ")}
              />
              <Item
                label="Property type"
                value={readable(property.propertyType)}
              />
              <Item
                label="Location"
                value={
                  property.location === "uk"
                    ? property.jurisdiction === "england_wales"
                      ? "England and Wales"
                      : readable(property.jurisdiction || "UK")
                    : property.country || "Overseas"
                }
              />
              <Item
                label="Tenure"
                value={property.tenure ? readable(property.tenure) : "—"}
              />
            </dl>
          ))}
        {tab === "ownership" && (
          <div className="space-y-6">
            {record.taxAllocations.length > 0 && (
              <div>
                <h2 className="text-app-foreground text-base font-medium">
                  Income and expense allocation
                </h2>
                {[
                  ...new Set(
                    record.taxAllocations.map((item) => item.effectiveFrom),
                  ),
                ].map((date) => (
                  <div
                    key={date}
                    className="border-app-border mt-4 border-t pt-4"
                  >
                    <p className="text-app-secondary text-sm">
                      Effective from {formatUkDate(date)}
                    </p>
                    {record.taxAllocations
                      .filter((item) => item.effectiveFrom === date)
                      .map((item) => (
                        <p key={item.id} className="mt-2 text-sm">
                          {ownerName(record, item.propertyOwnerId)} ·{" "}
                          {formatPercentage(item.allocationPercentage)}%
                        </p>
                      ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {tab === "mortgage" &&
          (editing ? (
            <MortgageFields
              value={record.mortgage}
              answered={answered}
              onChange={(mortgage) =>
                setForm((previous) => previous && { ...previous, mortgage })
              }
              onAnswer={setAnswered}
            />
          ) : !record.mortgage.hasMortgage ? (
            <p className="text-app-secondary text-sm">No mortgage.</p>
          ) : (
            <dl className="grid gap-5 text-sm sm:grid-cols-2">
              <Item
                label="Repayment type"
                value={readable(record.mortgage.repaymentType || "")}
              />
              <Item label="Lender" value={record.mortgage.lender || "—"} />
              <Item
                label="Current deal end"
                value={
                  record.mortgage.dealEndMonth && record.mortgage.dealEndYear
                    ? `${new Intl.DateTimeFormat("en-GB", { month: "long" }).format(new Date(2027, record.mortgage.dealEndMonth - 1, 1))} ${record.mortgage.dealEndYear}`
                    : "—"
                }
              />
            </dl>
          ))}
      </section>
      {save.error && (
        <p role="alert" className="text-destructive mt-4 text-sm">
          {save.error.message}
        </p>
      )}
      {editing && (
        <div className="mt-5 flex justify-end gap-3">
          <Button
            variant="outline"
            className="h-10 px-4"
            onClick={() => setEditing(false)}
          >
            Cancel
          </Button>
          <Button
            className="h-10 px-4"
            disabled={!formValid || save.isPending}
            onClick={() => {
              if (formValid && !save.isPending) save.mutate();
            }}
          >
            {save.isPending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      )}
    </main>
  );
}
function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-app-secondary text-xs">{label}</dt>
      <dd className="text-app-foreground mt-1">{value}</dd>
    </div>
  );
}
