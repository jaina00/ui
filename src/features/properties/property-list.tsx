"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownAZ, ArrowUpAZ, Building2, Plus, Search } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listAllProperties, type PropertySummary } from "./api";
import { useWorkspaceSelection } from "@/features/auth/dashboard-layout";
import { OwnershipStructureLink } from "./ownership-structure-link";

function address(property: PropertySummary) {
  return [property.addressLine1, property.townCity, property.postcode]
    .filter(Boolean)
    .join(", ");
}

export function PropertyList({ mode }: { mode: "portfolio" | "all" }) {
  const workspace = useWorkspaceSelection();
  const workspaceId = workspace?.id;
  const canManage = workspace?.role !== "restricted_access";
  const [search, setSearch] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [structureId, setStructureId] = useState("");
  const [descending, setDescending] = useState(false);
  const [page, setPage] = useState(1);
  const { data, error, isPending } = useQuery({
    queryKey: ["properties", workspaceId],
    queryFn: () => listAllProperties(workspaceId!),
    enabled: !!workspaceId,
  });
  const searchText = search.trim().toLocaleLowerCase("en-GB");
  const structures = canManage
    ? Array.from(
        new Map(
          (data?.properties ?? [])
            .map((property) => property.currentOwnershipStructure)
            .filter((structure) => structure !== undefined)
            .map((structure) => [structure.id, structure]),
        ).values(),
      ).sort((a, b) => a.name.localeCompare(b.name, "en-GB"))
    : [];
  const selectedStructureId =
    structureId === "unassigned" ||
    structures.some((structure) => structure.id === structureId)
      ? structureId
      : "";
  const filtered = (data?.properties ?? [])
    .filter(
      (property) =>
        (!propertyType || property.propertyType === propertyType) &&
        (!canManage ||
          !selectedStructureId ||
          (selectedStructureId === "unassigned"
            ? !property.currentOwnershipStructure
            : property.currentOwnershipStructure?.id ===
              selectedStructureId)) &&
        (!searchText ||
          [property.name, property.addressLine1, property.postcode].some(
            (field) => field?.toLocaleLowerCase("en-GB").includes(searchText),
          )),
    )
    .sort((a, b) => {
      const addressOrder = a.addressLine1.localeCompare(
        b.addressLine1,
        "en-GB",
      );
      return (
        (descending ? -addressOrder : addressOrder) || a.id.localeCompare(b.id)
      );
    });
  const pageSize = mode === "portfolio" ? 24 : 20;
  const visibleProperties = filtered.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );
  const title = mode === "portfolio" ? "Property portfolio" : "All properties";
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-9 sm:px-8 lg:py-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-app-foreground text-[29px] font-medium tracking-tight">
            {title}
          </h1>
          <p className="text-app-secondary mt-1 text-sm">
            Your registered properties in one place.
          </p>
        </div>
        {canManage && (
          <Link className={buttonVariants()} href="/properties/new">
            <Plus className="size-4" />
            Add property
          </Link>
        )}
      </div>
      {mode === "portfolio" && data && data.total > 0 && (
        <section
          aria-label="Portfolio overview"
          className="border-app-border mt-8 w-fit min-w-52 rounded-xl border p-5"
        >
          <p className="text-app-secondary text-xs">Registered properties</p>
          <p className="text-app-foreground mt-2 text-[30px] leading-none font-medium tabular-nums">
            {data.total}
          </p>
        </section>
      )}
      <div className="mt-8 flex flex-wrap items-end gap-3">
        <label className="min-w-52 flex-1 sm:max-w-sm">
          <span className="text-app-secondary mb-1.5 block text-xs font-semibold">
            Search properties
          </span>
          <span className="relative block">
            <Search
              aria-hidden="true"
              className="text-app-secondary absolute top-2.5 left-3 size-4"
            />
            <Input
              className="pl-9"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Name, address or postcode"
            />
          </span>
        </label>
        {mode === "all" && (
          <label className="text-app-secondary text-xs font-semibold">
            Property type
            <select
              className="border-app-border bg-background text-app-foreground mt-1.5 block h-9 min-w-40 rounded-lg border px-3 text-sm"
              value={propertyType}
              onChange={(event) => {
                setPropertyType(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All types</option>
              <option value="residential">Residential</option>
              <option value="commercial">Commercial</option>
              <option value="mixed_use">Mixed use</option>
            </select>
          </label>
        )}
        {mode === "all" && canManage && (
          <label className="text-app-secondary text-xs font-semibold">
            Ownership structure
            <select
              className="border-app-border bg-background text-app-foreground mt-1.5 block h-9 max-w-56 min-w-44 rounded-lg border px-3 text-sm"
              value={selectedStructureId}
              onChange={(event) => {
                setStructureId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All structures</option>
              <option value="unassigned">Not assigned</option>
              {structures.map((structure) => (
                <option key={structure.id} value={structure.id}>
                  {structure.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          className="border-app-border text-app-foreground flex min-h-9 items-center gap-2 rounded-lg border px-3 text-sm"
          onClick={() => setDescending((value) => !value)}
        >
          {descending ? (
            <ArrowDownAZ className="size-4" />
          ) : (
            <ArrowUpAZ className="size-4" />
          )}
          Address
        </button>
      </div>
      {isPending && (
        <p role="status" className="text-app-secondary mt-7 text-sm">
          Loading properties…
        </p>
      )}
      {error && (
        <div role="alert" className="text-destructive mt-7 text-sm">
          Unable to load properties. Please try again.
        </div>
      )}
      {data?.total === 0 &&
        !search &&
        !propertyType &&
        !selectedStructureId && (
          <div className="border-app-border mt-7 flex min-h-56 flex-col items-center justify-center rounded-xl border px-6 text-center">
            <Building2 className="text-app-secondary size-6" />
            <h2 className="text-app-foreground mt-3 text-base font-medium">
              No properties yet
            </h2>
            <p className="text-app-secondary mt-1 text-sm">
              {canManage
                ? "Register your first property to get started."
                : "No properties have been assigned to you."}
            </p>
            {canManage && (
              <Link
                className={buttonVariants({ className: "mt-5" })}
                href="/properties/new"
              >
                Add property
              </Link>
            )}
          </div>
        )}
      {data &&
        filtered.length === 0 &&
        (data.total > 0 || search || propertyType || selectedStructureId) && (
          <p className="text-app-secondary mt-7 text-sm">
            No properties match your search.
          </p>
        )}
      {data &&
        filtered.length > 0 &&
        (mode === "portfolio" ? (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {visibleProperties.map((property) => (
              <Link
                key={property.id}
                href={`/properties/${property.id}`}
                className="border-app-border hover:border-app-accent bg-card focus-visible:outline-app-accent rounded-xl border p-5 transition-colors focus-visible:outline-2"
              >
                <Building2
                  aria-hidden="true"
                  className="text-app-secondary size-5"
                />
                <h2 className="text-app-foreground mt-4 text-base font-medium">
                  {property.name || property.addressLine1}
                </h2>
                <p className="text-app-secondary mt-1 text-sm">
                  {address(property)}
                </p>
                <p className="text-app-secondary mt-3 text-xs capitalize">
                  {property.propertyType.replace("_", " ")}
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="border-app-border mt-6 overflow-x-auto rounded-xl border">
            <table
              className={`w-full table-fixed text-left text-sm ${canManage ? "min-w-[720px]" : "min-w-[520px]"}`}
            >
              <colgroup>
                <col className={canManage ? "w-[42%]" : "w-[50%]"} />
                <col className={canManage ? "w-[20%]" : "w-[25%]"} />
                {canManage && <col className="w-[23%]" />}
                <col className={canManage ? "w-[15%]" : "w-[25%]"} />
              </colgroup>
              <thead className="bg-app-subtle text-app-secondary text-xs">
                <tr>
                  <th className="px-5 py-3 font-semibold">Property address</th>
                  <th className="px-5 py-3 font-semibold">Property type</th>
                  {canManage && (
                    <th className="px-5 py-3 font-semibold">
                      Ownership structure
                    </th>
                  )}
                  <th className="px-5 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleProperties.map((property) => (
                  <tr
                    key={property.id}
                    className="border-app-border hover:bg-app-subtle relative border-t"
                  >
                    <td className="px-5 py-4">
                      <Link
                        className="text-app-foreground font-medium after:absolute after:inset-0 hover:underline"
                        href={`/properties/${property.id}`}
                      >
                        {property.name || address(property)}
                      </Link>
                      {property.name && (
                        <span className="text-app-secondary mt-0.5 block text-xs">
                          {address(property)}
                        </span>
                      )}
                    </td>
                    <td className="text-app-secondary px-5 py-4 capitalize">
                      {property.propertyType.replace("_", " ")}
                    </td>
                    {canManage && (
                      <td className="px-5 py-4">
                        {property.currentOwnershipStructure ? (
                          <OwnershipStructureLink
                            id={property.currentOwnershipStructure.id}
                            name={property.currentOwnershipStructure.name}
                          />
                        ) : (
                          <span className="text-app-secondary">
                            Not assigned
                          </span>
                        )}
                      </td>
                    )}
                    <td className="px-5 py-4">
                      <Link
                        className="text-app-accent relative z-10 hover:underline"
                        href={`/properties/${property.id}`}
                      >
                        View property
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      {filtered.length > pageSize && (
        <div className="mt-5 flex items-center justify-end gap-3 text-sm">
          <Button
            variant="outline"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span>Page {page}</span>
          <Button
            variant="outline"
            disabled={page * pageSize >= filtered.length}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </main>
  );
}
