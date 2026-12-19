import { Badge } from '@/components/ui/badge'
import type { MemberStatus } from '@/lib/types'

const STYLES: Record<MemberStatus, { label: string; className: string }> = {
  active: { label: 'Active', className: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  expiring: { label: 'Expiring', className: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  expired: { label: 'Expired', className: 'bg-red-500/15 text-red-400 border-red-500/30' },
}

export function StatusBadge({ status }: { status: MemberStatus }) {
  const s = STYLES[status]
  return (
    <Badge variant="outline" className={s.className}>
      {s.label}
    </Badge>
  )
}
