import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileSignature,
  FileText,
  Home,
  Inbox,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Receipt,
  Search,
  Settings,
  UserCircle,
  UserPlus,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { NotificationBell } from '@/components/dashboard/NotificationDrawer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { EASE_EDITORIAL } from '@/lib/motion';
import { cn } from '@/lib/utils';

const navSections = [
  {
    label: 'Portfolio',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/dashboard/properties', label: 'Properties', icon: Home, end: false },
    ],
  },
  {
    label: 'CRM & Deals',
    items: [
      { to: '/dashboard/clients', label: 'Clients', icon: Users, end: false },
      { to: '/dashboard/inquiries', label: 'Inquiries', icon: Inbox, end: false },
      { to: '/dashboard/leases', label: 'Leases', icon: FileSignature, end: false },
      { to: '/dashboard/documents', label: 'Documents', icon: FileText, end: false },
      { to: '/dashboard/tasks', label: 'Tasks', icon: ListChecks, end: false },
      { to: '/dashboard/calendar', label: 'Calendar', icon: CalendarDays, end: false },
      { to: '/dashboard/automations', label: 'Automations', icon: Zap, end: false },
      { to: '/dashboard/maintenance', label: 'Maintenance', icon: Wrench, end: false },
    ],
  },
  {
    label: 'Finance & Reports',
    items: [
      { to: '/dashboard/invoices', label: 'Invoices', icon: Receipt, end: false },
      { to: '/dashboard/payments', label: 'Transactions', icon: CreditCard, end: false },
      { to: '/dashboard/reports', label: 'KPI Reports', icon: BarChart3, end: false },
      { to: '/dashboard/chat', label: 'Messages', icon: MessageSquare, end: false },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard/team', label: 'Team & Roles', icon: UserPlus, end: false },
      { to: '/dashboard/settings', label: 'Settings', icon: Settings, end: false },
      { to: '/dashboard/profile', label: 'Profile', icon: UserCircle, end: false },
    ],
  },
];

export function DashboardLayout() {
  const { profile, organization, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  const firstName = (profile?.full_name || profile?.email || 'Team').split(' ')[0] ?? 'Team';

  const renderNav = (isCollapsed: boolean, onNavigate?: () => void) => (
    <div className="flex flex-1 flex-col justify-between overflow-y-auto p-3.5">
      <div className="space-y-5">
        {navSections.map((section) => (
          <div key={section.label}>
            {!isCollapsed && (
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#9AA1AE]">
                {section.label}
              </p>
            )}
            <div className="space-y-1">
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  title={isCollapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all',
                      isActive
                        ? 'bg-[#111318] text-white shadow-[0_6px_16px_rgba(17,19,24,0.14)]'
                        : 'text-[#6B7280] hover:bg-[#F6F7F9] hover:text-[#111318]',
                      isCollapsed && 'justify-center px-2',
                    )
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 space-y-3 border-t border-[#F1F2F5] pt-4">
        {!isCollapsed && (
          <div className="rounded-2xl border border-[#ECEEF2] bg-[#F8F9FB] p-3.5">
            <p className="font-display text-xs font-bold text-[#111318]">Public Storefront</p>
            <p className="mt-0.5 text-[11px] text-[#6B7280]">
              Preview your live published listings
            </p>
            <Link to="/properties" className="mt-2.5 block">
              <Button size="sm" className="w-full">
                View Catalogue
              </Button>
            </Link>
          </div>
        )}
        <button
          type="button"
          onClick={() => void signOut()}
          className={cn(
            'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#6B7280] transition-colors hover:bg-[#FEECEC] hover:text-[#DC2626]',
            isCollapsed && 'justify-center px-2',
          )}
          title="Sign Out"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>Log out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F6F7F9] text-[#111318]">
      {/* Crisp White Sidebar (Photo 1 Homely) */}
      <aside
        className={cn(
          'hidden flex-col border-r border-[#E8EAEE] bg-white transition-all duration-200 md:flex',
          collapsed ? 'w-[74px]' : 'w-64',
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#F1F2F5] px-4">
          {!collapsed && (
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#111318] text-white">
                <Building2 className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold text-[#111318]">
                  {organization?.name ?? 'EstateOS'}
                </p>
                <p className="text-[10px] capitalize text-[#6B7280]">{profile?.role}</p>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="rounded-lg border border-[#E8EAEE] p-1.5 text-[#6B7280] hover:bg-[#F6F7F9] hover:text-[#111318]"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {renderNav(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-[#111318]/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col border-r border-[#E8EAEE] bg-white">
            <div className="flex h-16 items-center justify-between border-b border-[#F1F2F5] px-4">
              <span className="font-display text-sm font-bold text-[#111318]">
                {organization?.name ?? 'EstateOS'}
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-[#6B7280]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNav(false, () => setMobileOpen(false))}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Personalized Top Bar (Photo 1 Homely + Photo 2 Aurex Living) */}
        <header className="flex h-16 items-center justify-between gap-4 border-b border-[#E8EAEE] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-[#E5E7EB] p-2 text-[#111318] md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <p className="font-display text-sm font-semibold text-[#111318] sm:text-base">
                Good Day, {firstName}
              </p>
              <p className="hidden items-center gap-1 text-[11px] text-[#6B7280] sm:flex">
                <MapPin className="h-3 w-3 text-[#D99B66]" />
                <span>{organization?.address || organization?.name || 'Workspace'}</span>
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (quickQuery.trim()) {
                navigate(`/dashboard/properties?search=${encodeURIComponent(quickQuery.trim())}`);
              }
            }}
            className="hidden max-w-xs flex-1 sm:block"
          >
            <div className="relative">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#9AA1AE]" />
              <input
                type="text"
                placeholder="Search properties..."
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                className="h-9 w-full rounded-full border border-[#ECEEF2] bg-[#F6F7F9] pl-9 pr-4 text-xs text-[#111318] placeholder:text-[#9AA1AE] focus:bg-white focus:outline-none"
              />
            </div>
          </form>

          <div className="flex items-center gap-2.5">
            <NotificationBell />
            <Link
              to="/dashboard/profile"
              className="flex items-center gap-2 rounded-full border border-[#ECEEF2] bg-[#FAFAFB] py-1 pl-1.5 pr-3 hover:bg-[#F1F2F5]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#111318] text-xs font-semibold text-white">
                {firstName.slice(0, 1).toUpperCase()}
              </span>
              <span className="hidden text-xs font-medium text-[#111318] sm:inline">
                {firstName}
              </span>
              <Badge variant="secondary" className="hidden px-2 py-0 text-[10px] lg:inline-flex">
                {profile?.role}
              </Badge>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <motion.div
            key={pathname}
            initial={{ opacity: 0.92 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
