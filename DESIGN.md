# Tillfold design direction: Fold 2

Tillfold is a personal-finance dashboard for daily spending decisions. Fold 2 is the live design language. It replaced the earlier Ink & Silver direction (glass inset, 20 px panels, no entrance motion). The legacy tokens in `globals.css` still exist as a compatibility layer, but Fold 2 values win inside `.tillfold-fold`.

Dashboard code lives in `frontend/src/app/dashboard/`: `useFinanceDashboard.ts` holds state, data loading and handlers; `FinanceDashboard.tsx` is the shell; each page (`OverviewView`, `TransactionsView`, `BudgetView`, `PlanView`, `ReportsView`, `SettingsView`) and the chrome (`DashboardSidebar`, `DashboardMobileChrome`, `DashboardTopbar`, `DashboardModals`) read what they need from the hook result.

Source of truth: `frontend/src/app/fold2.css` for tokens and Fold components, `frontend/src/app/globals.css` for legacy tokens, type roles and motion tokens. If this document and the CSS disagree, fix the CSS or this document in the same change.

## Principles

- Neutral surfaces; semantic color only for money direction and status.
- Pill-shaped actions, large soft containers, flat panels. Elevation belongs to overlays and the stacked wallet.
- Missing data must never look like a real zero balance or a safe spending recommendation. Guest, loading, failure and unset-budget states stay explicit.
- Motion confirms a change or orients the reader. It never moves financial figures while they are being read.

## Color

All Fold colors are `--fold-*` tokens defined on `:root` (dark) and `.light`. Components use the tokens, or the legacy aliases that Fold 2 remaps (`--luma-*`, `--obsidian-*`, `--slate-*`). Do not hardcode hex values in components.

| Role | Dark | Light |
| --- | --- | --- |
| Canvas `--fold-canvas` | #171a1f | #e4e7eb |
| Surface `--fold-surface` (panels, dialogs) | #23272e | #ffffff |
| Panel `--fold-panel` (insets, rows on hover, chips) | #2d323a | #f2f4f6 |
| Edge `--fold-edge` (dividers) | #3b424d | #d6dbe1 |
| Selected `--fold-selected` | #3b414a | #eceff2 |
| Text `--fold-overview-text` | #f3f5f7 | #111419 |
| Secondary / muted text | #d5dae1 / #aab2bd | #48505b / #5a626d |
| Positive (income) | #b9dfc9 | #147a46 |
| Negative (expense) | #ff9e96 | #b3352e |
| Primary action `--fold-primary` / text | #eef1f4 / #15181d | #15181d / #ffffff |
| Secondary control fill / hover | #2d323a / #3b414a | #e4e7eb / #dce0e5 |
| Field fill / edge | #2c323a / #858d99 | #f0f2f5 / #818c9a |
| Focus ring `--fold-focus` | #a8c0ff | #2d5ad6 |

