/**
 * Optional conversation mode.
 *
 * One question at a time, spoken aloud (when the reviewer asked for that), then
 * answered by voice. The mode is a driver around the two pieces that already
 * exist — `speakQuestion` and `VoiceSession` — and it adds the rules that make a
 * hands-free loop safe:
 *  - recognition is never running while the app is speaking;
 *  - an answer is only accepted when the reviewer confirms it;
 *  - the loop stops at the last question, on mute, on error, and when the
 *    reviewer presses stop — it never advances on its own without an answer.
 */
import { speakQuestion, type SpeechOutputSettings, type SynthesisLike, type UtteranceFactory } from './tts';
import type { VoiceSession } from './session';

export interface ConversationQuestion {
  id: string;
  text: string;
  answered: boolean;
}

export type ConversationPhase =
  | 'idle' | 'speaking' | 'waiting-for-answer' | 'reviewing' | 'finished' | 'stopped';

export interface ConversationState {
  phase: ConversationPhase;
  /** Index into the question list, -1 before the first question. */
  index: number;
  question: ConversationQuestion | null;
  /** Answers confirmed in this run, in order. */
  answers: Array<{ questionId: string; text: string }>;
  /** Set when the run stopped for a reason worth showing. */
  notice?: string;
}

export interface ConversationDeps {
  questions: ConversationQuestion[];
  settings: SpeechOutputSettings;
  /** The dictation session used for the answer (may be null: answer by typing). */
  session: VoiceSession | null;
  synthesis?: SynthesisLike | null;
  factory?: UtteranceFactory | null;
  onState?: (state: ConversationState) => void;
}

export class ConversationRun {
  private state: ConversationState = { phase: 'idle', index: -1, question: null, answers: [] };
  private deps: ConversationDeps;
  private stopped = false;

  constructor(deps: ConversationDeps) {
    /* Questions are copied: a run must never mutate the caller's list, so two
       runs of the same questions cannot contaminate each other. */
    this.deps = { ...deps, questions: deps.questions.map(question => ({ ...question })) };
  }

  getState(): ConversationState {
    return { ...this.state, answers: [...this.state.answers] };
  }

  private publish(patch: Partial<ConversationState>): void {
    this.state = { ...this.state, ...patch };
    this.deps.onState?.(this.getState());
  }

  private firstUnanswered(from = 0): number {
    for (let index = from; index < this.deps.questions.length; index += 1) {
      const question = this.deps.questions[index];
      if (question && !question.answered) return index;
    }
    return -1;
  }

  /** Move to the next unanswered question; returns null when there is none. */
  next(): ConversationQuestion | null {
    const index = this.firstUnanswered(this.state.index + 1);
    if (index === -1) {
      this.publish({ phase: 'finished', question: null });
      return null;
    }
    const question = this.deps.questions[index]!;
    this.publish({ phase: 'waiting-for-answer', index, question });
    return question;
  }

  /** Read the current question aloud, pausing recognition while it speaks. */
  async speakCurrent(): Promise<boolean> {
    const question = this.state.question;
    if (!question) return false;
    this.publish({ phase: 'speaking' });
    const result = await speakQuestion(question.text, this.deps.settings, {
      synthesis: this.deps.synthesis ?? null,
      factory: this.deps.factory ?? null,
      pause: () => { this.deps.session?.pause(); },
      resume: () => { /* the reviewer starts answering explicitly */ },
    });
    this.publish({
      phase: this.stopped ? 'stopped' : 'waiting-for-answer',
      ...(result.spoken ? {} : { notice: result.reason }),
    });
    return result.spoken;
  }

  /** Start dictation for the current question. */
  async startAnswer(): Promise<void> {
    if (!this.deps.session || !this.state.question) return;
    this.stopped = false;
    await this.deps.session.start();
  }

  /** Ask the reviewer to confirm the transcribed answer. */
  reviewAnswer(): string {
    const text = this.deps.session?.approvedText() ?? '';
    this.publish({ phase: 'reviewing' });
    return text;
  }

  /** Accept the reviewed answer and move on. Never auto-advances on error. */
  acceptAnswer(text: string): ConversationState {
    const question = this.state.question;
    if (!question) return this.getState();
    const answers = [...this.state.answers, { questionId: question.id, text }];
    question.answered = true;
    this.publish({ answers, phase: 'idle' });
    return this.getState();
  }

  /** Explicit stop: no further question is spoken and nothing is captured. */
  stop(): ConversationState {
    this.stopped = true;
    this.deps.session?.cancel();
    this.publish({ phase: 'stopped', question: null });
    return this.getState();
  }
}

/** Convenience factory used by the UI and the tests. */
export function startConversation(deps: ConversationDeps): ConversationRun {
  const run = new ConversationRun(deps);
  run.next();
  return run;
}
