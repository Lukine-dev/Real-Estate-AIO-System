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
  MapPin,
  Search,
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
      'Floor-to-ceiling glazing, recessed perimeter illumination, and effortless indoor-outdoor flow managed in real time.',
    badge: 'Main Lounge · 20% – 40%',
    positionClass: 'left-6 bottom-24 sm:left-10 sm:bottom-28',
  },
  {
    code: '02',
    title: '02 — Open Travertine Kitchen',
    subtitle:
      'Monolithic stone island, bespoke timber joinery, and automated lease & utility readiness verified at move-in.',
    badge: 'Culinary Core · 45% – 68%',
    positionClass: 'right-6 bottom-24 sm:right-10 sm:bottom-28',
  },
  {
    code: '03',
    title: '03 — Private Dusk Terrace',
    subtitle:
      'Cantilevered glass balustrade overlooking landscaped courtyards with 24/7 resident portal & AI concierge support.',
    badge: 'Upper Suite · 72% – 95%',
    positionClass: 'left-6 bottom-24 sm:left-10 sm:bottom-28',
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
      className="mx-auto grid w-full max-w-2xl items-center gap-2 rounded-2xl border border-[#C6A255]/45 bg-white/95 p-1.5 text-[#0A0A0A] backdrop-blur-xl sm:grid-cols-12 sm:rounded-full sm:pl-5"
    >
      <div className="flex items-center gap-2.5 sm:col-span-5 sm:border-r sm:border-[#0A0A0A]/10 sm:pr-3">
        <MapPin className="h-4 w-4 shrink-0 text-[#B8933F]" />
        <input
          type="text"
          value={location}
          onChange={(e) => onLocationChange(e.target.value)}
          placeholder="City, residence, or address..."
          className="h-10 w-full bg-transparent text-sm text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none"
        />
      </div>

      <div className="sm:col-span-3 sm:border-r sm:border-[#0A0A0A]/10 sm:px-2">
        <select
          value={propertyType}
          onChange={(e) => onPropertyTypeChange(e.target.value)}
          aria-label="Property type"
          className="h-10 w-full bg-transparent text-xs font-medium uppercase tracking-wider text-[#0A0A0A] focus:outline-none"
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
          className="h-10 w-full bg-transparent text-xs font-medium uppercase tracking-wider text-[#0A0A0A] focus:outline-none"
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
          className="h-10 w-full rounded-xl bg-[#0A0A0A] text-white transition-colors hover:bg-[#C6A255] hover:text-[#0A0A0A] sm:w-10 sm:rounded-full"
          aria-label="Search properties"
        >
          <Search className="h-4 w-4" />
        </Button>
      </div>
    </form>
  );

  // Reduced-Motion Static Hero (White, Black & Gold)
  if (prefersReduced) {
    return (
      <section className="relative flex min-h-[700px] w-full items-center overflow-hidden bg-[#0A0A0A] pt-24 pb-28 text-white">
        <img
          src={getFrameUrl(0)}
          alt="Dusk architectural residence exterior"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0A0A0A]/75 via-[#0A0A0A]/35 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-b from-transparent via-white/70 to-[#FFFFFF]" />

        <div className="relative z-10 mx-auto max-w-4xl space-y-6 px-6 text-center sm:px-10">
          <p className="text-xs font-medium uppercase tracking-[0.26em] text-[#C6A255]">
            Architectural Portfolio &amp; Management
          </p>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-white sm:text-6xl">
            Exceptional Living Starts Here
          </h1>
          <p className="mx-auto max-w-xl text-sm leading-relaxed text-neutral-200 sm:text-base">
            Experience timeless architecture, curated residential towers, encrypted client
            operations, and 24/7 AI concierge assistance.
          </p>
          {searchBar}
          <div className="flex flex-wrap justify-center gap-4 pt-2">
            <Link to="/properties">
              <Button
                size="lg"
                className="bg-[#0A0A0A] text-white border border-[#C6A255]/50 hover:bg-[#C6A255] hover:text-[#0A0A0A]"
              >
                <span>See {totalPublished > 0 ? `${totalPublished} ` : ''}Properties</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Button
              size="lg"
              variant="outline"
              onClick={scrollToListings}
              className="border-white/50 bg-white/90 text-[#0A0A0A] hover:border-[#C6A255] hover:bg-white"
            >
              Skip to Listings
            </Button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div ref={containerRef} className="relative h-[450vh] w-full bg-[#FFFFFF] text-[#0A0A0A]">
      <div className="sticky top-0 h-screen w-full overflow-hidden bg-[#0A0A0A]">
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

        {/* Subtle Dark Sky Gradient for Crisp White Headline + Soft Bottom White Exit Fade */}
        <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-[#0A0A0A]/70 via-[#0A0A0A]/15 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-44 bg-gradient-to-b from-transparent via-white/70 to-[#FFFFFF]" />

        {/* Sub-Header Controls: Positioned cleanly below Minimal Top Nav */}
        <div className="pointer-events-none absolute inset-x-0 top-20 z-30 mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 sm:px-10">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-white/25 bg-[#0A0A0A]/65 px-3.5 py-1.5 text-[11px] font-medium tracking-wider text-white backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C6A255]" />
            <span className="uppercase tracking-[0.16em]">Walkthrough</span>
            <span className="hidden text-white/30 sm:inline">|</span>
            <span className="hidden font-mono text-[10px] text-[#C6A255] sm:inline">
              {Math.round((loadedCount / TOTAL_FRAMES) * 100)}%
            </span>
          </div>

          <button
            type="button"
            onClick={scrollToListings}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#C6A255]/60 bg-[#0A0A0A]/70 px-4 py-1.5 text-xs font-medium tracking-wide text-white backdrop-blur-md transition-colors hover:border-[#C6A255] hover:bg-white hover:text-[#0A0A0A]"
          >
            <span>Skip to Listings</span>
            <ArrowDown className="h-3.5 w-3.5 text-[#C6A255]" />
          </button>
        </div>

        {/* 0% – 15%: Airy Centered Editorial Hero Foreground */}
        <motion.div
          style={{ opacity: heroOpacity, y: heroY }}
          className={`absolute inset-0 z-20 flex flex-col items-center justify-start px-6 pt-32 text-center sm:px-10 sm:pt-36 ${
            heroActive ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div className="mx-auto w-full max-w-3xl space-y-5">
            <p className="text-xs font-medium uppercase tracking-[0.28em] text-[#C6A255]">
              Multi-Tenant Real Estate Portfolio
            </p>

            <h1 className="font-display text-4xl font-semibold tracking-tight text-white drop-shadow-[0_2px_20px_rgba(0,0,0,0.35)] sm:text-6xl lg:leading-[1.08]">
              Exceptional Living
              <span className="block font-normal text-white/95">Starts Here</span>
            </h1>

            <p className="mx-auto max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
              Scroll to walk inside timeless architecture—backed by live unit availability,
              automated leases, and private concierge support.
            </p>

            <div className="pt-2">{searchBar}</div>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
              <Link to="/properties">
                <Button
                  size="lg"
                  className="border border-[#C6A255]/60 bg-[#0A0A0A] text-white hover:bg-[#C6A255] hover:text-[#0A0A0A]"
                >
                  <span>Browse {totalPublished > 0 ? `${totalPublished} ` : ''}Residences</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a
                href="#editorial-legacy"
                className="inline-flex items-center gap-2 border-b border-[#C6A255]/70 pb-0.5 text-xs font-medium uppercase tracking-[0.2em] text-white transition-colors hover:text-[#C6A255]"
              >
                Explore Platform
              </a>
            </div>
          </div>

          {/* Minimal Scroll Cue */}
          <div className="pointer-events-none absolute inset-x-0 bottom-10 flex flex-col items-center gap-1.5 text-[#0A0A0A]">
            <span className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#0A0A0A]/80">
              Scroll to Explore
            </span>
            <ChevronDown className="h-4 w-4 animate-bounce text-[#B8933F]" />
          </div>
        </motion.div>

        {/* 20% – 40%: Callout 01 — Crisp White & Brushed Gold */}
        <motion.div
          style={{ opacity: livingOpacity, y: livingY }}
          className={`pointer-events-none absolute z-20 max-w-sm ${ROOM_CALLOUTS[0]!.positionClass}`}
        >
          <div className="rounded-xl border border-[#C6A255]/50 border-l-2 border-l-[#C6A255] bg-[#FFFFFF]/95 p-5 text-[#0A0A0A] backdrop-blur-xl">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#B8933F]">
              {ROOM_CALLOUTS[0]!.badge}
            </p>
            <h2 className="mt-2 font-display text-lg font-semibold tracking-tight text-[#0A0A0A]">
              {ROOM_CALLOUTS[0]!.title}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#525252]">
              {ROOM_CALLOUTS[0]!.subtitle}
            </p>
          </div>
        </motion.div>

        {/* 45% – 68%: Callout 02 — Crisp White & Brushed Gold */}
        <motion.div
          style={{ opacity: kitchenOpacity, y: kitchenY }}
          className={`pointer-events-none absolute z-20 max-w-sm ${ROOM_CALLOUTS[1]!.positionClass}`}
        >
          <div className="rounded-xl border border-[#C6A255]/50 border-l-2 border-l-[#C6A255] bg-[#FFFFFF]/95 p-5 text-[#0A0A0A] backdrop-blur-xl">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#B8933F]">
              {ROOM_CALLOUTS[1]!.badge}
            </p>
            <h2 className="mt-2 font-display text-lg font-semibold tracking-tight text-[#0A0A0A]">
              {ROOM_CALLOUTS[1]!.title}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#525252]">
              {ROOM_CALLOUTS[1]!.subtitle}
            </p>
          </div>
        </motion.div>

        {/* 72% – 95%: Callout 03 — Crisp White & Brushed Gold */}
        <motion.div
          style={{ opacity: suiteOpacity, y: suiteY }}
          className={`pointer-events-none absolute z-20 max-w-sm ${ROOM_CALLOUTS[2]!.positionClass}`}
        >
          <div className="rounded-xl border border-[#C6A255]/50 border-l-2 border-l-[#C6A255] bg-[#FFFFFF]/95 p-5 text-[#0A0A0A] backdrop-blur-xl">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#B8933F]">
              {ROOM_CALLOUTS[2]!.badge}
            </p>
            <h2 className="mt-2 font-display text-lg font-semibold tracking-tight text-[#0A0A0A]">
              {ROOM_CALLOUTS[2]!.title}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#525252]">
              {ROOM_CALLOUTS[2]!.subtitle}
            </p>
          </div>
        </motion.div>

        {/* 95% – 100%: Seamless Pure White Gradient Exit Blend */}
        <motion.div
          style={{ opacity: exitScrimOpacity }}
          className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-b from-transparent via-white/75 to-[#FFFFFF]"
        />

        {/* Fine Brushed-Gold Scroll Progress Hairline */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[2px] bg-[#0A0A0A]/10">
          <motion.div
            style={{ scaleX: smoothProgress, transformOrigin: '0% 50%' }}
            className="h-full w-full bg-gradient-to-r from-[#B8933F] via-[#C6A255] to-[#DFC07C]"
          />
        </div>
      </div>
    </div>
  );
}