import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import CentresDirectory from '@/components/directory/CentresDirectory'
import {
  DIRECTORY_REVALIDATE, MIN_INDEXABLE_CENTRES, PROVINCES,
  directoryProvinceIndexable, getCentres, inProvince, provinceBySlug, provinceListingCount,
} from '@/lib/directory'
import { NOINDEX, canonical } from '@/lib/site'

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
  const count = provinceListingCount(await getCentres(), province)
  return {
    title: province.centre.title,
    description: province.centre.description,
    keywords: province.centre.keywords,
    alternates: canonical(path),
    openGraph: { title: province.centre.title, description: province.centre.description, url: path, type: 'website' },
    robots: directoryProvinceIndexable(count, MIN_INDEXABLE_CENTRES) ? undefined : NOINDEX,
  }
}

export default async function ProvinceCentresPage({ params }: Props) {
  const province = provinceBySlug(params.province)
  if (!province) notFound()
  return <CentresDirectory province={province} centres={inProvince(await getCentres(), province)} />
}
