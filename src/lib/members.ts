import { daysBetween, isoDate } from './dates'
import type { CheckIn, GymData, Member, MemberStatus, Payment } from './types'

export const EXPIRING_WITHIN_DAYS = 7

export function memberStatus(member: Member, now: Date = new Date()): MemberStatus {
  const end = new Date(member.endDate)
  if (end < now) return 'expired'
  const daysLeft = daysBetween(now, end)
  return daysLeft <= EXPIRING_WITHIN_DAYS ? 'expiring' : 'active'
}

export function daysLeft(member: Member, now: Date = new Date()): number {
  return daysBetween(now, new Date(member.endDate))
}

export function revenueForMonth(payments: Payment[], now: Date = new Date()): number {
  const month = isoDate(now).slice(0, 7)
  return payments.filter((p) => p.paidOn.startsWith(month)).reduce((sum, p) => sum + p.amount, 0)
}

export function checkInsOn(checkIns: CheckIn[], day: Date): number {
  const key = isoDate(day)
  return checkIns.filter((c) => isoDate(new Date(c.at)) === key).length
}

export function dashboardStats(data: GymData, now: Date = new Date()) {
  const statuses = data.members.map((m) => memberStatus(m, now))
  return {
    activeMembers: statuses.filter((s) => s !== 'expired').length,
    expiringSoon: statuses.filter((s) => s === 'expiring').length,
    expired: statuses.filter((s) => s === 'expired').length,
    revenueThisMonth: revenueForMonth(data.payments, now),
    checkInsToday: checkInsOn(data.checkIns, now),
  }
}
