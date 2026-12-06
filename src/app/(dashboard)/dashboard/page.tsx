import Link from "next/link";

export default function DashboardPage() {
  return (
    <main className="bg-muted/30 min-h-[calc(100dvh-4rem)] px-4 py-10 sm:px-8">
      <section className="mx-auto max-w-5xl">
        <p className="text-muted-foreground text-sm font-medium">
          Your portfolio
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Dashboard
        </h1>
        <Link
          href="/hmrc/obligations"
          className="bg-card hover:border-foreground/30 mt-8 block rounded-xl border p-6 shadow-sm"
        >
          <h2 className="font-semibold">
            Income tax businesses and obligations
          </h2>
          <p className="text-muted-foreground mt-2 text-sm">
            Connect to HMRC to view your registered businesses and reporting
            periods.
          </p>
        </Link>
      </section>
    </main>
  );
}
