import type { MetadataRoute } from 'next'
import { BLOG_POSTS } from '@/lib/blog'
import {
  MIN_INDEXABLE_CENTRES, MIN_INDEXABLE_SCHOOLS, PROVINCES,
  directoryProvinceIndexable, getCentres, getSchools, provinceListingCount,
} from '@/lib/directory'
import { FREE_TEST_URL, QUESTIONS_PATH } from '@/lib/k53-sample-questions'
import { GUIDE_LIST } from '@/lib/guides'
import { publicSelect } from '@/lib/supabase-public'
import { showInSitemap } from '@/lib/additional-quiz'
import { absoluteUrl } from '@/lib/site'

// Regenerate daily so new courses appear without a deploy.
export const revalidate = 86400

/**
 * Only indexable, public, canonical URLs belong here. Members-only pages
 * (/live-notes, /videos, /resources, …) and account / auth / admin pages are
 * noindex and deliberately left out. The printable questions page repeats
 * /k53-questions-and-answers and canonicalises to it, so it is left out too.
 * Province pages with too few listings are left out until the directory grows.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()

  const pages: { path: string; priority: number; changeFrequency: 'weekly' | 'monthly' | 'yearly' }[] = [
    { path: '/', priority: 1, changeFrequency: 'weekly' },
    { path: FREE_TEST_URL, priority: 0.9, changeFrequency: 'monthly' },
    { path: QUESTIONS_PATH, priority: 0.9, changeFrequency: 'monthly' },
    { path: '/k53-learners-study-guide', priority: 0.9, changeFrequency: 'monthly' },
    ...GUIDE_LIST.map(g => ({ path: g.path, priority: 0.8, changeFrequency: 'monthly' as const })),
    { path: '/courses', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/centers', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/driving-schools', priority: 0.7, changeFrequency: 'weekly' },
    { path: '/pricing', priority: 0.7, changeFrequency: 'monthly' },
    { path: '/blog', priority: 0.6, changeFrequency: 'weekly' },
    { path: '/about', priority: 0.5, changeFrequency: 'yearly' },
    { path: '/contact', priority: 0.5, changeFrequency: 'yearly' },
    { path: '/affiliate', priority: 0.4, changeFrequency: 'monthly' },
    { path: '/trainer', priority: 0.4, changeFrequency: 'monthly' },
    { path: '/manifesto', priority: 0.3, changeFrequency: 'yearly' },
    { path: '/privacy-policy', priority: 0.2, changeFrequency: 'yearly' },
    { path: '/terms-and-conditions', priority: 0.2, changeFrequency: 'yearly' },
    { path: '/cookie-policy', priority: 0.2, changeFrequency: 'yearly' },
  ]

  const staticEntries: MetadataRoute.Sitemap = pages.map(p => ({
    url: absoluteUrl(p.path),
    lastModified: now,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }))

  // Thin province pages are noindex on the page itself. Leave them out here
  // too. A failed read returns null and keeps every province URL: that only
  // happens when Supabase is unreachable at build time. A runtime failure
  // throws, and ISR keeps the previous sitemap.
  const [schools, centres] = await Promise.all([getSchools(), getCentres()])
  const provinceEntries: MetadataRoute.Sitemap = PROVINCES.flatMap(p => {
    const entries: MetadataRoute.Sitemap = []
    if (directoryProvinceIndexable(provinceListingCount(centres, p), MIN_INDEXABLE_CENTRES)) {
      entries.push({ url: absoluteUrl(`/centers/${p.slug}`), lastModified: now, changeFrequency: 'monthly' as const, priority: 0.7 })
    }
    if (directoryProvinceIndexable(provinceListingCount(schools, p), MIN_INDEXABLE_SCHOOLS)) {
      entries.push({ url: absoluteUrl(`/driving-schools/${p.slug}`), lastModified: now, changeFrequency: 'monthly' as const, priority: 0.6 })
    }
    return entries
  })

  const blogEntries: MetadataRoute.Sitemap = BLOG_POSTS.map(p => ({
    url: absoluteUrl(`/blog/${p.slug}`),
    lastModified: new Date(p.dateModified),
    changeFrequency: 'monthly',
    priority: 0.7,
  }))

  // Course pages are public (they list the tests; the tests themselves are
  // gated). Skipped gracefully if Supabase is unreachable at build time.
  let courseEntries: MetadataRoute.Sitemap = []
  try {
    const courses = await publicSelect<{ id: number; code: string }>('courses', 'select=id,code&code=not.is.null&order=id', { revalidate: 86400 })
    courseEntries = (courses ?? []).filter(c => showInSitemap(c.code)).map(c => ({
      url: absoluteUrl(`/courses/${c.id}`),
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    }))
  } catch {
    courseEntries = []
  }

  return [...staticEntries, ...courseEntries, ...provinceEntries, ...blogEntries]
}
