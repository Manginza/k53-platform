import { describe, expect, it } from 'vitest'
import {
  MIN_INDEXABLE_CENTRES,
  MIN_INDEXABLE_SCHOOLS,
  PROVINCES,
  directoryProvinceIndexable,
  provinceListingCount,
  type School,
} from './directory'

describe('directoryProvinceIndexable', () => {
  it('keeps a driving-school province only once it lists 2 schools', () => {
    expect(MIN_INDEXABLE_SCHOOLS).toBe(2)
    expect(directoryProvinceIndexable(0, MIN_INDEXABLE_SCHOOLS)).toBe(false)
    expect(directoryProvinceIndexable(1, MIN_INDEXABLE_SCHOOLS)).toBe(false)
    expect(directoryProvinceIndexable(2, MIN_INDEXABLE_SCHOOLS)).toBe(true)
    expect(directoryProvinceIndexable(7, MIN_INDEXABLE_SCHOOLS)).toBe(true)
  })

  it('keeps a centre province only once it lists 3 centres', () => {
    expect(MIN_INDEXABLE_CENTRES).toBe(3)
    expect(directoryProvinceIndexable(0, MIN_INDEXABLE_CENTRES)).toBe(false)
    expect(directoryProvinceIndexable(2, MIN_INDEXABLE_CENTRES)).toBe(false)
    expect(directoryProvinceIndexable(3, MIN_INDEXABLE_CENTRES)).toBe(true)
    expect(directoryProvinceIndexable(50, MIN_INDEXABLE_CENTRES)).toBe(true)
  })

  it('does not treat a failed directory read as a thin page', () => {
    expect(directoryProvinceIndexable(null, MIN_INDEXABLE_SCHOOLS)).toBe(true)
    expect(directoryProvinceIndexable(null, MIN_INDEXABLE_CENTRES)).toBe(true)
  })

  it('counts listings for one province and leaves a failed read as null', () => {
    const gauteng = PROVINCES.find(p => p.slug === 'gauteng')!
    const rows = [
      { province: 'Gauteng' },
      { province: 'Gauteng' },
      { province: 'Limpopo' },
    ] satisfies Pick<School, 'province'>[]
    expect(provinceListingCount(rows, gauteng)).toBe(2)
    expect(provinceListingCount([], gauteng)).toBe(0)
    expect(provinceListingCount(null, gauteng)).toBe(null)
  })
})
