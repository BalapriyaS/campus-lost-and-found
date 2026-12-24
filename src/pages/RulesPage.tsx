import { AlertTriangle, BadgeCheck, Building2, ShieldCheck } from 'lucide-react';

const rules = [
  {
    icon: BadgeCheck,
    title: 'Make honest reports and claims',
    description:
      'Report only items you lost or personally found. Claim an item only when it belongs to you, and provide details that genuinely verify ownership.',
  },
  {
    icon: ShieldCheck,
    title: 'Keep one identifying detail private',
    description:
      'Do not publish serial numbers, personal documents, access codes, or unique markings in a public post. Use a private claim detail to verify the rightful owner.',
  },
  {
    icon: Building2,
    title: 'Meet at the Campus Security Office',
    description:
      'After a claim is approved, arrange pickup at the campus security office at the Main Gate. Bring your student ID and confirm the item before completing handover.',
  },
  {
    icon: AlertTriangle,
    title: 'Prioritize personal safety',
    description:
      'Keep handovers on campus in public areas. Do not share passwords, payment information, or other sensitive details. Ask campus staff for help if anything feels unsafe.',
  },
];

export function RulesPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-blue-800 dark:text-blue-300">
          Campus Lost and Found
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
          Rules for claims and safe handover
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
          A few simple guidelines help return belongings to the right people and keep every handover safe.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2" aria-label="Campus recovery rules">
        {rules.map(({ icon: Icon, title, description }, index) => (
          <article
            key={title}
            className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#15345b] dark:bg-blue-950 dark:text-blue-200">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Rule {index + 1}
                </p>
                <h2 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-white">
                  {title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {description}
                </p>
              </div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
