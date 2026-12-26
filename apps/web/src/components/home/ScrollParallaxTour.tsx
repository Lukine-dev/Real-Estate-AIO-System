import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  Compass,
  MapPin,
  Search,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export const TOTAL_FRAMES = 418;

function getFrameUrl(index: number): string {
  const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(index)));
  const padded = String(clamped + 1).padStart(4, '0');
  return `/frames/house-tour/frame_${padded}.webp`;
}

export interface ScrollParallaxTourProps {
  location: string;
  onLocationChange: (value: string) => void;
  propertyType: string;
  onPropertyTypeChange: (value: string) => void;
  listingType: string;
  onListingTypeChange: (value: string) => void;
  onSearchSubmit: (e: FormEvent) => void;
  totalPublished: number;
  skipTargetId?: string;
}

interface RoomCallout {
  code: string;
  title: string;
  subtitle: string;
  badge: string;
  positionClass: string;
}

const ROOM_CALLOUTS: RoomCallout[] = [
  {
    code: '01',
    title: '01 — Double-Height Living',
    subtitle:
      'Floor-to-ceiling low-iron glazing, recessed perimeter lighting, and seamless indoor-outdoor flow managed in real time.',
    badge: '20% – 40% • Main Lounge',
    positionClass: 'left-4 bottom-24 sm:left-10 sm:bottom-28',
  },
  {
    code: '02',
    title: '02 — Open Travertine Kitchen',
    subtitle:
      'Monolithic stone island, bespoke timber joinery, and automated lease & utility readiness verified at move-in.',
    badge: '45% – 68% • Culinary Core',
    positionClass: 'right-4 bottom-24 sm:right-10 sm:bottom-28',
  },
  {
    code: '03',
    title: '03 — Private Dusk Terrace',
    subtitle:
      'Cantilevered glass balustrade overlooking landscaped courtyards with 24/7 resident portal & AI concierge support.',
    badge: '72% – 95% • Upper Suite',
    positionClass: 'left-4 bottom-24 sm:left-10 sm:bottom-28',
  },
];

