import type { Metadata } from 'next'
import GuidePage, {
  Callout, GuideLink, GuideSection, InternalLink, PracticeCta, SourceLink,
} from '@/components/guides/GuidePage'
import { GUIDES, guideMetadata, type Faq } from '@/lib/guides'
import { QUESTIONS_PATH } from '@/lib/k53-sample-questions'

export const dynamic = 'force-static'

export const metadata: Metadata = guideMetadata(GUIDES.capeTown)

// Every fact below traces to SOURCES: westernCape, capeTown, capeTownCllt and
// capeTownWalkIn. Keep the FAQ answers identical to what the page renders.
const faqs: Faq[] = [
  {
    question: "Can I book my learner's licence test online in Cape Town?",
    answer:
      "Not according to the official pages we checked. The Western Cape Government says to visit your nearest Driving Licence Testing Centre (DLTC), where you get an appointment date for your test, and the City of Cape Town says learner's licence test appointments can be made at any of its 18 DLTCs.",
  },
  {
    question: "Is the Cape Town learner's test done on a computer?",
    answer:
      "Yes. In February 2026 the City of Cape Town said the Computerised Learner's Licence Test (CLLT) was being installed at all 18 of its DLTCs, with Milnerton and Eastridge the last two, and that the booking system stays the same.",
  },
  {
    question: "How much does a learner's licence cost in the Western Cape?",
    answer:
      'The Western Cape Government lists R68 for the test and R33 to issue the licence after you pass. It says fees can change, so confirm them with your testing centre.',
  },
  {
    question: "Can I cancel my learner's test booking in Cape Town?",
    answer:
      'Only for illness (with a medical certificate), a funeral (with a death certificate) or exams (with your timetable), according to the Western Cape Government, and the payment is not refunded.',
  },
]

export default function CapeTownBookingGuidePage() {
  return (
    <GuidePage
      id="capeTown"
      eyebrow="Booking guide · Cape Town"
      answer={
        <>
          <p>
            In Cape Town you book your learner&apos;s licence test <strong>in person at a Driving Licence Testing Centre
            (DLTC)</strong>. The official pages we checked do not describe an online booking for the learner&apos;s test.
          </p>
          <p>
            Take your ID, two photos, proof of address and the R68 test fee. You get your test date when you apply, and
            the test itself is written on a computer at all 18 City of Cape Town DLTCs.
          </p>
        </>
      }
      faqs={faqs}
      sources={['westernCape', 'capeTown', 'capeTownCllt', 'capeTownWalkIn']}
      related={['booking', 'cost', 'requirements', 'test']}
      closingCta={{
        heading: 'Booked your Cape Town test?',
        body: 'Use the days before your test well. The free K53 practice test and questions and answers cover all three sections.',
      }}
    >
      <GuideSection id="online" title="Can you book a learner's test online in Cape Town?">
        <p>
          The Western Cape Government&apos;s learner&apos;s licence page says to <strong>visit your nearest DLTC</strong>,
          and that &ldquo;an appointment date will be provided for your learner&apos;s licence test&rdquo;. The City of Cape
          Town says appointments can be made at any of its 18 DLTCs.
        </p>
        <p>
          The City does run an online booking system for its Walk-in Centres, but when it launched in September 2022 the
          City described it for vehicle licence renewals, registrations and municipal payments. That announcement does not
          mention learner&apos;s licence tests. Online booking on the NaTIS portal is covered in our national{' '}
          <GuideLink id="booking">guide to booking a learner&apos;s test</GuideLink>.
        </p>
        <Callout tone="warn">
          <strong>Be careful with &ldquo;online booking&rdquo; offers.</strong> If a website or person offers to book a
          Cape Town learner&apos;s test for a fee, or promises a faster date, check with the DLTC first. Pay only at the
          official cashier and keep your receipt.
        </Callout>
      </GuideSection>

      <GuideSection id="steps" title="How to book at a Cape Town DLTC">
        <ol className="list-decimal space-y-2 pl-6">
          <li>
            Pick a centre near you from our{' '}
            <InternalLink href="/centers/western-cape">list of Western Cape testing centres</InternalLink>, with
            addresses and phone numbers, and phone to check its hours.
          </li>
          <li>Take the documents listed below, a pen and the test fee.</li>
          <li>Complete the LL1 application form at the traffic department and do the eye test.</li>
          <li>Pay at the cashier. You are given an appointment date for your test, so keep the receipt.</li>
        </ol>
        <p>
          For help finding a centre, the Western Cape Government lists its Transport Administration and Licensing
          Helpdesk on <strong>021 483 2080</strong>.
        </p>
      </GuideSection>

      <GuideSection id="documents" title="What to take">
        <ul className="list-disc space-y-2 pl-6">
          <li>Your South African identity document.</li>
          <li>Two ID-sized photos (35 mm x 45 mm), black-and-white or colour.</li>
          <li>Proof of address dated within the last three months.</li>
          <li>
            If you are under 18, an affidavit from an adult confirming your address, signed and stamped at a SAPS office
            or by a Commissioner of Oaths.
          </li>
          <li>A pen, because the traffic department may not give you one.</li>
        </ul>
        <p>
          More detail, including foreign applicants, is in the{' '}
          <GuideLink id="requirements">learner&apos;s licence requirements guide</GuideLink>.
        </p>
      </GuideSection>

      <GuideSection id="fees" title="Learner's licence fees in the Western Cape">
        <ul className="list-disc space-y-2 pl-6">
          <li><strong>R68</strong> for the learner&apos;s licence test.</li>
          <li><strong>R33</strong> to issue the licence after you pass.</li>
        </ul>
        <p>
          These are the Western Cape Government&apos;s figures, and it says fees can change. Our{' '}
          <GuideLink id="cost">learner&apos;s licence cost guide</GuideLink> compares other provinces.
        </p>
      </GuideSection>

      <PracticeCta
        heading="Waiting for your test date?"
        body="The test has 64 questions in three sections, and you must pass each one. Start with the free practice questions."
      />

      <GuideSection id="computer-test" title="The computerised learner's test in Cape Town">
        <p>
          On 14 February 2026 the City of Cape Town said the Computerised Learner&apos;s Licence Test (CLLT) would run at
          all 18 of its DLTCs, with Milnerton and Eastridge the last two centres to be installed. The City added that the
          booking system stays the same.
        </p>
        <p>
          You answer on a screen instead of a paper booklet, but the questions still cover the same three sections. See{' '}
          <GuideLink id="test">how the learner&apos;s licence test works</GuideLink>, or practise with our{' '}
          <InternalLink href={QUESTIONS_PATH}>free K53 questions and answers</InternalLink>.
        </p>
      </GuideSection>

      <GuideSection id="cancel" title="Cancelling or missing your booking">
        <p>
          The Western Cape Government accepts a cancellation only for illness (with a medical certificate), a funeral
          (with a death certificate) or exams (with your timetable), and the payment is not refunded. Cancel as early as
          you can.
        </p>
        <p>
          Sources for this page: <SourceLink id="westernCape" />, <SourceLink id="capeTownCllt" /> and{' '}
          <SourceLink id="capeTownWalkIn" />.
        </p>
      </GuideSection>
    </GuidePage>
  )
}
