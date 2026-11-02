'use client';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';

export default function LeadManagementError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [retrying, startTransition] = useTransition();
  function retry() {
    startTransition(() => {
      // Resetting the boundary alone reuses the failed server payload.
      router.refresh();
      reset();
    });
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <section
        role="alert"
        aria-labelledby="lead-management-error"
        className="w-full max-w-lg rounded-2xl border border-rule bg-white p-8 shadow-sm"
      >
        <p className="mb-3 text-sm font-semibold text-blue-700">Fiona Solutions</p>
        <h1 id="lead-management-error" className="text-2xl font-semibold text-ink">
          Lead Management could not load
        </h1>
        <p className="mt-3 text-mute">
          A required service may be temporarily unavailable. Try again in a moment. If the problem
          continues, contact your administrator.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={retry}
            disabled={retrying}
            className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            {retrying ? 'Retrying…' : 'Try again'}
          </button>
          <a href="/admin" className="text-blue-700 underline">
            Return to dashboard
          </a>
        </div>
      </section>
    </main>
  );
}
