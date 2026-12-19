import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { StatusBadge } from '@/components/status-badge'
import { useStore } from '@/lib/store'
import { memberStatus } from '@/lib/members'
import { formatDate } from '@/lib/dates'
import { initials } from '@/lib/format'

export function MembersPage() {
  const { data } = useStore()
  const now = new Date()
  const planName = (id: string) => data.plans.find((p) => p.id === id)?.name ?? id
  const members = [...data.members].sort((a, b) => a.name.localeCompare(b.name))

  return (
    <Card>
      <CardHeader>
        <CardTitle>Members</CardTitle>
        <CardDescription>{members.length} members</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Ends on</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((m) => (
              <TableRow key={m.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="size-8">
                      <AvatarFallback className="text-xs">{initials(m.name)}</AvatarFallback>
                    </Avatar>
                    <span className="font-medium">{m.name}</span>
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground tabular-nums">{m.phone}</TableCell>
                <TableCell>{planName(m.planId)}</TableCell>
                <TableCell className="tabular-nums">{formatDate(m.endDate)}</TableCell>
                <TableCell>
                  <StatusBadge status={memberStatus(m, now)} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
