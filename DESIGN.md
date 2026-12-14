# October Editorial Design System (`DESIGN.md`)

October is a physical-craft writing studio anchored in **sewn paperback chapbooks, Japanese stationery notebooks, and a cozy autumn bonfire**. Rather than spreading thin across dozens of tabs and sub-apps, October pours 100% of its craft into **three unified experiences**:

1. **The Page** — You land directly on your open manuscript. A collapsible left edge rail holds your books, chapters, and lightweight `@character` notes. Focus Mode pairs paragraph dimming with gentle **Typewriter Scroll** that keeps your active sentence centered in the viewport.
2. **The Book Link (`/book/:slug`)** — Shared books read like printed Fitzcarraldo / NYRB chapbooks. Readers drag over any sentence to lay down a warm translucent ink stroke and write a margin note anchored directly beside that exact paragraph, with zero login wall.
3. **The Bonfire** — Clicking `Bonfire` from The Page docks a live window of the 3D autumn bonfire right beside your manuscript so you keep typing while the fire crackles, your lantern glows on keystrokes, and a 1-click `Invite friend (25m)` link brings a friend next to you. When the 25-minute bell rings, you can step onto the full 3D Island.

## Hard Rules

1. **Zero Carditis (No 4-Sided Borders on Content)**
   - Never wrap sections, list items, chapter rows, story notes, or book entries in 4-sided borders or card containers.
   - Separate regions with whitespace, a subtle paper tint shift (`--bg-sidebar` `#F3F2EE` vs. `--bg-canvas` `#FAF9F7`), or a single 1px hairline (`border-b` / `border-r` / `border-l`).
   - Reserve 4-sided borders and subtle shadows strictly for floating overlays (popovers, menus, inline index cards) and real media frames.

2. **Icon-Free Typographic Confidence (~80% Fewer Icons)**
   - Primary controls use plain, confident typography (`Drafts`, `Focus`, `Bonfire`, `Share`, `Start 25m`, `Invite friend`) instead of pairing every word with a generic Lucide icon.
   - Keep icons strictly for purely symbolic affordances (`×`, `⋯`, audio state, close/collapse).

3. **Strict Sharp Radius Discipline**
   - `0px` (`rounded-none`) for full-height panes, rails, and structural dividers.
   - `2px` (`rounded-[2px]`) for book covers and editorial media.
   - `4px` (`rounded-[4px]`) for buttons and inputs.
   - `6px` (`rounded-[6px]`) maximum — reserved strictly for floating popovers and menus.
   - **Banned everywhere**: `rounded-xl`, `rounded-2xl`, `rounded-3xl`, and pill badge enclosures on static metadata.

4. **Typography & Tactile Ink**
   - Two fonts only: `Newsreader` for prose and literary titles, `IBM Plex Sans` for quiet UI controls (plus tabular monospace for counts and timers).
   - Warm translucent ink stroke (`.october-ink-stroke`) marks highlighted passages on `/book/:slug`, linking prose directly to right-margin annotations.
   - Copy is direct, plain English—never motivational quotes or synthetic clichés.
