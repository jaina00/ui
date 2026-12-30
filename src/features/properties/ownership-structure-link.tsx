"use client";

import { Tooltip } from "@base-ui/react/tooltip";
import Link from "next/link";

export function OwnershipStructureLink({
  id,
  name,
}: {
  id: string;
  name: string;
}) {
  return (
    <Tooltip.Provider>
      <Tooltip.Root>
        <Tooltip.Trigger
          render={<Link href={`/properties/ownership/${id}`} />}
          aria-label={name}
          className="text-app-accent focus-visible:outline-app-accent relative z-10 block max-w-full truncate rounded-sm hover:underline focus-visible:outline-2"
        >
          {name}
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner
            side="top"
            sideOffset={6}
            collisionAvoidance={{
              side: "shift",
              align: "shift",
              fallbackAxisSide: "none",
            }}
          >
            <Tooltip.Popup
              role="tooltip"
              className="border-app-border bg-background text-app-foreground z-50 max-w-[calc(100vw-2rem)] rounded-lg border px-3 py-2 text-xs shadow-sm sm:max-w-72"
            >
              {name}
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
