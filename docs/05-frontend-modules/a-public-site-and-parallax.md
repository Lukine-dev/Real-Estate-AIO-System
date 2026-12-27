# Public Site & Scroll Parallax

The public experience runs inside `PublicLayout.tsx` and connects unauthenticated visitors directly to live `published` listings and viewing inquiry intake.

---

## 🗺️ Public Routes

| Route | Component | Purpose |
| :--- | :--- | :--- |
| `/` | `HomePage.tsx` | Full landing experience: scroll-linked hero, architectural showcase, live portfolio grid, and floating chat widget |
| `/properties` | `PropertiesPage.tsx` | Searchable, filterable catalogue of published rentals & sales |
| `/properties/:slug` | `PropertyDetailPage.tsx` | Listing detail view, gallery, specs, available units, and rate-limited inquiry form |
| `/login` | `LoginPage.tsx` | Supabase Auth sign-in redirecting users to `/dashboard` or `/portal` based on `profiles.role` |

---

## 🎞️ Apple-Style Scroll-Linked Hero (`<ScrollParallaxTour />`)

Implemented in `apps/web/src/components/home/ScrollParallaxTour.tsx`:

- **418 WebP Frame Sequence:** Scrubs `apps/web/public/frames/house-tour/frame_0001.webp` through `frame_0418.webp` (`TOTAL_FRAMES = 418`) rendered onto a viewport-sticky `<canvas>` with DPR capped up to `1.5` and `object-cover` aspect-ratio math.
- **Immediate Mount & Progressive Preload:** Draws `frame_0001.webp` immediately on mount, preloads every 4th frame first for fast scrubbing, then fills remaining frames smoothly in the background.
- **Smooth Motion Mapping:** Maps `useScroll` progress (`0 → 1`) through Framer Motion `useSpring` to frame indices while revealing glassmorphic room callouts at three scroll bands (`20%–40% Double-Height Living`, `45%–68% Open Travertine Kitchen`, `72%–95% Private Dusk Terrace`).
- **Accessibility:** Detects `prefers-reduced-motion` via `useReducedMotion()` and switches cleanly to a static hero with immediate search & CTAs.

---

## 🎨 Light-Toned Architectural Showcase (`HomePage.tsx`)

Below the parallax hero, `HomePage.tsx` transitions into a warm, editorial light palette (`#F6F7F9` base with `#111318` ink, white cards, and warm gold accents):

- **Static Architectural Photography:** Replaces heavy runtime 3D canvases with curated architectural imagery (`showcase-towers.jpg`, `showcase-villa.jpg`, etc.) paired with white/gold highlight cards describing the platform's management and concierge capabilities.
- **Live Portfolio Grid + Quick-View Drawer:** Queries `GET /api/properties/public?limit=6` via TanStack Query (`portfolioKeys.propertiesList({ view: 'landing-featured' })`) and opens an interactive preview `<Drawer>` before navigating to `/properties/:slug`.

---

[⬅️ Section Index](./index.md) | [Next ➡️ Team Dashboard & Property Drawer](./b-team-dashboard-and-property-drawer.md)