export function ScrollParallaxTour({
  location,
  onLocationChange,
  propertyType,
  onPropertyTypeChange,
  listingType,
  onListingTypeChange,
  onSearchSubmit,
  totalPublished,
  skipTargetId = 'live-portfolio',
}: ScrollParallaxTourProps) {
  const prefersReduced = useReducedMotion() ?? false;
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const framesRef = useRef<(HTMLImageElement | null)[]>(
    Array.from({ length: TOTAL_FRAMES }, () => null),
  );
  const targetFrameRef = useRef(0);
  const lastDrawnFrameRef = useRef(-1);
  const rafIdRef = useRef<number | null>(null);

  const [loadedCount, setLoadedCount] = useState(0);
  const [heroActive, setHeroActive] = useState(true);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 150,
    damping: 26,
    mass: 0.3,
  });

  const frameProgress = useTransform(smoothProgress, [0, 1], [0, TOTAL_FRAMES - 1]);

  // Foreground differential parallax transforms
  const heroOpacity = useTransform(smoothProgress, [0, 0.12, 0.19], [1, 1, 0]);
  const heroY = useTransform(smoothProgress, [0, 0.19], [0, -48]);

  const livingOpacity = useTransform(smoothProgress, [0.18, 0.24, 0.36, 0.42], [0, 1, 1, 0]);
  const livingY = useTransform(smoothProgress, [0.18, 0.24, 0.42], [30, 0, -24]);

  const kitchenOpacity = useTransform(smoothProgress, [0.43, 0.49, 0.63, 0.69], [0, 1, 1, 0]);
  const kitchenY = useTransform(smoothProgress, [0.43, 0.49, 0.69], [30, 0, -24]);

  const suiteOpacity = useTransform(smoothProgress, [0.7, 0.76, 0.9, 0.96], [0, 1, 1, 0]);
  const suiteY = useTransform(smoothProgress, [0.7, 0.76, 0.96], [30, 0, -24]);

  const exitScrimOpacity = useTransform(smoothProgress, [0.92, 1], [0, 1]);

  const findNearestLoadedIndex = useCallback((desiredIdx: number): number => {
    const frames = framesRef.current;
    if (frames[desiredIdx]) return desiredIdx;
    for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
      if (desiredIdx - offset >= 0 && frames[desiredIdx - offset]) {
        return desiredIdx - offset;
      }
      if (desiredIdx + offset < TOTAL_FRAMES && frames[desiredIdx + offset]) {
        return desiredIdx + offset;
      }
    }
    return -1;
  }, []);

  const drawFrameToCanvas = useCallback(
    (desiredIdx: number, force = false) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const resolvedIdx = findNearestLoadedIndex(desiredIdx);
      if (resolvedIdx < 0) return;
      if (!force && lastDrawnFrameRef.current === resolvedIdx) return;

      const img = framesRef.current[resolvedIdx];
      if (!img || !img.complete || img.naturalWidth === 0) return;

      const cw = canvas.width;
      const ch = canvas.height;
      if (cw === 0 || ch === 0) return;

      const imgRatio = img.naturalWidth / img.naturalHeight;
      const canvasRatio = cw / ch;
      let drawW = cw;
      let drawH = ch;
      let offsetX = 0;
      let offsetY = 0;

      if (canvasRatio > imgRatio) {
        drawW = cw;
        drawH = cw / imgRatio;
        offsetY = (ch - drawH) * 0.5;
      } else {
        drawH = ch;
        drawW = ch * imgRatio;
        offsetX = (cw - drawW) * 0.5;
      }

      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
      lastDrawnFrameRef.current = resolvedIdx;
    },
    [findNearestLoadedIndex],
  );

  const scheduleDraw = useCallback(
    (force = false) => {
      if (rafIdRef.current !== null && !force) return;
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        drawFrameToCanvas(targetFrameRef.current, force);
      });
    },
    [drawFrameToCanvas],
  );

  useMotionValueEvent(frameProgress, 'change', (latest) => {
    if (prefersReduced) return;
    const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(latest)));
    if (clamped !== targetFrameRef.current) {
      targetFrameRef.current = clamped;
      scheduleDraw(false);
    }
  });

  useMotionValueEvent(smoothProgress, 'change', (latest) => {
    setHeroActive(latest < 0.185);
  });

  useEffect(() => {
    if (prefersReduced) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resizeCanvas = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const nextW = Math.max(1, Math.floor(rect.width * dpr));
      const nextH = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
        drawFrameToCanvas(targetFrameRef.current, true);
      }
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    return () => window.removeEventListener('resize', resizeCanvas);
  }, [prefersReduced, drawFrameToCanvas]);

  useEffect(() => {
    if (prefersReduced) return;
    let cancelled = false;

    const loadSingleFrame = (index: number): Promise<void> =>
      new Promise((resolve) => {
        if (cancelled || framesRef.current[index]) {
          resolve();
          return;
        }
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          if (cancelled) {
            resolve();
            return;
          }
          framesRef.current[index] = img;
          setLoadedCount((c) => c + 1);
          if (index === 0 || Math.abs(index - targetFrameRef.current) <= 4) {
            scheduleDraw(true);
          }
          resolve();
        };
        img.onerror = () => resolve();
        img.src = getFrameUrl(index);
      });

    const runPreloadQueue = async () => {
      await loadSingleFrame(0);
      if (cancelled) return;

      const keyFrames: number[] = [];
      const fillFrames: number[] = [];
      for (let i = 1; i < TOTAL_FRAMES; i++) {
        if (i % 4 === 0) keyFrames.push(i);
        else fillFrames.push(i);
      }
      const ordered = [...keyFrames, ...fillFrames];

      const CONCURRENCY = 6;
      let cursor = 0;
      const worker = async () => {
        while (!cancelled && cursor < ordered.length) {
          const idx = ordered[cursor++];
          if (idx !== undefined) {
            await loadSingleFrame(idx);
          }
        }
      };

      await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
    };

    void runPreloadQueue();

    return () => {
      cancelled = true;
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, [prefersReduced, scheduleDraw]);

  const scrollToListings = () => {
    const el = document.getElementById(skipTargetId);
    if (el) {
      el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const searchBar = (
    <form
      onSubmit={onSearchSubmit}
      className="grid w-full max-w-3xl items-center gap-2 rounded-2xl border border-[#E6D5B8] bg-white/95 p-2 text-[#111318] shadow-[0_24px_60px_rgba(17,19,24,0.12)] backdrop-blur-xl sm:grid-cols-12 sm:rounded-full sm:pl-5"
    >
      <div className="flex items-center gap-2.5 sm:col-span-5 sm:border-r sm:border-[#ECEEF2] sm:pr-3">
        <MapPin className="h-4 w-4 shrink-0 text-[#B98338]" />
        <input
          type="text"
          value={location}
          onChange={(e) => onLocationChange(e.target.value)}
          placeholder="City, building, or address..."
          className="h-10 w-full bg-transparent text-sm text-[#111318] placeholder:text-[#8B929E] focus:outline-none"
        />
      </div>

      <div className="sm:col-span-3 sm:border-r sm:border-[#ECEEF2] sm:px-2">
        <select
          value={propertyType}
          onChange={(e) => onPropertyTypeChange(e.target.value)}
          aria-label="Property type"
          className="h-10 w-full bg-transparent text-sm font-medium text-[#111318] focus:outline-none"
        >
          <option value="">All Types</option>
          <option value="residential">Residential</option>
          <option value="commercial">Commercial</option>
          <option value="mixed_use">Mixed Use</option>
          <option value="industrial">Industrial</option>
          <option value="land">Land</option>
        </select>
      </div>

      <div className="sm:col-span-3 sm:px-2">
        <select
          value={listingType}
          onChange={(e) => onListingTypeChange(e.target.value)}
          aria-label="Listing type"
          className="h-10 w-full bg-transparent text-sm font-medium text-[#111318] focus:outline-none"
        >
          <option value="">Rent &amp; Sale</option>
          <option value="rent">For Rent</option>
          <option value="sale">For Sale</option>
        </select>
      </div>

      <div className="flex justify-end sm:col-span-1">
        <Button
          type="submit"
          size="icon"
          className="h-10 w-full rounded-xl bg-gradient-to-r from-[#B98338] to-[#D99B66] text-white hover:opacity-95 sm:w-10 sm:rounded-full"
          aria-label="Search properties"
        >
          <Search className="h-4 w-4" />
        </Button>
      </div>
    </form>
  );

  // Reduced-Motion Static Light-Mode Hero
  if (prefersReduced) {
    return (
      <section className="relative flex min-h-[640px] w-full items-center overflow-hidden bg-[#F6F7F9] py-16 text-[#111318]">
        <img
          src={getFrameUrl(0)}
          alt="Dusk architectural residence exterior"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#FAF7F2]/90 via-white/70 to-[#F6F7F9]" />
        <div className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#E6D5B8] bg-white px-4 py-1.5 text-xs font-semibold text-[#111318] shadow-sm">
            <span className="h-2 w-2 rounded-full bg-[#C88A3B]" />
            <span>Multi-Tenant Real Estate Portfolio &amp; Management</span>
          </span>
          <h1 className="max-w-3xl font-display text-4xl font-extrabold tracking-tight text-[#111318] sm:text-6xl">
            Step Inside Architecture That{' '}
            <span className="text-[#B98338]">Moves With You</span>
          </h1>
          <p className="max-w-xl text-base text-[#525866] sm:text-lg">
            Curated residential estates and modern towers backed by automated leases,
            AES-256 encrypted CRM workflows, and AI concierge.
          </p>
          {searchBar}
          <div className="flex flex-wrap gap-3">
            <Link to="/properties">
              <Button size="lg">
                <span>Browse {totalPublished > 0 ? `${totalPublished} ` : ''}Properties</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Button size="lg" variant="outline" onClick={scrollToListings} className="bg-white">
              Skip to Listings
            </Button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div ref={containerRef} className="relative h-[450vh] w-full bg-[#F6F7F9] text-[#111318]">
      <div className="sticky top-0 h-screen w-full overflow-hidden bg-[#F6F7F9]">
        {/* Immediate fallback image underneath until first WebP frame draws */}
        <img
          src={getFrameUrl(0)}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover"
        />

        {/* High-FPS Canvas Scrubber */}
        <canvas
          ref={canvasRef}
          aria-label="Scroll-driven architectural walkthrough from dusk villa exterior into living room, kitchen, and terrace"
          className="relative z-0 block h-full w-full"
        />

        {/* Warm Light Alabaster Scrim & Vignette (keeps photography bright while white/gold UI pops) */}
        <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-[#FAF7F2]/65 via-white/10 to-[#F6F7F9]/75" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-32 bg-gradient-to-t from-[#F6F7F9] to-transparent" />

        {/* Top HUD Bar: White Pill Cards with Gold Accents & Dark Text */}
        <div className="pointer-events-none absolute inset-x-0 top-4 z-30 mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[#E6D5B8] bg-white/95 px-3.5 py-1.5 text-[11px] font-semibold text-[#111318] shadow-sm backdrop-blur-xl">
            <Compass className="h-3.5 w-3.5 text-[#B98338]" />
            <span>Interactive Property Tour</span>
            <span className="hidden text-[#D6DCE5] sm:inline">|</span>
            <span className="hidden font-mono text-[10px] font-bold text-[#9A6B26] sm:inline">
              {Math.round((loadedCount / TOTAL_FRAMES) * 100)}% ready
            </span>
          </div>

          <button
            type="button"
            onClick={scrollToListings}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#E6D5B8] bg-white/95 px-4 py-1.5 text-xs font-semibold text-[#111318] shadow-sm backdrop-blur-xl transition hover:border-[#C88A3B] hover:bg-[#FBF5EA]"
          >
            <span>Skip to Listings</span>
            <ArrowDown className="h-3.5 w-3.5 text-[#B98338]" />
          </button>
        </div>

        {/* 0% – 15%: Exterior Hero Foreground (White Card with Gold Accents & Dark Text) */}
        <motion.div
          style={{ opacity: heroOpacity, y: heroY }}
          className={`absolute inset-0 z-20 flex flex-col justify-center px-4 pt-10 sm:px-6 ${
            heroActive ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div className="mx-auto w-full max-w-5xl space-y-5 rounded-[28px] border border-[#E6D5B8] bg-white/90 p-6 shadow-[0_30px_80px_rgba(17,19,24,0.14)] backdrop-blur-xl sm:p-10">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#E4CEAA] bg-[#FBF5EA] px-4 py-1.5 text-xs font-semibold text-[#8A5D1F]">
              <span className="h-2 w-2 rounded-full bg-[#C88A3B]" />
              <span>Multi-Tenant Real Estate Portfolio &amp; Management</span>
            </span>

            <h1 className="max-w-3xl font-display text-4xl font-extrabold tracking-tight text-[#111318] sm:text-5xl lg:text-6xl lg:leading-[1.06]">
              Find What{' '}
              <span className="bg-gradient-to-r from-[#9A6B26] via-[#C88A3B] to-[#D99B66] bg-clip-text text-transparent">
                Moves You
              </span>
            </h1>

            <p className="max-w-2xl text-sm text-[#525866] sm:text-base">
              Scroll to walk through curated residences and commercial developments — backed by live
              unit availability, automated leases, encrypted CRM, and AI concierge.
            </p>

            {searchBar}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/properties">
                <Button size="lg">
                  <span>See {totalPublished > 0 ? `${totalPublished} ` : ''}Properties</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#platform-showcase">
                <Button
                  size="lg"
                  variant="outline"
                  className="border-[#E6D5B8] bg-white text-[#111318] hover:border-[#C88A3B] hover:bg-[#FBF5EA]"
                >
                  Explore Platform &amp; Portfolio
                </Button>
              </a>
            </div>
          </div>

          {/* Scroll to Explore Cue */}
          <div className="pointer-events-none absolute inset-x-0 bottom-8 flex flex-col items-center gap-1.5 text-xs text-[#111318]">
            <span className="rounded-full border border-[#E6D5B8] bg-white/95 px-4 py-1.5 font-semibold tracking-wide shadow-sm backdrop-blur-md">
              Scroll to Explore Interior
            </span>
            <ChevronDown className="h-4 w-4 animate-bounce text-[#B98338]" />
          </div>
        </motion.div>

        {/* 20% – 40%: Callout 01 — White Card with Gold Accents & Dark Text */}
        <motion.div
          style={{ opacity: livingOpacity, y: livingY }}
          className={`pointer-events-none absolute z-20 max-w-sm ${ROOM_CALLOUTS[0]!.positionClass}`}
        >
          <div className="rounded-2xl border border-[#E6D5B8] border-l-4 border-l-[#C88A3B] bg-white/95 p-5 text-[#111318] shadow-[0_20px_50px_rgba(17,19,24,0.16)] backdrop-blur-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4CEAA] bg-[#FBF5EA] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#9A6B26]">
              <Sparkles className="h-3 w-3 text-[#C88A3B]" />
              {ROOM_CALLOUTS[0]!.badge}
            </span>
            <h2 className="mt-2.5 font-display text-lg font-bold text-[#111318]">
              {ROOM_CALLOUTS[0]!.title}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#525866]">
              {ROOM_CALLOUTS[0]!.subtitle}
            </p>
          </div>
        </motion.div>

        {/* 45% – 68%: Callout 02 — White Card with Gold Accents & Dark Text */}
        <motion.div
          style={{ opacity: kitchenOpacity, y: kitchenY }}
          className={`pointer-events-none absolute z-20 max-w-sm ${ROOM_CALLOUTS[1]!.positionClass}`}
        >
          <div className="rounded-2xl border border-[#E6D5B8] border-l-4 border-l-[#C88A3B] bg-white/95 p-5 text-[#111318] shadow-[0_20px_50px_rgba(17,19,24,0.16)] backdrop-blur-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4CEAA] bg-[#FBF5EA] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#9A6B26]">
              <Sparkles className="h-3 w-3 text-[#C88A3B]" />
              {ROOM_CALLOUTS[1]!.badge}
            </span>
            <h2 className="mt-2.5 font-display text-lg font-bold text-[#111318]">
              {ROOM_CALLOUTS[1]!.title}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#525866]">
              {ROOM_CALLOUTS[1]!.subtitle}
            </p>
          </div>
        </motion.div>

        {/* 72% – 95%: Callout 03 — White Card with Gold Accents & Dark Text */}
        <motion.div
          style={{ opacity: suiteOpacity, y: suiteY }}
          className={`pointer-events-none absolute z-20 max-w-sm ${ROOM_CALLOUTS[2]!.positionClass}`}
        >
          <div className="rounded-2xl border border-[#E6D5B8] border-l-4 border-l-[#C88A3B] bg-white/95 p-5 text-[#111318] shadow-[0_20px_50px_rgba(17,19,24,0.16)] backdrop-blur-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4CEAA] bg-[#FBF5EA] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#9A6B26]">
              <Sparkles className="h-3 w-3 text-[#C88A3B]" />
              {ROOM_CALLOUTS[2]!.badge}
            </span>
            <h2 className="mt-2.5 font-display text-lg font-bold text-[#111318]">
              {ROOM_CALLOUTS[2]!.title}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#525866]">
              {ROOM_CALLOUTS[2]!.subtitle}
            </p>
          </div>
        </motion.div>

        {/* 95% – 100%: Seamless Warm Alabaster Exit Vignette */}
        <motion.div
          style={{ opacity: exitScrimOpacity }}
          className="pointer-events-none absolute inset-0 z-20 bg-[#F6F7F9]"
        />

        {/* Thin Glowing Gold Scroll Progress Bar along Bottom Edge */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[3px] bg-white/60">
          <motion.div
            style={{ scaleX: smoothProgress, transformOrigin: '0% 50%' }}
            className="h-full w-full bg-gradient-to-r from-[#B98338] via-[#D99B66] to-[#E6C07B] shadow-[0_0_12px_rgba(200,138,59,0.55)]"
          />
        </div>
      </div>
    </div>
  );
}
