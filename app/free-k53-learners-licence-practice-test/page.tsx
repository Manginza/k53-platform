import type { Metadata } from 'next'
import Link from 'next/link'
import FreePracticeTest from '@/components/free-test/FreePracticeTest'
import { PRACTICE_BANK_COUNT } from '@/lib/k53/bank'
import { FREE_DRAW, FREE_PASS_MARK, FREE_PASS_PERCENT, FREE_TOTAL, MOCK_TOTAL } from '@/lib/k53/types'
import {
  FREE_TEST_URL, FULL_TEST_URL, QUESTIONS_PATH, QUESTIONS_PDF_PATH,
  questionsQuizSchema,
} from '@/lib/k53-sample-questions'
import { absoluteUrl, breadcrumbSchema, canonical, jsonLd } from '@/lib/site'
import { faqPageSchema, GUIDES, type Faq } from '@/lib/guides'

export const dynamic = 'force-static'

const TITLE = 'Free Learners Licence Test Online (K53) | SK Driving'
const DESCRIPTION =
  "Free K53 learner's licence practice for South Africa — no sign-up. 28 questions, retake until 80%. Full access adds unlimited 64-question papers."

/** Bump when the question bank or the official figures below are reviewed. */
const LAST_CHECKED = '19 December 2026'

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  keywords: [
    'K53 practice test', 'free K53 practice test', 'K53 learners licence practice test online',
    'free K53 learners licence test', 'learners licence practice test South Africa',
    'K53 test online', 'free learners licence test online', 'K53 questions practice test',
  ],
  alternates: canonical(FREE_TEST_URL),
  openGraph: {
    type: 'website',
    url: absoluteUrl(FREE_TEST_URL),
    title: TITLE,
    description: DESCRIPTION,
    siteName: 'SK Driving',
    locale: 'en_ZA',
  },
  twitter: { card: 'summary', title: TITLE, description: DESCRIPTION },
}

const FAQS: Faq[] = [
  {
    question: 'Is this K53 practice test free?',
    answer: 'Yes. This practice test is completely free and needs no sign-up — start answering straight away.',
  },
  {
    question: 'Does it match the real exam?',
    answer:
      `The free set is ${FREE_TOTAL} questions in the same three sections. Score ${FREE_PASS_PERCENT}% (${FREE_PASS_MARK}/${FREE_TOTAL}) and you are ready for the next step. Full access adds unlimited 64-question papers marked the official way: 22/28 rules, 23/28 signs and 6/8 controls. The questions are exam-style practice, not the official bank.`,
  },
  {
    question: "How many questions are in the real learner's licence test?",
    answer:
      'The real test has 64 questions: 28 on rules of the road, 28 on road traffic signs and 8 on vehicle controls. The figures come from Government Notice R.93 of 2006 (Gazette 28446).',
  },
  {
    question: 'How long is the official test?',
    answer:
      "Municipal pages describing the computerised learner's licence test (CLLT) give 60 minutes for the 64 questions. Confirm the time with your own DLTC, as it is not set in the 2006 gazette.",
  },
  {
    question: 'Can I write the official test online from home?',
    answer:
      'No. You practise online, but you write the official test in person at a Driving Licence Testing Centre (DLTC).',
  },
  {
    question: 'Can I take this practice test on my phone?',
    answer: 'Yes. The test works on a phone, tablet or computer, and your score shows the moment you finish.',
  },
  {
    question: 'How many times can I take it?',
    answer: `The free set is ${FREE_TOTAL} questions. If you score below ${FREE_PASS_PERCENT}%, you can retake it in this browser until you reach ${FREE_PASS_MARK}/${FREE_TOTAL}. Full access includes a new 64-question paper each time you start.`,
  },
  {
    question: 'Will I get the same questions every time?',
    answer:
      'Each free set is drawn from the larger bank and the options are shuffled. A retake draws a new 28-question set. Full access draws a new 64-question paper each time. The questions-and-answers page stays in a fixed order so you can study it.',
  },
  {
    question: 'Are these the official K53 questions?',
    answer:
      'No. They are exam-style practice questions based on the official manuals and road traffic law. The official question bank is not published, so learn why each answer is right rather than memorising wording.',
  },
]

