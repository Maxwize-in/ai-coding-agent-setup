import { useMemo } from 'react'
import { Area, AreaChart, CartesianGrid, XAxis } from 'recharts'
import { CalendarClock, IndianRupee, LogIn, Users } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useStore } from '@/lib/store'
import { checkInsOn, dashboardStats, daysLeft, memberStatus } from '@/lib/members'
import { addDays } from '@/lib/dates'
import { formatINR, initials } from '@/lib/format'

const chartConfig = { checkIns: { label: 'Check-ins', color: 'var(--chart-2)' } } satisfies ChartConfig

export function DashboardPage() {
  const { data } = useStore()
  const now = new Date()
  const stats = dashboardStats(data, now)
  const planName = (id: string) => data.plans.find((p) => p.id === id)?.name ?? id
  const memberName = (id: string) => data.members.find((m) => m.id === id)?.name ?? 'Unknown'

  const trend = useMemo(() => {
    const today = new Date()
    return Array.from({ length: 14 }, (_, i) => {
      const day = addDays(today, i - 13)
      return {
        day: day.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        checkIns: checkInsOn(data.checkIns, day),
      }
    })
  }, [data.checkIns])

  const expiring = data.members
    .filter((m) => memberStatus(m, now) === 'expiring')
    .sort((a, b) => a.endDate.localeCompare(b.endDate))

  const kpis = [
    { label: 'Active members', value: String(stats.activeMembers), hint: `${stats.expired} expired`, icon: Users },
    { label: 'Expiring this week', value: String(stats.expiringSoon), hint: 'Plans ending in 7 days', icon: CalendarClock },
    { label: 'Revenue this month', value: formatINR(stats.revenueThisMonth), hint: 'Before GST', icon: IndianRupee },
    { label: 'Check-ins today', value: String(stats.checkInsToday), hint: `Open ${data.settings.openingTime} to ${data.settings.closingTime}`, icon: LogIn },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Good to see you</h2>
        <p className="text-sm text-muted-foreground">Here is how {data.settings.gymName} is doing today.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardDescription>{k.label}</CardDescription>
              <k.icon className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-semibold tabular-nums">{k.value}</div>
              <p className="mt-1 text-xs text-muted-foreground">{k.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Check-ins</CardTitle>
            <CardDescription>Last 14 days</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-64 w-full">
              <AreaChart data={trend} margin={{ left: 8, right: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
                <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
                <Area dataKey="checkIns" type="monotone" fill="var(--color-checkIns)" fillOpacity={0.25} stroke="var(--color-checkIns)" strokeWidth={2} />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Expiring this week</CardTitle>
            <CardDescription>Remind these members to renew</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {expiring.length === 0 && <p className="text-sm text-muted-foreground">No plans end this week.</p>}
            {expiring.map((m) => (
              <div key={m.id} className="flex items-center gap-3">
                <Avatar className="size-9">
                  <AvatarFallback>{initials(m.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{m.name}</p>
                  <p className="text-xs text-muted-foreground">{planName(m.planId)}</p>
                </div>
                <span className="text-sm text-amber-400 tabular-nums">
                  {daysLeft(m, now) === 1 ? '1 day' : `${daysLeft(m, now)} days`}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent check-ins</CardTitle>
        </CardHeader>
        <CardContent className="divide-y">
          {data.checkIns.slice(0, 6).map((c) => (
            <div key={c.memberId + c.at} className="flex items-center justify-between py-2.5 text-sm">
              <span>{memberName(c.memberId)}</span>
              <span className="text-muted-foreground tabular-nums">
                {new Date(c.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
