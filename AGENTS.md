# Conference Explorers — Maintenance & Design Guidelines

Follow these guidelines whenever adding a new conference entry or editing `index.html` in this repository.

## 1. APRL Design System (Do Not Break)
- Preserve the **APRL Luminous Frosted-Glass + Blue-to-Orange Spectrum** design tokens in `aprl/brand-theme.css` and mascot asset `aprl/avatar.png`.
- Keep the shared canvas (`--aprl-canvas` with blue/orange ambient radial mesh), `Pretendard Variable` + `Plus Jakarta Sans` + `Noto Sans KR` typography, sticky `.aprl` header with the 3px `--aprl-spectrum-bar` top accent, frosted-glass `.hero` and `.card` surfaces, and `.site-footer`.
- Keep the primary CTA pill (`a.btn.primary` / `a.nav-cta`) borderless (`border: 0`) with the APRL spectrum gradient—never use `border: 1px solid transparent` on gradient pills, which causes subpixel edge seams.

## 2. Single-Row Tags & Action Buttons (Layout Invariant)
- On desktop and tablet widths (`> 640px`), `.tags` and `.actions` in `.card-side` **must stay on a single horizontal row** (`flex-wrap: nowrap; white-space: nowrap;`) and must never wrap onto two lines with a dangling pill.
- Keep `.card` at `grid-template-columns: minmax(0, 1fr) auto;` above `1080px`, stack to `1fr` at `<= 1080px`, and allow `flex-wrap: wrap` only on mobile (`<= 640px`).
- When adding a new conference card, keep pill text concise so both rows fit comfortably on one line:
  - **`.tags`**: 2–4 short tags (aim for ≤ 55–60 total characters across tags).
  - **`.actions`**: 2–4 short pill buttons (aim for ≤ 58 total characters across labels). Do **not** repeat the conference name inside button labels (use `Open Explorer`, `Program`, `Taxonomy Explorer`, `Research Trends`, `Topic Essays`, `Conference Website`, `Repository`, etc.).
  - **Button order**: `Open Explorer` (`class="btn primary"`) first → companion views/tools next → `Conference Website` or `Repository` last.
  - Add `target="_blank" rel="noopener"` for external companion sites when appropriate.

## 3. New Conference Card Checklist
When adding a new conference to `index.html`:
1. Add `<article class="card" data-scope="international|domestic" data-title="<Conference Title>" data-date="YYYY-MM-DD">` inside `<section class="grid">`:
   - `data-scope="international"` for international conferences (e.g., ICRA, IROS, CoRL, NeurIPS, ICCAS, RiTA, SSRR, iSpaRo, etc.)
   - `data-scope="domestic"` for Korean domestic conferences (e.g., ICROS, KRoC, etc.)
   - Keeping `data-scope`, `data-title`, and `data-date` ensures the `All / International / Domestic (KR)` tabs, live badge counts, and `Time / Alphabetical` sorting all stay automatic.
2. Give the card a `.mark` badge (uniform `min-width: 68px` keeps all conference titles vertically aligned). Reuse an existing `.mark.<venue>` gradient class or add a harmonious new one.
3. Keep acceptance / programme counts factual and sourced; clearly distinguish programme counts from official acceptance rates.
4. Sync all summary references:
   - Hero stat card: `<div class="stat"><div class="n"><COUNT></div><div class="l">Conference Entries</div></div>`
   - Hero venue list: `.venue-line`
   - `README.md` Explorers table (and Official acceptance statistics table if verified numbers exist)

## 4. Pre-Push Verification
Before committing and pushing to `master`:
- Verify the number of `<article class="card">` elements matches the hero `Conference Entries` count.
- Verify all `var(--...)` references exist in `aprl/brand-theme.css` or `index.html`, and inline `<script>` has no syntax errors.
- Check that no card's `.tags` or `.actions` wraps onto two lines at desktop (`>= 1080px`) or tablet (`641px–1080px`) widths, and no horizontal overflow occurs on mobile (`<= 640px`).
