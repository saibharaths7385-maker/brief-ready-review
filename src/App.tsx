import { useCallback, useEffect, useMemo, useState, lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import type {
  Analysis, ClarificationQuestion, ConflictReviewStatus, PageName, Project,
  ProjectType, ScopeReviewState, SpeechProvenance,
} from './types';
import { makeId } from './utils/id';
import { loadProjects, saveProjects } from './storage/projectStore';
import { analyzeRequest, resyncAnalysis } from './engine/analyze';
import { createBrief, createChecklist, tokenOverlap } from './services/brief';
import {
  applyConflictResolution, detectConflicts, mergeConflictRecords,
  replayConflictResolutions, restoreConflictResolution,
  type ConflictChoice,
} from './engine/conflicts';
import {
  applyAcceptedChange, compareSnapshots, createSnapshot, latestSnapshot, latestAcceptedSnapshot,
  nextSnapshotVersion, snapshotMatchesCurrent,
} from './engine/scope';
import { describePublish, publishApprovedAnalysis } from './engine/scope/publish';
import { computeApproval, processAnswer, rebuildProposal } from './engine/clarification';
import Layout from './components/shell/Layout';
/* Pages are lazy-loaded (M14): the shell paints instantly, page code streams in. */
const OverviewPage = lazy(() => import('./pages/OverviewPage'));
const WorkspacePage = lazy(() => import('./pages/WorkspacePage'));
const AnalysisStudioPage = lazy(() => import('./pages/AnalysisStudioPage'));
const BriefEditorPage = lazy(() => import('./pages/BriefEditorPage'));
const DeliverablesPage = lazy(() => import('./pages/DeliverablesPage'));
const QuestionsPage = lazy(() => import('./pages/QuestionsPage'));
const RisksPage = lazy(() => import('./pages/RisksPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const ConflictCenterPage = lazy(() => import('./pages/ConflictCenterPage'));
const ScopeTrackerPage = lazy(() => import('./pages/ScopeTrackerPage'));
import { I18nProvider } from './i18n';
import { loadSettings, saveSettings, applySettings, watchSystemTheme, type AppSettings } from './settings';

function newProject(rawText = ''): Project {
  const now = new Date().toISOString();
  return {
    id: makeId('project'),
    name: rawText.trim().split(/\s+/).slice(0, 6).join(' ') || 'Untitled project',
    createdAt: now, updatedAt: now, rawText, projectTypeOverride: null,
    analysis: null, brief: null, tasks: [], questions: []
  };
}
/**
 * Regenerate the checklist from the accepted requirements.
 *
 * Rules (the previous version broke the first three):
 *  - wording always comes from the CURRENT requirement, never from the old task;
 *  - completion survives only if what the task asserts did not change
 *    (`contentHash`); a reworded requirement resets the tick and says why;
 *  - user notes are carried across every regeneration;
 *  - tasks whose requirement disappeared are dropped;
 *  - tasks the user added by hand are kept verbatim at the end.
 */
export function mergeTasks(oldTasks: Project['tasks'], generated: Project['tasks']): Project['tasks'] {
  const byRequirementId = new Map(oldTasks.filter(t => t.sourceRequirementId).map(t => [t.sourceRequirementId!, t]));
  const byKey = new Map(oldTasks.filter(t => t.requirementKey).map(t => [t.requirementKey!, t]));
  const byCategory = new Map<string, Project['tasks']>();
  for (const task of oldTasks) {
    const old = task as Project['tasks'][number];
    if (!old.requirementKey) continue;
    const category = old.requirementKey.split('|')[0];
    byCategory.set(category, [...(byCategory.get(category) ?? []), old]);
  }
  const used = new Set<string>();

  const kept: Project['tasks'] = generated.map(task => {
    const exactId = task.sourceRequirementId ? byRequirementId.get(task.sourceRequirementId) : undefined;
    const exactKey = task.requirementKey ? byKey.get(task.requirementKey) : undefined;
    const matched = exactId ?? exactKey;
    if (matched) {
      used.add(matched.id);
      const changed = Boolean(matched.contentHash) && Boolean(task.contentHash) && matched.contentHash !== task.contentHash;
      return {
        ...task,
        done: changed ? false : matched.done,
        ...(matched.userNote ? { userNote: matched.userNote } : {}),
        ...(changed ? { invalidated: true, previousWording: matched.title } : {}),
      };
    }
    /* Same category, similar wording: the requirement was reworded. Take the
       new wording, keep the reviewer's note, and invalidate the tick. */
    const category = task.requirementKey?.split('|')[0];
    const candidates = (category ? byCategory.get(category) ?? [] : []).filter(t => !used.has(t.id));
    let best: Project['tasks'][number] | undefined;
    let bestScore = 0;
    for (const candidate of candidates) {
      const score = tokenOverlap(candidate.title, task.title);
      if (score > bestScore) { best = candidate; bestScore = score; }
    }
    if (best && bestScore >= 0.6) {
      used.add(best.id);
      return {
        ...task,
        done: false,
        ...(best.userNote ? { userNote: best.userNote } : {}),
        invalidated: true,
        previousWording: best.title,
      };
    }
    return task;
  });

  const generatedKeys = new Set(generated.map(t => t.requirementKey).filter(Boolean));
  const userTasks = oldTasks
    .filter(t => (t.userAdded || (!t.sourceRequirementId && !t.requirementKey)) && !generatedKeys.has(t.requirementKey))
    .map(t => ({ ...t, userAdded: true }));
  return [...kept, ...userTasks];
}
export function normalizeQuestion(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
/** Preserves user-edited and user-added requirements across re-analysis. */
export function mergeAnalysis(previous: Project['analysis'], next: NonNullable<Project['analysis']>): NonNullable<Project['analysis']> {
  if (!previous) return next;
  const editedByStart = new Map(
    previous.requirements.filter(r => r.source === 'user' && r.evidence).map(r => [r.evidence!.start, r])
  );
  const requirements = next.requirements.map(r => {
    const edited = r.evidence ? editedByStart.get(r.evidence.start) : undefined;
    return edited ? { ...edited, category: r.category } : r;
  });
  const userAdded = previous.requirements.filter(r =>
    r.source === 'user' && !r.evidence && !next.requirements.some(n => n.id === r.id)
  );
  return { ...next, requirements: [...requirements, ...userAdded] };
}
/** Keeps user-edited questions, honours removals, and drops duplicates. */
export function mergeQuestions(previous: Project['questions'], generated: Project['questions'], removed: string[]): Project['questions'] {
  const removedKeys = new Set(removed);
  const seen = new Set<string>();
  const result: Project['questions'] = [];
  for (const question of [...generated, ...previous.filter(q => q.edited)]) {
    const key = normalizeQuestion(question.text);
    if (!key || seen.has(key) || removedKeys.has(key)) continue;
    seen.add(key);
    result.push(question);
  }
  return result;
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>(() => loadProjects());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [page, setPage] = useState<PageName>('overview');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [notice, setNotice] = useState('');
  const active = useMemo(() => projects.find(p => p.id === activeId) ?? null, [projects, activeId]);

  useEffect(() => {
    const result = saveProjects(projects);
    if (!result.ok && projects.length) setNotice(result.error ?? 'Could not save local projects.');
  }, [projects]);

  /* Settings: persist + apply to <html>, and keep 'system' theme live. */
  useEffect(() => {
    saveSettings(settings);
    applySettings(settings);
  }, [settings]);
  useEffect(() => watchSystemTheme(() => setSettings(current => ({ ...current }))), []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const patchSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings(current => ({ ...current, ...patch }));
  }, []);

  const patchProject = (id: string, patch: Partial<Project>) => {
    /* An explicit updatedAt lets proposal previews stamp the exact state they
     * were built against (otherwise the patch itself would stale them). */
    const updatedAt = patch.updatedAt ?? new Date().toISOString();
    setProjects(previous => previous.map(p => p.id === id ? { ...p, ...patch, updatedAt } : p));
  };
  const createAndOpen = (raw = '') => {
    const project = newProject(raw);
    setProjects(previous => [project, ...previous]);
    setActiveId(project.id);
    setPage('analysis');
  };
  const navigate = (target: PageName) => {
    if ((target === 'analysis' || target === 'brief') && !active) {
      const project = newProject();
      setProjects(previous => [project, ...previous]);
      setActiveId(project.id);
    }
    /* A notice describes what just happened on one page; it must not follow the
       reader to another page (screenshots of the conflict center used to carry
       "Analysis complete" from the studio). */
    setNotice('');
    setPage(target);
  };
  const switchProject = (id: string) => {
    setActiveId(id);
    const target = projects.find(p => p.id === id);
    setPage(target?.analysis ? 'brief' : 'analysis');
  };
  const analyze = (project: Project, text: string, override: ProjectType | null, provenance?: SpeechProvenance) => {
    try {
      const briefLang = settings.briefLocale;
      const raw = analyzeRequest(text, override, project.id, briefLang, { fromSpeech: Boolean(provenance) });
      let result = mergeAnalysis(project.analysis, raw);
      /* V06: keep the speech provenance with the analysis so evidence from a
         dictated message is labelled instead of silently looking typed. */
      if (provenance) result.speechProvenance = provenance;
      /* The accepted version is the last non-draft snapshot; `project.rawText`
       * is live-edited by the studio, so it cannot be the comparison basis. */
      const parent = latestAcceptedSnapshot(project);
      const acceptedText = parent?.rawText ?? (project.analysis ? project.rawText ?? '' : '');
      const sameMessage = Boolean(parent)
        ? acceptedText.trim() === text.trim()
        : false;
      const acceptedParent = parent ?? latestSnapshot(project);
      const mustReview = Boolean(project.analysis) && !sameMessage;

      if (mustReview) {
        /* ── Draft path ──────────────────────────────────────────────────
         * The revised request is analysed into a DRAFT. Nothing in the
         * accepted state — requirements, brief, checklist, readiness — moves
         * until the reviewer approves the changes and publishes them. */
        const snapshots = [...(project.snapshots ?? [])];
        let comparisons = [...(project.comparisons ?? [])];
        const snapshot = createSnapshot({
          projectId: project.id,
          version: nextSnapshotVersion(project),
          rawText: text,
          sourceRef: `message:${project.id}`,
          requirements: result.requirements,
          analysis: result,
          readinessScore: result.readiness.score,
          brief: project.brief ?? null,
          parentSnapshotId: acceptedParent?.id,
          changeStatus: 'draft',
        });
        snapshots.push(snapshot);
        const comparison = acceptedParent
          ? compareSnapshots(acceptedParent, snapshot, { projectId: project.id, mode: 'follow-up' })
          : undefined;
        if (comparison) comparisons = [...comparisons, comparison];
        patchProject(project.id, {
          draft: {
            id: makeId('draft'),
            createdAt: new Date().toISOString(),
            rawText: text,
            analysis: result,
            comparisonId: comparison?.id ?? '',
            snapshotId: snapshot.id,
          },
          snapshots,
          comparisons,
          composer: undefined,
        });
        setPage('scope');
        setNotice(
          comparison
            ? `Revision analysed as a draft — ${comparison.counts.added} added, ${comparison.counts.modified} modified, ${comparison.counts.removed} removed. Review the changes; nothing enters the brief until you publish.`
            : 'Revision analysed as a draft. Review the changes before publishing them into the brief.',
        );
        return;
      }

      /* ── Accepted path ─────────────────────────────────────────────────── */
      /* Re-detect first, then replay saved choices before deriving any accepted
         brief/checklist/questions from this analysis. */
      let conflicts = mergeConflictRecords(
        project.conflicts ?? [],
        detectConflicts(result.requirements, result.responsibilities ?? [], text),
      );
      const replayed = replayConflictResolutions(result, conflicts);
      result = replayed.analysis;
      conflicts = replayed.conflicts;
      /* Fix K: a user-edited brief is never overwritten by regeneration. */
      const brief = project.brief?.userEdited ? project.brief : createBrief(result, project.name || 'Project Brief', briefLang);
      const tasks = mergeTasks(project.tasks, createChecklist(result));
      const questions = mergeQuestions(project.questions, result.questions, project.removedQuestions ?? []);
      /* Round 3: every accepted analysis becomes an immutable snapshot, with a
       * comparison against the previous version (skipped for identical input). */
      const snapshots = [...(project.snapshots ?? [])];
      let comparisons = [...(project.comparisons ?? [])];
      const previousAccepted = latestAcceptedSnapshot(project);
      let currentSnapshotId = previousAccepted?.id;
      if (!snapshotMatchesCurrent(previousAccepted, text, result.requirements)) {
        const snapshot = createSnapshot({
          projectId: project.id,
          version: nextSnapshotVersion(project),
          rawText: text,
          sourceRef: `message:${project.id}`,
          requirements: result.requirements,
          analysis: result,
          readinessScore: result.readiness.score,
          brief,
          parentSnapshotId: previousAccepted?.id,
          changeStatus: previousAccepted ? 'revision' : 'initial',
        });
        snapshots.push(snapshot);
        currentSnapshotId = snapshot.id;
        if (previousAccepted) {
          comparisons = [
            ...comparisons.filter((c) => !(c.fromSnapshotId === previousAccepted.id && c.toSnapshotId === snapshot.id && c.mode === 'follow-up')),
            compareSnapshots(previousAccepted, snapshot, { projectId: project.id, mode: 'follow-up' }),
          ];
        }
      }
      if (currentSnapshotId) {
        conflicts = conflicts.map((conflict) => conflict.status === 'resolved' && conflict.resolution
          ? { ...conflict, resolution: { ...conflict.resolution, snapshotId: currentSnapshotId } }
          : conflict);
      }
      patchProject(project.id, {
        rawText: text, composer: undefined, projectTypeOverride: override, analysis: result, brief, tasks,
        questions, conflicts, snapshots, comparisons, draft: undefined,
      });
      setNotice('Analysis complete. Review evidence and unanswered questions before sharing the brief.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Analysis failed.');
    }
  };

  /**
   * Publish the draft: the approved working copy becomes the accepted state.
   * Risks, missing information, questions, readiness, checklist and brief are
   * all re-derived from the same requirements in one patch; the draft snapshot
   * is relabelled `revision` and its comparison is kept as history.
   */
  /**
   * Publishing applies ONLY the changes the reviewer approved. Rejected and
   * still-undecided changes never enter the accepted state, and the accepted
   * requirements inherited from the previous version keep their exact quotes.
   */
  const publishDraft = (project: Project, note?: string, comparisonOverride?: Project['comparisons']) => {
    const draft = project.draft;
    if (!draft || !project.analysis) return;
    const comparison = (comparisonOverride ?? project.comparisons ?? [])
      .find((cmp) => cmp.id === draft.comparisonId) ?? null;
    const plan = publishApprovedAnalysis({
      accepted: project.analysis,
      draft: draft.analysis,
      comparison,
      draftText: draft.rawText,
      acceptedText: project.rawText,
    });
    let accepted = resyncAnalysis(
      { ...plan.analysis, questions: draft.analysis.questions },
      draft.rawText,
      settings.briefLocale,
    );
    let conflicts = mergeConflictRecords(
      project.conflicts ?? [],
      detectConflicts(accepted.requirements, accepted.responsibilities ?? [], draft.rawText),
    );
    const replayed = replayConflictResolutions(accepted, conflicts);
    accepted = resyncAnalysis(replayed.analysis, draft.rawText, settings.briefLocale);
    conflicts = replayed.conflicts.map((conflict) => conflict.status === 'resolved' && conflict.resolution
      ? { ...conflict, resolution: { ...conflict.resolution, snapshotId: draft.snapshotId } }
      : conflict);
    const tasks = mergeTasks(project.tasks, createChecklist(accepted));
    const questions = mergeQuestions(project.questions, accepted.questions, project.removedQuestions ?? []);
    let brief = project.brief ?? null;
    let briefHistory = project.briefHistory ?? [];
    if (brief && !brief.userEdited) {
      const next = createBrief(accepted, project.name || 'Project Brief', brief.language ?? settings.briefLocale);
      const signature = (b: NonNullable<Project['brief']>) =>
        JSON.stringify([b.title, b.overview, (b.sections ?? []).map((x) => [x.id, x.title, x.content])]);
      if (signature(next) !== signature(brief)) {
        briefHistory = [...briefHistory, { id: makeId('briefver'), at: new Date().toISOString(), reason: 'Scope revision published', brief }];
        brief = next;
      }
    }
    const snapshots = (project.snapshots ?? []).map((snap) =>
      snap.id === draft.snapshotId
        ? {
            ...snap, changeStatus: 'revision' as const, label: note ?? 'Published revision',
            analysis: accepted, requirements: accepted.requirements,
            readinessScore: accepted.readiness.score,
          }
        : snap,
    );
    patchProject(project.id, {
      analysis: accepted, rawText: draft.rawText, composer: undefined, tasks, questions, conflicts,
      snapshots, brief, briefHistory, draft: undefined,
      comparisons: comparisonOverride ?? project.comparisons,
    });
    setNotice(`Revision published. ${describePublish(plan)} The brief, checklist, risks, questions and readiness describe the approved requirements.`);
  };

  /**
   * Bulk approval is an explicit, single, confirmed action: every undecided
   * change is marked accepted in the same patch that publishes them, so the
   * reviewer never gets a half-applied revision.
   */
  const approveAllAndPublish = (project: Project) => {
    const draft = project.draft;
    if (!draft) return;
    const comparisons = (project.comparisons ?? []).map((cmp) =>
      cmp.id !== draft.comparisonId
        ? cmp
        : { ...cmp, changes: cmp.changes.map((ch) => (ch.review === 'proposed' ? { ...ch, review: 'accepted' as const } : ch)) },
    );
    publishDraft(project, 'All remaining changes approved and published', comparisons);
  };

  /** Discard the draft: the accepted project stays exactly as it was. */
  const discardDraft = (project: Project) => {
    const draft = project.draft;
    if (!draft) return;
    patchProject(project.id, {
      draft: undefined,
      snapshots: (project.snapshots ?? []).filter((snap) => snap.id !== draft.snapshotId),
      comparisons: (project.comparisons ?? []).filter((cmp) => cmp.id !== draft.comparisonId),
    });
    setNotice('Draft discarded. The accepted requirements, brief, checklist and readiness are unchanged.');
  };

  /* ── Round 3: clarification answers, proposals and approval ───────── */

  const recordAnswer = (
    project: Project, question: ClarificationQuestion, text: string, provenance?: SpeechProvenance,
  ) => {
    try {
      const { answer, conflicts, proposal } = processAnswer(
        project, question, text, new Date().toISOString(), Boolean(provenance),
      );
      /* §7: a dictated answer carries the transcript version it came from. */
      if (provenance) answer.speechProvenance = provenance;
      const mergedConflicts = mergeConflictRecords(
        project.conflicts ?? [],
        [...(project.conflicts ?? []), ...conflicts],
      );
      const answers = [...(project.answers ?? []).filter((a) => a.id !== answer.id), answer];
      const proposals = proposal
        ? [...(project.proposals ?? []).filter((p) => p.id !== proposal.id), proposal]
        : project.proposals ?? [];
      /* One atomic patch: the answer, its conflicts and the preview proposal.
       * The proposal is stamped with the updatedAt this patch writes, so it
       * is valid immediately and only goes stale after a later real change. */
      const stamp = new Date().toISOString();
      if (proposal) proposal.basedOnUpdatedAt = stamp;
      patchProject(project.id, { answers, proposals, conflicts: mergedConflicts, updatedAt: stamp });
      if (answer.status === 'proposed') {
        setNotice('Answer recorded. Review the proposed update — nothing changes until you approve it.');
      } else if (answer.status === 'needs-clarification') {
        setNotice(`Answer recorded with ${answer.validation.issues.length} clarification flag${answer.validation.issues.length === 1 ? '' : 's'} — not auto-confirmed.`);
      } else if (answer.status === 'unanswered') {
        setNotice('Nothing recorded: write an answer first.');
      } else {
        setNotice('Answer recorded.');
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not record the answer.');
    }
  };

  const approveProposal = (project: Project, proposalId: string, opts: { replaceBrief?: boolean } = {}) => {
    try {
      const state = computeApproval(project, proposalId, {
        replaceBrief: opts.replaceBrief, briefLocale: settings.briefLocale,
      });
      if (!state.ok) {
        setNotice(
          state.error === 'stale'
            ? 'This proposal is stale — the project changed after it was built. Regenerate it to continue.'
            : state.error === 'conflicts-open'
              ? 'Resolve the related conflict first — contradictory answers are never auto-approved.'
              : state.error === 'already-reviewed'
                ? 'This proposal has already been reviewed.'
                : 'Proposal not found.',
        );
        return;
      }
      const proposal = (project.proposals ?? []).find((p) => p.id === proposalId)!;
      const parent = latestSnapshot(project);
      let merged: Analysis = {
        ...project.analysis!,
        requirements: state.requirements!,
        ambiguities: state.ambiguities ?? project.analysis!.ambiguities,
        missing: state.missing!,
        questions: state.questions!,
        risks: state.risks!,
        readiness: state.readiness!,
      };
      let conflicts = mergeConflictRecords(
        project.conflicts ?? [],
        detectConflicts(state.requirements!, merged.responsibilities ?? [], project.rawText),
      );
      const replayed = replayConflictResolutions(merged, conflicts);
      const replayChanged = replayed.analysis !== merged;
      const derived = replayChanged
        ? refreshDerived(project, replayed.analysis, 'Conflict decision replayed during clarification approval')
        : null;
      merged = derived?.analysis ?? replayed.analysis;
      conflicts = replayed.conflicts;
      const nextBrief = derived?.brief ?? state.brief ?? project.brief;
      /* Snapshot of the newly accepted state (history is append-only). */
      const snapshot = createSnapshot({
        projectId: project.id,
        version: nextSnapshotVersion(project),
        rawText: project.rawText,
        sourceRef: `message:${project.id}`,
        requirements: merged.requirements,
        analysis: merged,
        readinessScore: merged.readiness.score,
        brief: nextBrief,
        parentSnapshotId: parent?.id,
        changeStatus: 'revision',
        label: 'Clarification approval',
        notes: state.summary?.join(' '),
      });
      const snapshots = [...(project.snapshots ?? []), snapshot];
      conflicts = conflicts.map((conflict) => conflict.status === 'resolved' && conflict.resolution
        ? { ...conflict, resolution: { ...conflict.resolution, snapshotId: snapshot.id } }
        : conflict);
      const comparisons = parent
        ? [
            ...(project.comparisons ?? []).filter((c) => !(c.fromSnapshotId === parent.id && c.toSnapshotId === snapshot.id && c.mode === 'follow-up')),
            compareSnapshots(parent, snapshot, { projectId: project.id, mode: 'follow-up' }),
          ]
        : project.comparisons ?? [];
      const answers = (project.answers ?? []).map((a) =>
        a.id === state.answerId ? { ...a, status: 'approved' as const } : a);
      const proposals = (project.proposals ?? []).map((p) =>
        p.id === proposalId ? { ...p, review: 'approved' as const, appliedAt: new Date().toISOString() } : p);
      const tasks = derived?.tasks ?? mergeTasks(project.tasks, state.checklist!);
      const removedQuestionIds = new Set(proposal.removeQuestionIds);
      const questionsField = (derived?.questions ?? project.questions).filter((q) => !removedQuestionIds.has(q.id));
      const briefHistory = derived?.briefHistory ?? (state.brief && project.brief && state.brief !== project.brief
        ? [...(project.briefHistory ?? []), {
            id: makeId('briefver'), at: new Date().toISOString(),
            reason: 'Clarification approval', brief: project.brief,
          }]
        : project.briefHistory ?? []);
      /* Single atomic patch — requirements, missing, questions, risks,
       * readiness, brief, checklist, answers, proposals, conflicts and the
       * new snapshot all land together or not at all. */
      patchProject(project.id, {
        analysis: merged,
        brief: nextBrief,
        tasks,
        questions: questionsField,
        answers,
        proposals,
        conflicts,
        snapshots,
        comparisons,
        briefHistory,
      });
      setNotice('Update approved. Requirements, checklist, risks, readiness and the brief are regenerated; history and evidence preserved.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Approval failed.');
    }
  };

  const rejectProposal = (project: Project, proposalId: string) => {
    const proposal = (project.proposals ?? []).find((p) => p.id === proposalId);
    if (!proposal) return;
    const proposals = (project.proposals ?? []).map((p) =>
      p.id === proposalId ? { ...p, review: 'rejected' as const } : p);
    const answers = (project.answers ?? []).map((a) =>
      a.id === proposal.answerId ? { ...a, status: 'rejected' as const } : a);
    patchProject(project.id, { proposals, answers });
    setNotice('Proposal rejected. The accepted state is unchanged.');
  };

  const regenerateProposal = (project: Project, answerId: string) => {
    const answer = (project.answers ?? []).find((a) => a.id === answerId);
    if (!answer) return;
    const rebuilt = rebuildProposal(project, answer);
    if (!rebuilt) {
      setNotice('Nothing left to propose for this answer against the current state.');
      return;
    }
    const proposals = [
      ...(project.proposals ?? []).filter((p) => p.answerId !== answerId),
      rebuilt,
    ];
    const answers = (project.answers ?? []).map((a) =>
      a.id === answerId ? { ...a, status: 'proposed' as const, proposalId: rebuilt.id } : a);
    const stamp = new Date().toISOString();
    rebuilt.basedOnUpdatedAt = stamp;
    patchProject(project.id, { proposals, answers, updatedAt: stamp });
    setNotice('Proposal regenerated against the current project state.');
  };

  /**
   * Everything derived from the accepted analysis, refreshed in the same patch.
   *
   * A conflict resolution or an accepted scope change rewrites the accepted
   * requirements, so the brief and the checklist must not keep describing the
   * previous state. A user-authored brief is never overwritten (its previous
   * text is kept in history); the regenerated brief is appended to
   * `briefHistory` so nothing is lost.
   */
  const refreshDerived = (project: Project, analysis: Analysis, reason: string) => {
    /* Requirements changed: re-derive risks, missing information, questions and
       readiness from the new list, then regenerate the checklist and brief. One
       patch, so no page can keep showing the previous state. */
    const sourceText = project.rawText ?? '';
    const synced = resyncAnalysis(analysis, sourceText, settings.briefLocale);
    analysis = synced;
    const tasks = mergeTasks(project.tasks, createChecklist(analysis));
    const previous = project.brief ?? null;
    let brief = previous;
    let briefHistory = project.briefHistory ?? [];
    if (previous && !previous.userEdited) {
      const next = createBrief(analysis, project.name || 'Project Brief', previous.language ?? 'en');
      const signature = (b: typeof previous) => b
        ? JSON.stringify([b.title, b.overview, (b.sections ?? []).map((x) => [x.id, x.title, x.content])])
        : '';
      if (signature(next) !== signature(previous)) {
        briefHistory = [
          ...briefHistory,
          { id: makeId('briefver'), at: new Date().toISOString(), reason, brief: previous },
        ];
        brief = next;
      }
    }
    return {
      tasks, brief, briefHistory,
      analysis,
      questions: mergeQuestions(project.questions, analysis.questions, project.removedQuestions ?? []),
    };
  };

  /* ── Round 3: conflict review, scope review, restore ──────────────── */

  /**
   * Resolving a conflict must change the accepted state, not just the badge:
   * the statement that does not stand is removed from the requirements (or
   * responsibilities) and readiness is recomputed. `choice` records which of
   * the two statements the reviewer kept.
   */
  const updateConflict = (
    project: Project, conflictId: string, status: ConflictReviewStatus,
    note?: string, choice?: ConflictChoice,
  ) => {
    const conflict = (project.conflicts ?? []).find((c) => c.id === conflictId);
    if (!conflict) return;
    let analysis = project.analysis;
    let detail = '';
    let resolution = conflict.resolution;
    let resolutionChoice: ConflictChoice | undefined;
    let restored = false;
    let snapshots = project.snapshots ?? [];
    let comparisons = project.comparisons ?? [];
    let snapshotCreated = false;
    /* A resolution that cannot identify the statement to remove is not a
       resolution. Nothing in accepted state changes unless validation succeeds. */
    let blocked: { status: ConflictReviewStatus; note: string } | null = null;
    if (status === 'resolved' && (!choice || !project.analysis)) {
      blocked = {
        status: conflict.status,
        note: !choice
          ? 'Not resolved: choose which statement stands before closing this conflict.'
          : 'Not resolved: the accepted analysis is missing, so no requirement was changed.',
      };
    } else if (status === 'resolved' && choice && project.analysis) {
      const result = applyConflictResolution(project.analysis, conflict, choice);
      detail = ` ${result.summary}`;
      if (result.needsManualReview) {
        blocked = {
          status: conflict.status,
          note: [conflict.note, result.summary].filter(Boolean).join(' '),
        };
      } else {
        resolutionChoice = choice;
        if (result.changed) {
          analysis = {
            ...project.analysis,
            requirements: result.requirements,
            responsibilities: result.responsibilities,
            readiness: result.readiness,
          };
          detail += ' Readiness was recalculated.';
        }
        resolution = {
          choice,
          at: conflict.resolution?.choice === choice && !conflict.resolution.restoredAt
            ? conflict.resolution.at
            : new Date().toISOString(),
          removedRequirements: result.removedRequirements.length
            ? result.removedRequirements
            : conflict.resolution?.choice === choice ? conflict.resolution.removedRequirements : [],
          removedResponsibilities: result.removedResponsibilities.length
            ? result.removedResponsibilities
            : conflict.resolution?.choice === choice ? conflict.resolution.removedResponsibilities : [],
          ...(conflict.resolution?.snapshotId ? { snapshotId: conflict.resolution.snapshotId } : {}),
        };
      }
    } else if (status === 'open' && conflict.status === 'resolved' && !project.analysis) {
      blocked = {
        status: conflict.status,
        note: 'Cannot reopen safely: the accepted analysis is missing, so the saved statement was not restored.',
      };
    } else if (status === 'open' && conflict.status === 'resolved' && project.analysis) {
      const result = restoreConflictResolution(project.analysis, conflict);
      detail = ` ${result.summary}`;
      if (result.needsManualReview) {
        blocked = { status: conflict.status, note: result.summary };
      } else {
        restored = true;
        resolution = { ...conflict.resolution!, restoredAt: new Date().toISOString() };
        if (result.changed) {
          analysis = {
            ...project.analysis,
            requirements: result.requirements,
            responsibilities: result.responsibilities,
            readiness: result.readiness,
          };
          detail += ' Readiness was recalculated.';
        }
      }
    }
    const effectiveStatus = blocked ? blocked.status : status;
    const effectiveNote = blocked ? blocked.note : note;
    if (blocked) {
      const conflicts = (project.conflicts ?? []).map((c) => c.id === conflictId
        ? {
            ...c,
            note: effectiveNote,
            history: [...c.history.slice(-99), {
              at: new Date().toISOString(), status: effectiveStatus, note: effectiveNote,
            }],
          }
        : c);
      patchProject(project.id, { conflicts });
      setNotice(conflict.status === 'open'
        ? `Conflict left open — ${detail.trim()}`
        : `Conflict remains ${conflict.status} — ${detail.trim()}`);
      return;
    }
    /* Resolution/reopening creates a versioned accepted state whenever the
       accepted requirements change; the rejected records remain restorable. */
    const derived = analysis !== project.analysis && analysis
      ? refreshDerived(project, analysis, restored ? 'Conflict reopened' : `Conflict resolved: ${conflict.type}`)
      : null;
    const updatedAnalysis = derived?.analysis ?? analysis;
    let snapshotId: string | undefined;
    if (analysis !== project.analysis && updatedAnalysis) {
      const parent = latestAcceptedSnapshot(project) ?? latestSnapshot(project);
      const snapshot = createSnapshot({
        projectId: project.id,
        version: nextSnapshotVersion(project),
        rawText: project.rawText,
        sourceRef: `message:${project.id}`,
        requirements: updatedAnalysis.requirements,
        analysis: updatedAnalysis,
        readinessScore: updatedAnalysis.readiness.score,
        brief: derived?.brief ?? project.brief,
        parentSnapshotId: parent?.id,
        changeStatus: 'revision',
        label: restored ? 'Conflict reopened' : 'Conflict resolution',
        notes: detail.trim(),
      });
      snapshotId = snapshot.id;
      snapshotCreated = true;
      snapshots = [...snapshots, snapshot];
      if (parent) comparisons = [...comparisons, compareSnapshots(parent, snapshot, { projectId: project.id, mode: 'follow-up' })];
      if (resolution && !restored) resolution = { ...resolution, snapshotId };
      if (resolution && restored) resolution = { ...resolution, restoredAtSnapshotId: snapshotId };
    }
    const conflicts = (project.conflicts ?? []).map((c) => {
      if (c.id !== conflictId) return c;
      return {
        ...c,
        status: effectiveStatus,
        note: effectiveNote !== undefined ? effectiveNote : c.note,
        ...(resolution ? { resolution } : {}),
        history: [
          ...c.history.slice(-99),
          {
            at: new Date().toISOString(),
            status: effectiveStatus,
            ...(effectiveNote !== undefined ? { note: effectiveNote } : {}),
            ...(resolutionChoice ? { choice: resolutionChoice } : {}),
            ...((snapshotId ?? resolution?.snapshotId) ? { snapshotId: snapshotId ?? resolution?.snapshotId } : {}),
            ...(restored ? { restored: true } : {}),
          },
        ],
      };
    });
    patchProject(project.id, {
      conflicts,
      ...(analysis !== project.analysis && updatedAnalysis ? { analysis: updatedAnalysis } : {}),
      ...(derived ?? {}),
      ...(snapshotCreated ? { snapshots, comparisons } : {}),
    });
    if (derived) detail += ' The brief and checklist were regenerated from the updated requirements.';
    setNotice(`Conflict marked ${status}.${detail}`);
  };

  /**
   * Accepting a scope change applies it to the accepted requirements — an
   * added item enters the analysis, a modification rewrites the matched
   * requirement, a removal drops it — and readiness is recomputed. Rejecting
   * a change only records the decision.
   */
  const reviewScopeChange = (project: Project, changeId: string, review: ScopeReviewState, note?: string) => {
    const draft = project.draft;
    const comparisons = (project.comparisons ?? []).map((cmp) => ({
      ...cmp,
      changes: cmp.changes.map((ch) => (ch.id === changeId ? { ...ch, review, ...(note !== undefined ? { note } : {}) } : ch)),
    }));
    const change = (project.comparisons ?? []).flatMap((cmp) => cmp.changes).find((ch) => ch.id === changeId);

    /* ── Draft present: decisions shape the working copy, not the accepted
     * state. Accepting applies the change to `draft.analysis` so the reviewer
     * can see the result before publishing; rejecting only records. */
    if (draft) {
      if (!change) {
        setNotice('That change record no longer exists — nothing was applied.');
        patchProject(project.id, { comparisons });
        return;
      }
      if (review !== 'accepted') {
        patchProject(project.id, { comparisons });
        setNotice('Change rejected. The accepted requirements and the draft both keep their current state.');
        return;
      }
      const applied = applyAcceptedChange(draft.analysis, change);
      if (!applied.applied) {
        patchProject(project.id, { comparisons });
        setNotice(`Change could not be applied — ${applied.summary} The accepted state is unchanged.`);
        return;
      }
      const analysis = resyncAnalysis(
        { ...draft.analysis, requirements: applied.requirements, readiness: applied.readiness },
        draft.rawText,
        settings.briefLocale,
      );
      patchProject(project.id, {
        comparisons,
        draft: { ...draft, analysis },
      });
      setNotice(`Change accepted into the draft. ${applied.summary} Publish when the review is finished.`);
      return;
    }

    /* ── No draft: a legacy comparison (project analysed before drafts
     * existed). The decision applies to the accepted state, as before. */
    let analysis = project.analysis;
    let detail = '';
    if (review === 'accepted' && project.analysis) {
      if (!change) {
        setNotice('Scope change marked accepted, but the change record could not be found — nothing was applied.');
        patchProject(project.id, { comparisons });
        return;
      }
      const result = applyAcceptedChange(project.analysis, change);
      detail = ` ${result.summary}`;
      if (result.applied) {
        analysis = { ...project.analysis, requirements: result.requirements, readiness: result.readiness };
        detail += ' Readiness was recalculated.';
      }
    }
    const derived = analysis !== project.analysis && analysis
      ? refreshDerived(project, analysis, `Scope change ${review}`)
      : null;
    patchProject(project.id, {
      comparisons,
      ...(analysis !== project.analysis && analysis ? { analysis } : {}),
      ...(derived ?? {}),
    });
    if (derived) detail += ' The brief and checklist were regenerated from the updated requirements.';
    setNotice(`Scope change marked ${review}.${detail}`);
  };

  const restoreSnapshot = (project: Project, snapshotId: string) => {
    const snapshot = (project.snapshots ?? []).find((s) => s.id === snapshotId);
    if (!snapshot) return;
    const restored = createSnapshot({
      projectId: project.id,
      version: nextSnapshotVersion(project),
      rawText: snapshot.rawText,
      sourceRef: snapshot.sourceRef,
      requirements: snapshot.requirements,
      analysis: snapshot.analysis,
      readinessScore: snapshot.readinessScore,
      brief: snapshot.brief ?? project.brief,
      parentSnapshotId: latestSnapshot(project)?.id,
      changeStatus: 'restored',
      label: `Restored from v${snapshot.version}`,
    });
    const conflicts = mergeConflictRecords(
      project.conflicts ?? [],
      detectConflicts(snapshot.analysis.requirements, snapshot.analysis.responsibilities ?? [], snapshot.rawText),
    );
    patchProject(project.id, {
      rawText: snapshot.rawText,
      analysis: snapshot.analysis,
      brief: snapshot.brief ?? project.brief,
      tasks: mergeTasks(project.tasks, createChecklist(snapshot.analysis)),
      snapshots: [...(project.snapshots ?? []), restored],
      conflicts,
    });
    setNotice(`Restored the accepted state of v${snapshot.version} as new version v${restored.version}. Nothing was deleted.`);
  };

  const recompare = (project: Project, fromId: string, toId: string, mode: 'follow-up' | 'full-revision') => {
    const from = (project.snapshots ?? []).find((s) => s.id === fromId);
    const to = (project.snapshots ?? []).find((s) => s.id === toId);
    if (!from || !to) {
      setNotice('Select two valid versions to compare.');
      return;
    }
    const comparison = compareSnapshots(from, to, { projectId: project.id, mode });
    const comparisons = [
      ...(project.comparisons ?? []).filter((c) => !(c.fromSnapshotId === from.id && c.toSnapshotId === to.id)),
      comparison,
    ];
    patchProject(project.id, { comparisons });
    setNotice(`Compared v${from.version} → v${to.version} in ${mode === 'follow-up' ? 'follow-up' : 'full-revision'} mode.`);
  };
  const duplicate = (project: Project) => {
    const copy: Project = { ...project, id: makeId('project'), name: `${project.name} copy`, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    setProjects(previous => [copy, ...previous]);
    setNotice('Project duplicated locally.');
  };
  const rename = (project: Project) => {
    const name = window.prompt('Project name', project.name);
    if (name?.trim()) patchProject(project.id, { name: name.trim() });
  };
  const remove = (project: Project) => {
    if (!window.confirm(`Delete “${project.name}” from this browser? This cannot be undone unless you exported a backup.`)) return;
    setProjects(previous => previous.filter(p => p.id !== project.id));
    if (activeId === project.id) { setActiveId(null); setPage('workspace'); }
    setNotice('Project deleted from this browser.');
  };
  const importProjects = (incoming: Project[]) => {
    setProjects(previous => {
      const existing = new Map(previous.map(p => [p.id, p]));
      for (const item of incoming) existing.set(item.id, item);
      return [...existing.values()];
    });
  };
  const clearProjects = () => {
    if (!window.confirm('Delete every BriefReady project from this browser? Export a backup first if needed.')) return;
    setProjects([]);
    setActiveId(null);
    setPage('overview');
    setNotice('All local project data deleted.');
  };

  const startFromOverview = (raw: string) => createAndOpen(raw);

  return (
    <I18nProvider
      locale={settings.locale}
      briefLocale={settings.briefLocale}
      inputLocale={settings.inputLocale}
      onLocale={locale => patchSettings({ locale })}
      onBriefLocale={briefLocale => patchSettings({ briefLocale })}
    >
      <Layout
        page={page}
        onNavigate={navigate}
        onNewProject={() => createAndOpen()}
        projects={projects}
        activeId={activeId}
        onSwitchProject={switchProject}
        theme={settings.theme}
        onTheme={theme => patchSettings({ theme })}
        locale={settings.locale}
        onLocale={locale => patchSettings({ locale })}
        collapsed={settings.sidebarCollapsed}
        onToggleCollapsed={() => patchSettings({ sidebarCollapsed: !settings.sidebarCollapsed })}
      >
        {notice && (
          <div role="status"
            className="no-print mb-4 rounded-lg border px-4 py-3 text-sm fade-in"
            style={{ background: 'var(--info-soft)', borderColor: 'var(--brand)', color: 'var(--fg)' }}>
            {notice}
          </div>
        )}
        {/* Round 3: open conflicts surface in the analysis workflow and the
            brief/decision-support view, linking to the Conflict Center. */}
        {(page === 'analysis' || page === 'brief') && active && (active.conflicts ?? []).some(c => c.status === 'open' || c.status === 'acknowledged') && (
          <button type="button"
            onClick={() => navigate('conflicts')}
            className="no-print mb-4 flex w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm fade-in"
            style={{ background: 'var(--warning-soft, var(--info-soft))', borderColor: 'var(--warning, var(--brand))', color: 'var(--fg)' }}>
            <span>
              <strong>{(active.conflicts ?? []).filter(c => c.status === 'open' || c.status === 'acknowledged').length} open requirement conflict{(active.conflicts ?? []).filter(c => c.status === 'open' || c.status === 'acknowledged').length === 1 ? '' : 's'}.</strong>{' '}
              Review them before sharing the brief.
            </span>
            <span style={{ color: 'var(--brand)' }}>Open conflict center →</span>
          </button>
        )}
        <motion.div key={page + (active?.id ?? '')} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16 }}>
          <Suspense fallback={
            <div className="flex items-center justify-center gap-3 py-20 text-sm" style={{ color: 'var(--fg-muted)' }} role="status">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
              Loading page…
            </div>
          }>
          {page === 'overview' && <OverviewPage projects={projects} onNavigate={navigate} onStart={startFromOverview} />}
          {page === 'workspace' && <WorkspacePage projects={projects} onNew={() => createAndOpen()} onOpen={p => { setActiveId(p.id); setPage(p.analysis ? 'brief' : 'analysis'); }} onRename={rename} onDuplicate={duplicate} onDelete={remove} />}
          {page === 'analysis' && active && (
            <AnalysisStudioPage project={active}
              onRawChange={text => patchProject(active.id, { composer: text })}
              onAnalyze={(text, override, provenance) => analyze(active, text, override, provenance)}
              onTypeOverride={type => patchProject(active.id, { projectTypeOverride: type })}
              onUpdateAnalysis={(analysis: Analysis) => patchProject(active.id, { analysis })}
              onNotice={setNotice} />
          )}
          {page === 'brief' && active && <BriefEditorPage project={active} onPatch={patch => patchProject(active.id, patch)} onNotice={setNotice} />}
          {page === 'deliverables' && (
            <DeliverablesPage project={active} onPatch={patch => active && patchProject(active.id, patch)}
              onNotice={setNotice} onStart={() => createAndOpen()} />
          )}
          {page === 'questions' && (
            <QuestionsPage project={active} onPatch={patch => active && patchProject(active.id, patch)}
              onNotice={setNotice} onStart={() => createAndOpen()}
              onRecordAnswer={(question, text, provenance) => active && recordAnswer(active, question, text, provenance)}
              onApprove={(id, opts) => active && approveProposal(active, id, opts)}
              onReject={id => active && rejectProposal(active, id)}
              onRegenerate={id => active && regenerateProposal(active, id)}
              onOpenConflicts={() => navigate('conflicts')} />
          )}
          {page === 'risks' && <RisksPage project={active} onStart={() => createAndOpen()} />}
          {page === 'conflicts' && (
            <ConflictCenterPage project={active}
              onUpdate={(id, status, note, choice) => { if (active) updateConflict(active, id, status, note, choice); }}
              onNavigate={navigate} />
          )}
          {page === 'scope' && (
            <ScopeTrackerPage project={active}
              onRestore={id => active && restoreSnapshot(active, id)}
              onRecompare={(from, to, mode) => active && recompare(active, from, to, mode)}
              onReviewChange={(id, review, note) => active && reviewScopeChange(active, id, review, note)}
              onPublishDraft={() => active && publishDraft(active)}
              onApproveAllAndPublish={() => active && approveAllAndPublish(active)}
              onDiscardDraft={() => active && discardDraft(active)}
              onNavigate={navigate} onNotice={setNotice} />
          )}
          {page === 'settings' && (
            <SettingsPage
              settings={settings}
              onSettings={patchSettings}
              projects={projects}
              onImport={importProjects}
              onClear={clearProjects}
              onNotice={setNotice}
            />
          )}
          </Suspense>
        </motion.div>
      </Layout>
    </I18nProvider>
  );
}
