/**
 * Voice input panel.
 *
 * Design rules that come from the product's honesty constraints:
 *  - the microphone button is only enabled when a provider can actually start;
 *  - recognised text always lands in an editable box before it reaches the
 *    analysis, so nothing is analysed from unverified speech;
 *  - numbers and dates are shown as *interpretations* beside the transcript,
 *    never substituted into it;
 *  - the level meter opens the microphone itself and releases the tracks on
 *    stop, cancel and unmount;
 *  - audio is never stored — only the confirmed text version is kept.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, Check, Mic, MicOff, Pause, Play, RotateCcw, Square, X,
} from 'lucide-react';
import type { LocaleCode } from '../../i18n';
import {
  buildCapabilityReport, detectVoiceEnvironment, listInputDevices,
  pickInputDevice, recognitionTag, type InputDevice,
} from '../../voice/capabilities';
import { MicrophoneController } from '../../voice/microphone';
import { applySuggestions, suggestVocabulary, type VocabularySuggestion } from '../../voice/vocabulary';
import { languageDisclosure } from '../../voice/languages';
import { explainError } from '../../voice/errors';
import { LOCALES } from '../../i18n';
import { VoiceSession, type VoiceSessionState } from '../../voice/session';
import type { SpeechProvenance } from '../../types';
import { createBrowserProvider } from '../../voice/providers/browser';
import type { SpeechInterpretation } from '../../voice/normalize';
import { interpretMixedRequest, summariseMixedRequest, type MixedRequestInterpretation } from '../../voice/mixed-language';
import type { TranscriptVersion } from '../../voice/types';

export interface VoiceInputProps {
  /** Existing editor text (used for append mode and the overwrite warning). */
  value: string;
  /** Receives the confirmed text and, when applicable, its provenance. */
  onChange: (text: string, provenance?: SpeechProvenance) => void;
  locale: LocaleCode;
  /** Client-input language preference — seeds the speech language when set. */
  preferredLocale?: LocaleCode;
  disabled?: boolean;
  /** Text shown on accept; the studio and the answer box say different things. */
  acceptNotice?: string;
  /** Label of the button that opens the panel. */
  triggerLabel?: string;
  onNotice?: (message: string) => void;
}

const CONSENT_KEY = 'briefready.voice.consent.v1';

