# Round 3 — Architecture

Branch: `round3-development` · all engines are deterministic and local; no network.

```
┌────────────────────────────────────────────────────────────────────────┐
│ App.tsx — single integration point (atomic patchProject per action)    │
│  analyze()            recordAnswer()        approveProposal()          │
│  rejectProposal()     regenerateProposal()  updateConflict()           │
│  reviewScopeChange()  restoreSnapshot()     recompare()                │
└───────┬───────────────────────┬───────────────────────┬────────────────┘
        │                       │                       │
        ▼                       ▼                       ▼
┌───────────────┐   ┌───────────────────┐   ┌───────────────────────┐
│ engine/       │   │ engine/           │   │ engine/scope          │
│ conflicts/    │◄──│ clarification/    │──►│  createSnapshot       │
│  statements   │   │  processAnswer    │   │  compareSnapshots     │
│  normalize    │   │  rebuildProposal  │   │  (deep-frozen,        │
│  detect       │   │  computeApproval  │   │   content-hash ids)   │
│  merge        │   └─────────┬─────────┘   └───────────┬───────────┘
└──────┬───────┘             │                         │
       │    uses             │  uses                   │  uses
       ▼                     ▼                         ▼
  engine/analyze · readiness · risks · classification · evidence
  services/brief (createBrief, createChecklist)
       │
       ▼
┌──────────────────────────────────────────────┐
│ storage/schema.ts (zod) + projectStore.ts    │
│  migrateProject: defaults + baseline snapshot│
│  STORAGE_KEY = briefready.projects.v1        │
└──────────────────────────────────────────────┘
```

## Determinism

- Conflict ids: `conf-<fnv1a(type|sorted texts)>` — identical inputs give identical
  ids and ordering, so review states survive re-analysis (`mergeConflictRecords`).
- Snapshot ids: `snap-<fnv1a(project|version|rawText)>`; comparison ids:
  `cmp-<fnv1a(project|from|to|mode)>`; change ids: `chg-<fnv1a(kind|key|versions)>`.
- Statement slicing is pure string processing (punctuation + signal rules).
- Timestamps are the only non-deterministic fields; they are never part of identity.

## Evidence model

| Record | Evidence offsets point into | UI reveal |
|---|---|---|
| Requirement (extraction) | the analysed message (`project.rawText`) | Analysis studio highlight |
| Conflict side (requirement) | `project.rawText` | Conflict Center “Original context” |
| Conflict side (statement) | `project.rawText` (clause slice) | same |
| Conflict side (responsibility) | `project.rawText` | same |
| Answer candidate | the verbatim answer (`answer:<id>`) | Questions answer card |
| Scope before/after | the corresponding snapshot’s `rawText` | Scope change cards |

Rendering re-validates `slice(start,end) === quote`; when the message has changed
since detection the UI shows the exact quote and says context is available after the
next analysis — offsets are never re-guessed.

## State machine

```
Conflict:    open → acknowledged → resolved (or dismissed) → open (reopen)
             (every transition appended to history with optional note)

Answer:      unanswered | needs-clarification | recorded → proposed → approved | rejected
             vague/unsupported/duplicate/contradictory ──► needs-clarification (no proposal)

Proposal:    pending ──approve──► approved (applied, appliedAt set)
                 └──reject────► rejected
             stale (basedOnUpdatedAt ≠ project.updatedAt) → Regenerate → pending (fresh stamp)

ScopeChange: proposed → accepted | rejected → proposed (reset)
             (review records a decision; history itself is never rewritten —
              restoring a version appends a NEW snapshot)

Snapshot:    initial → revision → … (append-only; restore = new `restored` version)
```

## Atomicity

Every user action maps to **one** `patchProject` call:

- `analyze` → rawText, analysis, brief, tasks, questions, conflicts, snapshots,
  comparisons together;
- `recordAnswer` → answers, proposals, conflicts together (proposal stamped with
  the exact `updatedAt` this patch writes, so it is fresh, not self-staled);
- `approveProposal` → analysis, brief, tasks, questions, answers, proposals,
  conflicts, new snapshot + comparison, brief history together;
- conflict review / scope review / restore / recompare → their arrays only.

`patchProject` always bumps `updatedAt` (explicit stamp honoured when provided),
which is exactly what makes every other pending proposal **stale** after any real
change — previews can never be applied to a state they were not built against.

## Data added to `Project`

```ts
snapshots?: RequirementSnapshot[]   // immutable accepted states (v1 baseline via migration)
comparisons?: ScopeComparison[]     // stored diffs (review state lives here)
conflicts?: ConflictRecord[]        // detection results + review history
answers?: AnswerRecord[]            // verbatim client answers + validation
proposals?: ProposedUpdate[]        // preview-only updates until approved
briefHistory?: BriefVersion[]       // previous briefs preserved on regeneration
```

All optional in the Zod schema so Round 1/2 payloads load unchanged; `migrateProject`
defaults them on load and creates the baseline snapshot for analysed projects.

## Language handling

- Conflict/answer extraction reuses the Round 2 multilingual pipeline
  (`en` full, `hi` full, `kn` extraction, unsupported → honest refusal).
- Normalization signals cover digits, `₹/$/€`, English month names, negation words
  in en/hi/kn, and the Devanagari danda `।` as a sentence boundary.
- Capability claims are documented per language in
  [`round3-limitations.md`](round3-limitations.md) — full conflict intelligence is
  only claimed for the languages actually tested.
