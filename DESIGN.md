# October Editorial Design System (`DESIGN.md`)

October is an independent writing studio and literary press—modeled after **iA Writer**, **Bear / Ulysses**, **Are.na**, and **Fitzcarraldo Editions / NYRB**. Every screen should feel like open paper and quiet rooms, never a boxed SaaS dashboard.

## Hard Rules

1. **Zero Carditis (No 4-Sided Borders on Content)**
   - Never wrap sections, list items, chapter rows, timeline beats, story notes, or book entries in 4-sided borders or card containers.
   - Separate regions with generous whitespace, a subtle background tint shift (`--bg-sidebar` `#F3F2EE` vs. `--bg-canvas` `#FAF9F7`), or a single 1px hairline (`border-b` / `border-r`).
   - Reserve 4-sided borders and drop shadows exclusively for floating overlays (dropdown menus, popovers, modals) and real media frames (book covers, uploaded photographs).

2. **Edge-to-Edge Writer's Workspace**
   - The viewport is the paper: manuscripts sit directly on `--bg-canvas` with a comfortable `62ch–68ch` measure, zero paper card border, and zero drop shadow.
   - Multi-pane views (Editor + Chapters, World Wiki, Character Sheet) use a full-height tinted left rail (`--bg-sidebar`) separated by a single `border-r` 1px hairline from an open, borderless editorial page on `--bg-canvas`.

3. **Strict Sharp Radius Discipline**
   - `0px` (`rounded-none`) for full-height panes, sidebars, and structural dividers.
   - `2px` (`rounded-[2px]`) for book covers and editorial media.
   - `4px` (`rounded-[4px]`) for buttons, inputs, and controls.
   - `6px` (`rounded-[6px]`) maximum — reserved strictly for floating popovers, dropdown menus, and modals.
   - **Banned everywhere**: `rounded-xl`, `rounded-2xl`, `rounded-3xl`, and pill badge enclosures on static metadata.

4. **Zero-Shadow Surface Discipline**
   - No `shadow-sm`, `shadow-md`, `shadow-lg`, `shadow-xl`, or `shadow-2xl` on resting page content, rails, or rows.
   - Shadows are permitted only on floating overlays (`role="menu"`, `role="dialog"`, selection popovers).

5. **Quiet Chrome & Progressive Disclosure**
   - Keep headers and list rows calm (aim for 3–5 quiet primary controls at rest; tuck secondary tools in `⋯` or reveal row actions on hover).
   - Formatting stays invisible until needed: highlight text for an inline selection popover, or toggle the optional toolbar from `⋯`.
   - Focus Mode dims every paragraph except the active paragraph being typed, keeping attention on the current sentence.

6. **Typography & Plain Language**
   - Two fonts only: `Newsreader` for prose and literary titles, `IBM Plex Sans` for UI controls and metadata (plus tabular monospace for counts/dates).
   - Static metadata is plain unboxed text separated by `·`.
   - Copy is direct, plain English—never motivational quotes or AI clichés.
