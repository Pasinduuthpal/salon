# Plan: Per-Salon Theme Redesign (Black/White) + studiozee.lk Visual Refresh

## Goal
Redesign the per-salon public booking page to match studiozee.lk's luxury aesthetic, and add a black/white (dark/light) theme option stored per tenant, controllable only by the super admin from the admin panel.

## Decisions (resolved)
- Theme semantics: Black = dark mode (current look), White = light mode
- Theme scope: Public booking page (`/book/:slug`) + salon owner `AdminDashboardPage`; super-admin portal stays dark (platform tool)
- Default: Existing tenants (Salon Tharunya, Royal Crown) default to dark; only super admin can change theme
- Theme storage: `themeMode: 'dark' | 'light'` on `Tenant`, applied via `data-theme` attribute on salon page root
- Who can change: Super admin only, via `SuperAdminPortal` (tenant edit); tenants cannot change their own theme

## Data layer
1. `src/types/index.ts` — Add `themeMode: 'dark' | 'light'` (default `'dark'`) to `Tenant`. Optionally add `socialLinks?: { instagram?: string; facebook?: string; youtube?: string; tiktok?: string }` for the social hub footer.
2. `src/services/mockData.ts` — Add `themeMode: 'dark'` to both `INITIAL_TENANTS` entries.
3. `src/services/bookingService.ts` — Ensure `saveTenant`/`getTenantBySlug` preserve `themeMode`; add a migration default so tenants missing `themeMode` are treated as `'dark'`.

## Theme infrastructure
4. `src/index.css` — Define CSS custom properties for theme-dependent colors (`--theme-bg`, `--theme-text`, `--theme-card`, `--theme-border`, `--theme-muted`, `--theme-accent`) in `:root` (dark) and `[data-theme="light"]` (light). Update `.glass-panel`, scrollbar, and gradient utilities to reference these vars where theme-dependent.
5. `tailwind.config.js` — No structural change; rely on CSS var overrides plus conditional classNames in components.

## Public page redesign — CustomerBookingPage (studiozee.lk inspired)
6. Hero section — studiozee.lk style: logo → salon name + location → tagline; counter stats row ("Services Completed", "Happy Customers", "Social Followers"); cleaner serif/sans typography.
7. Service section — cleaner filter pills, service cards with hover states matching studiozee.lk.
8. Team/stylist section — studiozee.lk style team cards (photo, name, title, bio, rating badge).
9. Social hub footer — Instagram/Facebook/YouTube/TikTok links from `tenant.socialLinks`; Privacy Policy / Terms links; scroll-to-top.
10. Hours/location strip — keep existing, restyle to match studiozee.lk.
11. Apply `data-theme={currentTenant.themeMode}` on the page root container.

## Admin page theming — AdminDashboardPage
12. Apply `data-theme={tenant.themeMode}` on the AdminDashboardPage root so the owner admin respects the salon theme.
13. Update hardcoded dark classes (`bg-salon-950`, `text-slate-100`, borders) to conditionally use light variants when `themeMode === 'light'`.

## SuperAdminPortal theme control
14. `NewTenantModal` — Add themeMode picker (Black/Dark / White/Light) during onboarding, default dark.
15. Tenant edit flow — Add themeMode selector so super admin can change an existing salon's theme; display current theme badge on tenant cards.

## Validation
- `npm run build` passes
- `npx tsc --noEmit` typecheck passes
- Existing vitest suite (23/23) still passes
- Manual: switch a tenant's theme in SuperAdminPortal, navigate to `/book/:slug` and `/admin`, verify light/dark applied correctly; verify super-admin portal stays dark regardless

## Out of scope
- Tenant self-service theme change (super admin only)
- System preference detection / OS dark mode sync
- PayHere/deposit flow changes
- Authentication or role changes