The hero panel has a folded top-right corner (`--fold-corner`). In light mode it is an ink card (`--fold-ink` #15181d, text `--fold-on-ink`). In dark mode it is a white sheet (#f3f5f7) with ink text, a darker action button, and the light-theme mint and coral for contrast. The dark-mode values are scoped to `html:not(.light) .fold-hero` in `fold2.css`.

Account colors appear only as a small identifying dot. User-selected category colors keep their meaning. Both themes share the same semantic roles.

## Shape

| Element | Radius |
| --- | --- |
| Hero panel | 30 px (26 px on phones) |
| Panels, cards, data states | 28 px |
| Dialogs and bottom sheets | 32 px (sheets round the top corners only) |
| Menus, popups, calendar | 20 px |
| Toasts | 24 px |
| Inset readouts and legends | 14–20 px |
| Fields, selects, date and currency wrappers | 14 px |
| Buttons, chips, segments, icon buttons, badges, topbar | 999 px |
| Segmented and tab group frames | 22 px (inner tabs are pills) |
| Transaction rows | 18 px |
| Avatars, progress tracks | circular |

Borders are mostly absent: panels sit on the canvas with no border and no shadow. Form fields are the exception and always carry a visible `--fold-field-edge` border drawn on the outermost wrapper.

Shadows: `--fold-overlay-shadow` for menus, dialogs and toasts; `--fold-sheet-shadow` for the stacked wallet sheets. Nothing else casts a shadow.

## Typography

- Interface font: Plus Jakarta Sans (`--font-plus-jakarta`) through `--ai7-font-ui`. Geist stays as the fallback and as the `body` font outside `.tillfold-fold`. Geist Mono is used only for code-like values such as tokens and webhook strings.
- Money and metrics use tabular numerals. Never use a monospace face for amounts.
- Headings use weight 750 with negative tracking (`-.015em` to `-.05em`, tighter as the size grows).

| Role | Size | Weight |
| --- | --- | --- |
| Primary balance | `clamp(27px, 10.2cqi, 60px)` (26–42 px on phones) | 750 |
| Summary metric | 28 px (24 px on phones) | 750 |
| Page title | 30 px (24 px on phones) | 750 |
| Section title | 16–18 px | 750 |
| Card title | 16 px | 750 |
| Body and controls | 13–14 px | 400–700 |
| Metadata | 12 px | 400–650 |
| Inputs | 16 px (prevents iOS zoom) | 400 |

Nothing renders below 12 px. Metric lines use line-height 1.1–1.2, supporting text 1.4–1.5. Long amounts wrap (`overflow-wrap: anywhere`) instead of hiding digits.

Use sentence case for headings, labels, buttons and badges ("Total pemasukan", "Catat transaksi"). Preserve acronyms, product names and user-entered values. Capitalization is presentation only.

## Spacing

8 / 12 / 16 / 24 / 32 px scale. Related controls 8 px apart, cards and fields 16 px, page sections 24 px (16 px on phones), panel padding 20–28 px. The wallet stack overlaps pockets by 20 px on purpose.

## Controls

- Every button outside the overview hero is `<Button>` from `components/ui/controls.tsx` (`.ui-btn`); a link styled as a button uses `ui-btn ui-btn--<variant>`. Variants: `primary`, `secondary`, `ghost`, `danger` (solid coral, only for the confirm of a destructive action) and `danger-quiet` (row and card delete controls). `size="icon"` is the round icon-only button and needs an `aria-label`. The overview keeps its own `.fold-action`, `.fold-icon-button` and `.fold-link`.
- Primary action: `--fold-primary` fill, pill, 42 px tall on desktop. Secondary actions use `--fold-control`. Inside the light-mode ink hero, secondary actions use a white 14 % tint.
- Icon buttons and links are 36 px on desktop and 44 px below 768 px. Form controls, dialog buttons and navigation are 44 px at every width. Primary pressed state darkens the fill; buttons never gain a border on press.
- Chips: selected state is the inverted primary fill with `aria-pressed`. Neutral selected tabs use a silver fill and bold text in light mode and a surface-colored pill in dark mode. Income and expense segments use semantic tints.
- Selected rows in menus use a silver fill with weight 700. The light-mode date picker uses the same silver fill for the selected day. In the transaction calendar, the selected day has a bottom inset line in `--fold-focus`.
- Focus: keyboard focus fills the control with `--fold-field-active` (a blue-grey surface) and keeps text at full contrast; there is no outline, except in forced-colors mode, which draws a 2 px `Highlight` outline. Dialogs move focus to their close button on open, so that button shows the focus fill when a dialog opens on its own (for example the guest sign-in). This is intended, not a stray accent.
- Status and category badges use the badge radius (pill) and weight 650. Hand-built icon and color pickers use the same silver selected fill as neutral tabs; selection never adds a persistent outline.
- Checkboxes: field fill unchecked, primary fill checked.
- Destructive row and card controls (delete icons, "Hapus") rest in `--luma-smoke` and turn coral only on hover or focus. Coral at rest is reserved for confirm buttons inside a delete dialog.
- Quick-amount chips under a currency field come in sets of four so they sit on one row.
- Date fields show the placeholder "tttt-bb-hh"; long dates read "Selasa, 1 Desember 2026" (no leading zero).
- Percentages use the Indonesian format through `formatPercent` in `lib/format.ts`: comma decimal, at most one digit ("22,5%", "30%").
- Labels, badges and field captions are sentence case. No `uppercase` or wide letter-spacing on interface text.
- Sign-in and sign-up: the Google button is rendered by Google Identity Services as a pill (`filled_black`, `locale: "id"`), sized to the form width at render time within GIS's 200–400 px range so it never clips in a bottom sheet. Every auth field has a leading glyph: `User` for name, `AtSign` for username, `Mail` for email, `KeyRound` for passwords. Fields pair in two columns from 768 px; email spans both. The dialog subtitle follows the active tab. Sign-up ends with one line linking `/syarat` and `/privasi`.

## Layout

- The app fills the viewport. The sidebar is a separate rounded panel inset 16 px from the screen edge, 244 px wide, collapsible to an icon rail with a 44 px toggle. The browser remembers the choice.
- The sidebar ends with an account card: avatar, name and one secondary line. Signed in, the avatar is the name's initial and the line is `@username`. As a guest, the avatar is the `User` glyph, the name reads "Masuk" and the line reads "Mode tamu". No status badge or dot; the second line already says the state. The mobile topbar avatar follows the same rule.
- The topbar is a pill containing the period selector, the theme toggle and other global actions. At 1130 px and wider the page title moves into the topbar and the in-page title becomes screen-reader-only.
- Below 768 px: bottom navigation, a drawer for secondary pages, bottom sheets by default for dialogs with safe-area padding. Signed-in pages show a 48 px add-transaction button 80 px above the bottom edge (plus safe area); page content keeps 144 px of bottom padding (plus safe area) so the last row clears it.
- Overview grid is 1.62 fr main column plus 1 fr side column, stacking below 1024 px. Summary grids use one column on phones, two at medium widths, four from 1440 px.
- The period selector is a single popup with Siklus, Minggu, Bulan and Kustom tabs, a list of recent periods, and a history link. It keeps legible contrast on ink while expanded.

## Icons

- UI glyphs come from `frontend/src/components/icons.tsx`: a local SVG line set with a 24-unit grid, 1.7-unit strokes, square terminals and slightly rounded joins. Navigation uses 20 px glyphs (1.9-unit strokes for the selected item); action icons use 14–16 px and supporting marks 20–24 px.
- Shapes distinguish functions: a ledger for the overview, receipt for transactions, divided wallet for budget, milestone flag for goals and a simple chart for reports. Settings uses sliders, and the wishlist uses a bookmark instead of sparkle decoration. The `Sparkles` export is that bookmark (used for the "Impian" goal); the name is historical, the drawing is not a sparkle.
- Interface and decorative icons are neutral. Semantic money/error colors remain on financial/status controls, and user-selected category/goal colors remain on dots, badges and progress bars. Dialog, goal, category and pocket marks have no colored icon tile.
- Category marks identify their subject (food, shopping, transport, utilities, health, education, income); unknown names use a tag. Incoming money consistently points down-left, outgoing money up-right, and paired transfers use two opposing arrows.
- Built-in goal keys stay compatible with saved data. Custom user-selected emoji remain user content. The Google sign-in mark and Tillfold logo are brand assets, separate from this UI set.
- Glyphs are hidden from assistive technology by default; meaningful standalone glyphs require `aria-label`, while icon buttons retain their text or accessible button name. Glyphs never receive keyboard focus.

## Motion

Tokens: `--luma-motion-quick` 140 ms, `--luma-motion-panel` 220 ms, `--luma-motion-meter` 360 ms, easing `--luma-motion-out` `cubic-bezier(.22, 1, .36, 1)`.

- Page heading slides up 8 px (240 ms); content fades in over 180 ms. Overview groups and account/category/goal cards fade in over 360 ms with a 45 ms stagger, capped at 180 ms. No translation or counting animation of financial figures.
- Button color, border and shadow changes use the quick duration; pressed state has no scale or translation. Selected navigation icons briefly settle from 85 % scale (260 ms), without moving the button or label.
- Shared segments, plan/settings tabs and profile tabs use `SelectionRail`: a pill background follows the selected button over 260 ms. Labels and focus stay stationary. ResizeObserver keeps the pill aligned when tabs wrap, fonts load, or labels change. Without measurement, the native selected background remains visible.
- Gauges, ratio bars, cycle bars and chart bars grow from their baseline (460–640 ms) and animate again when the period or amount changes.
- A newly added transaction highlights in positive color and fades out (640 ms).
- Dialogs fade; bottom sheets slide up 24 px on phones; the mobile drawer slides in from the left.
- Everything is wrapped in `prefers-reduced-motion: no-preference`.

## Components

- **Hero balance**: ink panel, balance, income/expense ratio bar with legend, then actions. The eye toggle hides amounts (`HiddenAmount`).
- **Budget gauge**: ring gauge with daily allowance; switches to negative color when the pace is `warning`.
- **Cash wallet**: stacked pocket sheets that darken with depth; the selected account comes to the front and shows chips and actions (reconcile, transfer).
- **Overview lists**: transaction and cash-account headings sit outside their cards on the same baseline. The transaction panel stretches to the wallet height and shows extra recent entries on desktop according to the number of accounts (up to ten); stacked layouts keep five.
- **Transactions**: 38 px round icon, two-line copy, amount, row actions. Phones drop actions to a second row.
- **Ledger and calendar**: table header on `--fold-panel`, row hover `--fold-row-hover`, calendar days tinted by expense level.
- **Goals**: category palette colors also drive goal dots, badges and progress fills, preserving Emerald, Cyan, Amber, Purple and Rose. Mobile color pickers use two columns so names remain readable.
- **Categories**: filters and management dialogs use the shared neutral segmented control. Category cards sit on `--fold-panel`, with progress tracks on `--fold-edge`; user-selected accent colors remain intact. Transaction types read “Pengeluaran” and “Pemasukan”.
- **Nested tab frames**: inner pill tabs sit in a 4 px inset frame with a 22 px radius.
- **Guest overview**: one compact hero panel (max 42 rem, no minimum height) with a heading, one sentence saying no financial data is shown yet, and "Masuk ke akun". No second card restating the same thing.
- **Toast**: `.luma-toast` on `--fold-ink` with `--fold-on-ink` text, 24 px radius and the overlay shadow. A plain glyph sits before the message, with no tinted tile, and the close button has an accessible name and a 36 px target. No blur.
- **Progress banners** (for example the paycheck checklist): a `luma-glass` panel, a neutral glyph without a tile, the title, a pill `ui-badge` such as "3 dari 5 selesai", and one primary action.
- **Missing-type summaries** (Investasi, Tabungan, Dana darurat on Anggaran): when no account has that type, the card shows its title and how to set one up, with no amount. "Rp 0" appears only when such accounts exist and really hold zero.
- **Report sections**: every section title sits inside its panel. The spending-pace section keeps its title in the status panel; the cumulative chart below it has its own `h3` and no icon. The share-of-income line under the period result is hidden when it falls outside ±100 %.
- **Dialogs** (`CustomModal`): title, optional one-line subtitle in plain words (no record IDs, no "parameter"), no header icon. Titles use "Tambah …" / "Ubah …"; "Edit" is not used. Below 768 px every dialog is a bottom sheet.
- **Dialog actions**: one row, `ui-dialog-actions`, right-aligned: "Batal" (`luma-action-secondary`) then the primary (`luma-action-primary`). Buttons carry text only, no icons. The row is sticky at the bottom of the scroll area, so the primary button stays visible on long forms. Two-step dialogs (check, then save) use the same row on both steps ("Batal" or "Ubah", then the primary).
- **Confirmation dialogs**: always `ConfirmModal` — the only dialog with a header glyph (trash for destructive, warning otherwise). The message may hold the item name in bold `--luma-ivory`; extra inputs such as a reassignment picker go in as children; errors show as one coral line above the buttons. The destructive button reads "Hapus <benda>", never "Ya, …". When a dialog opens over another, only the topmost one handles Escape and Tab.

## Public pages

The landing page (`frontend/src/app/landing/`) and the legal pages `/privasi` and `/syarat` (`frontend/src/app/legal/`, `privasi/`, `syarat/`) are light-only marketing surfaces with their own CSS modules (`landing.module.css`, `legal.module.css`). They reuse the Fold shapes (pills, folded corner, Plus Jakarta Sans) but not the app tokens.

- Landing order: hero with the sample dashboard (labelled "Contoh dashboard"), the three interactive feature demos, the four start steps, FAQ, footer. Each feature appears once; there is no separate benefit strip repeating the demos.
- The footer links Telegram, Privasi, Syarat and back to top.
- The legal pages describe only what the code does: stored data, the optional Telegram, AI media reading, Gmail (read-only) and Google Sheets integrations, backup export and in-app account deletion. When data handling changes, update the page and its "Terakhir diperbarui" date in the same change.
- The backend serves `/privasi` and `/syarat` through the same static-page route as `/landing` and `/dashboard` in `backend/main.py`. A new public page needs a route there too.

## Scope and known deviations

This document describes the target. Resolved on 2026-12-01 (dialog audit): one header and action pattern across all dialogs; sticky actions on long forms; the account and category delete dialogs moved to `ConfirmModal`; the bill editor shows a saved category that is not in the current list; the unused `accent` prop on `CustomModal` was removed; menu items and the loan note lost their decorative green; profile badges are sentence case and neutral.

The unreachable `ManageCategoriesModal` was removed; categories are managed in Pengaturan → Kategori (`CategoryGrid`). `CategoryItem` lives in `lib/categories.ts`.

Resolved on 2026-12-01 (signed-in audit): the mobile add button no longer covers the last row; missing account types no longer show "Rp 0"; delete controls rest neutral; the Anggaran commitment cards use `luma-inset` / `luma-matte`, a pill "Autodebet" badge and a section-level heading; goal names sit above their badges; account cards drop the redundant "Status: Aktif" row; the cycle badge reads "30 hari"; onboarding opening balances are described as "Saldo awal <rekening>"; the ten existing "Saldo Awal Onboarding (…)" rows in production were renamed the same way (backup in `backups/opening-balance-descriptions-2026-12-01.json`).

Resolved on 2026-12-01 (UI audit):

- Glass and glow leftovers were removed: `.luma-hero` (24 px backdrop blur) and the unused `.luma-ember-glow` orb are gone, along with the blur on the toast, the topbar, the mobile drawer scrim and the category confirm.
- Colored icon tiles were removed from the toast, the paycheck banner, the Sheets card and the category delete confirm.
- Uppercase, wide-tracked labels in the internal-loan widget and settle dialog, and the "SETUP" badge, became sentence case ("Belum diatur").
- The guest overview and the guest account card were simplified as described above. The old "Pengguna AI7" fallback name and the scale-on-press on the mobile avatar were removed.

Resolved on 2026-11-22:

- Radius tokens live only in `globals.css` (28 / 14 / 999 px). Tailwind `rounded-xl` maps to the control radius and `rounded-2xl` / `rounded-3xl` to the panel radius, so raw classes land on the Fold scale.
- The Fold color remap applies at `:root` as well as `.tillfold-fold`, so `body`, scrollbars and portaled menus share the Fold palette. The legacy Ink & Silver and bluish light values were removed from `globals.css`; only `--luma-ember`, gold, transfer and a few accent tokens remain there.
- `text-zinc-*` classes were replaced with `text-luma-ivory`, `text-luma-secondary` and `text-luma-smoke`.
- One button voice: weight 600, 44 px for touch and 36 px for a fine pointer on desktop. `.fold-action`, `.ui-btn` and `.luma-action-*` share this geometry.
- Nothing renders below 12 px except the allocation bar labels, which scale with their segment. Amounts no longer use `font-mono`.
- Browser, PWA and Telegram chrome colors follow `--fold-canvas` through `CHROME_COLOR` in `ThemeProvider.tsx`.
- The unused legacy hero (`LumaHeroGrid`, `LumaHeroCard`, `.luma-balance-*`, `.luma-guest-panel` and related CSS) was deleted.

Resolved on 2026-12-07 (button audit): the `luma-action-primary` / `luma-action-secondary` classes were removed; their buttons and about twenty hand-styled ones now use `<Button>`. Inline confirms read "Putuskan Gmail", "Hapus akun" and so on instead of "Ya, …". Later the same day the legacy utility tokens (`mintRise`, `coralFall`, `slateText-*`, `obsidian-*`, `text-white`) became `luma-*` classes, with `luma-surface` added for panel fills. Every dialog footer now uses `ui-dialog-actions`. ESLint (`frontend/.eslintrc.json`) rejects the old tokens, `shadow-xs` to `shadow-xl`, `luma-action` and `ai7-tab-group`.

Still diverging and worth fixing rather than copying:

- `bg-white/[...]` tints are used for subtle fills; light mode remaps them to the Fold text color at 4–7 % opacity.
- `rounded-md` and `rounded-lg` remain on small icon boxes and skeletons.
- `font-mono` remains only for identifiers and code (loan number, spreadsheet ID, webhook strings).
- Category and account color pickers use raw Tailwind palette classes by design, since users choose those colors.

No change to financial calculations or production hosting is implied by this document.
