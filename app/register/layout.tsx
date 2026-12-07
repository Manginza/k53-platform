import type { Metadata } from 'next'
import { REGISTER_DESCRIPTION } from '@/lib/course-label'
import { NOINDEX } from '@/lib/site'

// Auth / account / members-only / in-progress pages stay out of search results.
export const metadata: Metadata = {
  title: 'Register Free',
  description: REGISTER_DESCRIPTION,
  robots: NOINDEX,
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
