import type { ReactNode } from "react";

export function FormFieldLabel({
  children,
  required = false,
  optional = false,
}: {
  children: ReactNode;
  required?: boolean;
  optional?: boolean;
}) {
  return (
    <span className="text-sm font-semibold">
      {children}
      {required && (
        <span aria-hidden="true" className="text-destructive">
          *
        </span>
      )}
      {optional && (
        <span className="text-muted-foreground font-normal"> (optional)</span>
      )}
    </span>
  );
}

export function FormFieldError({
  id,
  children,
}: {
  id: string;
  children?: string;
}) {
  if (!children) return null;
  return (
    <span id={id} role="alert" className="text-destructive mt-1 block text-xs">
      {children}
    </span>
  );
}
