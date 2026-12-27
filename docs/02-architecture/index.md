# 02 — Architecture & Monorepo

Real Estate AIO is structured as an **npm workspaces** TypeScript monorepo (`packages/*` and `apps/*`) designed for strict type sharing, clear backend layering, and clean separation between public and authenticated secrets.

---

## 📚 Contents in This Section

| Document | Description |
| :--- | :--- |
| [Monorepo Structure](./a-monorepo-structure.md) | Workspaces (`@real-estate/shared`, `@real-estate/api`, `@real-estate/web`), build order, and tooling |
| [System Architecture](./b-system-architecture.md) | Four-tier system diagram, Express layered architecture, and secret boundary design |
| [Core Data Flows](./c-data-flows.md) | Sequence diagrams for Lease ↔ Unit ↔ Client correlation, AES-256-GCM encryption, and AI Chat |

---

[⬅️ Roles & Personas](../01-overview/b-roles-and-personas.md) | [Next ➡️ Monorepo Structure](./a-monorepo-structure.md)
