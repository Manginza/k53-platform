import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import CentresDirectory from '@/components/directory/CentresDirectory'
import { DIRECTORY_REVALIDATE, MIN_INDEXABLE, PROVINCES, getCentres, inProvince, provinceBySlug } from '@/lib/directory'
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
  const path = `/centers/${province.slug}`
  // Keep a near-empty province page out of the index (but crawlable) until it
  // lists enough real centres; reuses the page body's cached fetch.
  const count = inProvince(await getCentres(), province)?.length ?? 0
  const robots = count < MIN_INDEXABLE ? { index: false, follow: true } : undefined
  return {
    title: province.centre.title,
    description: province.centre.description,
    keywords: province.centre.keywords,
    alternates: canonical(path),
    ...(robots ? { robots } : {}),
    openGraph: { title: province.centre.title, description: province.centre.description, url: path, type: 'website' },
  }
}

export default async function ProvinceCentresPage({ params }: Props) {
  const province = provinceBySlug(params.province)
  if (!province) notFound()
  return <CentresDirectory province={province} centres={inProvince(await getCentres(), province)} />
}
