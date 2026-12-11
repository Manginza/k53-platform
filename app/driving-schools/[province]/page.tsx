import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import SchoolsDirectory from '@/components/directory/SchoolsDirectory'
import { DIRECTORY_REVALIDATE, MIN_INDEXABLE, PROVINCES, getSchools, inProvince, provinceBySlug } from '@/lib/directory'
import { canonical } from '@/lib/site'

export const revalidate = DIRECTORY_REVALIDATE
// Only the nine province slugs exist.
export const dynamicParams = false

interface Props { params: { province: string } }

export function generateStaticParams() {
  return PROVINCES.map(p => ({ province: p.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const province = provinceBySlug(params.province)
  if (!province) return {}
  const path = `/driving-schools/${province.slug}`
  // Keep near-empty province pages out of the index (but crawlable) until they
  // list enough real schools to be worth ranking; this reads the same cached
  // fetch as the page body, so it costs no extra request.
  const count = inProvince(await getSchools(), province)?.length ?? 0
  const robots = count < MIN_INDEXABLE ? { index: false, follow: true } : undefined
  return {
    title: province.school.title,
    description: province.school.description,
    keywords: province.school.keywords,
    alternates: canonical(path),
    ...(robots ? { robots } : {}),
    openGraph: { title: province.school.title, description: province.school.description, url: path, type: 'website' },
  }
}

export default async function ProvinceSchoolsPage({ params }: Props) {
  const province = provinceBySlug(params.province)
  if (!province) notFound()
  return <SchoolsDirectory province={province} schools={inProvince(await getSchools(), province)} />
}
