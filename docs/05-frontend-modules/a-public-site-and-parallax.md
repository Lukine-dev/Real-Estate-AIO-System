# Public Showcase & Listings

<p class="aio-lead">
First impressions count in real estate. The public website greets prospective buyers and renters with an interactive architectural tour as they scroll, followed by bright showcase cards and a live listing catalogue.
</p>

---

## What Visitors Experience

1. **Interactive Scroll Walkthrough (`/`):**
   - As visitors scroll down the welcome screen, the camera glides smoothly through a dusk residence using 418 pre-rendered architectural frames—without requiring heavy 3D plugins or slowing down mobile phones.
   - Glass-style room highlights appear gently along the way (*01 — Double-Height Living*, *02 — Open Travertine Kitchen*, *03 — Private Dusk Terrace*), along with a quick **Skip to Listings** option and full accessibility support if a visitor prefers reduced motion.
2. **Architectural Value Showcase:**
   - Below the hero, curated photography paired with bright white-and-gold editorial cards explains how your agency streamlines leasing, tenant care, and concierge support.
3. **Live Property Search & Quick-View (`/properties`, `/properties/:slug`):**
   - Pulls only `Published` listings from your portfolio—draft and archived buildings remain private.
   - Visitors filter by keyword, rental vs. sale, or property type, preview listings in a slide-over quick-view drawer, inspect unit availability, and submit a **Viewing Request** directly to your team.

---

<details markdown="1">
<summary><strong>For Developers: Public Routes, Components & Assets (apps/web)</strong></summary>

| Item | Location / Detail |
| :--- | :--- |
| **Routes** | `/` (`HomePage.tsx`), `/properties` (`PropertiesPage.tsx`), `/properties/:slug` (`PropertyDetailPage.tsx`), `/login` (`LoginPage.tsx`) |
| **Layout Shell** | `apps/web/src/layouts/PublicLayout.tsx` |
| **Scroll Parallax Hero** | `apps/web/src/components/home/ScrollParallaxTour.tsx` (`TOTAL_FRAMES = 418`, WebP sequence in `apps/web/public/frames/house-tour/frame_0001.webp` .. `frame_0418.webp`, progressive preload + `useScroll`/`useSpring`, DPR capped at `1.5`, respects `useReducedMotion()`) |
| **Live Featured Query** | `GET /api/properties/public?limit=6` via TanStack Query (`portfolioKeys.propertiesList({ view: 'landing-featured' })`) |

</details>

---

[← Feature Modules](./index.md) · [Next: Team Dashboard & Property Drawer →](b-team-dashboard-and-property-drawer.md)
