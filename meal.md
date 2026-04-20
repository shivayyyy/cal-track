# Iron Log — Meal & Nutrition Section
## Complete Feature Documentation v1.0

> **Section:** 🍽️ Meal Tab (5th tab in bottom navigation)
> **Purpose:** Calorie tracking, macro planning, water goal, and full nutritional management
> **Two planning modes:** AI-powered plan generation · Rule-based algorithmic planner (no AI)
> **Last updated:** April 2026

---

## Table of Contents

1. [Feature Overview](#1-feature-overview)
2. [Planning Method Decision — AI vs Rule-Based](#2-planning-method-decision--ai-vs-rule-based)
3. [Rule-Based Planner — Onboarding Questions](#3-rule-based-planner--onboarding-questions)
4. [Rule-Based Algorithm — How the Calculations Work](#4-rule-based-algorithm--how-the-calculations-work)
5. [AI-Powered Planner — Flow & Prompt Structure](#5-ai-powered-planner--flow--prompt-structure)
6. [Complete App Flow — Screen by Screen](#6-complete-app-flow--screen-by-screen)
7. [Data Architecture](#7-data-architecture)
8. [Screen Specifications — UI Design](#8-screen-specifications--ui-design)
9. [Component Library for Meal Tab](#9-component-library-for-meal-tab)
10. [UI Design Prompt](#10-ui-design-prompt)

---

## 1. Feature Overview

The Meal tab gives users a complete nutritional co-pilot sitting alongside their workout tracker. It is not a food diary bolted on as an afterthought — it is a first-class section of Iron Log with the same dark, utilitarian aesthetic and the same focus on actionable numbers over decorative clutter.

### What the Meal tab does

- Calculates a user's total daily energy expenditure (TDEE) based on body metrics and training load
- Sets precise macro targets (protein / carbs / fat) aligned with the user's gym goal
- Generates a daily or weekly meal plan through either an AI conversation or a deterministic algorithm
- Tracks food logged against those targets in real time
- Manages a daily water intake goal with a live hydration meter
- Syncs calorie burn from logged workout sessions automatically (workouts feed into the Meal tab's remaining-calories calculation)

### What it does not do

- It is not a recipe platform. Meal suggestions are practical, not gourmet.
- It does not require a barcode scanner as a primary flow (optional add-on, Phase 2).
- It does not override medical advice. BMI and calorie warnings surface when numbers are extreme.

---

## 2. Planning Method Decision — AI vs Rule-Based

When a user opens the Meal tab for the first time (or taps "Set up nutrition plan"), they are immediately shown a method selector. This is a binary choice — one card per method.

### Method Selector Screen

```
┌─────────────────────────────────────┐
│  HOW DO YOU WANT TO BUILD           │
│  YOUR NUTRITION PLAN?               │
│                                     │
│  ┌─────────────────────────────┐   │
│  │  ✦  AI PLAN                 │   │
│  │                             │   │
│  │  Chat with the nutrition    │   │
│  │  AI. Tell it your goals,    │   │
│  │  food preferences, and      │   │
│  │  allergies in natural        │   │
│  │  language. It builds a      │   │
│  │  personalised plan for you. │   │
│  │                             │   │
│  │  Best for: people who want  │   │
│  │  full customisation and     │   │
│  │  don't mind a few questions.│   │
│  │                             │   │
│  │       [Start AI Plan →]     │   │
│  └─────────────────────────────┘   │
│                                     │
│  ┌─────────────────────────────┐   │
│  │  ⚙  QUICK SETUP             │   │
│  │                             │   │
│  │  Answer 8 structured        │   │
│  │  questions. Our algorithm   │   │
│  │  calculates your TDEE,      │   │
│  │  macros, and water goal     │   │
│  │  instantly. No AI needed.   │   │
│  │                             │   │
│  │  Best for: people who want  │   │
│  │  fast setup with proven     │   │
│  │  scientific formulas.       │   │
│  │                             │   │
│  │       [Quick Setup →]       │   │
│  └─────────────────────────────┘   │
└─────────────────────────────────────┘
```

**Design notes:**
- Both cards have equal visual weight. No hierarchy between them — both are valid.
- AI card: subtle `✦` sparkle icon, not a robot or brain emoji
- Quick Setup card: `⚙` gear icon, clinical and trustworthy
- Cards: `--bg-card` background, `2px` accent-blue border on hover/press, 16px radius
- Below both cards: `"You can switch methods later in Settings"` in `--text-muted`

---

## 3. Rule-Based Planner — Onboarding Questions

The Quick Setup flow asks exactly **8 questions** in a wizard. Each question occupies one full screen. Progress is shown as a horizontal segmented bar (8 segments) at the top.

No question is skippable. Each answer directly feeds into the algorithm in Section 4.

---

### Question 1 — Biological Sex

**Why asked:** Mifflin-St Jeor BMR formula has separate equations for male and female. Affects caloric baseline by ~150–200 kcal/day.

```
Screen:
──────────────────────────────
  ABOUT YOU         ① of 8

  What is your biological sex?

  ┌──────────────────┐  ┌──────────────────┐
  │                  │  │                  │
  │      Male        │  │     Female       │
  │                  │  │                  │
  └──────────────────┘  └──────────────────┘

  This is used only for BMR calculation.
  You can change this anytime in Settings.
──────────────────────────────
```

**Input type:** 2-option card selector
**Options:** Male / Female
**Validation:** Required. No default.

---

### Question 2 — Date of Birth / Age

**Why asked:** Age is a direct input to the Mifflin-St Jeor BMR equation. Metabolism decreases roughly 1–2% per decade after 25.

```
Screen:
──────────────────────────────
  ABOUT YOU         ② of 8

  What is your date of birth?

  ┌────────────────────────────┐
  │   DD  /  MM  /  YYYY       │
  └────────────────────────────┘

  We calculate your age from this.
──────────────────────────────
```

**Input type:** Date picker (wheel-style on iOS, native on Android)
**Validation:** Age must be between 13 and 80. Outside this range: show warning and recommend medical supervision.

---

### Question 3 — Height

**Why asked:** Direct input to BMR equation. Also used for BMI calculation and later for healthy weight range context.

```
Screen:
──────────────────────────────
  YOUR BODY         ③ of 8

  How tall are you?

        [  175  ] cm
        ─────────────
        or
        [  5  ] ft  [  9  ] in

  [cm] [ft/in]  ← unit toggle pill
──────────────────────────────
```

**Input type:** Numeric input with unit toggle
**Validation:** Height must be 100cm–250cm (or 3'3"–8'2"). Below/above: show error.
**Default unit:** Pulled from app-wide unit preference (kg/lbs set during workout onboarding).

---

### Question 4 — Current Body Weight

**Why asked:** The single most important input to TDEE. Heavier individuals burn more calories at rest and during exercise.

```
Screen:
──────────────────────────────
  YOUR BODY         ④ of 8

  What is your current weight?

         [  78.5  ] kg

  [kg] [lbs]  ← unit toggle

  💡 Use your weight from
     this morning if possible.
──────────────────────────────
```

**Input type:** Decimal numeric input
**Validation:** 30kg–300kg (66lbs–660lbs). Outside range: medical advisory message.
**Tip shown:** "Use morning weight for most accuracy."

---

### Question 5 — Primary Goal

**Why asked:** Goal determines the caloric surplus or deficit applied to TDEE. This is the most impactful variable in the whole system.

```
Screen:
──────────────────────────────
  YOUR GOAL         ⑤ of 8

  What is your primary goal
  right now?

  ┌──────────────┐  ┌──────────────┐
  │  🔥          │  │  💪          │
  │  Lose Fat    │  │  Build       │
  │              │  │  Muscle      │
  │  -300 to     │  │  +200 to     │
  │  -500 kcal   │  │  +350 kcal   │
  └──────────────┘  └──────────────┘

  ┌──────────────┐  ┌──────────────┐
  │  ⚖️          │  │  ⚡          │
  │  Maintain    │  │  Body        │
  │  Weight      │  │  Recomp      │
  │              │  │              │
  │  ±0 kcal     │  │  TDEE only,  │
  │              │  │  high protein│
  └──────────────┘  └──────────────┘
──────────────────────────────
```

**Input type:** 4-option card grid (2×2)
**Options and caloric adjustment:**

| Goal | Caloric Adjustment |
|---|---|
| Lose Fat | −300 to −500 kcal deficit (moderate; chosen for muscle preservation) |
| Build Muscle | +200 to +350 kcal surplus (lean bulk; not dirty bulk) |
| Maintain Weight | ±0, exact TDEE |
| Body Recomp | Exact TDEE, protein maximised |

**Note shown below selected option:** A 1-line explanation of the caloric strategy (e.g., "A 400 kcal deficit = ~0.4kg loss per week. Aggressive but safe.")

---

### Question 6 — Activity Level

**Why asked:** This is the multiplier applied to BMR to get TDEE. The single biggest source of error in most apps — people overestimate their activity level. Descriptions are deliberately conservative.

```
Screen:
──────────────────────────────
  YOUR LIFESTYLE    ⑥ of 8

  Outside of the gym, how
  active are your daily?

  ┌──────────────────────────────┐
  │  ○  Sedentary                │
  │     Desk job, drive to work, │
  │     minimal walking          │
  │     × 1.2                   │
  └──────────────────────────────┘
  ┌──────────────────────────────┐
  │  ○  Lightly active           │
  │     Light daily walking,     │
  │     standing job part-time   │
  │     × 1.375                 │
  └──────────────────────────────┘
  ┌──────────────────────────────┐
  │  ○  Moderately active        │
  │     On feet most of the day, │
  │     some manual work         │
  │     × 1.55                  │
  └──────────────────────────────┘
  ┌──────────────────────────────┐
  │  ○  Very active              │
  │     Physical job, on feet    │
  │     all day, manual labour   │
  │     × 1.725                 │
  └──────────────────────────────┘

  💡 This does NOT include your
     gym workouts. Those are
     added automatically.
──────────────────────────────
```

**Input type:** Vertical radio list, tap-to-select with left indicator dot
**Multiplier values (Harris-Benedict activity factors):**

| Level | Multiplier |
|---|---|
| Sedentary | 1.20 |
| Lightly active | 1.375 |
| Moderately active | 1.55 |
| Very active | 1.725 |

**Key UX note:** The tip explicitly says gym workouts are NOT included — they are added from the workout log automatically. This prevents double-counting.

---

### Question 7 — Training Frequency

**Why asked:** Used to calculate exercise activity thermogenesis (EAT) for days when no workout is logged yet. Also used to weight the weekly calorie target.

```
Screen:
──────────────────────────────
  YOUR TRAINING     ⑦ of 8

  How many days per week do
  you plan to train?

     ┌───┐ ┌───┐ ┌───┐
     │ 2 │ │ 3 │ │ 4 │
     └───┘ └───┘ └───┘
     ┌───┐ ┌───┐ ┌───┐
     │ 5 │ │ 6 │ │ 7 │
     └───┘ └───┘ └───┘

  On rest days your calorie
  target adjusts down by ~15%.
──────────────────────────────
```

**Input type:** Number grid selector (2–7 days)
**Logic:** On training days, calories = TDEE + estimated workout burn (~250–450 kcal). On rest days, calories = TDEE × 0.85.

---

### Question 8 — Dietary Preference / Restrictions

**Why asked:** Meal plan templates are filtered to exclude food groups the user cannot eat. This is not an allergy system (Phase 2) — it is a preference filter.

```
Screen:
──────────────────────────────
  YOUR DIET         ⑧ of 8

  Any dietary preferences?
  (Select all that apply)

  ┌──────────────┐  ┌──────────────┐
  │  🥩          │  │  🌱          │
  │  No          │  │  Vegetarian  │
  │  restriction │  │              │
  └──────────────┘  └──────────────┘

  ┌──────────────┐  ┌──────────────┐
  │  🌿          │  │  🐟          │
  │  Vegan       │  │  Pescatarian │
  └──────────────┘  └──────────────┘

  ┌──────────────┐  ┌──────────────┐
  │  🫘          │  │  🌾          │
  │  High Protein│  │  Gluten-free │
  │  (Carnivore) │  │              │
  └──────────────┘  └──────────────┘

  [Continue →]
──────────────────────────────
```

**Input type:** Multi-select grid. "No restriction" deselects all others if tapped.
**Used for:** Filtering the meal template library. Does not change calorie or macro targets.

---

### Summary Screen (post-questions)

After Question 8, the algorithm runs instantly and shows a results summary before the user reaches the Meal dashboard.

```
┌─────────────────────────────────────┐
│  YOUR NUTRITION PLAN                │
│  Calculated from your answers       │
│                                     │
│  ┌─────────┐  ┌─────────┐           │
│  │  2,340  │  │  1,940  │           │
│  │  kcal   │  │  kcal   │           │
│  │ training│  │ rest day│           │
│  └─────────┘  └─────────┘           │
│                                     │
│  DAILY MACROS (training day)        │
│  ┌──────────────────────────────┐   │
│  │ Protein   185g   31%  █████  │   │
│  │ Carbs     240g   41%  ███████│   │
│  │ Fat        72g   28%  █████  │   │
│  └──────────────────────────────┘   │
│                                     │
│  WATER GOAL                         │
│  3.2 litres / day                   │
│                                     │
│  WEEKLY GOAL                        │
│  Lose ~0.38 kg/week                 │
│                                     │
│  Based on: Mifflin-St Jeor BMR      │
│  + Harris-Benedict activity factor  │
│                                     │
│  [Looks good — Let's go! →]         │
│  [Adjust these numbers]             │
└─────────────────────────────────────┘
```

- "Adjust these numbers" opens a manual override screen where any value can be edited directly
- The formula credit line builds trust — users can look it up

---

## 4. Rule-Based Algorithm — How the Calculations Work

Everything is deterministic. Given the same inputs, the output is always the same. No AI, no network request, no randomness.

### Step 1 — Basal Metabolic Rate (BMR)

**Formula: Mifflin-St Jeor (1990) — most accurate for general population**

```
Male:
  BMR = (10 × weight_kg) + (6.25 × height_cm) - (5 × age) + 5

Female:
  BMR = (10 × weight_kg) + (6.25 × height_cm) - (5 × age) - 161
```

**Example:**
- Male, 28 years, 175cm, 78.5kg
- BMR = (10 × 78.5) + (6.25 × 175) − (5 × 28) + 5
- BMR = 785 + 1093.75 − 140 + 5 = **1,743.75 kcal**

---

### Step 2 — TDEE (Total Daily Energy Expenditure)

```
TDEE = BMR × Activity Multiplier
```

Using the example above with "Lightly active" (×1.375):

```
TDEE = 1,743.75 × 1.375 = 2,397.66 kcal ≈ 2,398 kcal
```

---

### Step 3 — Goal Adjustment (Caloric Target)

| Goal | Adjustment | Formula |
|---|---|---|
| Lose Fat | −400 kcal/day | `target = TDEE - 400` |
| Build Muscle | +250 kcal/day | `target = TDEE + 250` |
| Maintain | ±0 | `target = TDEE` |
| Body Recomp | ±0 | `target = TDEE` (protein maximised) |

**For "Lose Fat":** 400 kcal deficit was chosen because:
- 500 kcal/day = 0.5kg/week loss — too aggressive for muscle preservation
- 300 kcal/day = 0.3kg/week — too slow for motivation
- 400 kcal/day = ~0.37kg/week — optimal for fat loss while retaining muscle (Helms, 2014)

Example: `2,398 − 400 = 1,998 kcal` target (Lose Fat)

---

### Step 4 — Macro Split Calculation

Macros are calculated in priority order: protein first (muscle preservation), fat second (hormonal health), carbs fill the remainder.

#### Protein target

```
Goal: Lose Fat / Recomp:   protein_g = weight_kg × 2.2   (high protein, muscle preservation)
Goal: Build Muscle:         protein_g = weight_kg × 2.0   (sufficient for MPS)
Goal: Maintain:             protein_g = weight_kg × 1.8   (maintenance)
```

Each gram of protein = 4 kcal.

Example (Lose Fat, 78.5kg):
`protein_g = 78.5 × 2.2 = 172.7 ≈ 173g → 692 kcal`

#### Fat target

```
fat_kcal = target_calories × 0.25       (25% of total — sufficient for testosterone + hormones)
fat_g    = fat_kcal / 9
```

Example: `1,998 × 0.25 = 499.5 kcal → 499.5 / 9 = 55.5g ≈ 56g fat`

#### Carbohydrate target

```
carb_kcal = target_calories - protein_kcal - fat_kcal
carb_g    = carb_kcal / 4
```

Example: `1,998 − 692 − 499.5 = 806.5 kcal → 806.5 / 4 = 201.6 ≈ 202g carbs`

#### Final output (example user, Lose Fat):

| Macro | Grams | Calories | % of Total |
|---|---|---|---|
| Protein | 173g | 692 kcal | 34.6% |
| Carbs | 202g | 808 kcal | 40.4% |
| Fat | 56g | 504 kcal | 25.2% |
| **Total** | **431g** | **2,004 kcal** | **100%** |

_(Minor rounding difference from 1,998 target is expected and displayed as-is.)_

---

### Step 5 — Training Day vs Rest Day Calories

```
Training day calories = target_calories
Rest day calories     = target_calories × 0.85
```

On training days, the calorie burn from the logged workout session is pulled from the workout tracker and added to the remaining calories automatically:

```
remaining_today = target_calories - calories_consumed + workout_calories_burned
```

---

### Step 6 — Water Goal Calculation

Based on National Academy of Medicine recommendations, adjusted for body weight and training:

```
base_water_ml    = weight_kg × 35              (35ml per kg bodyweight — baseline)
training_add_ml  = training_days × 500 / 7    (average daily addition for training frequency)
total_water_ml   = base_water_ml + training_add_ml

Practical: round to nearest 100ml
```

Example (78.5kg, 4 training days/week):
```
base    = 78.5 × 35 = 2,747.5 ml
training_add = (4 × 500) / 7 = 285.7 ml
total   = 3,033.2 ml ≈ 3,000 ml = 3.0 litres
```

---

### Step 7 — Micronutrient Advisory Targets

These are displayed as informational targets, not tracked in Phase 1. Based on EFSA dietary reference values:

| Nutrient | Advisory target | Source |
|---|---|---|
| Fibre | 25–38g/day | EFSA 2017 |
| Sodium | < 2,300mg/day | WHO |
| Potassium | 3,500–4,700mg/day | WHO |
| Calcium | 1,000mg/day (1,200mg if 50+) | NIH |
| Iron | 8mg male / 18mg female pre-menopause | NIH |
| Vitamin D | 600–800 IU | NIH |

---

### Step 8 — Meal Template Assignment

Based on goal and dietary preference, a meal template is assigned from a curated library.

```
Template selection logic:
──────────────────────────────────────────────────
goal = "lose_fat" AND diet = "no_restriction"
  → Template: "High Protein Fat Loss"
  → Meals: 5 (3 main + 2 snacks)
  → Protein per meal: ~35g average

goal = "build_muscle" AND diet = "vegetarian"
  → Template: "Plant Protein Bulk"
  → Meals: 4 (3 main + 1 snack)
  → Protein sources: tofu, lentils, Greek yoghurt, eggs

goal = "maintain" AND diet = "vegan"
  → Template: "Balanced Vegan Maintenance"
  → Meals: 3 (breakfast, lunch, dinner)
  → Protein sources: legumes, tempeh, seitan, pea protein
──────────────────────────────────────────────────
```

**Template library minimum at launch: 20 templates** covering all goal × diet combinations.

Each template contains:
- Meal names (Breakfast / Lunch / Dinner / Snack 1 / Snack 2)
- Default foods for each meal with portions scaled to hit daily macro targets
- Caloric distribution across meals (recommended: 25% / 35% / 30% / 5% / 5%)

---

## 5. AI-Powered Planner — Flow & Prompt Structure

When the user selects "AI Plan", they enter a short conversational setup with Claude (or whichever LLM is integrated). The AI gathers context through natural conversation rather than a rigid form.

### AI Conversation Flow

**The AI asks approximately 5–7 questions in a conversational, natural language style. No forms, no screens — just chat.**

#### System prompt sent to the AI:

```
You are the Iron Log nutrition assistant. Your job is to gather information from
the user and generate a personalised daily nutrition plan including:
  - Total daily calorie target (training days and rest days separately)
  - Macro breakdown (protein, carbs, fat in grams and percentages)
  - Water intake goal in litres
  - A sample daily meal plan with 3–6 meals/snacks
  - A note on any micronutrients to pay attention to given their goal and diet

Gather this information through natural conversation:
  1. Age, sex, height, weight (ask together naturally)
  2. Primary fitness goal (fat loss, muscle gain, maintenance, recomp)
  3. Current activity level outside the gym
  4. How many days per week they train
  5. Any dietary preferences or restrictions
  6. Food allergies (if any mentioned)
  7. Any preferences about meal timing or number of meals per day

After collecting this information:
  - Calculate BMR using Mifflin-St Jeor
  - Apply Harris-Benedict activity multiplier
  - Apply goal-based caloric adjustment
  - Calculate protein (weight × 2.0–2.4 based on goal)
  - Calculate fat (25% of total calories)
  - Fill remaining calories with carbs
  - Calculate water goal (weight × 35ml + training adjustment)
  - Present results in a clear structured format
  - Generate a sample day of meals that hits the targets within ±30 kcal

Be encouraging, precise, and concise. Use actual numbers in every answer.
Never round so aggressively that the user loses trust in the accuracy.
If the user mentions a specific sport or unusual training style, factor it in.
```

#### Conversation example flow:

```
AI: Hey! Let's build your personalised nutrition plan. To start — what's
    your age, height, and current weight?

User: I'm 26, 178cm and about 82kg

AI: Great. And are you male or female? (This affects the BMR calculation.)

User: Male

AI: What's your main goal right now — losing fat, building muscle,
    maintaining, or trying to recomp?

User: I want to lose fat but keep my muscle. I've been bulking for a year.

AI: Good timing for a cut. How active are you day-to-day, outside of
    training? For example, do you have a desk job or are you on your feet?

User: Desk job. I walk about 15 minutes a day.

AI: And how many days a week do you currently train?

User: 4 days. Mostly push/pull/legs.

AI: Any dietary restrictions or foods you can't eat?

User: No restrictions, I eat everything.

AI: Perfect. Let me calculate that...

    ─────────────────────────────────────
    YOUR NUTRITION PLAN
    ─────────────────────────────────────
    BMR:              1,868 kcal
    TDEE (×1.375):    2,568 kcal
    Goal adjustment:  −400 kcal (fat loss)

    TRAINING DAYS:    2,168 kcal
    REST DAYS:        1,843 kcal

    DAILY MACROS (training day):
    Protein:  180g  (720 kcal, 33%)
    Carbs:    211g  (844 kcal, 39%)
    Fat:       67g  (603 kcal, 28%)

    WATER GOAL: 3.2 litres/day

    WEEKLY EXPECTED LOSS: ~0.36 kg/week
    ─────────────────────────────────────

    Want me to generate a sample meal plan for a training day?
```

### AI Output Format

When the AI generates the meal plan, it returns structured JSON (parsed by the app) so the meals auto-populate into the Meal tab:

```json
{
  "plan_type": "ai_generated",
  "goal": "lose_fat",
  "training_day": {
    "target_kcal": 2168,
    "protein_g": 180,
    "carbs_g": 211,
    "fat_g": 67,
    "water_l": 3.2
  },
  "rest_day": {
    "target_kcal": 1843,
    "protein_g": 180,
    "carbs_g": 164,
    "fat_g": 67,
    "water_l": 3.2
  },
  "meals": [
    {
      "name": "Breakfast",
      "time": "08:00",
      "kcal": 480,
      "protein_g": 42,
      "carbs_g": 45,
      "fat_g": 14,
      "foods": [
        {"name": "Greek yoghurt (0%)", "amount": "250g", "kcal": 138},
        {"name": "Rolled oats", "amount": "60g dry", "kcal": 228},
        {"name": "Blueberries", "amount": "100g", "kcal": 57},
        {"name": "Whey protein", "amount": "1 scoop (30g)", "kcal": 120}
      ]
    },
    ...
  ]
}
```

---

## 6. Complete App Flow — Screen by Screen

### Full Navigation Flow

```
MEAL TAB ENTRY
     │
     ▼
First time?
     │
  YES │                              NO │
     ▼                                 ▼
Method Selector                  Meal Dashboard
(AI / Quick Setup)               (main screen)
     │
     ├──────────────────────┐
     ▼                      ▼
Quick Setup (8 Qs)      AI Chat
     │                      │
     ▼                      │
Algorithm runs              │
     │                      │
     └──────────┬───────────┘
                ▼
         Plan Summary Screen
         (review & adjust)
                │
                ▼
         Meal Dashboard
         (daily view, default)
                │
      ┌─────────┼──────────┐
      ▼         ▼          ▼
  Log Food   Water      Weekly
  (bottom    Tracker    Planner
   sheet)    (inline)   (calendar
                         view)
      │
      ▼
  Food Search
  (bottom sheet)
      │
      ├── Search results → tap to add
      ├── Recent foods (local cache)
      ├── Frequent foods (sorted by use)
      └── My meals (saved combinations)
                │
                ▼
         Nutritional Detail
         (per food, full macro breakdown)
                │
                ▼
         Confirm Add → returns to Dashboard
```

### Detailed Screen Flow

**Flow A — First-time Rule-Based Setup:**

`Tab opened → Method selector → Q1 Sex → Q2 DoB → Q3 Height → Q4 Weight → Q5 Goal → Q6 Activity → Q7 Frequency → Q8 Diet → Algorithm → Plan Summary → Meal Dashboard`

**Flow B — First-time AI Setup:**

`Tab opened → Method selector → AI Chat (conversational) → Plan summary (AI output parsed) → Meal Dashboard`

**Flow C — Daily logging (returning user):**

`Meal Dashboard → tap meal slot → Log Food sheet → Search food → Select result → Confirm portion → Dashboard updates live`

**Flow D — Water logging:**

`Meal Dashboard → tap Water Ring → + glass / + custom → Ring animates fill → Done`

**Flow E — Meal plan regeneration:**

`Meal Dashboard → ⋯ menu → "Regenerate Plan" → Method selector (AI or Quick Setup) → [repeat Flow A or B]`

---

## 7. Data Architecture

### SQLite Tables (local, synced to server)

#### `nutrition_profiles` table

```sql
CREATE TABLE nutrition_profiles (
  id                    TEXT PRIMARY KEY,
  user_id               TEXT NOT NULL,
  plan_type             TEXT,        -- 'ai' | 'rule_based'
  goal                  TEXT,        -- 'lose_fat' | 'build_muscle' | 'maintain' | 'recomp'
  diet_preference       TEXT,        -- 'none' | 'vegetarian' | 'vegan' | 'pescatarian' | 'gluten_free' | 'high_protein'
  sex                   TEXT,        -- 'male' | 'female'
  age                   INTEGER,
  height_cm             REAL,
  weight_kg             REAL,
  activity_level        TEXT,        -- 'sedentary' | 'light' | 'moderate' | 'very_active'
  training_days_per_week INTEGER,
  bmr_kcal              REAL,
  tdee_kcal             REAL,
  target_kcal_training  INTEGER,
  target_kcal_rest      INTEGER,
  protein_g             INTEGER,
  carbs_g               INTEGER,
  fat_g                 INTEGER,
  water_ml              INTEGER,
  created_at            TEXT,
  updated_at            TEXT
);
```

#### `meal_plans` table

```sql
CREATE TABLE meal_plans (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  profile_id      TEXT,
  name            TEXT,            -- e.g. "Training Day Plan"
  day_type        TEXT,            -- 'training' | 'rest'
  total_kcal      INTEGER,
  protein_g       INTEGER,
  carbs_g         INTEGER,
  fat_g           INTEGER,
  created_at      TEXT,
  is_ai_generated INTEGER          -- 0 | 1
);
```

#### `meal_plan_slots` table

```sql
CREATE TABLE meal_plan_slots (
  id              TEXT PRIMARY KEY,
  plan_id         TEXT NOT NULL,
  slot_name       TEXT,            -- 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack 1' etc.
  slot_time       TEXT,            -- '08:00'
  target_kcal     INTEGER,
  target_protein  INTEGER,
  target_carbs    INTEGER,
  target_fat      INTEGER,
  sort_order      INTEGER
);
```

#### `food_log` table

```sql
CREATE TABLE food_log (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  log_date        TEXT,            -- 'YYYY-MM-DD'
  meal_slot       TEXT,            -- 'Breakfast' | 'Lunch' etc.
  food_id         TEXT,
  food_name       TEXT,
  amount_g        REAL,
  kcal            REAL,
  protein_g       REAL,
  carbs_g         REAL,
  fat_g           REAL,
  fibre_g         REAL,
  sodium_mg       REAL,
  logged_at       TEXT
);
```

#### `water_log` table

```sql
CREATE TABLE water_log (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  log_date        TEXT,
  amount_ml       INTEGER,
  logged_at       TEXT
);
```

#### `foods` table (local cache of food database)

```sql
CREATE TABLE foods (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  brand           TEXT,
  kcal_per_100g   REAL,
  protein_per_100g REAL,
  carbs_per_100g  REAL,
  fat_per_100g    REAL,
  fibre_per_100g  REAL,
  sodium_per_100g REAL,
  serving_size_g  REAL,
  serving_name    TEXT,
  is_custom       INTEGER,         -- 0 | 1 (user-created foods)
  created_at      TEXT
);
```

---

## 8. Screen Specifications — UI Design

All screens follow the Iron Log design system defined in `gym-app-ui-spec.md`:
- Background: `#0D0D0D`
- Cards: `#1A1A1A`, 16px radius
- Accent: `#3B82F6` (blue) / `#22C55E` (green for success) / `#F97316` (orange for warnings)
- Typography: Barlow Condensed (headings), Barlow (body), JetBrains Mono (numbers)

---

### Screen M1 — Meal Dashboard (Main Screen)

```
┌────────────────────────────────────────┐
│  NUTRITION              Tue, Apr 15    │
│                                        │
│  ┌──────────────────────────────────┐  │
│  │         CALORIES TODAY           │  │
│  │                                  │  │
│  │    ┌─────────────────────┐       │  │
│  │    │   [ring chart]      │       │  │
│  │    │                     │       │  │
│  │    │     1,248           │       │  │  ← consumed
│  │    │   of 2,168          │       │  │  ← training day target
│  │    │                     │       │  │
│  │    │   920 remaining     │       │  │
│  │    └─────────────────────┘       │  │
│  │                                  │  │
│  │  ┌──────┐  ┌──────┐  ┌──────┐   │  │
│  │  │ 82g  │  │ 118g │  │ 31g  │   │  │
│  │  │  /   │  │  /   │  │  /   │   │  │
│  │  │ 180g │  │ 211g │  │ 67g  │   │  │
│  │  │ PRO  │  │ CARB │  │ FAT  │   │  │
│  │  └──────┘  └──────┘  └──────┘   │  │
│  └──────────────────────────────────┘  │
│                                        │
│  WATER                    1.4 / 3.2 L  │
│  ┌──────────────────────────────────┐  │
│  │  [████████░░░░░░░░░░░░░░░░░░░]   │  │
│  │  [+250ml] [+500ml] [+Custom]     │  │
│  └──────────────────────────────────┘  │
│                                        │
│  MEALS TODAY                           │
│  ┌──────────────────────────────────┐  │
│  │  🌅 Breakfast     480 / 540 kcal │  │
│  │  Greek yoghurt, Oats...    [+ ]  │  │
│  └──────────────────────────────────┘  │
│  ┌──────────────────────────────────┐  │
│  │  ☀️ Lunch          0 / 760 kcal  │  │
│  │  Not logged yet             [+ ] │  │
│  └──────────────────────────────────┘  │
│  ┌──────────────────────────────────┐  │
│  │  🌙 Dinner         0 / 660 kcal  │  │
│  │  Not logged yet             [+ ] │  │
│  └──────────────────────────────────┘  │
│  ┌──────────────────────────────────┐  │
│  │  🍎 Snack           0 / 108 kcal │  │
│  │  Not logged yet             [+ ] │  │
│  └──────────────────────────────────┘  │
│                                        │
│  + Add meal slot                       │
└────────────────────────────────────────┘
```

**Central ring chart specs:**
- Outer ring: calories consumed (blue fill, grey empty)
- Inner display: consumed kcal in JetBrains Mono 36pt
- Below number: "of {target}" in `--text-secondary` 14pt
- "remaining" text in `--accent-green` if > 0, `--accent-red` if over target
- Three macro mini-bars below ring: protein (blue), carbs (amber), fat (orange) — thin horizontal progress bars

**Meal slot cards:**
- Slot name + emoji + target kcal on right
- When empty: `--text-muted` italic "Not logged yet"
- When logged: comma-separated food names (truncated), kcal progress
- `[+]` button: blue pill, 28px, opens Log Food sheet
- Progress bar under each slot: fills as foods are logged

---

### Screen M2 — Log Food (Bottom Sheet)

```
┌────────────────────────────────────────┐
│  ╭──────────────────────────────────╮  │  ← drag handle
│  LOG FOOD — Lunch                      │
│  ┌──────────────────────────────────┐  │
│  │  🔍  Search food or brand...     │  │
│  └──────────────────────────────────┘  │
│                                        │
│  RECENT                                │
│  ┌─────────────────────────────────┐   │
│  │  Greek yoghurt (0%) · 250g      │   │
│  │  138 kcal · P:23g C:9g F:0g ✚  │   │
│  └─────────────────────────────────┘   │
│  ┌─────────────────────────────────┐   │
│  │  Chicken breast (grilled) · 150g│   │
│  │  248 kcal · P:46g C:0g F:5g ✚  │   │
│  └─────────────────────────────────┘   │
│                                        │
│  FREQUENT                              │
│  ┌─────────────────────────────────┐   │
│  │  Rolled oats · 60g              │   │
│  │  228 kcal · P:8g C:38g F:4g ✚  │   │
│  └─────────────────────────────────┘   │
│                                        │
│  MY MEALS (saved combos)               │
│  ┌─────────────────────────────────┐   │
│  │  Pre-workout meal               │   │
│  │  620 kcal · 3 items          ✚  │   │
│  └─────────────────────────────────┘   │
│                                        │
│  [+ Create custom food]                │
└────────────────────────────────────────┘
```

**Sheet height:** 80% of screen, draggable up to full screen
**Search:** Auto-focused. Queries local food cache first, then hits nutrition API if not found
**Recent / Frequent:** Pulled from `food_log` last 30 days (recent) and by frequency (frequent)
**Quick-add button (✚):** Adds with last-used portion. Tap food row to see full detail + portion editor

---

### Screen M3 — Food Detail & Portion Editor

```
┌────────────────────────────────────────┐
│  ← Chicken breast (grilled)            │
│     Cooked weight                      │
├────────────────────────────────────────┤
│  PORTION                               │
│  ┌──────────────────────────────────┐  │
│  │      [─────────────────●]  150g  │  │  ← slider
│  └──────────────────────────────────┘  │
│  [50g] [100g] [150g] [200g] [Custom]   │  ← quick amounts
│                                        │
│  NUTRITIONAL VALUES                    │
│  per 150g selected                     │
│                                        │
│  ┌────────┬─────────┬─────────────┐    │
│  │        │ per 150g│ per 100g    │    │
│  ├────────┼─────────┼─────────────┤    │
│  │Calories│ 248 kcal│ 165 kcal    │    │
│  │Protein │  46.5g  │  31.0g      │    │
│  │Carbs   │   0g    │   0g        │    │
│  │Fat     │   4.5g  │   3.0g      │    │
│  │Fibre   │   0g    │   0g        │    │
│  │Sodium  │ 77mg    │  51mg       │    │
│  └────────┴─────────┴─────────────┘    │
│                                        │
│  [Add to Lunch →]                      │
└────────────────────────────────────────┘
```

**Slider:** real-time updates nutritional table as it moves
**Quick amounts:** pill buttons, pre-set to common serving sizes
**Nutritional table:** both per-selected-amount and per-100g columns for reference

---

### Screen M4 — Weekly Nutrition View

```
┌────────────────────────────────────────┐
│  NUTRITION            [Daily] [Weekly]  │
├────────────────────────────────────────┤
│  WEEK OF APR 14–20                     │
│                                        │
│  CALORIES                              │
│  ┌──────────────────────────────────┐  │
│  │  [bar chart — 7 bars]            │  │
│  │  Mon  Tue  Wed  Thu  Fri  Sat  Sun│  │
│  │  ████ ████ ███  ████ ██   ░    ░ │  │
│  │  2168 2048 1890 2200 980  –    – │  │
│  │         ── target line ──         │  │
│  └──────────────────────────────────┘  │
│                                        │
│  WEEKLY AVERAGE                        │
│  ┌──────────┐  ┌──────────┐           │
│  │  1,857   │  │  2,168   │           │
│  │  avg     │  │  target  │           │
│  └──────────┘  └──────────┘           │
│                                        │
│  MACRO TOTALS THIS WEEK                │
│  Protein   786g   avg 112g/day         │
│  Carbs     898g   avg 128g/day         │
│  Fat       310g   avg 44g/day          │
│                                        │
│  WATER AVERAGE                         │
│  2.4 L/day   (target: 3.2 L)  ⚠️       │
└────────────────────────────────────────┘
```

---

### Screen M5 — Plan Settings / Adjust Targets

```
┌────────────────────────────────────────┐
│  ← NUTRITION TARGETS        [Save]     │
├────────────────────────────────────────┤
│  CALCULATED BASIS                      │
│  BMR: 1,868 kcal (Mifflin-St Jeor)    │
│  TDEE: 2,568 kcal (×1.375 activity)   │
│  Goal adjustment: −400 kcal           │
│                                        │
│  MANUAL OVERRIDES                      │
│  ┌──────────────────────────────────┐  │
│  │  Training day calories           │  │
│  │  ┌──────────────────────────┐    │  │
│  │  │  2,168                   │    │  │
│  │  └──────────────────────────┘    │  │
│  └──────────────────────────────────┘  │
│  ┌──────────────────────────────────┐  │
│  │  Rest day calories               │  │
│  │  ┌──────────────────────────┐    │  │
│  │  │  1,843                   │    │  │
│  │  └──────────────────────────┘    │  │
│  └──────────────────────────────────┘  │
│  ┌──────────────────────────────────┐  │
│  │  Protein target (g)              │  │
│  │  ┌──────────────────────────┐    │  │
│  │  │  180                     │    │  │
│  │  └──────────────────────────┘    │  │
│  └──────────────────────────────────┘  │
│  ┌──────────────────────────────────┐  │
│  │  Carbs target (g)                │  │
│  │  ┌──────────────────────────┐    │  │
│  │  │  211                     │    │  │
│  │  └──────────────────────────┘    │  │
│  └──────────────────────────────────┘  │
│  ┌──────────────────────────────────┐  │
│  │  Fat target (g)                  │  │
│  │  ┌──────────────────────────┐    │  │
│  │  │  67                      │    │  │
│  │  └──────────────────────────┘    │  │
│  └──────────────────────────────────┘  │
│  ┌──────────────────────────────────┐  │
│  │  Water goal (ml)                 │  │
│  │  ┌──────────────────────────┐    │  │
│  │  │  3200                    │    │  │
│  │  └──────────────────────────┘    │  │
│  └──────────────────────────────────┘  │
│                                        │
│  [Recalculate from scratch]            │
└────────────────────────────────────────┘
```

---

## 9. Component Library for Meal Tab

### Calorie Ring

A donut ring chart component, used on the main dashboard.

```
Properties:
  consumed:     number (kcal eaten today)
  target:       number (daily kcal goal)
  ring_width:   16px
  ring_color:   --accent-blue (fill), --bg-elevated (empty track)
  over_budget:  --accent-red fill when consumed > target
  size:         180px diameter
  center_text:  consumed value (JetBrains Mono 36pt)
  sub_text:     "of {target}" (--text-secondary 13pt)
  below_text:   "{remaining} remaining" (green) or "{over} over" (red)
```

### Macro Progress Bars (trio)

Three thin progress bars below the calorie ring.

```
Properties:
  protein_consumed: number (g)
  protein_target:   number (g)
  carbs_consumed:   number (g)
  carbs_target:     number (g)
  fat_consumed:     number (g)
  fat_target:       number (g)

  Each bar:
    Height: 6px
    Border-radius: 3px
    Track: --bg-elevated
    Fills: protein=blue, carbs=amber, fat=orange
    Label above: "PRO 82/180g" in 11pt
```

### Water Meter

A horizontal progress bar with quick-add buttons.

```
Properties:
  consumed_ml:  number
  target_ml:    number

  Bar:
    Height: 10px, full-width
    Fill: --accent-blue
    Border-radius: 5px
    Track: --bg-elevated

  Text right: "{consumed_L} / {target_L} L"
  Quick add buttons: [+250ml] [+500ml] [Custom]
    - Pill style, 32px height
    - Tapping: bar animates fill, number increments
    - Haptic: light impact
```

### Meal Slot Card

A collapsible/expandable card for each meal.

```
Properties:
  slot_name:    string ("Breakfast")
  emoji:        string ("🌅")
  target_kcal:  number
  consumed_kcal:number
  foods:        array (food names)
  is_over:      boolean

  States:
    EMPTY: grey placeholder text, full-width [+] tap target
    PARTIAL: food names listed, progress bar partially filled
    COMPLETE: green checkmark on slot name, bar fully filled
    OVER: orange text on kcal, warning icon

  Tap behaviour:
    → opens Log Food bottom sheet pre-set to this slot
  Long-press:
    → context menu: Edit / Clear slot / Move to different slot
```

---

## 10. UI Design Prompt

Use this prompt with any AI design tool (Claude, v0, Figma AI, Midjourney) to generate high-fidelity screens for the Meal tab.

---

> **Iron Log — Meal & Nutrition Tab UI Prompt**
>
> Design a **dark premium nutrition tracking interface** for a gym app called Iron Log. The Meal tab is the app's nutritional brain — it shows calories, macros, water, and a daily meal plan in a single scrollable view. The aesthetic is the same as the workout section: near-black `#0D0D0D` backgrounds, `#1A1A1A` cards, electric blue `#3B82F6` accent, and Barlow Condensed for all display numbers. Numbers are large and unambiguous — you should be able to read your remaining calories in 0.3 seconds.
>
> **Design these 5 screens:**
>
> **Screen 1 — Nutrition Dashboard (main tab view)**
> At the top: a large donut ring chart showing calories consumed vs. target. The ring is `#3B82F6` for consumed, dark grey for remaining. In the centre: consumed kcal in JetBrains Mono 40pt white, "of 2,168 kcal" in muted grey below, "920 remaining" in `#22C55E` (green). Below the ring: three horizontal mini-bars for protein (blue), carbs (amber), fat (orange) showing grams consumed vs. target. Below that: a water tracker — a single wide horizontal bar in blue with `1.4 / 3.2 L` label on the right, and three pill buttons: `+250ml`, `+500ml`, `Custom`. Below water: meal slot cards — one per meal (Breakfast, Lunch, Dinner, Snack). Each card is `#1A1A1A`, 16px radius, shows the meal name + emoji on the left, kcal progress on the right, food names in muted grey below, and a blue `+` pill button. Logged slots show a thin blue progress bar at the bottom of the card.
>
> **Screen 2 — Method Selector (first-time setup)**
> Full screen, two large equal cards side by side (or stacked on narrow screens). Top card: `✦ AI PLAN` — a description of the conversational AI setup. Bottom card: `⚙ QUICK SETUP` — a description of the 8-question algorithm. Both cards: `#1A1A1A` background, `2px solid #3B82F6` border on hover. Below both cards in muted text: "You can switch methods later in Settings." Clean, no decorative illustrations. Trust-building copy, not sales copy.
>
> **Screen 3 — Quick Setup Question (show Question 5 — Goal)**
> Show the goal selection question. Progress bar at top (5 of 8 segments filled in blue). Question in Barlow Condensed 28pt: "What is your primary goal right now?" Below: a 2×2 grid of tappable cards. Each card: icon (40px, Phosphor), goal name in bold, and a one-line caloric adjustment note in muted text (e.g., "−400 kcal/day"). Selected state: `#3B82F6` 2px border + very subtle blue tint fill. Bottom: `[Continue →]` button, full-width, blue.
>
> **Screen 4 — Log Food Bottom Sheet**
> A bottom sheet taking 80% of screen height. Drag handle at top. Title: "LOG FOOD — Lunch". Search bar with magnifier icon, dark input field. Below: two sections — "RECENT" and "FREQUENT" — each showing 2–3 food rows. Each food row: food name in 14pt white, portion in muted grey, macro pill (e.g., "P:46g C:0g F:5g") in tiny muted text, and a `+` circle button on the right in blue. A "My Meals" section below shows saved food combos. At bottom: a text link "+ Create custom food".
>
> **Screen 5 — Nutrition Plan Summary (post-setup)**
> Shows the calculated plan before the user enters the dashboard. Header: "YOUR NUTRITION PLAN" in Barlow Condensed 32pt. Two stat cards side by side: training day kcal and rest day kcal in JetBrains Mono 36pt. Below: a macro breakdown table with three rows (Protein / Carbs / Fat), each showing grams, kcal, percentage, and a thin coloured progress bar. Below that: water goal in large text. Below that: an estimated weekly progress note ("Estimated: −0.36 kg / week"). Formula credit line in the smallest muted text: "Mifflin-St Jeor BMR + Harris-Benedict activity factor." Two buttons at the bottom: primary `[Looks good — Let's go! →]` in blue, and a secondary text link `[Adjust these numbers]`.
>
> **Design constraints:**
> - All screens: `#0D0D0D` background, `#1A1A1A` cards, `#2A2A2A` borders
> - Accent colours: `#3B82F6` (blue, primary) / `#22C55E` (green, success) / `#F97316` (orange, warning) / `#EF4444` (red, over-budget)
> - Typography: Barlow Condensed (headers, display numbers) / Barlow (body, labels) / JetBrains Mono (all numeric values)
> - Spacing: 8pt grid. Cards have 16px padding internally.
> - Icons: Phosphor Icons (bold weight, 20px inline, 24px standalone)
> - Border radius: 16px cards, 12px buttons, 999px pill chips
> - No white backgrounds anywhere. No light mode. Full dark at all times.
> - Numbers must be immediately readable. If a number is important, it is large.
> - The donut ring on Screen 1 is the hero element — it should feel like the centrepiece of the screen, not one element among many.
> - Motion: the ring should animate fill on page load (arc draws clockwise in 600ms). Water bar fills with a liquid-style ease. Meal slot progress bars fill when food is added.

---

*Iron Log Meal Section Documentation v1.0 — April 2026*
*Part of Iron Log App PRD Series*