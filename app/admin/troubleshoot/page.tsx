import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import Link from 'next/link'
import { getAdminUser, getPrimaryAdminUser } from '@/lib/admin'
import Troubleshooter from '@/components/admin/Troubleshooter'

export const dynamic = 'force-dynamic'

/**
 * /admin/troubleshoot — look up a learner and fix access problems
 * (password reset, stuck email, access questions). Primary admin only, because
 * it can generate recovery links and read paid-access status.
 */
export default async function TroubleshootPage() {
  const primary = await getPrimaryAdminUser()
  if (!primary) {
    // Signed-in secondary admin → back to the dashboard; anyone else → log in.
    const admin = await getAdminUser()
    if (admin) redirect('/admin')
    const host = headers().get('host')?.split(':')[0].toLowerCase()
    redirect(host === 'skonline.co.za' || host === 'www.skonline.co.za' ? '/admin-login' : '/login')
  }

  return (
    <main className="max-w-3xl mx-auto px-4 py-10">
      <div className="mb-6">
        <Link href="/admin" className="text-sm text-blue-600 hover:underline">← Back to admin</Link>
        <h1 className="mt-2 text-2xl font-extrabold text-gray-900">Learner troubleshooter</h1>
        <p className="mt-1 text-sm text-gray-500">
          Look up a learner by email to diagnose a login, password or access problem — and send them a
          working password link without relying on the reset email.
        </p>
      </div>
      <Troubleshooter />
    </main>
  )
}