export default function FreePracticeTestPage() {
  const url = absoluteUrl(FREE_TEST_URL)
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(questionsQuizSchema(url)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqPageSchema(FAQS, url)) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Free K53 practice test', path: FREE_TEST_URL },
        ])) }}
      />

      {/* Hero */}
      <section className="bg-gradient-to-br from-brand-800 to-brand-700 text-white py-10 sm:py-14">
        <div className="section-container max-w-3xl text-center">
          <span className="inline-block text-xs font-bold text-accent-400 uppercase tracking-widest mb-3">Free · No sign-up · Updated for 2026</span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            Free K53 learner&apos;s licence practice test (South Africa)
          </h1>
          <p className="mt-4 text-brand-100 text-base sm:text-lg">
            Practise the three official sections — road signs, rules of the road and vehicle controls — free, with no
            account and no download. Works on your phone, with a score the moment you finish.
          </p>
        </div>
      </section>

      {/* The test */}
      <section className="section-container max-w-3xl -mt-6 sm:-mt-8 pb-10">
        <FreePracticeTest />
        <p className="mt-3 text-center text-xs text-gray-500">
          {FREE_TOTAL} free questions · retake until {FREE_PASS_PERCENT}% · full access adds {MOCK_TOTAL}-question papers from {PRACTICE_BANK_COUNT} · 1 minute per question · last checked {LAST_CHECKED}
        </p>
      </section>

      {/* Supporting copy */}
      <div className="section-container max-w-3xl pb-16 space-y-10 text-gray-700 leading-relaxed">
        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">What&apos;s in this free practice test</h2>
          <p>
            Without full access you get {FREE_TOTAL} free questions — {FREE_DRAW['rules-of-the-road']} on rules of the
            road, {FREE_DRAW['road-signs']} on road signs and {FREE_DRAW['vehicle-controls']} on vehicle controls —
            drawn from {PRACTICE_BANK_COUNT} practice questions. The options are shuffled, and you see the answer and a
            short reason after each one. Score {FREE_PASS_PERCENT}% ({FREE_PASS_MARK}/{FREE_TOTAL}) and you are ready
            for the next step. Below that, retake the free test until you get there. Full access adds unlimited {MOCK_TOTAL}-question
            papers in the real split, and you pass one of those only when every section reaches its own mark.
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-6">
            <li><strong>Rules of the road</strong> — speed limits, following distance, parking, right of way.</li>
            <li><strong>Road traffic signs</strong> — regulatory, warning and guidance signs, signals and markings.</li>
            <li><strong>Vehicle controls</strong> — what each control does, on a numbered diagram.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">How the real learner&apos;s licence test works</h2>
          <p>
            The official test has <strong>64 questions</strong> in three sections, and you must pass{' '}
            <strong>every</strong> section: at least <strong>22/28</strong> on rules of the road,{' '}
            <strong>23/28</strong> on road traffic signs and <strong>6/8</strong> on vehicle controls (Government Notice
            R.93 of 2006, Gazette 28446). It is a theory test, written in person at a Driving Licence Testing Centre
            (DLTC) — you cannot write it from home. For the full breakdown, see our{' '}
            <Link href={GUIDES.test.path} className="font-semibold text-brand-700 underline">learner&apos;s licence test guide</Link>.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">Why practise online before you book</h2>
          <p>
            Booking a test costs money, and road signs is the strictest section — you can only get five wrong. Practising
            in the real format helps you get used to how the questions are asked and shows which section needs the most
            work before you pay to sit the official test.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">Which code are you writing?</h2>
          <p>
            Learner&apos;s licences come in codes <strong>1, 2 and 3</strong> — what most people call{' '}
            <strong>Code 8, 10 and 14</strong>. The learner&apos;s theory test is the same three sections for all of
            them. See our{' '}
            <Link href={GUIDES.codes.path} className="font-semibold text-brand-700 underline">learner&apos;s licence codes guide</Link>{' '}
            if you are not sure which one you need.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">Free questions with answers</h2>
          <p>
            Want to read the questions with explanations instead of sitting a test? Our{' '}
            <Link href={QUESTIONS_PATH} className="font-semibold text-brand-700 underline">free K53 questions and answers</Link>{' '}
            page lists them with the reason for each answer, and you can{' '}
            <Link href={QUESTIONS_PDF_PATH} className="font-semibold text-brand-700 underline">print them or save a PDF</Link>.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">After you practise</h2>
          <p>Once you are scoring well, get ready to book:</p>
          <ul className="mt-3 list-disc space-y-1.5 pl-6">
            <li><Link href={GUIDES.booking.path} className="font-semibold text-brand-700 underline">How to book the test</Link></li>
            <li><Link href={GUIDES.cost.path} className="font-semibold text-brand-700 underline">What it costs</Link></li>
            <li><Link href={GUIDES.requirements.path} className="font-semibold text-brand-700 underline">Requirements and documents</Link></li>
            <li><Link href={GUIDES.validity.path} className="font-semibold text-brand-700 underline">How long it stays valid</Link></li>
            <li><Link href="/centers" className="font-semibold text-brand-700 underline">Find a testing centre near you</Link></li>
          </ul>
          <p className="mt-4">
            Ready for more? Take a{' '}
            <Link href={FULL_TEST_URL} className="font-semibold text-brand-700 underline">full timed practice test</Link>{' '}
            and unlock every Code 8 and Code 10, 11 &amp; 14 test with{' '}
            <Link href="/pricing" className="font-semibold text-brand-700 underline">full access</Link>.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-4">Frequently asked questions</h2>
          <div className="space-y-2">
            {FAQS.map(faq => (
              <details key={faq.question} className="group rounded-xl border border-gray-200 bg-white px-4 py-3">
                <summary className="cursor-pointer list-none font-semibold text-gray-900 flex items-center justify-between gap-3">
                  {faq.question}
                  <span className="text-brand-600 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-sm text-gray-600 leading-relaxed">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}
