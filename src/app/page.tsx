import { Building2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="bg-muted/40 flex min-h-dvh items-center justify-center px-5 py-12 sm:px-8">
      <section
        aria-labelledby="welcome-heading"
        className="bg-card w-full max-w-3xl rounded-2xl border p-7 shadow-sm sm:p-12"
      >
        <div className="mb-12 flex items-center gap-3">
          <span className="bg-primary text-primary-foreground flex size-11 items-center justify-center rounded-xl">
            <Building2 aria-hidden="true" className="size-5" />
          </span>
          <span className="text-brand-navy text-sm font-semibold tracking-wide">
            RealBalance
          </span>
        </div>

        <p className="text-muted-foreground mb-3 text-sm font-medium">
          Your property finances, in one place
        </p>
        <h1
          id="welcome-heading"
          className="text-brand-navy max-w-xl text-3xl font-semibold tracking-tight sm:text-5xl"
        >
          A clearer foundation for managing your portfolio.
        </h1>
        <p className="text-muted-foreground mt-5 max-w-xl text-base leading-7">
          We&apos;re putting the essentials in place to help you manage
          property, finances, and tax with confidence.
        </p>

        <div className="bg-background mt-10 flex items-start gap-3 rounded-xl border p-4">
          <ShieldCheck
            aria-hidden="true"
            className="text-muted-foreground mt-0.5 size-5 shrink-0"
          />
          <p className="text-muted-foreground text-sm leading-6">
            Authoritative financial and tax rules remain in the Rust service.
          </p>
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button render={<Link href="/login" />}>Sign in</Button>
          <Button variant="outline" render={<Link href="/register" />}>
            Create an account
          </Button>
        </div>
      </section>
    </main>
  );
}
