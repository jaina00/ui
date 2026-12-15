"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { HmrcBusiness } from "@/features/hmrc-obligations/types";
import {
  BusinessIdentity,
  BusinessIdPopover,
  compareBusinesses,
} from "./business-card";

function SelectionCard({
  business,
  selected,
  onToggle,
}: {
  business: HmrcBusiness;
  selected: boolean;
  onToggle?: () => void;
}) {
  const Content = onToggle ? "label" : "div";

  return (
    <div
      className={`flex min-w-0 items-start rounded-xl border ${selected ? "border-brand-teal bg-brand-teal/10" : "border-border bg-card"}`}
    >
      <Content
        className={`flex min-w-0 flex-1 items-start gap-3 p-3 ${onToggle ? "cursor-pointer" : ""}`}
      >
        {onToggle && (
          <input
            type="checkbox"
            className="accent-primary focus-visible:ring-ring mt-3 size-4 shrink-0 focus-visible:ring-2"
            checked={selected}
            onChange={onToggle}
          />
        )}
        <BusinessIdentity
          business={business}
          status={business.managed ? "Currently managed" : "Not managed"}
        />
      </Content>
      <div className="p-2">
        <BusinessIdPopover business={business} />
      </div>
    </div>
  );
}

export function BusinessSelection({
  businesses,
  onConfirm,
  onCancel,
}: {
  businesses: HmrcBusiness[];
  onConfirm: (businessIds: string[]) => void;
  onCancel?: () => void;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>(
    businesses
      .filter((business) => business.managed)
      .map((business) => business.id),
  );
  const [reviewing, setReviewing] = useState(false);
  const orderedBusinesses = [...businesses].sort(compareBusinesses);
  const hasChanges = businesses.some(
    (business) => business.managed !== selectedIds.includes(business.id),
  );
  const selectionSummary = `${selectedIds.length} of ${businesses.length} ${businesses.length === 1 ? "business" : "businesses"} selected`;

  function toggleBusiness(id: string) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id],
    );
  }

  return (
    <section className="mx-auto max-w-3xl py-1">
      <h2 className="text-brand-navy text-xl font-semibold">
        {reviewing ? "Review your businesses" : "Manage businesses"}
      </h2>
      <p className="text-muted-foreground mt-1 text-sm">
        {reviewing
          ? "Confirm the businesses RealBalance should manage. You can change this later."
          : "Choose which businesses you want to manage through RealBalance."}
      </p>

      {reviewing ? (
        <div className="mt-4 space-y-2">
          {selectedIds.length === 0 ? (
            <p className="bg-background rounded-xl p-4 text-sm">
              No businesses will be managed.
            </p>
          ) : (
            orderedBusinesses
              .filter((business) => selectedIds.includes(business.id))
              .map((business) => (
                <SelectionCard key={business.id} business={business} selected />
              ))
          )}
        </div>
      ) : (
        <fieldset className="mt-4 space-y-2">
          <legend className="sr-only">Businesses to manage</legend>
          {orderedBusinesses.map((business) => (
            <SelectionCard
              key={business.id}
              business={business}
              selected={selectedIds.includes(business.id)}
              onToggle={() => toggleBusiness(business.id)}
            />
          ))}
        </fieldset>
      )}

      <div className="mt-5 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p role="status" className="text-muted-foreground text-sm">
          {selectionSummary}
        </p>
        <div className="flex flex-wrap justify-end gap-2 sm:ml-auto">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          )}
          {reviewing ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReviewing(false)}
              >
                Change selection
              </Button>
              <Button type="button" onClick={() => onConfirm(selectedIds)}>
                Confirm selection
              </Button>
            </>
          ) : (
            <Button
              type="button"
              disabled={!hasChanges}
              onClick={() => setReviewing(true)}
            >
              Review selection
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
