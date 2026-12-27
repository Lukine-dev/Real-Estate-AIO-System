import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, UserCheck, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { DURATION_UI, EASE_EDITORIAL } from '@/lib/motion';
import { cn } from '@/lib/utils';

export function PublicLayout() {
  const { profile } = useAuth();
  const { pathname } = useLocation();
  const isHome = pathname === '/';

  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isHome) {
      setScrolledPastHero(true);
      return;
    }

    const handleScroll = () => {
      // Transition cleanly from transparent light-on-dark over hero to crisp dark-on-white below
      const threshold = window.innerHeight * 0.72;
      setScrolledPastHero(window.scrollY > threshold);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isHome]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const authDestination = profile
    ? profile.role === 'tenant'
      ? '/portal'
      : '/dashboard'
    : '/login';
  const authLabel = profile
    ? profile.role === 'tenant'
      ? 'Tenant Portal'
      : 'Dashboard'
    : 'Sign In';

  return (
    <div className="flex min-h-screen flex-col bg-[#FFFFFF] text-[#0A0A0A]">
      {isHome ? (
        /* Minimal Architectural Header for Welcome Page (/) */
        <header
          className={cn(
            'fixed inset-x-0 top-0 z-40 transition-all duration-300',
            scrolledPastHero
              ? 'border-b border-[#0A0A0A]/10 bg-white/92 text-[#0A0A0A] backdrop-blur-xl'
              : 'bg-gradient-to-b from-[#0A0A0A]/55 via-[#0A0A0A]/20 to-transparent text-white',
          )}
        >
          <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 sm:px-10">
            <Link
              to="/"
              className="group inline-flex items-center gap-3 font-display text-sm font-semibold uppercase tracking-[0.26em] transition-opacity hover:opacity-80"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#C6A255]" />
              <span>EstateOS</span>
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
              className={cn(
                'group inline-flex h-11 w-11 flex-col items-end justify-center gap-1.5 rounded-full transition-colors',
                scrolledPastHero ? 'hover:bg-[#0A0A0A]/5' : 'hover:bg-white/10',
              )}
            >
              <span
                className={cn(
                  'mx-auto block h-[1.5px] w-6 transition-all duration-200 group-hover:w-7',
                  scrolledPastHero ? 'bg-[#0A0A0A]' : 'bg-white',
                )}
              />
              <span
                className={cn(
                  'mx-auto block h-[1.5px] w-6 transition-all duration-200 group-hover:bg-[#C6A255]',
                  scrolledPastHero ? 'bg-[#0A0A0A]' : 'bg-white',
                )}
              />
            </button>
          </div>
        </header>
      ) : (
        /* Clean White Editorial Top Bar for Inner Pages (/properties, /properties/:slug) */
        <header className="sticky top-0 z-40 border-b border-[#0A0A0A]/10 bg-white/95 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 font-display text-sm font-semibold uppercase tracking-[0.24em] text-[#0A0A0A]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#C6A255]" />
              <span>EstateOS</span>
            </Link>

            <nav className="hidden items-center gap-8 text-xs font-medium uppercase tracking-[0.16em] md:flex">
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  cn(
                    'py-1 transition-colors',
                    isActive
                      ? 'border-b border-[#C6A255] text-[#0A0A0A]'
                      : 'text-[#6B7280] hover:text-[#0A0A0A]',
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
                      ? 'border-b border-[#C6A255] text-[#0A0A0A]'
                      : 'text-[#6B7280] hover:text-[#0A0A0A]',
                  )
                }
              >
                Properties
              </NavLink>
            </nav>

            <div className="hidden items-center gap-3 md:flex">
              <Link to={authDestination}>
                <Button
                  size="sm"
                  variant={profile ? 'default' : 'outline'}
                  className={cn(
                    profile
                      ? 'bg-[#0A0A0A] text-white hover:bg-[#1A1A1A]'
                      : 'border-[#0A0A0A]/20 text-[#0A0A0A] hover:border-[#C6A255]',
                  )}
                >
                  {profile && <UserCheck className="h-3.5 w-3.5 text-[#C6A255]" />}
                  <span>{authLabel}</span>
                </Button>
              </Link>
              {!profile && (
                <Link to="/properties">
                  <Button
                    size="sm"
                    className="bg-[#0A0A0A] text-white hover:bg-[#1A1A1A]"
                  >
                    <span>Explore</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#C6A255]" />
                  </Button>
                </Link>
              )}
            </div>

            <button
              type="button"
              className="inline-flex h-10 w-10 flex-col items-center justify-center gap-1.5 rounded-full border border-[#0A0A0A]/15 md:hidden"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <span className="block h-[1.5px] w-5 bg-[#0A0A0A]" />
              <span className="block h-[1.5px] w-5 bg-[#0A0A0A]" />
            </button>
          </div>
        </header>
      )}

      {/* Full-Screen Editorial Navigation Overlay */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Site navigation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DURATION_UI, ease: EASE_EDITORIAL }}
            className="fixed inset-0 z-50 flex flex-col justify-between bg-[#0A0A0A] px-6 py-8 text-white sm:px-12 sm:py-10"
          >
            <div className="mx-auto flex w-full max-w-7xl items-center justify-between">
              <Link
                to="/"
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center gap-3 font-display text-sm font-semibold uppercase tracking-[0.26em] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A255]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#C6A255]" />
                <span>EstateOS</span>
              </Link>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 text-white transition hover:border-[#C6A255] hover:text-[#C6A255] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A255]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mx-auto grid w-full max-w-7xl gap-10 lg:grid-cols-12 lg:items-end">
              <nav className="divide-y divide-white/15 lg:col-span-7">
                {[
                  { label: 'Welcome', sub: 'Architectural walkthrough & overview', to: '/' },
                  { label: 'Properties', sub: 'Browse all published residences & estates', to: '/properties' },
                  { label: 'For Rent', sub: 'Active residential & commercial leases', to: '/properties?listing_type=rent' },
                  { label: 'For Sale', sub: 'Curated acquisitions & corner lots', to: '/properties?listing_type=sale' },
                  { label: authLabel, sub: 'Access your multi-tenant workspace', to: authDestination },
                ].map((item, idx) => (
                  <motion.div
                    key={item.label}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{
                      duration: 0.36,
                      delay: 0.04 + idx * 0.045,
                      ease: EASE_EDITORIAL,
                    }}
                  >
                    <Link
                      to={item.to}
                      onClick={() => setMenuOpen(false)}
                      className="group flex items-center justify-between py-5 transition-colors hover:border-[#C6A255] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A255]"
                    >
                      <div className="flex items-baseline gap-5">
                        <span className="font-mono text-xs text-[#C6A255]">
                          0{idx + 1}
                        </span>
                        <div>
                          <span className="font-display text-3xl font-medium tracking-tight text-white transition-colors group-hover:text-[#C6A255] sm:text-5xl">
                            {item.label}
                          </span>
                          <p className="mt-1 text-xs text-neutral-400">{item.sub}</p>
                        </div>
                      </div>
                      <ArrowUpRight className="h-6 w-6 text-neutral-500 transition-all duration-200 group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:text-[#C6A255]" />
                    </Link>
                  </motion.div>
                ))}
              </nav>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.16, ease: EASE_EDITORIAL }}
                className="hidden space-y-6 border-l border-white/15 pl-10 lg:col-span-5 lg:block"
              >
                <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#C6A255]">
                  Portfolio Platform
                </p>
                <p className="max-w-sm text-sm leading-relaxed text-neutral-300">
                  Multi-tenant real estate operations unifying public architectural showcases,
                  encrypted CRM pipelines, private lease vaults, and 24/7 AI concierge messaging.
                </p>
                <div className="h-px w-24 bg-[#C6A255]/60" />
                <div className="flex gap-6 text-xs uppercase tracking-[0.18em] text-neutral-400">
                  <Link
                    to="/dashboard"
                    onClick={() => setMenuOpen(false)}
                    className="hover:text-white"
                  >
                    Team Console
                  </Link>
                  <Link
                    to="/portal"
                    onClick={() => setMenuOpen(false)}
                    className="hover:text-white"
                  >
                    Tenant Portal
                  </Link>
                </div>
              </motion.div>
            </div>

            <div className="mx-auto flex w-full max-w-7xl items-center justify-between border-t border-white/10 pt-6 text-xs text-neutral-500">
              <span>ESTATEOS MULTI-TENANT PORTFOLIO</span>
              <span>ESC TO CLOSE</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1">
        <motion.div
          key={pathname}
          initial={{ opacity: 0.92 }}
          animate={{ opacity: 1 }}
          transition={{ duration: DURATION_UI, ease: EASE_EDITORIAL }}
        >
          <Outlet />
        </motion.div>
      </main>

      <footer className="border-t border-[#C6A255]/30 bg-[#0A0A0A] text-white">
        <div className="mx-auto max-w-7xl px-6 py-16 sm:px-10">
          <div className="grid gap-10 sm:grid-cols-12">
            <div className="space-y-4 sm:col-span-6">
              <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#C6A255]">
                Architectural Portfolio &amp; Management
              </p>
              <h3 className="max-w-md font-display text-2xl font-medium tracking-tight text-white sm:text-3xl">
                Designed for clarity across every residence, lease, and conversation.
              </h3>
            </div>

            <div className="space-y-3 text-sm text-neutral-400 sm:col-span-3">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#C6A255]">
                Catalogue
              </p>
              <Link to="/properties" className="block transition-colors hover:text-white">
                All Listings
              </Link>
              <Link
                to="/properties?listing_type=rent"
                className="block transition-colors hover:text-white"
              >
                Residences for Rent
              </Link>
              <Link
                to="/properties?listing_type=sale"
                className="block transition-colors hover:text-white"
              >
                Properties for Sale
              </Link>
            </div>

            <div className="space-y-3 text-sm text-neutral-400 sm:col-span-3">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#C6A255]">
                Workspaces
              </p>
              <Link to="/login" className="block transition-colors hover:text-white">
                Sign In
              </Link>
              <Link to="/dashboard" className="block transition-colors hover:text-white">
                Owner &amp; Team Dashboard
              </Link>
              <Link to="/portal" className="block transition-colors hover:text-white">
                Tenant Portal
              </Link>
            </div>
          </div>

          <div className="mt-14 flex flex-col justify-between gap-4 border-t border-white/10 pt-8 sm:flex-row sm:items-end">
            <p className="font-display text-5xl font-semibold tracking-tighter text-white sm:text-7xl">
              ESTATE<span className="text-[#C6A255]">OS</span>
            </p>
            <p className="text-xs tracking-wide text-neutral-500">
              © {new Date().getFullYear()} EstateOS. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}