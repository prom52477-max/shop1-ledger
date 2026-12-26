# DESIGN.md — ร้านค้า 1 (Commercial Retail Ledger)

## 1. Visual Direction
Inspired by modern fintech and retail operations workspaces (**Stripe Dashboard, Mercury, Linear, FlowAccount**). Quiet chrome, razor-sharp alignment, high information clarity, and semantic color reserved strictly for financial status and actionable state.

- **Desktop Shell**: Fixed left sidebar (`240px`), sticky single-line top bar (`60px`) with live Thai date, `⌘K` Command Palette, and primary `+ บันทึกรายการ` button, plus fluid workspace canvas (`max-w-[1160px]`).
- **Mobile Shell (`< 768px`)**: Compact sticky top bar + clean fixed bottom tab bar (`56px`, `>= 44px` tap targets).

## 2. Color Tokens
| Token | Hex | Role |
|---|---|---|
| Canvas | `#F8FAFC` | Application workspace background |
| Surface | `#FFFFFF` | Cards, sidebar, header, data tables |
| Subtle Surface | `#F1F5F9` | Segmented control tracks, hover states, table headers |
| Border | `#E2E8F0` | Crisp 1px structural borders |
| Border Strong | `#CBD5E1` | Secondary button and input borders |
| Ink Primary | `#0F172A` | Primary headings, numbers, primary CTA background |
| Ink Secondary | `#475569` | Body labels, table text |
| Ink Muted | `#64748B` | Captions, timestamps, placeholders (`>= 4.6:1` on white) |
| Focus Accent | `#2563EB` | Active focus rings, selected links, trend highlights |
| Emerald | `#059669` / `#ECFDF5` | Income, settled payments, items placed on shelf |
| Rose | `#DC2626` / `#FEF2F2` | Expenses, urgent unstocked items, delete actions |
| Amber | `#D97706` / `#FFFBEB` | Unpaid credit tabs, pending backstock, note callouts |

## 3. Typography
- Self-hosted via `@fontsource/inter` and `@fontsource/ibm-plex-sans-thai` (weights 400–700).
- Stack: `'Inter', 'IBM Plex Sans Thai', -apple-system, BlinkMacSystemFont, sans-serif`.
- All currency figures, counts, and table numbers use `font-variant-numeric: tabular-nums`.
- Strict sentence case; zero eyebrow kickers above headings.

## 4. Motion Choreography
- Wrapped in `<MotionConfig reducedMotion="user">`.
- Interactive transitions stay crisp (`140ms–220ms`, `cubic-bezier(0.22, 1, 0.36, 1)`).
- **Data Motion Graphics**:
  - `CashflowMotionChart`: 7-day / 30-day dual-series bar + smooth net-cashflow area line with interactive vertical crosshair tooltip.
  - `ShelfZoneMatrix`: Animated horizontal readiness tracks per shop zone (`ตู้แช่เย็น`, `ชั้นวางขนม`, `หน้าเคาน์เตอร์`, etc.).
- Shared `layoutId` active navigation indicator in sidebar and segmented toggles.
