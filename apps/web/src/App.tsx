import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { ToastProvider } from '@/components/ui/toast';
import { TooltipProvider } from '@/components/ui/tooltip';
import { LoginPage } from '@/features/auth/LoginPage';
import { DashboardAutomationsPage } from '@/features/dashboard/DashboardAutomationsPage';
import { DashboardCalendarPage } from '@/features/dashboard/DashboardCalendarPage';
import { DashboardChatPage } from '@/features/dashboard/DashboardChatPage';
import { DashboardClientsPage } from '@/features/dashboard/DashboardClientsPage';
import { DashboardDocumentsPage } from '@/features/dashboard/DashboardDocumentsPage';
import { DashboardInquiriesPage } from '@/features/dashboard/DashboardInquiriesPage';
import { DashboardInvoicesPage } from '@/features/dashboard/DashboardInvoicesPage';
import { DashboardLeasesPage } from '@/features/dashboard/DashboardLeasesPage';
import { DashboardMaintenancePage } from '@/features/dashboard/DashboardMaintenancePage';
import { DashboardOverviewPage } from '@/features/dashboard/DashboardOverviewPage';
import { DashboardPaymentsPage } from '@/features/dashboard/DashboardPaymentsPage';
import { DashboardPropertiesPage } from '@/features/dashboard/DashboardPropertiesPage';
import { DashboardPropertyDetailPage } from '@/features/dashboard/DashboardPropertyDetailPage';
import { DashboardReportsPage } from '@/features/dashboard/DashboardReportsPage';
import { DashboardTasksPage } from '@/features/dashboard/DashboardTasksPage';
import { DashboardTeamPage } from '@/features/dashboard/DashboardTeamPage';
import { OrgSettingsPage } from '@/features/dashboard/OrgSettingsPage';
import { PropertyUnitsPage } from '@/features/dashboard/PropertyUnitsPage';
import { PortalMaintenancePage } from '@/features/portal/PortalMaintenancePage';
import { PortalOverviewPage } from '@/features/portal/PortalOverviewPage';
import { PortalPaymentsPage } from '@/features/portal/PortalPaymentsPage';
import { ProfileSettingsPage } from '@/features/profile/ProfileSettingsPage';
import { HomePage } from '@/features/public/HomePage';
import { PropertiesPage } from '@/features/public/PropertiesPage';
import { PropertyDetailPage } from '@/features/public/PropertyDetailPage';
import { AuthProvider } from '@/hooks/useAuth';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { PortalLayout } from '@/layouts/PortalLayout';
import { PublicLayout } from '@/layouts/PublicLayout';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={200}>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <ErrorBoundary fallbackTitle="We hit a snag loading this view">
                <Routes>
                  {/* Public Catalogue */}
                  <Route element={<PublicLayout />}>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/properties" element={<PropertiesPage />} />
                    <Route path="/properties/:slug" element={<PropertyDetailPage />} />
                    <Route path="/login" element={<LoginPage />} />
                  </Route>

                  {/* Owner & Team Dashboard */}
                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute allowedRoles={['owner', 'manager', 'agent']}>
                        <DashboardLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<DashboardOverviewPage />} />
                    <Route path="properties" element={<DashboardPropertiesPage />} />
                    <Route path="properties/:id" element={<DashboardPropertyDetailPage />} />
                    <Route path="properties/:id/units" element={<PropertyUnitsPage />} />
                    <Route path="clients" element={<DashboardClientsPage />} />
                    <Route path="inquiries" element={<DashboardInquiriesPage />} />
                    <Route path="leases" element={<DashboardLeasesPage />} />
                    <Route path="documents" element={<DashboardDocumentsPage />} />
                    <Route path="tasks" element={<DashboardTasksPage />} />
                    <Route path="calendar" element={<DashboardCalendarPage />} />
                    <Route path="automations" element={<DashboardAutomationsPage />} />
                    <Route path="invoices" element={<DashboardInvoicesPage />} />
                    <Route path="payments" element={<DashboardPaymentsPage />} />
                    <Route path="reports" element={<DashboardReportsPage />} />
                    <Route path="maintenance" element={<DashboardMaintenancePage />} />
                    <Route path="team" element={<DashboardTeamPage />} />
                    <Route path="chat" element={<DashboardChatPage />} />
                    <Route path="settings" element={<OrgSettingsPage />} />
                    <Route path="profile" element={<ProfileSettingsPage />} />
                  </Route>

                  {/* Client / Tenant Portal */}
                  <Route
                    path="/portal"
                    element={
                      <ProtectedRoute allowedRoles={['tenant', 'owner', 'manager', 'agent']}>
                        <PortalLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<PortalOverviewPage />} />
                    <Route path="payments" element={<PortalPaymentsPage />} />
                    <Route path="maintenance" element={<PortalMaintenancePage />} />
                    <Route path="profile" element={<ProfileSettingsPage />} />
                  </Route>

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </ErrorBoundary>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </TooltipProvider>
    </QueryClientProvider>
  </MotionConfig>
  );
}

export default App;
