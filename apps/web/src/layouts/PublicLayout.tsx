import { useState } from 'react';
import { ArrowRight, Building2, Menu, UserCheck, X } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

export function PublicLayout() {
  const { profile } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F7F9] text-[#111318]">
      <header className="sticky top-0 z-40 border-b border-[#E8EAEE] bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 font-display font-bold text-[#111318]">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111318] text-white">
              <Building2 className="h-4 w-4" />
            </span>
            <span className="text-lg tracking-tight">EstateOS</span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium md:flex">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                cn(
                  'py-1 transition-colors',
                  isActive
                    ? 'border-b-2 border-[#111318] font-semibold text-[#111318]'
                    : 'text-[#6B7280] hover:text-[#111318]',
                )
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/properties"
              className={({ isActive }) =>
                cn(
                  'py-1 transition-colors',
                  isActive
                    ? 'border-b-2 border-[#111318] font-semibold text-[#111318]'
                    : 'text-[#6B7280] hover:text-[#111318]',
                )
              }
            >
              Properties
            </NavLink>
            <a
              href="/#platform-showcase"
              className="py-1 text-[#6B7280] transition-colors hover:text-[#111318]"
            >
              Platform
            </a>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            {profile ? (
              <Link to={profile.role === 'tenant' ? '/portal' : '/dashboard'}>
                <Button size="sm">
                  <UserCheck className="h-4 w-4" />
                  <span>{profile.role === 'tenant' ? 'Tenant Portal' : 'Dashboard'}</span>
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button size="sm" variant="outline">
                    Login
                  </Button>
                </Link>
                <Link to="/properties">
                  <Button size="sm">
                    <span>Explore</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="rounded-xl border border-[#E5E7EB] bg-white p-2 text-[#111318] md:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="space-y-3 border-t border-[#E8EAEE] bg-white px-4 py-4 md:hidden">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="block text-sm font-medium text-[#111318]"
            >
              Home
            </Link>
            <Link
              to="/properties"
              onClick={() => setMobileOpen(false)}
              className="block text-sm font-medium text-[#111318]"
            >
              Properties
            </Link>
            <Link
              to={profile ? (profile.role === 'tenant' ? '/portal' : '/dashboard') : '/login'}
              onClick={() => setMobileOpen(false)}
              className="block"
            >
              <Button className="w-full" size="sm">
                {profile ? (profile.role === 'tenant' ? 'Tenant Portal' : 'Dashboard') : 'Login'}
              </Button>
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-[#1D2028] bg-[#0B0D12] text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="grid gap-8 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#D99B66]">
                Multi-Tenant PropTech Architecture
              </p>
              <h3 className="mt-2 font-display text-2xl font-bold">
                Built for modern portfolios, leases, and AI concierge workflows.
              </h3>
            </div>
            <div className="space-y-2 text-sm text-slate-400">
              <p className="font-semibold text-white">Explore</p>
              <Link to="/properties" className="block hover:text-white">
                Public Catalogue
              </Link>
              <Link to="/login" className="block hover:text-white">
                Team & Tenant Login
              </Link>
            </div>
            <div className="space-y-2 text-sm text-slate-400">
              <p className="font-semibold text-white">Platform</p>
              <Link to="/dashboard" className="block hover:text-white">
                Owner Dashboard
              </Link>
              <Link to="/portal" className="block hover:text-white">
                Tenant Portal
              </Link>
            </div>
          </div>

          <div className="mt-12 border-t border-white/10 pt-8">
            <p className="font-display text-5xl font-extrabold tracking-tighter text-white/90 sm:text-7xl">
              ESTATE OS
            </p>
            <p className="mt-3 text-xs text-slate-500">
              © {new Date().getFullYear()} EstateOS. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
