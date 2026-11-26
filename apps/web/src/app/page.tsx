const metrics = [
  { label: 'Studies received', value: '0', detail: 'Awaiting upload' },
  { label: 'Reports generated', value: '0', detail: 'No reports yet' },
  { label: 'Pending reviews', value: '0', detail: 'Awaiting clinician review' },
]

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#090d16] text-slate-100">
      <header className="border-b border-slate-800 bg-[#0d1320]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              CXR<span className="text-cyan-400">Verify</span>
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Chest X-ray reporting and finding-level verification
            </p>
          </div>
          <span className="rounded-full border border-emerald-800 bg-emerald-950/50 px-3 py-1 text-xs text-emerald-400">
            Development environment
          </span>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-8">
          <p className="text-sm text-cyan-400">WORKSPACE OVERVIEW</p>
          <h2 className="mt-2 text-3xl font-semibold">Clinical review dashboard</h2>
          <p className="mt-2 text-sm text-slate-400">
            Manage imaging studies, generated reports and verification reviews.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {metrics.map((metric) => (
            <article
              key={metric.label}
              className="rounded-xl border border-slate-800 bg-[#111827] p-6"
            >
              <p className="text-sm text-slate-400">{metric.label}</p>
              <p className="mt-4 text-3xl font-semibold">{metric.value}</p>
              <p className="mt-2 text-xs text-slate-500">{metric.detail}</p>
            </article>
          ))}
        </div>

        <section className="mt-8 rounded-xl border border-slate-800 bg-[#111827] p-8">
          <h3 className="text-lg font-medium">Imaging workspace</h3>
          <p className="mt-2 text-sm text-slate-400">
            The study upload, report generation and finding verification
            workflows will be connected here.
          </p>
          <div className="mt-6 rounded-lg border border-dashed border-slate-700 p-8 text-center">
            <p className="font-medium">No studies available</p>
            <p className="mt-2 text-sm text-slate-500">
              The workspace is ready for integration with the API.
            </p>
          </div>
        </section>

        <p className="mt-8 text-xs text-slate-500">
          Synthetic development environment only. No real patient data.
        </p>
      </section>
    </main>
  )
}