const EMPTY: VoiceSessionState = {
  status: 'idle', transcript: '', interim: '', versions: [], durationSeconds: 0, provider: 'browser', language: 'en-IN',
};

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function VoiceInput({
  value, onChange, locale, preferredLocale, disabled, onNotice, triggerLabel = 'Voice input',
  acceptNotice = 'Speech-derived text added to the message. Review it before analysing — recognition is never word-for-word.',
}: VoiceInputProps) {
  const [open, setOpen] = useState(false);
  const [report] = useState(() => buildCapabilityReport(detectVoiceEnvironment()));
  const [state, setState] = useState<VoiceSessionState>(EMPTY);
  const [draft, setDraft] = useState('');
  const [modes, setModes] = useState<'replace' | 'append'>('append');
  const [level, setLevel] = useState(0);
  const [interpretations, setInterpretations] = useState<SpeechInterpretation[]>([]);
  const [reading, setReading] = useState<MixedRequestInterpretation | null>(null);
  const [devices, setDevices] = useState<InputDevice[]>([]);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  /** §3: the speech language is chosen explicitly, not assumed from the UI language. */
  /* The client-input language preference seeds the speech language; with no
     preference ('auto') the interface language is only a starting point and the
     user can always override it below. */
  const [speechLocale, setSpeechLocale] = useState<LocaleCode>(preferredLocale ?? locale);
  const [suggestions, setSuggestions] = useState<VocabularySuggestion[]>([]);
  /* §8: recording needs an explicit, dated acknowledgement that the client agreed
     to it. It is stored per browser so it is not a rubber stamp on every click,
     and it can be withdrawn. */
  const [consentAt, setConsentAt] = useState<string | null>(() => {
    try { return window.localStorage.getItem(CONSENT_KEY); } catch { return null; }
  });
  const micRef = useRef<MicrophoneController | null>(null);
  /**
   * True while this panel wants a microphone stream. `acquire()` is asynchronous,
   * so a cancel can arrive while it is in flight; the flag is what stops a stream
   * being opened *after* the reviewer has already cancelled or closed the panel.
   */
  const wantStreamRef = useRef(false);
  const sessionRef = useRef<VoiceSession | null>(null);
  const tag = recognitionTag(speechLocale);
  const providerLanguageOk = report.providers.find(p => p.id === 'browser')?.languages.includes(tag) ?? false;

  /** One controller owns every stream this panel opens (see voice/microphone.ts). */
  const mic = () => {
    if (!micRef.current) micRef.current = new MicrophoneController();
    return micRef.current;
  };

  /** Release every microphone and audio resource this panel opened. */
  const releaseAudio = useCallback(() => {
    wantStreamRef.current = false;
    micRef.current?.release();
    setLevel(0);
  }, []);

  /**
   * Closing the panel stops the recording and releases the microphone.
   *
   * Before this, closing the panel while listening left the recogniser running:
   * the transcript kept growing inside a panel nobody could see, and the
   * microphone stayed open until the page was left. Closing is a cancel.
   */
  const closePanel = useCallback(() => {
    sessionRef.current?.cancel();
    releaseAudio();
    setOpen(false);
  }, [releaseAudio]);

  /* Unmount (navigating away) must cancel the session, not just the audio. */
  useEffect(() => () => {
    sessionRef.current?.cancel();
    micRef.current?.release();
  }, []);

  /* §8: leaving the page, backgrounding the tab or closing it must release the
     microphone. A stream that outlives the panel is the one thing a reviewer
     cannot check for themselves. */
  useEffect(() => {
    const release = () => releaseAudio();
    window.addEventListener('pagehide', release);
    window.addEventListener('beforeunload', release);
    document.addEventListener('visibilitychange', release);
    return () => {
      window.removeEventListener('pagehide', release);
      window.removeEventListener('beforeunload', release);
      document.removeEventListener('visibilitychange', release);
    };
  }, [releaseAudio]);

  /* Device labels only appear after the microphone has been allowed once, so the
     list is refreshed whenever the panel opens and after a recording starts. */
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void mic().listDevices().then(list => { if (!cancelled) setDevices(list); });
    return () => { cancelled = true; };
  }, [open, state.status]);

  /** Level meter — separate stream, released in every exit path. */
  const startMeter = useCallback(async () => {
    if (!wantStreamRef.current) return;
    const stream = await mic().acquire(deviceId);
    if (!stream) return;
    /* Cancelled, closed or unmounted while the browser was asking for permission:
       drop the stream instead of leaving the microphone open. */
    if (!wantStreamRef.current) { mic().release(); setLevel(0); return; }
    mic().startMeter(sample => setLevel(sample.peak));
  }, [deviceId]);

  const ensureSession = useCallback(() => {
    if (sessionRef.current) return sessionRef.current;
    const session = new VoiceSession({
      provider: createBrowserProvider(),
      language: tag,
      appendMode: modes,
      existingText: value,
      confirmAppend: (existing) => window.confirm(
        'Append the dictated text to the message already in the editor?\n\nExisting text is kept and the new text is added after it.',
      ) && Boolean(existing) || false,
      onMicrophoneChange: (held) => { if (!held) releaseAudio(); },
    });
    session.subscribe(next => {
      setState(next);
      setDraft(next.transcript);
      if (next.status === 'stopped' || next.status === 'error') {
        setInterpretations(session.interpretations());
        setReading(interpretMixedRequest(session.approvedText()));
        setSuggestions(suggestVocabulary(session.approvedText()));
      }
    });
    sessionRef.current = session;
    return session;
  }, [modes, value, tag, releaseAudio]);

  /* Changing the speech language mid-session would make the transcript
     inconsistent, so the current attempt is cancelled first. */
  const changeSpeechLocale = (next: LocaleCode) => {
    sessionRef.current?.cancel();
    sessionRef.current = null;
    setSpeechLocale(next);
    releaseAudio();
    setState(EMPTY);
    setDraft('');
    setSuggestions([]);
    setReading(null);
  };

  const start = async () => {
    const session = ensureSession();
    wantStreamRef.current = true;
    await session.start();
    if (session.getState().status !== 'listening') { wantStreamRef.current = false; return; }
    void startMeter();
  };
  const pause = () => { sessionRef.current?.pause(); releaseAudio(); };
  const resume = async () => {
    wantStreamRef.current = true;
    await sessionRef.current?.resume();
    if (sessionRef.current?.getState().status !== 'listening') { wantStreamRef.current = false; return; }
    void startMeter();
  };
  /**
   * Stop asks the session to close, which waits (bounded) for the provider's
   * last final segment. The microphone and the interpretation list are released
   * when that window closes, not when the button is pressed.
   */
  const stop = () => {
    const session = sessionRef.current;
    if (!session) return;
    void session.stop().then(() => {
      releaseAudio();
      setInterpretations(session.interpretations());
    });
  };
  const cancel = () => { sessionRef.current?.cancel(); releaseAudio(); setDraft(''); setInterpretations([]); setReading(null); };
  const restart = async () => {
    releaseAudio();
    wantStreamRef.current = true;
    await sessionRef.current?.restart();
    if (sessionRef.current?.getState().status !== 'listening') { wantStreamRef.current = false; return; }
    void startMeter();
  };

  const editDraft = (text: string) => {
    setDraft(text);
    sessionRef.current?.editTranscript(text);
    setInterpretations([]);
    setReading(null);
    setSuggestions([]);
  };

  const applySuggestion = (suggestion: VocabularySuggestion) => {
    const updated = applySuggestions(draft, [suggestion]);
    editDraft(updated);
    setSuggestions(current => current.filter(item => item.start !== suggestion.start || item.term !== suggestion.term));
  };

  const accept = () => {
    const session = sessionRef.current;
    const text = (session ? session.approvedText() : draft).trim();
    if (!text) return;
    const latest = session?.getState().versions.at(-1);
    const provenance: SpeechProvenance = {
      provider: session?.getState().provider ?? 'browser',
      language: session?.getState().language ?? tag,
      transcriptVersionId: latest?.id ?? 'unsaved',
      approvedAt: new Date().toISOString(),
      edited: Boolean(latest?.edited),
    };
    if (modes === 'append' && value.trim()) {
      const ok = window.confirm('Add the dictated text after the message already in the editor? Existing text is kept.');
      if (!ok) return;
      onChange(`${value.replace(/\s+$/, '')} ${text}`, provenance);
    } else {
      if (value.trim() && !window.confirm('Replace the message in the editor with the dictated text? The current message will be lost.')) return;
      onChange(text, provenance);
    }
    onNotice?.(acceptNotice);
    setOpen(false);
    cancel();
  };

  const grantConsent = () => {
    const stamp = new Date().toISOString();
    try { window.localStorage.setItem(CONSENT_KEY, stamp); } catch { /* storage may be blocked; consent still holds for this visit */ }
    setConsentAt(stamp);
  };

  const withdrawConsent = () => {
    try { window.localStorage.removeItem(CONSENT_KEY); } catch { /* nothing to clear */ }
    setConsentAt(null);
    cancel();
  };

  const listening = state.status === 'listening';
  const paused = state.status === 'paused';
  const settling = state.status === 'stopping';
  const busy = listening || paused || settling || state.status === 'requesting-permission';
  const versions: TranscriptVersion[] = state.versions;

  return (
    <div className="mt-3">
      <button type="button" onClick={() => (open ? closePanel() : setOpen(true))} aria-expanded={open} aria-controls="voice-panel"
        className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-semibold dark:border-slate-600">
        {report.canRecord ? <Mic size={14} /> : <MicOff size={14} />} {triggerLabel}
        {!report.canRecord && <span className="font-normal text-muted dark:text-slate-400">(unavailable)</span>}
      </button>

      {open && (
        <section id="voice-panel" aria-label="Voice input" className="mt-3 rounded-xl border border-line bg-white p-4 dark:border-slate-600 dark:bg-[#172230]">
          <p className="text-xs text-muted dark:text-slate-400">{report.summary}</p>

          {!report.canRecord ? (
            <p role="status" className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              {report.providers.find(p => p.id === 'browser')?.reason} Nothing is recorded and nothing is sent anywhere.
            </p>
          ) : (
            <>
              {/* §8 — where the audio actually goes, stated once, plainly. */}
              <p className="mt-2 rounded-lg p-2 text-[11px]" style={{ background: 'var(--bg-sunken)', color: 'var(--fg-muted)' }} data-testid="audio-disclosure">
                BriefReady never uploads audio and never stores it. The words are produced by your browser’s speech
                service, which in most browsers (Chrome, Edge) sends the audio to the vendor’s servers to transcribe it.
                If that is not acceptable for this conversation, type the request instead — everything else works the same.
              </p>

              {!consentAt ? (
                <div className="mt-3 rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--warn)', background: 'var(--warn-soft)' }}>
                  <p className="font-semibold">Before the first recording</p>
                  <p className="mt-1">Confirm that the people in this conversation know it is being transcribed. BriefReady records no audio, but the transcript is stored in this browser.</p>
                  <button type="button" onClick={grantConsent} className="btn btn-primary mt-2">
                    I have the client’s permission — enable the microphone
                  </button>
                </div>
              ) : (
                <p className="mt-2 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                  Consent recorded {new Date(consentAt).toLocaleDateString()}.{' '}
                  <button type="button" onClick={withdrawConsent} className="underline">Withdraw</button>
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label className="text-xs">
                  <span className="sr-only">Speech language</span>
                  <select aria-label="Speech language" value={speechLocale} disabled={busy}
                    onChange={event => changeSpeechLocale(event.target.value as LocaleCode)}
                    className="rounded-lg border border-line bg-white px-2 py-2 text-xs dark:border-slate-600 dark:bg-[#172230]">
                    {LOCALES.map(entry => <option key={entry.code} value={entry.code}>{entry.native} · {entry.label}</option>)}
                  </select>
                </label>
                <p className="w-full text-[11px]" style={{ color: 'var(--fg-muted)' }} data-testid="language-disclosure">
                  {languageDisclosure(speechLocale)}
                </p>
                {!busy && devices.length > 1 && (
                  <label className="text-xs">
                    <span className="sr-only">Microphone device</span>
                    <select aria-label="Microphone device" value={pickInputDevice(devices, deviceId)?.deviceId ?? ''}
                      onChange={event => setDeviceId(event.target.value)}
                      className="rounded-lg border border-line bg-white px-2 py-2 text-xs dark:border-slate-600 dark:bg-[#172230]">
                      {devices.map(device => <option key={device.deviceId} value={device.deviceId}>{device.label}</option>)}
                    </select>
                  </label>
                )}
                {!busy && (
                  <button type="button" onClick={() => void start()} disabled={disabled || !consentAt}
                    title={consentAt ? undefined : 'Confirm the conversation may be transcribed first'}
                    className="inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">
                    <Mic size={14} /> Start recording
                  </button>
                )}
                {listening && (
                  <button type="button" onClick={pause} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-semibold dark:border-slate-600">
                    <Pause size={14} /> Pause
                  </button>
                )}
                {paused && (
                  <button type="button" onClick={() => void resume()} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-semibold dark:border-slate-600">
                    <Play size={14} /> Resume
                  </button>
                )}
                {(listening || paused) && (
                  <button type="button" onClick={stop} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-semibold dark:border-slate-600">
                    <Square size={14} /> Stop
                  </button>
                )}
                {busy && (
                  <button type="button" onClick={cancel} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-semibold dark:border-slate-600">
                    <X size={14} /> Cancel
                  </button>
                )}
                {state.status === 'stopped' && (
                  <button type="button" onClick={() => void restart()} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-semibold dark:border-slate-600">
                    <RotateCcw size={14} /> Record again
                  </button>
                )}
                <span className="text-xs font-semibold tabular-nums" aria-live="polite">
                  {listening ? 'Listening' : paused ? 'Paused' : settling ? 'Finishing — waiting for the last words…' : state.status === 'requesting-permission' ? 'Waiting for permission…' : state.status === 'error' ? 'Stopped with an error' : 'Ready'}
                  {' · '}{formatTime(state.durationSeconds)}
                </span>
              </div>

              {busy && (
                <div className="mt-3" aria-hidden="true">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                    <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-100" style={{ width: `${Math.min(100, Math.round(level * 100))}%` }} />
                  </div>
                  <p className="mt-1 text-[11px] text-muted dark:text-slate-400">Microphone level — if this bar stays flat, the microphone is muted or blocked. The browser’s recogniser always uses the system default input; this selector governs the level meter only.</p>
                </div>
              )}

              {!providerLanguageOk && (
                <p className="mt-3 rounded-lg bg-amber-50 p-2 text-[11px] text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                  This browser’s recogniser does not advertise {tag}. It may still work, but BriefReady cannot claim language support it has not verified.
                </p>
              )}

              {(state.transcript || state.interim || draft) && (
                <div className="mt-3">
                  <label htmlFor="voice-transcript" className="text-xs font-semibold">Recognised text <span className="font-normal text-muted dark:text-slate-400">— speech-derived, edit before accepting</span></label>
                  <textarea id="voice-transcript" value={draft} onChange={e => editDraft(e.target.value)} rows={4}
                    className="mt-1 w-full resize-y rounded-lg border border-line bg-white p-3 text-sm leading-6 dark:border-slate-600 dark:bg-[#111b28]" />
                  {state.interim && <p className="mt-1 text-xs italic text-muted dark:text-slate-400" aria-live="polite">Hearing: {state.interim}</p>}

                  {interpretations.length > 0 && (
                    <div className="mt-2 rounded-lg bg-slate-50 p-2 text-[11px] dark:bg-[#111b28]">
                      <p className="font-semibold">Spoken figures (interpretation, not a correction)</p>
                      <ul className="mt-1 space-y-0.5">
                        {interpretations.map(item => (
                          <li key={`${item.start}-${item.kind}`}>
                            “{item.spoken}” → <strong>{item.value}</strong>
                            {item.confidence < 0.9 && <span className="text-amber-700 dark:text-amber-300"> · check this ({Math.round(item.confidence * 100)}% confident)</span>}
                            {item.caveat && <span className="text-amber-700 dark:text-amber-300"> · {item.caveat}</span>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {suggestions.length > 0 && (
                    <div className="mt-2 rounded-lg border border-line p-2 text-[11px] dark:border-slate-600">
                      <p className="font-semibold">Technical vocabulary <span className="font-normal text-muted dark:text-slate-400">— suggested fixes, applied only if you choose</span></p>
                      <ul className="mt-1 space-y-1">
                        {suggestions.slice(0, 6).map(suggestion => (
                          <li key={`${suggestion.start}-${suggestion.term}`} className="flex flex-wrap items-center gap-2">
                            <span>“{suggestion.spoken}” → <strong>{suggestion.replacement}</strong></span>
                            <button type="button" onClick={() => applySuggestion(suggestion)}
                              className="rounded border border-line px-2 py-0.5 font-semibold dark:border-slate-600">Apply</button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {reading && (reading.project || reading.budget || reading.features.length > 0 || reading.exclusions.length > 0) && (
                    <div className="mt-2 rounded-lg border border-line p-2 text-[11px] dark:border-slate-600" data-testid="mixed-reading">
                      <p className="font-semibold">How this request reads <span className="font-normal text-muted dark:text-slate-400">— interpretation only, the transcript above is unchanged</span></p>
                      <p className="mt-1 text-muted dark:text-slate-400">{summariseMixedRequest(reading)}</p>
                      <dl className="mt-1 grid grid-cols-[auto,1fr] gap-x-2 gap-y-0.5">
                        {reading.project && (<><dt className="font-semibold">Project</dt><dd>{reading.project.text}</dd></>)}
                        {reading.budget && (<><dt className="font-semibold">Budget</dt><dd>{reading.budget.display}{reading.budget.assumed ? ' (currency assumed)' : ''}</dd></>)}
                        {reading.features.length > 0 && (<><dt className="font-semibold">Wanted</dt><dd>{reading.features.map(f => f.text).join(' · ')}</dd></>)}
                        {reading.exclusions.length > 0 && (<><dt className="font-semibold">Excluded</dt><dd>{reading.exclusions.map(e => e.text).join(' · ')}</dd></>)}
                        {reading.conditions.length > 0 && (<><dt className="font-semibold">Conditional</dt><dd>{reading.conditions.map(c => c.text).join(' · ')}</dd></>)}
                        {reading.languages.length > 0 && (<><dt className="font-semibold">Languages</dt><dd>{reading.languages.map(l => l.label).join(' + ')}</dd></>)}
                      </dl>
                      {reading.caveats.length > 0 && (
                        <ul className="mt-1 space-y-0.5 text-amber-800 dark:text-amber-300">
                          {reading.caveats.map(c => <li key={c}>· {c}</li>)}
                        </ul>
                      )}
                    </div>
                  )}

                  {versions.length > 1 && (
                    <details className="mt-2 text-[11px]">
                      <summary className="cursor-pointer font-semibold">Transcript versions ({versions.length})</summary>
                      <ol className="mt-1 space-y-1">
                        {versions.map((version, index) => (
                          <li key={version.id} className="rounded border border-line p-2 dark:border-slate-600">
                            <span className="font-semibold">v{index + 1}</span> · {new Date(version.at).toLocaleTimeString()} · {version.provider} · {version.language}
                            {version.edited && ' · edited'}
                            <p className="mt-0.5 text-muted dark:text-slate-400">Original: {version.recognized}</p>
                            {version.edited && <p>Corrected: {version.corrected}</p>}
                          </li>
                        ))}
                      </ol>
                    </details>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1 text-xs">
                      <input type="radio" name="voice-mode" checked={modes === 'append'} onChange={() => setModes('append')} /> Append to message
                    </label>
                    <label className="flex items-center gap-1 text-xs">
                      <input type="radio" name="voice-mode" checked={modes === 'replace'} onChange={() => setModes('replace')} /> Replace message
                    </label>
                    <button type="button" onClick={accept} disabled={!draft.trim() || settling}
                      className="ml-auto inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">
                      <Check size={14} /> Use this text
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {state.error && (() => {
            const row = explainError(state.error.code);
            return (
              <div role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950 dark:text-rose-200">
                <p className="flex items-start gap-2 font-semibold">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" /> <span>{row.title}</span>
                </p>
                <p className="mt-1">{state.error.message}</p>
                <p className="mt-1">{row.nextStep}</p>
                {row.keepsText && state.transcript.trim() && (
                  <p className="mt-1">The {state.transcript.trim().split(/\s+/).length} words already recognised are still below and can be used as they are.</p>
                )}
              </div>
            );
          })()}

          <ul className="mt-3 space-y-1 text-[11px] text-muted dark:text-slate-400">
            {report.disclosures.map(item => <li key={item}>· {item}</li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
