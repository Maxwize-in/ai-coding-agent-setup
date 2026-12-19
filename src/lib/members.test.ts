import { describe, expect, it } from 'vitest'
import { dashboardStats, memberStatus, revenueForMonth } from './members'
import type { Member } from './types'

const now = new Date(2026, 11, 19, 11, 0) // 19 Dec 2026, 11:00 local

function member(endDate: string): Member {
  return { id: 'm1', name: 'Test Member', phone: '+91 90000 00000', planId: 'monthly', startDate: '2026-11-19', endDate }
}

describe('memberStatus', () => {
  it('is active when the plan ends in more than a week', () => {
    expect(memberStatus(member('2027-01-30'), now)).toBe('active')
  })

  it('is expiring when the plan ends within a week', () => {
    expect(memberStatus(member('2026-12-22'), now)).toBe('expiring')
  })

  it('is expired when the plan ended yesterday', () => {
    expect(memberStatus(member('2026-12-18'), now)).toBe('expired')
  })
})

describe('revenueForMonth', () => {
  it('adds only payments from the current month', () => {
    const payments = [
      { id: 'p1', memberId: 'm1', planId: 'monthly', amount: 1500, paidOn: '2026-12-02' },
      { id: 'p2', memberId: 'm2', planId: 'yearly', amount: 12000, paidOn: '2026-12-15' },
      { id: 'p3', memberId: 'm3', planId: 'monthly', amount: 1500, paidOn: '2026-11-30' },
    ]
    expect(revenueForMonth(payments, now)).toBe(13500)
  })
})

describe('dashboardStats', () => {
  it('counts members by status', () => {
    const data = {
      plans: [],
      members: [member('2027-01-30'), member('2026-12-22'), member('2026-12-01')],
      payments: [],
      checkIns: [],
      settings: { gymName: 'Test', gstRate: 18, openingTime: '05:30', closingTime: '22:00' },
    }
    expect(dashboardStats(data, now)).toMatchObject({ activeMembers: 2, expiringSoon: 1, expired: 1 })
  })
})
