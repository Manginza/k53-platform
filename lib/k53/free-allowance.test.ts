import { describe, expect, it } from 'vitest'
import { PRACTICE_BANK } from './bank'
import {
  decideGate,
  memoryStore,
  parseStoredFreeMock,
  readAllowance,
  writeAllowance,
  type StoredFreeMock,
} from './free-allowance'
import { createMock, mulberry32 } from './randomise'
import { FREE_DRAW, FREE_TOTAL, MOCK_DRAW } from './types'

function sample(status: StoredFreeMock['status'], current = 0): StoredFreeMock {
  return {
    v: 1,
    status,
    questions: createMock(PRACTICE_BANK, mulberry32(2), FREE_DRAW),
    answers: { 0: 'A' },
    current,
  }
}

describe('free allowance', () => {
  it('gives a paid visitor a full paper even after the free set was used', () => {
    expect(decideGate(true, sample('used'))).toEqual({ kind: 'start', mode: 'full' })
    expect(decideGate(true, null)).toEqual({ kind: 'start', mode: 'full' })
  })

  it('lets a free visitor start, resume the same set, then land on results after finishing', () => {
    expect(decideGate(false, null)).toEqual({ kind: 'start', mode: 'free' })
    const open = sample('in_progress', 4)
    expect(decideGate(false, open)).toEqual({ kind: 'resume', stored: open })
    const done = sample('used', FREE_TOTAL)
    expect(decideGate(false, done)).toEqual({ kind: 'results', stored: done })
    const finishedIndex = sample('in_progress', FREE_TOTAL)
    expect(decideGate(false, finishedIndex)).toEqual({
      kind: 'results',
      stored: { ...finishedIndex, status: 'used' },
    })
  })

  it('round-trips through storage and ignores a corrupt or stale value', () => {
    const store = memoryStore()
    const stored = sample('in_progress', 3)
    writeAllowance(store, stored)
    expect(readAllowance(store)).toEqual(stored)
    expect(parseStoredFreeMock('not-json')).toBeNull()
    expect(parseStoredFreeMock(JSON.stringify({ v: 1, status: 'in_progress', questions: [], current: 0 }))).toBeNull()
    const stale = {
      ...sample('used', 47),
      questions: createMock(PRACTICE_BANK, mulberry32(2), MOCK_DRAW).slice(0, 47),
    }
    expect(parseStoredFreeMock(JSON.stringify(stale))).toBeNull()
    expect(decideGate(false, null)).toEqual({ kind: 'start', mode: 'free' })
  })
})
