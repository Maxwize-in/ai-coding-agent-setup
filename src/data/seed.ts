import { addDays, isoDate } from '@/lib/dates'
import type { CheckIn, GymData, Member, Payment, Plan } from '@/lib/types'

// Fictional members. Dates are generated relative to today so the dashboard always looks current.
const NAMES = [
  'Karthik Raman', 'Priya Subramanian', 'Arjun Venkatesh', 'Divya Krishnan', 'Suresh Kumar', 'Meena Lakshmi',
  'Vignesh Babu', 'Anitha Rajan', 'Rahul Srinivasan', 'Kavya Natarajan', 'Manoj Pandian', 'Sangeetha Mohan',
  'Dinesh Kannan', 'Revathi Selvam', 'Ashwin Gopal', 'Nithya Prakash', 'Hari Shankar', 'Lavanya Murugan',
  'Gokul Raj', 'Swathi Iyer', 'Pradeep Arumugam', 'Janani Senthil', 'Vijay Anand', 'Keerthana Ravi',
  'Sathish Kumar', 'Deepa Chandran', 'Naveen Sekar', 'Harini Balaji', 'Ramesh Durai', 'Pooja Sundaram',
  'Ajith Mani', 'Shalini Vasan', 'Prakash Elango', 'Bhavani Ramesh', 'Sanjay Thiru', 'Gayathri Siva',
]

// Days until the plan ends, one per member. 0 means the plan ends today.
const ENDS_IN = [
  0, 0, 2, 3, 5, 6, -1, -4, -12, -30, -45, 9, 14, 21, 28, 35, 41, 50, 63, 77, 90, 104, 120, 133, 150, 162, 175, 190,
  210, 236, 260, 281, 300, 322, 340, 355,
]

export const PLANS: Plan[] = [
  { id: 'monthly', name: 'Monthly', days: 30, price: 1500 },
  { id: 'half-yearly', name: 'Half-yearly', days: 180, price: 7500 },
  { id: 'yearly', name: 'Yearly', days: 365, price: 12000 },
]

// Small deterministic random generator, so every reset gives the same gym.
function random(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

export function createSeed(now: Date = new Date()): GymData {
  const rand = random(42)
  const members: Member[] = []
  const payments: Payment[] = []

  NAMES.forEach((name, i) => {
    const endsIn = ENDS_IN[i]
    const plan = endsIn > 180 ? PLANS[2] : endsIn > 30 ? PLANS[1] : PLANS[i % 3 === 0 ? 1 : 0]
    const end = addDays(now, endsIn)
    const start = addDays(end, -plan.days + 1)
    const id = `m${String(i + 1).padStart(2, '0')}`
    members.push({
      id,
      name,
      phone: `+91 90000 ${String(10001 + i * 7).padStart(5, '0')}`,
      planId: plan.id,
      startDate: isoDate(start),
      endDate: isoDate(end),
    })
    payments.push({ id: `pay-${id}`, memberId: id, planId: plan.id, amount: plan.price, paidOn: isoDate(start) })
  })

  const checkIns: CheckIn[] = []
  for (let day = 13; day >= 0; day--) {
    const date = addDays(now, -day)
    for (const m of members) {
      if (m.startDate > isoDate(date) || m.endDate < isoDate(date)) continue
      if (rand() > 0.42) continue
      const morning = rand() < 0.6
      const hour = morning ? 5 + Math.floor(rand() * 5) : 17 + Math.floor(rand() * 5)
      const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, Math.floor(rand() * 60))
      if (at <= now) checkIns.push({ memberId: m.id, at: at.toISOString() })
    }
  }
  checkIns.sort((a, b) => b.at.localeCompare(a.at))

  return {
    plans: PLANS,
    members,
    payments,
    checkIns,
    settings: { gymName: 'IronPulse Fitness', gstRate: 18, openingTime: '05:30', closingTime: '22:00' },
  }
}
