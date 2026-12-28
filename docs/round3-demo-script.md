# Round 3 — Demo Script

A ~6-minute walkthrough of the three improvements. Every number shown is produced
live by the deterministic engines — nothing is pre-seeded. The same flow is
automated in `e2e/round3.spec.ts` (5.6 s) if you prefer to run
`npm run test:e2e` instead.

**Setup:** `npm ci && npm run dev`, open the local URL in a desktop browser
(plus a 390 px-wide window or device toolbar for the mobile step).

---

## Part A — Requirement Conflict Intelligence (≈2 min)

1. On the home page, paste into **Client request**:

   > Build an online shop with product search and login. The budget is ₹20,000 and the budget should be ₹45,000. Final delivery deadline is December 30 but final delivery deadline is January 15. Maximum 3 pages are allowed, exactly 5 pages are required.

   Click **Start analysis**, then **Analyze request**.

   *Observed:* a decision-support banner appears above the studio —
   “3 open requirement conflicts”.

2. Click the banner (**Open conflict center →**).

   *Observed:* three cards — `budget`, `timeline`, `numeric` — each
   `confirmed`, `high/medium` severity, with statements A and B side by side.

3. On the first card click **Original context**.

   *Observed:* the original message with the exact quote highlighted
   (`<mark>`) — real character offsets, not a re-typed excerpt.

4. Click **Acknowledge**.

   *Observed:* badge flips to `acknowledged`; the action appears in the card's
   history with a timestamp.

*Optional honesty check:* paste a benign request (“Build a clean website for a
local bakery…”) and analyze — the Conflict Center shows the empty state; the
engine does not invent conflicts.

## Part B — Interactive clarification & brief regeneration (≈2 min)

5. Open **Clarification questions**. On the question
   “What is in scope, and what should explicitly be excluded?” type the answer:

   > Exclude any blog or forum from this build.

   Click **Record answer**.

   *Observed:* the answer card shows the **verbatim** answer as evidence
   (`source answer:…`), a `proposed` badge, the summary “Readiness changes
   from X to Y”, before/after counts, the requirement change list and a
   collapsible **Brief preview — not applied yet**. Nothing in the project has
   changed yet (check the brief: the new constraint is absent).

6. Click **Approve update**.

   *Observed:* one notice — “Update approved…” — and the brief now contains the
   excluded blog/forum requirement; the question disappears; the answer is
   `approved`. Scope Tracker gains a **v2 “Clarification approval”** snapshot.

7. Reload the page, re-select the project.

   *Observed:* answer history, approval, conflict acknowledgement and snapshots
   all persist (export/re-import works the same way via
   Brief → **Download JSON** → Settings → **Import JSON**).

*Optional honesty checks:* answer `ok` → `needs-clarification`, never confirmed;
answer a contradictory budget figure → flagged with a related conflict and
approval blocked while it is open.

## Part C — Scope Change Tracker (≈2 min)

8. Back in the **Analysis studio**, replace the message with:

   > Build an online shop with product search. Remove the login feature. Add online payments. The budget is ₹45,000.

   **Analyze request**, then open **Scope changes**.

   *Observed:* versions **v1 → v2 (Clarification approval) → v3**; press
   **Compare** (follow-up mode). Changes: `Add online payments` → **added**;
   login → **removed** (explicit removal wording); budget → **modified** with
   the factual line “Budget changed from ₹20,000 to ₹45,000.”; product search
   → **unchanged** (“follow-up mode carries it over unchanged”). Each card has
   before/after evidence, qualitative scope/schedule/cost impacts, and
   **Accept change / Reject** buttons.

9. Toggle **Full revision (omissions = removals)** → **Compare** again.

   *Observed:* items absent from v3 now count as removals — the two modes are
   visibly different, and the user chooses which interpretation applies.

10. Click **Export report**.

    *Observed:* a Markdown scope-change report downloads with both versions'
    raw text, every change, evidence quotes and review states.

11. On any version click **Restore as new version** (confirm).

    *Observed:* a new `restored` version appears — history is append-only;
    nothing is deleted.

## Part D — Mobile (≈30 s)

12. At 390 px width, open the navigation drawer (**Open navigation**).

    *Observed:* **Conflict center** and **Scope changes** are reachable from
    the More sheet/drawer and render as single-column views.

---

**Talking points while the pages load**

- Deterministic: same input → same conflict ids, same comparison ids; review
  states survive re-analysis.
- Evidence-first: every quote is a real slice of the original message or the
  verbatim answer; the UI re-validates offsets before highlighting.
- Nothing is auto-applied: proposals are previews, conflicts need review,
  scope changes start `proposed`, restores append.
- Round 2 behaviour untouched: 311 baseline tests still pass (368 total now).
