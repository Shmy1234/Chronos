export const metadata = {
  title: "Terms",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold text-text">Terms of use</h1>
      <p className="text-sm leading-relaxed text-secondary">
        Chronos is provided as a deterministic market simulation and replay explorer for research and educational use. All displayed order books, fills, and P&amp;L figures are simulated and exclude exchange fees and market impact.
      </p>
      <p className="text-sm leading-relaxed text-secondary">
        Do not rely on simulated outputs for live execution or financial decisions. Automated abuse of authentication or AI endpoints is rate-limited.
      </p>
    </div>
  );
}
