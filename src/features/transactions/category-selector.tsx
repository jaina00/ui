"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { categoryColour, categoryPanelColour } from "./category-colours";
import type { TransactionCategory, TransactionType } from "./api";

const commonCategoryCodes: Record<TransactionType, string[]> = {
  expense: [
    "repairs",
    "mortgage_interest",
    "landlord_insurance",
    "letting_agent_fees",
    "cleaning",
    "service_charges",
  ],
  income: ["rent"],
};

export function CategorySelector({
  categories,
  transactionType,
  selectedId,
  onChange,
}: {
  categories: TransactionCategory[];
  transactionType: TransactionType;
  selectedId: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(!selectedId);
  const [parentId, setParentId] = useState("");
  const [search, setSearch] = useState("");
  const available = categories.filter(
    (category) =>
      category.isActive && category.transactionType === transactionType,
  );
  const parents = available.filter((category) => !category.parentId);
  const children = available.filter((category) => category.parentId);
  const selected = children.find((category) => category.id === selectedId);
  const selectedParent = parents.find(
    (category) => category.id === selected?.parentId,
  );
  const commonCategories = commonCategoryCodes[transactionType]
    .map((code) => children.find((child) => child.code === code))
    .filter((child): child is TransactionCategory =>
      Boolean(child && parents.some((parent) => parent.id === child.parentId)),
    );
  const query = search.trim().toLocaleLowerCase("en-GB");
  const matchingParents = parents.filter(
    (parent) =>
      !query ||
      parent.name.toLocaleLowerCase("en-GB").includes(query) ||
      children.some(
        (child) =>
          child.parentId === parent.id &&
          child.name.toLocaleLowerCase("en-GB").includes(query),
      ),
  );
  const visibleChildren = children.filter((child) =>
    query
      ? child.name.toLocaleLowerCase("en-GB").includes(query) ||
        parents.some(
          (parent) =>
            parent.id === child.parentId &&
            parent.name.toLocaleLowerCase("en-GB").includes(query),
        )
      : child.parentId === parentId,
  );
  const select = (id: string) => {
    onChange(id);
    setOpen(false);
    setSearch("");
  };

  return (
    <div>
      {selected && selectedParent && !open ? (
        <div className="border-app-border flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2">
          <span
            className="rounded-lg border px-3 py-2 text-sm"
            style={categoryColour(selectedParent.code)}
          >
            {selectedParent.name} · {selected.name}
          </span>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setParentId(selectedParent.id);
              setOpen(true);
            }}
          >
            Change
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <Input
            aria-label="Search categories"
            placeholder="Search categories"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {!query && commonCategories.length > 0 && (
            <div
              className="space-y-2"
              role="group"
              aria-label="Common categories"
            >
              <p className="text-app-secondary text-xs font-semibold">
                Common categories
              </p>
              <div className="flex flex-wrap gap-2">
                {commonCategories.map((child) => {
                  const parent = parents.find(
                    (item) => item.id === child.parentId,
                  );
                  return (
                    <Button
                      key={child.id}
                      type="button"
                      variant="outline"
                      style={categoryColour(parent?.code || "")}
                      onClick={() => select(child.id)}
                    >
                      {child.name}
                    </Button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="border-app-border border-t pt-3">
            <p className="text-app-secondary mb-2 text-xs font-semibold">
              All categories
            </p>
            <div className="flex flex-wrap gap-2" aria-label="Main categories">
              {matchingParents.map((parent) => (
                <Button
                  key={parent.id}
                  type="button"
                  variant="outline"
                  className={
                    parentId === parent.id ? "ring-app-accent ring-2" : ""
                  }
                  style={categoryColour(parent.code)}
                  onClick={() => setParentId(parent.id)}
                >
                  {parent.name}
                </Button>
              ))}
            </div>
          </div>
          {(parentId || query) && visibleChildren.length > 0 && (
            <div
              className="flex flex-wrap gap-2 rounded-lg p-3"
              style={
                !query
                  ? categoryPanelColour(
                      parents.find((parent) => parent.id === parentId)?.code ||
                        "",
                    )
                  : undefined
              }
              aria-label="Subcategories"
            >
              {visibleChildren.map((child) => {
                const parent = parents.find(
                  (item) => item.id === child.parentId,
                );
                return (
                  <Button
                    key={child.id}
                    type="button"
                    variant="outline"
                    style={categoryColour(parent?.code || "")}
                    onClick={() => select(child.id)}
                  >
                    {query ? `${parent?.name} · ${child.name}` : child.name}
                  </Button>
                );
              })}
            </div>
          )}
          {query && matchingParents.length === 0 && (
            <p className="text-app-secondary text-sm">
              No matching categories.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
