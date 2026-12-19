export type Plan = { id: string; name: string; days: number; price: number }

export type Member = {
  id: string
  name: string
  phone: string
  planId: string
  startDate: string // yyyy-mm-dd
  endDate: string // yyyy-mm-dd, last day the plan is valid
}

export type Payment = { id: string; memberId: string; planId: string; amount: number; paidOn: string }

export type CheckIn = { memberId: string; at: string } // ISO date-time

export type Settings = { gymName: string; gstRate: number; openingTime: string; closingTime: string }

export type GymData = {
  plans: Plan[]
  members: Member[]
  payments: Payment[]
  checkIns: CheckIn[]
  settings: Settings
}

export type MemberStatus = 'active' | 'expiring' | 'expired'
