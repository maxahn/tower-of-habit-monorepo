### Tower Animation

Context: When a user completes their habit, we need visual feedback of their contribution to the tower. However, a block is technically not added until all members of the group have completed their habit for the time period (a "period" in domain terms). The in-progress visual is called the **forming block** (see GLOSSARY.md).

All animation work targets the test screen at `apps/mobile/app/animation-test.tsx`. No production integration into `TowerVisual` / `tower-home.tsx` yet.

---

## Existing concept variants (keep all)

Six forming-block concepts already exist and should be retained for comparison:

| Concept      | Component                    | Visual metaphor                           |
| ------------ | ---------------------------- | ----------------------------------------- |
| Layer-cake   | `forming-block.tsx`          | Colored stripes slide in per member       |
| Block-drop   | `forming-block-drop.tsx`     | Preview hovers, bobs, drops on complete   |
| Ember        | `forming-block-ember.tsx`    | Dim ember glows brighter with completions |
| Gravity-well | `forming-block-gravity.tsx`  | Floating orbs slam down together          |
| Molten-pour  | `forming-block-pour.tsx`     | Liquid fills a mold from bottom           |
| Scaffold     | `forming-block-scaffold.tsx` | 3D-ish faces fill in per member           |

---

## Drop-merge model (new primary concept)

The core new animation to implement. Blocks drop **per-member** as each person completes their habit, and merge into a single forming block.

### Per-member drop

When a member's standing changes from `short` to `met` (driven by `PeriodPreviewResponse.members[].standing`):

1. A **ghost block** fades in at the top of the screen in the member's assigned color at ~25% opacity
2. The ghost block drops from the top and lands on the tower with a **soft/gentle settle** (no heavy effects)
3. If a forming block already exists from a prior member, the new block **merges** into it

Only members with standing `met` trigger drops. Members with `excused` or `excluded` standing are invisible in the animation.

### Merge animation (3 variants to implement)

| Variant                 | Behavior                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------ |
| **Impact merge**        | New block drops onto the same position; on impact, both flash and become one merged block        |
| **Phase-through**       | New block drops, passes through the top of the existing block; existing block updates appearance |
| **Stack-then-compress** | New block lands on top briefly, then both compress into a single block                           |

### Color representation (3 variants to implement)

| Variant               | Behavior                                                                                       |
| --------------------- | ---------------------------------------------------------------------------------------------- |
| **Vertical stripes**  | Each member gets a vertical stripe, added left-to-right in completion order                    |
| **Horizontal layers** | Each member adds a horizontal band, stacked bottom-to-top                                      |
| **Blended**           | All contributing members' colors are HSL-averaged into one color (uses existing `blendColors`) |

Merge style and color style are **independent controls** in the test UI — any combination should work (3 x 3 = 9 combos).

### Progressive change

As more members merge in, the block changes along two axes:

- **Opacity ramp**: ~25% (1 of N members) linearly approaching 100% (N of N)
- **Color accumulation**: each new member's color appears via the selected color variant

### Final merge (all active members met)

When the last active member completes:

- The final block drops with a **heavy landing** — the "concrete slab thunk" feel
- **No bounce** — the block stops dead on impact
- Heavy impact effects play (subject to tweakable controls):
  - Shockwave ring (expanding/fading ring from impact point)
  - Tower shake (short, 2-3 frame vertical shake of existing stack)
- Block snaps to 100% opacity with a brief **solidification flash** (scale pulse + glow burst)
- The solidified block becomes a permanent tower block

Per-member drops get the soft landing; only the final merge gets the full impact treatment. This creates a clear hierarchy: soft thuds building up to one satisfying THUNK.

### Shield-consumed survive

When a period survives because a streak shield was consumed (not all members met, but `shieldCount > 0` absorbs the collapse): the block solidifies with a **subtle golden shimmer / translucent shield overlay** instead of the standard solidification flash. Communicates "that was close" without a whole separate animation path.

---

## Wobble state

When the period enters `wobbling` status (deadline approaching, at least one member still `short`):

- The forming block **literally wobbles/trembles**
- **Progressive escalation**: gentle sway when wobble starts, escalating to urgent trembling as the deadline approaches
- Wobble intensity is proportional to time remaining in the wobble window (`wobbleLeadMinutes`, default 120min)

---

## Collapse animation (5 variants to implement)

A collapse happens when a live member fails to meet quota and no shields remain. All five styles should be selectable in the test UI:

| Style                     | Behavior                                                                        |
| ------------------------- | ------------------------------------------------------------------------------- |
| **Crumble**               | Blocks disintegrate top-to-bottom into particles/dust, staggered per block      |
| **Topple**                | Tower tilts to one side and falls over as a unit, blocks scattering             |
| **Sink**                  | Tower sinks downward, blocks compressing into each other, ending in a flat line |
| **Shatter**               | Blocks crack and fly apart radially from the center                             |
| **Fade-wobble** (current) | Fade out + horizontal wobble + slide down (600ms)                               |

### Partial block on collapse (3 variants to implement)

If a partially-formed ghost block exists when a collapse occurs (some but not all members completed), three behaviors to test:

| Variant          | Behavior                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| **Participates** | The ghost block collapses along with the tower — partial work is lost with everything else       |
| **Rejects**      | The ghost block cracks/fades/flies apart on its own first, then the tower collapse plays beneath |
| **Dissolves**    | The ghost block quietly fades away, then the collapse plays on the real tower blocks             |

---

## Impact effect controls

The test UI should include **independent toggles** for each impact effect, allowing different combinations to be compared:

- Shockwave ring: on/off
- Scatter particles: on/off
- Tower shake: on/off
- Rotation during fall: on/off

Bounce is permanently removed (no toggle).

---

## Feedback

- **Haptics**: medium impact on final block landing, heavy on collapse start. No haptics on per-member soft landings.
- **Audio**: none for now. Can be layered on later without changing animation architecture.

---

## Test screen organization

The test screen (`apps/mobile/app/animation-test.tsx`) should provide:

1. All 6 existing concept variants (retained as-is)
2. The new drop-merge concept with:
   - Picker for merge style (impact / phase-through / stack-then-compress)
   - Picker for color style (vertical stripes / horizontal layers / blended)
   - Toggles for impact effects (shockwave, particles, shake, rotation)
3. Collapse section with:
   - Picker for collapse style (crumble / topple / sink / shatter / fade-wobble)
   - Picker for partial-block behavior (participates / rejects / dissolves)
4. Member controls (toggle individual members met/short, adjust member count)
5. Trigger buttons (survive, collapse, wobble)

---

## Implementation order

1. Add "Forming block" to `GLOSSARY.md`
2. Build the drop-merge concept component with merge and color variants
3. Implement the 5 collapse style variants
4. Implement partial-block-on-collapse variants
5. Add wobble state progressive animation
6. Add shield-consumed shimmer variant
7. Wire up test screen controls (pickers, toggles, triggers)
8. Add haptic feedback to final landing and collapse
