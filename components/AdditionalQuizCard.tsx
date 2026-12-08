import Link from 'next/link'
import { ACCESS_PRICE } from '@/lib/contact'
import { additionalQuizAttemptName, type VehicleCode } from '@/lib/additional-quiz'

/** Paid entry. The link is one licence code's paper, never a mixed bank. */
export default function AdditionalQuizCard({
  href,
  vehicleCode,
}: {
  href: string
  vehicleCode: VehicleCode
}) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between gap-4 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 transition-all hover:border-amber-500 hover:bg-amber-100 group"
    >
      <div>
        <div className="flex items-center gap-2">
          <span className="font-semibold text-gray-900 group-hover:text-amber-900">
            {additionalQuizAttemptName(vehicleCode)}
          </span>
          <span className="rounded-full bg-amber-200 px-2 py-0.5 text-xs font-bold text-amber-900">Paid</span>
        </div>
        <p className="mt-0.5 text-sm text-gray-600">64 questions · 28 rules, 28 signs, 8 controls · pass 22, 23 and 6</p>
        <p className="mt-1 text-xs text-gray-500">Included with full access ({ACCESS_PRICE}). No free sample.</p>
      </div>
      <div className="shrink-0 rounded-lg bg-amber-600 px-4 py-2 text-sm font-bold text-white">Start →</div>
    </Link>
  )
}
