import { ChronosLogo } from "@/components/brand/chronos-logo";
import { DayNightClouds } from "@/components/scenery/day-night-clouds";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-bg text-text lg:grid-cols-2">
      <div className="flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <ChronosLogo href="/" />
          <ThemeToggle />
        </div>
        <main className="my-10">{children}</main>
        <p className="text-xs text-secondary">
          All order-book replays and execution metrics in Chronos are simulated.
        </p>
      </div>

      <div className="relative hidden overflow-hidden border-l border-divider lg:block">
        <DayNightClouds still className="absolute inset-0 h-full w-full" />
        <div className="relative flex h-full flex-col justify-end p-10">
          <div className="max-w-md rounded-lg border border-divider bg-bg/90 p-6 backdrop-blur-xs">
            <h2 className="text-lg font-semibold text-text">
              Same tape, three execution assumptions.
            </h2>
            <p className="mt-2 text-sm text-secondary">
              Compare 0 us optimistic, 100 us realistic, and 500 us pessimistic fill models across deterministic integer-tick order books.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
