# Design System Document: IRON LOG

## 1. Creative North Star: "The Kinetic Monolith"
This design system moves away from the "friendly fitness tracker" trope. Instead, it adopts the aesthetic of high-end gym machinery and editorial sports magazines. It is built on the principle of **Kinetic Monolithism**: heavy, solid blocks of information that feel as stable as a power rack, energized by aggressive typography and high-contrast "signals." 

We avoid the "webby" look by eschewing thin lines and generic grids. Instead, we use intentional asymmetry, massive typographic scales for performance data, and "tonal carving"—defining space through depth and shadow rather than strokes.

---

## 2. Color & Atmosphere
The palette is optimized for low-light gym environments, reducing eye strain while highlighting critical performance data.

### The Palette (Material Mapping)
*   **Surface:** `#0D0D0D` (The void; total focus)
*   **Surface-Container-Low:** `#131313` (Section backgrounds)
*   **Surface-Container-High:** `#1A1A1A` (Interactive cards)
*   **Primary:** `#ADC6FF` (Actionable blue, mapped from `#3B82F6`)
*   **Secondary (PRs): `#4AE176`** (Success/Growth)
*   **Tertiary (Warnings): `#FFB690`** (System alerts/Strain)

### The "No-Line" Rule
**Prohibit 1px solid borders for sectioning.** 
In this design system, structural integrity comes from value shifts. To separate a workout log from the navigation, use a transition from `surface-container-lowest` to `surface-container-low`. Boundaries are felt, not seen.

### Surface Hierarchy & Nesting
Treat the UI as a series of machined plates. 
*   **The Floor:** `surface` (#0D0D0D)
*   **The Platform:** `surface-container-low` (#1C1B1B) for secondary content groups.
*   **The Equipment:** `surface-container-high` (#2A2A2A) for primary interactive cards.
Nested elements must always be at least one tier higher or lower than their parent to maintain "The Kinetic Monolith" feel.

### Signature Textures: "The Machined Glow"
Main CTAs should not be flat. Use a subtle linear gradient from `primary` to `primary_container` at a 135-degree angle. This adds a "metallic" sheen that evokes high-end gym equipment.

---

## 3. Typography: Editorial Authority
Typography is our primary tool for visual impact. We use a tri-font system to separate intent: **Aggression (Headings), Clarity (Body), and Precision (Stats).**

*   **Display & Headline (Barlow Condensed):** Use `display-lg` (3.5rem) for big numbers (e.g., Weight Lifted, Total Reps). It should feel massive and "heavy."
*   **Title & Body (Inter/Barlow):** Used for navigation and instructions. These provide a clean, modern counter-balance to the condensed headings.
*   **Labels (JetBrains Mono):** All technical data (Rest timers, percentage of 1RM, timestamps) must use the Mono scale. This evokes a "stopwatch" or "industrial readout" aesthetic.

---

## 4. Elevation & Depth
We do not use elevation to "float" objects; we use it to "carve" them.

*   **The Layering Principle:** A PR Card (`surface-container-highest`) sits on a Workout List (`surface-container-low`). The contrast in hex value creates the lift.
*   **Ambient Shadows:** For floating action buttons or modal sheets, use an ultra-diffused shadow: `box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4)`. The shadow should feel like ambient occlusion in a room, not a drop shadow on a page.
*   **The "Ghost Border" Fallback:** If a border is required for accessibility in input fields, use `outline-variant` at **15% opacity**. It should be a whisper of a line, suggesting a shape rather than defining a cage.
*   **Glassmorphism:** Use `backdrop-filter: blur(12px)` with a 60% opaque `surface-container` color for top navigation bars. This allows the "monolith" of content to scroll behind the glass, maintaining a sense of immense physical depth.

---

## 5. Components

### Buttons (The "Power" Variant)
*   **Primary:** High-gloss gradient (Blue), `12px` radius. Text must be `label-md` uppercase Barlow Condensed.
*   **Secondary:** Ghost style. No background, `Ghost Border` (15% opacity).
*   **Tertiary:** JetBrains Mono text only, with a small Phosphor Icon arrow.

### Cards (The "Sheet" Variant)
*   **Rule:** Forbid divider lines.
*   **Structure:** Use `16px` radius. Use `16pt` vertical spacing between internal elements. Group related data (e.g., Sets/Reps) using a slightly different background tint (`surface-container-highest`) rather than a line.

### Input Fields (The "Utility" Variant)
*   **Visuals:** Bottom-weighted labels using JetBrains Mono. Use `surface-container-lowest` for the field background to create an "inset" carved look.

### Tactical Components for 'IRON LOG'
*   **The PR Pulse:** A badge using `secondary_container` with a high-intensity `secondary` text color. Use this exclusively for Personal Records.
*   **The Volume Meter:** A custom progress bar using a stepped (not smooth) gradient to mimic an equalizer, signifying workout intensity.

---

## 6. Do’s and Don’ts

### Do
*   **DO** use extreme typographic scale. Make the weight (e.g., "225 LBS") four times larger than its label.
*   **DO** use Phosphor Icons in **Bold** weight only. Thin icons will vanish against the high-contrast dark background.
*   **DO** use "monospaced" stats. It ensures that timers and weights don't "jump" when numbers change.

### Don’t
*   **DON'T** use pure white (#FFFFFF). It creates "halation" (bleeding) on dark screens. Use `text-primary` (#F5F5F5).
*   **DON'T** use 8px spacing for everything. Use the 8pt grid but lean into 24px and 32px gaps to create an "Editorial" layout that feels spacious and premium.
*   **DON'T** use rounded corners on everything. While buttons are 12px and cards 16px, progress bars and small badges should remain sharp (2px or 4px) to maintain the "utilitarian-sport" edge.