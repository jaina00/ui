"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { getBusinessDisplayName } from "@/features/hmrc-obligations/model";
import type { HmrcBusiness } from "@/features/hmrc-obligations/types";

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

  return (
    <section className="mx-auto max-w-3xl py-2">
      <h2 className="text-brand-navy text-2xl font-semibold">
        {reviewing ? "Review your businesses" : "Choose businesses to manage"}
      </h2>
      <p className="text-muted-foreground mt-2">
        {reviewing
          ? "Confirm the businesses RealBalance should manage. You can change this later."
          : businesses.some((business) => business.managed)
            ? "Review the businesses you manage and select any others you want to add."
            : "Select individual businesses registered with HMRC. None are selected automatically."}
      </p>
      {reviewing ? (
        <div className="mt-6 space-y-3">
          {selectedIds.length === 0 ? (
            <p>No businesses will be managed.</p>
          ) : (
            businesses
              .filter((business) => selectedIds.includes(business.id))
              .map((business) => (
                <p key={business.id}>
                  {getBusinessDisplayName(
                    business.businessType,
                    business.tradingName,
                  )}{" "}
                  · {business.businessId}
                </p>
              ))
          )}
        </div>
      ) : (
        <fieldset className="mt-6 space-y-3">
          <legend className="sr-only">Businesses to manage</legend>
          {businesses.map((business) => (
            <label
              key={business.id}
              className="hover:border-brand-teal focus-within:border-brand-teal flex gap-3 rounded-xl border p-4"
            >
              <input
                type="checkbox"
                className="accent-primary mt-0.5 size-4 shrink-0"
                checked={selectedIds.includes(business.id)}
                onChange={(event) =>
                  setSelectedIds((current) =>
                    event.target.checked
                      ? [...current, business.id]
                      : current.filter((id) => id !== business.id),
                  )
                }
              />
              <span>
                <span className="block font-medium">
                  {getBusinessDisplayName(
                    business.businessType,
                    business.tradingName,
                  )}
                </span>
                <span className="text-muted-foreground block text-sm">
                  {getBusinessDisplayName(business.businessType)} ·{" "}
                  {business.businessId}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        {reviewing ? (
          <>
            <Button type="button" onClick={() => onConfirm(selectedIds)}>
              Confirm selection
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setReviewing(false)}
            >
              Change selection
            </Button>
          </>
        ) : (
          <Button type="button" onClick={() => setReviewing(true)}>
            Review selection
          </Button>
        )}
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </section>
  );
}
