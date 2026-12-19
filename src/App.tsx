import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AppLayout } from '@/components/app-layout'
import { AuthProvider } from '@/lib/auth'
import { StoreProvider } from '@/lib/store'
import { LoginPage } from '@/pages/login'
import { DashboardPage } from '@/pages/dashboard'
import { MembersPage } from '@/pages/members'
import { SettingsPage } from '@/pages/settings'

export default function App() {
  return (
    <TooltipProvider>
      <StoreProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<AppLayout />}>
                <Route index element={<DashboardPage />} />
                <Route path="/members" element={<MembersPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
          <Toaster richColors position="top-right" />
        </AuthProvider>
      </StoreProvider>
    </TooltipProvider>
  )
}
