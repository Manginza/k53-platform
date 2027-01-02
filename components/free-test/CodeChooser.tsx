import Link from 'next/link'

/**
 * CodeChooser — the handoff from the free 28-question warm-up into a real,
 * timed code test. The learner picks the licence they will write and is taken
 * straight to that course's FIRST test, which is free for everyone.
 */

const CODES = [
  {
    href: '/start/code8',
    tag: 'Code 8',
    title: 'Light Motor Vehicle',
    desc: 'Car, bakkie or light vehicle up to 3 500 kg.',
  },
  {
    href: '/start/code10',
    tag: 'Code 10, 11 & 14',
    title: 'Heavy Motor Vehicle',
    desc: 'Truck, bus or articulated heavy vehicle.',
  },
] as const

export default function CodeChooser({ heading = 'Which licence will you write?' }: { heading?: string }) {
  return (
    <div className="rounded-2xl border border-brand-200 bg-brand-50 px-4 sm:px-6 py-5">
      <p className="text-xs font-bold uppercase tracking-widest text-brand-700">Your next step</p>
      <h3 className="mt-1 text-lg font-extrabold text-gray-900">{heading}</h3>
      <p className="mt-1 text-sm text-gray-600 leading-relaxed">
        Pick the licence you are studying for and take your <strong>first timed test — free</strong>, in the real exam format.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {CODES.map(code => (
          <Link
            key={code.href}
            href={code.href}
            data-track="cta_click"
            data-track-location="free_28_code_chooser"
            className="group flex flex-col rounded-xl border-2 border-gray-200 bg-white px-4 py-4 text-left transition-colors hover:border-brand-500 hover:bg-brand-50"
          >
            <span className="inline-block w-max rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-brand-700">
              {code.tag}
            </span>
            <span className="mt-2 font-extrabold text-gray-900 group-hover:text-brand-700">{code.title}</span>
            <span className="mt-0.5 text-xs text-gray-500 leading-relaxed">{code.desc}</span>
            <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-brand-600">
              Start free test
              <svg viewBox="0 0 20 20" className="h-4 w-4 fill-current transition-transform group-hover:translate-x-0.5" aria-hidden="true"><path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
            </span>
          </Link>
        ))}
      </div>
    </div>
  )
}
