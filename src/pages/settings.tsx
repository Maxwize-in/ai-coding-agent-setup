import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useStore } from '@/lib/store'
import { formatINR } from '@/lib/format'
import type { Plan } from '@/lib/types'

export function SettingsPage() {
  const { data, updateSettings, updatePlan, resetData } = useStore()
  const [settings, setSettings] = useState(data.settings)

  function saveGym(e: FormEvent) {
    e.preventDefault()
    if (!settings.gymName.trim()) return toast.error('Gym name is required.')
    if (settings.gstRate < 0 || settings.gstRate > 28) return toast.error('GST must be between 0 and 28%.')
    updateSettings({ ...settings, gymName: settings.gymName.trim() })
    toast.success('Settings saved.')
  }

  return (
    <div className="grid max-w-3xl gap-6">
      <Card>
        <form onSubmit={saveGym} className="flex flex-col gap-6">
          <CardHeader>
            <CardTitle>Gym details</CardTitle>
            <CardDescription>Shown in the sidebar and on receipts.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="gymName">Gym name</Label>
              <Input id="gymName" value={settings.gymName} onChange={(e) => setSettings({ ...settings, gymName: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="opening">Opens at</Label>
              <Input id="opening" type="time" value={settings.openingTime} onChange={(e) => setSettings({ ...settings, openingTime: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="closing">Closes at</Label>
              <Input id="closing" type="time" value={settings.closingTime} onChange={(e) => setSettings({ ...settings, closingTime: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="gst">GST rate (%)</Label>
              <Input id="gst" type="number" min={0} max={28} value={settings.gstRate} onChange={(e) => setSettings({ ...settings, gstRate: Number(e.target.value) })} />
            </div>
          </CardContent>
          <CardFooter className="border-t pt-6">
            <Button type="submit">Save changes</Button>
          </CardFooter>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Membership plans</CardTitle>
          <CardDescription>Price changes apply to new sign-ups and renewals.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Plan</TableHead>
                <TableHead>Length</TableHead>
                <TableHead className="w-40">Price</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.plans.map((plan) => (
                <PlanRow key={plan.id} plan={plan} onSave={updatePlan} />
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Demo data</CardTitle>
          <CardDescription>Put members, plans and settings back to the starting state.</CardDescription>
        </CardHeader>
        <CardFooter>
          <Button
            variant="outline"
            onClick={() => {
              resetData()
              toast.success('Demo data reset.')
            }}
          >
            Reset demo data
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}

function PlanRow({ plan, onSave }: { plan: Plan; onSave: (plan: Plan) => void }) {
  const [price, setPrice] = useState(String(plan.price))
  const parsed = Number(price)
  const changed = parsed !== plan.price

  return (
    <TableRow>
      <TableCell className="font-medium">{plan.name}</TableCell>
      <TableCell className="text-muted-foreground">{plan.days} days</TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Input
            aria-label={`${plan.name} price`}
            type="number"
            min={0}
            className="h-8 w-24"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
          {changed ? (
            <Button
              size="sm"
              disabled={!Number.isFinite(parsed) || parsed <= 0}
              onClick={() => {
                onSave({ ...plan, price: parsed })
                toast.success(`${plan.name} is now ${formatINR(parsed)}.`)
              }}
            >
              Save
            </Button>
          ) : null}
        </div>
      </TableCell>
    </TableRow>
  )
}
