# Topologie — Design Rubric & Loop

The bar: **world-class, award-winning** (Teenage Engineering × Vercel × Linear × MoMA).
This is what every iteration scores against. Pass = all GATES green **and** two consecutive
critic rounds surface no new blocker/high findings.

---

## The loop

1. **capture** — screenshot every surface × breakpoint × state (1440 / 768 / 390) to files.
2. **critic panel** — parallel adversarial critics, one lens each, read the screenshots + source,
   score against this rubric, return findings: `severity · surface · problem · concrete fix`.
3. **synthesize** — dedupe, prioritize, implement the high-value fixes (taste lives here).
4. **verify** — re-capture, confirm each fix, console clean, re-score.
5. **repeat** until two rounds pass clean (loop-until-dry), not a fixed count.

Severity: **blocker** (broken / embarrassing) · **high** (clearly below world-class) ·
**medium** (noticeable polish) · **nit** (substrate-level).

---

## Scoring (Awwwards-weighted)

- **Design — 40.** Visual quality, hierarchy, the *feeling*. Does it look inevitable?
- **Usability — 30.** Fast, legible, obvious navigation, real responsive, accessible.
- **Creativity — 20.** Bold choices that *serve* the work (the eye-portal, the living engine,
  the lobby/gallery threshold). Risk that earns its place.
- **Content — 10.** Real content, no lorem. Sharp, brand-true copy. Content feels *designed in*.

---

## Riley's convictions = hard rules (auto-fail if violated)

1. **Restraint.** Every element earns its existence. If it pulls focus from the content, cut it.
2. **System over style.** No ad-hoc values — every color/size/space/weight/duration is a token.
   Raw hex / raw px / raw weight / raw ms in code = a finding.
3. **Organic motion.** Prime-number intervals (3/5/7/11s), independent breathing, never a visible loop.
   Earned motion only — no decorative animation.
4. **Type carries identity.** Mono DNA; labels = mono + extreme tracking (≥.05em) + uppercase + small.
   Headlines light (200–400, **never 600+**). Hierarchy from size + opacity, not weight.
   **Intentional, grid-justified placement — never default-centered without reason.**
5. **Color is a scalpel.** Monochromatic by default; **one accent (celadon) is the ceiling**;
   decorative color forbidden. Tier-3 test: strip the accent — comprehension must survive.
   No `#000`, no `#fff`.
6. **Space communicates.** Whitespace is structural; sections separate by silence, not rules.
   A divider added "because it needs separation" gets removed.
7. **Dark is native.** (Light is the brand/lobby face; the gallery is dark. Both must be world-class.)
8. **Substrate detail — REQUIRED.** Every surface carries ≥1 layer that rewards close attention and
   breathes at a biological rhythm (a living border, a murmur-dot, text-as-light, a settling stagger).
   Competent-but-lifeless = a high finding.
9. **Notation register.** Arrow `→`, crosshair `+`, brackets `[ ]`, zero-padded index `01/02`, em dash `—`.
10. **Five states** per interactive element (resting/hover/focus/active/disabled) — never browser defaults.

---

## Technical gates (binary pass/fail)

- [ ] **Console clean** — zero errors/warnings on every surface.
- [ ] **Responsive** — 390 / 768 / 1440 / 1920: no horizontal overflow, nav works, nothing clipped.
- [ ] **Contrast** — body + UI text meets WCAG AA (4.5:1; 3:1 for large). Celadon-on-surface checked.
- [ ] **Keyboard + focus** — every control reachable; visible `:focus-visible`; portal/museum escapable.
- [ ] **Reduced-motion** — `prefers-reduced-motion` honored; the eye-portal + engine degrade gracefully.
- [ ] **Real content** — no lorem; counts/credits/prices are real.
- [ ] **Performance** — fonts load without FOUC; the 820/343-piece gallery stays smooth (lazy art holds).
- [ ] **Semantics** — landmarks, headings in order, alt/aria where needed.

---

## Surfaces in scope (the website-in-a-window + the gallery)

lobby (1-bit): **Home · Shop · Product · Minds · Marginalia · Charter** ·
threshold: **the eye-portal** · gallery (dark): **the Machine Museum · a piece** · **LIMEN**.

---

*Iteration log lives below — newest first.*
