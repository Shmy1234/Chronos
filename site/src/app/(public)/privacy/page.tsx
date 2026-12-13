export const metadata = {
  title: "Privacy",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold text-text">Privacy</h1>
      <p className="text-sm leading-relaxed text-secondary">
        Chronos stores only the account credentials, workspace folders, saved replay metadata, daily AI usage counts, and rate-limit buckets required to run the service. There is no third-party analytics tracking.
      </p>
      <p className="text-sm leading-relaxed text-secondary">
        The shared guest demo workspace is reset nightly. Desktop runs stay on your local machine unless you explicitly click Push to Library.
      </p>
    </div>
  );
}
