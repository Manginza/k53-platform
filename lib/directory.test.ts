import { describe, expect, it } from 'vitest'
import { MIN_INDEXABLE, PROVINCES, inProvince, type School } from './directory'

describe('MIN_INDEXABLE', () => {
  it('keeps a province directory page out of the index until it lists 3 entries', () => {
    expect(MIN_INDEXABLE).toBe(3)
  })

  it('counts listings for one province and treats a failed read as empty', () => {
    const gauteng = PROVINCES.find(p => p.slug === 'gauteng')!
    const rows = [
      { province: 'Gauteng' },
      { province: 'Gauteng' },
      { province: 'Limpopo' },
    ] satisfies Pick<School, 'province'>[]
    expect(inProvince(rows, gauteng)?.length).toBe(2)
    expect(inProvince([], gauteng)?.length).toBe(0)
    expect((inProvince(null, gauteng)?.length ?? 0) >= MIN_INDEXABLE).toBe(false)
  })
})
