import { useState } from 'react';
import { MessagesSquare, Pencil, Trash2, Copy, Plus, Send, ShieldAlert, RefreshCw, Check, X, Volume2, VolumeX } from 'lucide-react';
import type { AnswerRecord, ClarificationQuestion, Project, ProposedUpdate, SpeechProvenance } from '../types';
import { useI18n, useT } from '../i18n';
import type { LocaleCode } from '../i18n';
import { DEFAULT_SPEECH_OUTPUT, speakQuestion, stopSpeaking, synthAvailable } from '../voice/tts';
import { VoiceInput } from '../components/voice/VoiceInput';

/**
 * Clarification questions — prioritized, editable, removable. Removed
 * questions are never regenerated (project.removedQuestions).
 *
 * Round 3: each question accepts a client answer. Answers keep their exact
 * text as evidence; vague, duplicate, contradictory or unverifiable answers
 * are flagged (never auto-confirmed) and concrete answers produce a preview
 * proposal that changes nothing until the user approves it explicitly.
 */
export default function QuestionsPage({
  project, onPatch, onNotice, onStart,
  onRecordAnswer, onApprove, onReject, onRegenerate, onOpenConflicts,
}: {
  project: Project | null;
  onPatch: (patch: Partial<Project>) => void;
  onNotice: (message: string) => void;
  onStart: () => void;
  onRecordAnswer: (question: ClarificationQuestion, text: string, provenance?: SpeechProvenance) => void;
  onApprove: (proposalId: string, opts?: { replaceBrief?: boolean }) => void;
  onReject: (proposalId: string) => void;
  onRegenerate: (answerId: string) => void;
  onOpenConflicts: () => void;
}) {
  const t = useT();
  const { locale } = useI18n();
  /* V08: optional spoken questions. Off unless the reviewer asks for it, and
     never running while a question is being recorded. */
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  /**
   * Evidence for a question: the exact span of the original request that made
   * the question necessary (a vague phrase, for example). Offsets come from the
   * ambiguity record, so the highlight can only ever point at text the client
   * actually wrote — never at a paraphrase.
   */
  const evidenceFor = (question: ClarificationQuestion): { before: string; hit: string; after: string } | null => {
    const text = project?.rawText ?? '';
    const ambiguity = project?.analysis?.ambiguities?.find(a => a.id === question.sourceId);
    if (!ambiguity || !text) return null;
    if (ambiguity.start < 0 || ambiguity.end > text.length || ambiguity.end <= ambiguity.start) return null;
    return {
      before: text.slice(Math.max(0, ambiguity.start - 60), ambiguity.start),
      hit: text.slice(ambiguity.start, ambiguity.end),
      after: text.slice(ambiguity.end, Math.min(text.length, ambiguity.end + 60)),
    };
  };
  const [filter, setFilter] = useState<'critical' | 'all'>('critical');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  /* Provenance of a dictated answer, kept per question until it is recorded. */
  const [answerProvenance, setAnswerProvenance] = useState<Record<string, SpeechProvenance>>({});
  const [historyOpen, setHistoryOpen] = useState(false);
  /* §6: the conversational assistant walks one question at a time. `assistantSkip`
     remembers questions the reviewer waved past in this session. */
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantSkip, setAssistantSkip] = useState<string[]>([]);

  if (!project) {
    return (
      <div className="space-y-4">
        <h1>{t('nav.questions')}</h1>
        <div className="empty-state">
          <MessagesSquare className="mx-auto mb-2" size={26} style={{ color: 'var(--brand)' }} />
          <p className="font-semibold" style={{ color: 'var(--fg)' }}>No project selected.</p>
          <button className="btn btn-primary mt-4" onClick={onStart}>{t('action.newAnalysis')}</button>
        </div>
      </div>
    );
  }

  const questions = project.questions;
  const answers = [...(project.answers ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const proposals = project.proposals ?? [];
  const visible = filter === 'critical' ? questions.filter(q => q.priority === 'critical') : questions;

  const editQuestion = (question: ClarificationQuestion) => {
    const value = window.prompt('Edit question (marked as user-edited):', question.text);
    if (!value?.trim()) return;
    onPatch({
      questions: questions.map(q => q.id === question.id ? { ...q, text: value.trim(), edited: true } : q)
    });
    onNotice('Question updated.');
  };

  const removeQuestion = (question: ClarificationQuestion) => {
    const normalized = question.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    onPatch({
      questions: questions.filter(q => q.id !== question.id),
      removedQuestions: [...(project.removedQuestions ?? []), normalized]
    });
    onNotice('Question removed — it will not be regenerated.');
  };

  const copyAll = async () => {
    const text = questions.map((q, i) => `${i + 1}. [${q.priority}] ${q.text}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      onNotice('All questions copied to the clipboard.');
    } catch {
      onNotice('Clipboard permission unavailable — select and copy manually.');
    }
  };

  const addQuestion = () => {
    const value = window.prompt('Add a clarification question of your own:');
    if (!value?.trim()) return;
    const item: ClarificationQuestion = {
      id: `user-q-${Date.now()}`, text: value.trim(), priority: 'important', edited: true, kind: 'missing'
    };
    onPatch({ questions: [...questions, item] });
    onNotice('Question added.');
  };

  const readAloud = async (question: ClarificationQuestion) => {
    if (speakingId === question.id) { stopSpeaking(); setSpeakingId(null); return; }
    if (!synthAvailable()) { onNotice('This browser has no speech synthesis, so questions cannot be read aloud.'); return; }
    setSpeakingId(question.id);
    const result = await speakQuestion(question.text, { ...DEFAULT_SPEECH_OUTPUT, enabled: true, questionLanguage: locale as LocaleCode }, {});
    setSpeakingId(null);
    if (!result.spoken) onNotice(result.reason ?? 'The question could not be read aloud.');
  };

  const dictateAnswer = (question: ClarificationQuestion, text: string, provenance?: SpeechProvenance) => {
    setDrafts(prev => ({ ...prev, [question.id]: text }));
    setAnswerProvenance(prev => {
      const next = { ...prev };
      if (provenance) next[question.id] = provenance;
      else delete next[question.id];
      return next;
    });
  };

  const submitAnswer = (question: ClarificationQuestion) => {
    const text = drafts[question.id] ?? '';
    if (!text.trim()) {
      onNotice('Write an answer before recording it.');
      return;
    }
    onRecordAnswer(question, text, answerProvenance[question.id]);
    setDrafts(prev => ({ ...prev, [question.id]: '' }));
  };

  const priorityTone = (priority: ClarificationQuestion['priority']) =>
    priority === 'critical' ? 'badge-danger' : priority === 'important' ? 'badge-warn' : 'badge-neutral';

  const statusTone = (status: AnswerRecord['status']) =>
    status === 'proposed' ? 'badge-brand'
      : status === 'approved' ? 'badge-ok'
        : status === 'needs-clarification' || status === 'unanswered' ? 'badge-danger'
          : 'badge-neutral';

  const proposalFor = (answer: AnswerRecord): ProposedUpdate | undefined =>
    proposals.find(p => p.id === answer.proposalId);

  const renderProposal = (proposal: ProposedUpdate) => {
    const stale = proposal.basedOnUpdatedAt !== project.updatedAt;
    return (
      <div className="mt-3 rounded-lg border p-3" style={{ borderColor: 'var(--line)', background: 'var(--bg)' }}>
        <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase">
          <span className="badge badge-brand">Proposed update — preview only</span>
          <span className={`badge ${proposal.review === 'approved' ? 'badge-ok' : proposal.review === 'rejected' ? 'badge-danger' : 'badge-warn'}`}>
            {proposal.review}
          </span>
          {stale && proposal.review === 'pending' && <span className="badge badge-danger">stale</span>}
        </div>
        <ul className="mt-2 space-y-1 text-sm">
          {proposal.summary.map((line, i) => <li key={i}>• {line}</li>)}
        </ul>
        <div className="mt-2 flex flex-wrap gap-3 text-xs" style={{ color: 'var(--fg-muted)' }}>
          <span>Readiness {proposal.before.readiness} → <strong style={{ color: 'var(--fg)' }}>{proposal.after.readiness}</strong></span>
          <span>Requirements {proposal.before.requirements} → {proposal.after.requirements}</span>
          <span>Gaps {proposal.before.missing} → {proposal.after.missing}</span>
          <span>Questions {proposal.before.questions} → {proposal.after.questions}</span>
        </div>
        {proposal.requirementChanges.length > 0 && (
          <div className="mt-2 space-y-1 text-xs">
            {proposal.requirementChanges.map((ch, i) => (
              <div key={i} className="rounded border px-2 py-1" style={{ borderColor: 'var(--line)' }}>
                <span className="badge badge-neutral mr-1">{ch.kind}</span>
                {ch.before ? (<><s style={{ color: 'var(--fg-muted)' }}>{ch.before}</s> → {ch.text}</>) : ch.text}
              </div>
            ))}
          </div>
        )}
        {proposal.briefPreview && (
          <details className="mt-2 text-xs" style={{ color: 'var(--fg-muted)' }}>
            <summary className="cursor-pointer font-semibold" style={{ color: 'var(--fg)' }}>
              Brief preview ({proposal.briefPreview.sections.length} sections) — not applied yet
            </summary>
            <p className="mt-1">{proposal.briefPreview.title}</p>
            <ul className="mt-1 list-inside list-disc">
              {proposal.briefPreview.sections.slice(0, 4).map(s => <li key={s.id}>{s.title}</li>)}
            </ul>
          </details>
        )}
        {proposal.review === 'pending' && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {stale ? (
              <>
                <span className="text-xs" style={{ color: 'var(--danger)' }}>
                  The project changed after this preview — regenerate before approving.
                </span>
                <button className="btn btn-secondary" onClick={() => onRegenerate(proposal.answerId)}>
                  <RefreshCw size={14} /> Regenerate
                </button>
              </>
            ) : (
              <>
                <button className="btn btn-primary" onClick={() => onApprove(proposal.id)}>
                  <Check size={14} /> Approve update
                </button>
                <button className="btn btn-ghost" onClick={() => onReject(proposal.id)}>
                  <X size={14} /> Reject
                </button>
              </>
            )}
          </div>
        )}
        {proposal.review === 'approved' && (
          <p className="mt-2 text-xs" style={{ color: 'var(--ok)' }}>
            Approved and applied at {proposal.appliedAt ? new Date(proposal.appliedAt).toLocaleString() : '—'}.
          </p>
        )}
        {proposal.review === 'rejected' && (
          <p className="mt-2 text-xs" style={{ color: 'var(--fg-muted)' }}>
            Rejected — the accepted state was not changed.
          </p>
        )}
      </div>
    );
  };

  const renderAnswer = (answer: AnswerRecord) => {
    const proposal = proposalFor(answer);
    const relatedConflicts = (project.conflicts ?? []).filter(c => answer.conflictIds.includes(c.id));
    return (
      <div key={answer.id} className="mt-3 rounded-lg border p-3 fade-in" style={{ borderColor: 'var(--line)' }}>
        <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase">
          <span className={`badge ${statusTone(answer.status)}`}>{answer.status}</span>
          <span className="badge badge-neutral">answer evidence</span>
          <span style={{ color: 'var(--fg-faint)' }}>{new Date(answer.createdAt).toLocaleString()}</span>
        </div>
        {/* The exact client answer — verbatim, never rewritten. */}
        <blockquote className="mt-2 border-l-2 pl-3 text-sm italic"
          style={{ borderColor: 'var(--brand)', color: 'var(--fg)', background: 'var(--bg)', paddingBlock: 6 }}>
          {answer.answerText}
        </blockquote>
        <p className="mt-1 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
          Evidence: exact answer text · source <code>{answer.sourceRef}</code>
        </p>
        {answer.validation.issues.length > 0 && (
          <ul className="mt-2 space-y-1 text-xs" style={{ color: 'var(--danger)' }}>
            {answer.validation.issues.map((issue, i) => <li key={i}>⚠ {issue}</li>)}
          </ul>
        )}
        {answer.candidates.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1 text-xs">
            <span style={{ color: 'var(--fg-muted)' }}>Extracted candidates:</span>
            {answer.candidates.map(c => (
              <span key={c.id} className="badge badge-neutral" title={c.explanation}>{c.category}: {c.text}</span>
            ))}
          </div>
        )}
        {relatedConflicts.length > 0 && (
          <button className="btn btn-secondary mt-2" onClick={onOpenConflicts}>
            <ShieldAlert size={14} /> {relatedConflicts.length} related conflict(s) — review before approving
          </button>
        )}
        {proposal && renderProposal(proposal)}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>{project.name}</p>
          <h1>{t('nav.questions')}</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--fg-muted)' }}>
            {questions.length} open question(s) · {answers.length} recorded answer(s) · missing, vague and undecided details are labelled separately.
          </p>
        </div>
        <div className="flex gap-2">
          <div className="flex gap-1 rounded-lg border p-1" style={{ borderColor: 'var(--line)' }} role="group" aria-label="Filter questions">
            {([['critical', 'Critical'], ['all', 'All']] as const).map(([value, label]) => (
              <button key={value} onClick={() => setFilter(value)} aria-pressed={filter === value}
                className="chip border-0" style={filter === value ? { background: 'var(--brand-soft)', color: 'var(--brand)' } : undefined}>
                {label}
              </button>
            ))}
          </div>
          <button className="btn btn-ghost" onClick={addQuestion}><Plus size={15} /> Add</button>
          <button className="btn btn-ghost" onClick={copyAll}><Copy size={15} /> {t('action.copy')}</button>
        </div>
      </div>

      {!visible.length && (
        <div className="empty-state">
          <MessagesSquare className="mx-auto mb-2" size={26} style={{ color: 'var(--ok)' }} />
          <p className="font-semibold" style={{ color: 'var(--fg)' }}>
            {filter === 'critical' && questions.length ? 'No critical questions remain.' : 'No open questions.'}
          </p>
          <p className="mt-1 text-sm">
            {filter === 'critical' && questions.length
              ? 'Switch to “All” to review important and optional questions.'
              : 'Questions appear here when the request leaves scope, cost, timeline or acceptance details unresolved.'}
          </p>
        </div>
      )}

      {/* §6 — conversational requirement assistant: one question at a time,
          optional spoken question, dictation, explicit approval, then the
          existing proposal → approval → brief regeneration path. */}
      {questions.length > 0 && (
        <section aria-label="Voice assistant" className="card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Voice assistant</h2>
              <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                Asks one open question at a time. Nothing you say becomes a requirement until you record the answer and approve the proposal.
              </p>
            </div>
            <button className="btn btn-ghost" onClick={() => setAssistantOpen(open => !open)} aria-expanded={assistantOpen}>
              {assistantOpen ? 'Close assistant' : 'Start assistant'}
            </button>
          </div>

          {assistantOpen && (() => {
            const open = questions.filter(q => !answers.some(a => a.questionId === q.id) && !assistantSkip.includes(q.id));
            const current = open[0];
            const answeredCount = questions.length - open.length;
            if (!current) {
              return (
                <p className="mt-3 rounded-lg px-3 py-2 text-xs" style={{ background: 'var(--ok-soft)', color: 'var(--ok)' }} role="status">
                  Every open question has an answer. Review the proposals, then approve the ones you accept — the brief regenerates from the approved set.
                </p>
              );
            }
            const draft = drafts[current.id] ?? '';
            return (
              <div className="mt-3 space-y-2" data-testid="assistant-step">
                <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                  Question {answeredCount + 1} of {questions.length} · {current.priority}
                </p>
                <p className="text-sm font-semibold">{current.text}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <button className="btn btn-ghost" onClick={() => void readAloud(current)} aria-pressed={speakingId === current.id}>
                    {speakingId === current.id ? <VolumeX size={14} /> : <Volume2 size={14} />}
                    {speakingId === current.id ? 'Stop reading' : 'Read aloud'}
                  </button>
                  <button className="btn btn-ghost" onClick={() => setAssistantSkip(list => [...list, current.id])}>Skip for now</button>
                  <button className="btn btn-primary" onClick={() => submitAnswer(current)} disabled={!draft.trim()}>
                    <Send size={14} /> Record answer
                  </button>
                </div>
                <label htmlFor={`assistant-answer-${current.id}`} className="text-xs font-semibold" style={{ color: 'var(--fg-muted)' }}>
                  Answer {draft.trim() ? '— review before recording' : '— type or dictate'}
                </label>
                <textarea id={`assistant-answer-${current.id}`} value={draft} rows={3}
                  onChange={event => setDrafts(prev => ({ ...prev, [current.id]: event.target.value }))}
                  className="w-full resize-y rounded-lg border p-2 text-sm"
                  style={{ borderColor: 'var(--line)', background: 'var(--bg)' }} />
                <VoiceInput
                  value={draft}
                  onChange={(text, provenance) => dictateAnswer(current, text, provenance)}
                  locale={locale as LocaleCode}
                  onNotice={onNotice}
                  triggerLabel="Dictate answer"
                  acceptNotice="Speech-derived answer added. Review it, then record the answer — recording is the approval step."
                />
              </div>
            );
          })()}
        </section>
      )}

      <ol className="space-y-3" aria-label="Prioritized clarification questions">
        {visible.map((question, index) => {
          const questionAnswers = answers.filter(a => a.questionId === question.id);
          const draft = drafts[question.id] ?? '';
          return (
            <li key={question.id} className="card p-4 fade-in">
              <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase">
                <span className={`badge ${priorityTone(question.priority)}`}>{question.priority}</span>
                <span className="badge badge-neutral">{question.kind ?? 'detail'}</span>
                {question.edited && <span className="badge badge-brand">user-edited</span>}
                {questionAnswers.length > 0 && <span className="badge badge-ok">answered</span>}
                {questionAnswers.some(a => a.speechProvenance) && <span className="badge badge-brand">speech-derived</span>}
                <span className="ml-auto" style={{ color: 'var(--fg-faint)' }}>#{index + 1}</span>
              </div>
              <p className="mt-2 text-sm">{question.text}</p>
              {(() => {
                const evidence = evidenceFor(question);
                if (!evidence) return null;
                return (
                  <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--fg-muted)' }} data-testid="question-evidence">
                    Source: …{evidence.before}
                    <mark className="rounded bg-amber-200 px-0.5 text-inherit dark:bg-amber-700">{evidence.hit}</mark>
                    {evidence.after}…
                  </p>
                );
              })()}
              <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold" style={{ color: 'var(--brand)' }}>
                <button onClick={() => editQuestion(question)} className="inline-flex items-center gap-1">
                  <Pencil size={13} /> Edit
                </button>
                <button onClick={() => void readAloud(question)} className="inline-flex items-center gap-1"
                  aria-pressed={speakingId === question.id}>
                  {speakingId === question.id ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  {speakingId === question.id ? 'Stop reading' : 'Read aloud'}
                </button>
                <button onClick={() => removeQuestion(question)} className="inline-flex items-center gap-1"
                  style={{ color: 'var(--danger)' }}>
                  <Trash2 size={13} /> Remove
                </button>
              </div>

              {/* Round 3: record the client's answer to this question. */}
              <div className="mt-3">
                <label htmlFor={`answer-${question.id}`} className="text-xs font-semibold" style={{ color: 'var(--fg-muted)' }}>
                  Client answer
                </label>
                <textarea
                  id={`answer-${question.id}`}
                  value={draft}
                  onChange={e => setDrafts(prev => ({ ...prev, [question.id]: e.target.value }))}
                  rows={2}
                  placeholder="Type the client's exact words…"
                  className="textarea mt-1 text-sm"
                />
                {/* V07: the answer can be dictated; it lands in this box and
                    still needs the explicit "Record answer" approval below. */}
                <VoiceInput
                  value={draft}
                  onChange={(text, provenance) => dictateAnswer(question, text, provenance)}
                  locale={locale as LocaleCode}
                  onNotice={onNotice}
                  triggerLabel="Dictate answer"
                  acceptNotice="Speech-derived answer added. Review it, then record the answer — recording is the approval step; nothing changes before it."
                />
                <div className="mt-2 flex items-center gap-2">
                  <button className="btn btn-secondary" onClick={() => submitAnswer(question)}>
                    <Send size={14} /> Record answer
                  </button>
                  <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                    The answer is stored verbatim as evidence; nothing is applied without your approval.
                  </span>
                </div>
              </div>

              {questionAnswers.map(renderAnswer)}
            </li>
          );
        })}
      </ol>

      {answers.length > 0 && (
        <div className="card p-4">
          <button className="flex w-full items-center justify-between text-sm font-semibold"
            onClick={() => setHistoryOpen(v => !v)} aria-expanded={historyOpen}>
            <span>Answer history ({answers.length})</span>
            <span style={{ color: 'var(--fg-muted)' }}>{historyOpen ? '−' : '+'}</span>
          </button>
          {historyOpen && (
            <ul className="mt-3 space-y-3">
              {answers.map(answer => (
                <li key={answer.id} className="text-xs">
                  <span className={`badge ${statusTone(answer.status)} mr-2`}>{answer.status}</span>
                  <span style={{ color: 'var(--fg-muted)' }}>{new Date(answer.createdAt).toLocaleString()} · </span>
                  <span style={{ color: 'var(--fg)' }}>{answer.questionText}</span>
                  <div className="mt-1 italic" style={{ color: 'var(--fg-muted)' }}>“{answer.answerText}”</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
