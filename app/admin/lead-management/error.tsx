'use client';

import Link from 'next/link';

export default function LeadManagementError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-16 text-slate-900">
      <section className="mx-auto max-w-xl rounded-2xl border border-sky-100 bg-white p-8 shadow-sm" role="alert">
        <p className="mb-3 text-sm font-semibold text-sky-700">Fiona Solutions</p>
        <h1 className="text-2xl font-semibold">Lead Management is currently unavailable</h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          We couldn't open your CRM workspace. Please try again, or contact your administrator if this continues.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" onClick={reset} className="rounded-lg bg-sky-700 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-800">
            Try again
          </button>
          <Link href="/admin" className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold hover:bg-slate-50">
            Back to LMS dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}
