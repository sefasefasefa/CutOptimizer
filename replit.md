# Cut List Optimizer

A material cut list optimizer that helps calculate the most efficient way to cut pieces from stock sheets. Enter your required piece dimensions and stock sizes, and the app computes optimal layouts to minimize waste using advanced bin-packing algorithms.

## Run & Operate

- `PORT=5173 BASE_PATH=/ pnpm --filter @workspace/cutlist-optimizer run dev` — run the dev server (port 5173)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages

## Stack

- pnpm workspaces, Node.js 20, TypeScript 5.9
- Frontend: React 19 + Vite 7
- UI: Tailwind CSS v4, shadcn/ui (Radix primitives), lucide-react
- Routing: wouter
- State: React useState (client-only, no backend)
- Optimizer: custom bin-packing algorithm in `src/lib/optimizer.ts`

## Where things live

- `artifacts/cutlist-optimizer/src/pages/Home.tsx` — main UI
- `artifacts/cutlist-optimizer/src/lib/optimizer.ts` — core bin-packing logic
- `artifacts/cutlist-optimizer/src/components/ui/` — shadcn/ui component library

## Architecture decisions

- Purely client-side: no backend, no database. All optimization runs in the browser.
- Piece layout is visualized as SVG on a dark "blueprint" canvas.
- Print support via CSS `@media print` (hide-on-print class).

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- `PORT` and `BASE_PATH` env vars are required by vite.config.ts — the dev command must set both.
- Do not edit `artifacts/cutlist-optimizer/.replit-artifact/artifact.toml` directly; use artifact tools.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
