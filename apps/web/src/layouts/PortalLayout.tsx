import { useState } from 'react';
import { CreditCard, Home, LogOut, Menu, UserCircle, Wrench, X } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { FloatingChatWidget } from '@/features/chat/FloatingChatWidget';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

const portalLinks = [
  { to: '/portal', label: 'My Lease & Home', icon: Home, end: true },
  { to: '/portal/payments', label: 'Invoices & Payments', icon: CreditCard, end: false },
  { to: '/portal/maintenance', label: 'Maintenance', icon: Wrench, end: false },
  { to: '/portal/profile', label: 'My Profile', icon: UserCircle, end: false },
];

export function PortalLayout() {
  const { profile, organization, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#111318]">
      <header className="sticky top-0 z-40 border-b border-[#E8EAEE] bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <span className="font-display text-base font-bold text-[#111318]">
              {organization?.name ?? 'Tenant Portal'}
            </span>
            <nav className="hidden items-center gap-1.5 md:flex">
              {portalLinks.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-[#111318] text-white'
                        : 'text-[#6B7280] hover:bg-[#F1F2F5] hover:text-[#111318]',
                    )
                  }
                >
                  <link.icon className="h-4 w-4" />
                  <span>{link.label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs font-medium text-[#6B7280] sm:inline">
              {profile?.full_name || profile?.email}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={() => void signOut()}
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </Button>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="rounded-xl border border-[#E5E7EB] bg-white p-2 text-[#111318] md:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="space-y-2 border-t border-[#E8EAEE] bg-white px-4 py-3 md:hidden">
            {portalLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#111318] hover:bg-[#F6F7F9]"
              >
                <link.icon className="h-4 w-4" />
                <span>{link.label}</span>
              </NavLink>
            ))}
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => void signOut()}
            >
              Sign Out
            </Button>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-6xl p-4 sm:p-6">
        <Outlet />
      </main>

      <FloatingChatWidget organizationId={organization?.id} />
    </div>
  );
}
