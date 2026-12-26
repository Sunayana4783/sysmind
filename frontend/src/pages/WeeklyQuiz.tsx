// build: 20261019-v3
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import { aiApi } from '../services/api';
import './WeeklyQuiz.css';

// Compute current Mon-Fri week range on the client
function getCurrentWeekRange(): { start: string; end: string } {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { start: fmt(monday), end: fmt(friday) };
}

const CURRENT_WEEK = getCurrentWeekRange();

// Quiz is available Saturday + Sunday only
// Returns { available: bool, saturdayDate: string }
function getQuizAvailability(): { available: boolean; saturdayDate: string } {
  const now = new Date();
  const day = now.getDay(); // 0=Sun, 1=Mon ... 6=Sat
  // Find this week's Saturday
  const diffToSat = day === 6 ? 0 : day === 0 ? -1 : 6 - day;
  const saturday = new Date(now);
  saturday.setDate(now.getDate() + diffToSat);
  const fmt = (d: Date) => d.toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  // Available on Saturday (6) and Sunday (0 — to finish started quiz)
  return {
    available: day === 6 || day === 0,
    saturdayDate: fmt(saturday),
  };
}

const QUIZ_AVAIL = getQuizAvailability();

// Keep AI backend warm
const AI_BASE = import.meta.env.VITE_AI_API_URL || 'http://localhost:8000';
const pingBackend = () => fetch(`${AI_BASE}/ping`).catch(() => {});
setInterval(pingBackend, 8 * 60 * 1000);

interface MCQOption { key: string; text: string; }
interface Question {
  question_number: number;
  question_text: string;
  options: MCQOption[];
  difficulty: string;
  topic_title: string;
  question_type: string;
}
interface QuizData {
  assessment_id: string;
  week_start: string;
  week_end: string;
  topics_covered: string[];
  questions: Question[];
  already_submitted: boolean;
}

type Phase = 'ready' | 'countdown' | 'quiz' | 'no_quiz' | 'generating' | 'submitting' | 'submitted' | 'error';

const DIFF_COLOR: Record<string, string> = {
  easy: '#22c55e', medium: '#f59e0b', hard: '#ef4444',
};

export default function WeeklyQuiz() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [phase, setPhase]           = useState<Phase>('ready');
  const [quiz, setQuiz]             = useState<QuizData | null>(null);
  const [answers, setAnswers]       = useState<Record<number, string>>({});

  // Hide the AppShell sidebar when quiz is active (fullscreen needs clean viewport)
  useEffect(() => {
    const inQuiz = phase === 'quiz' || phase === 'countdown';
    document.documentElement.classList.toggle('wq-active', inQuiz);
    return () => { document.documentElement.classList.remove('wq-active'); };
  }, [phase]);
  const [current, setCurrent]       = useState(0);
  const [errorMsg, setErrorMsg]     = useState('');
  const [resultId, setResultId]     = useState('');
  const [countdown, setCountdown]   = useState(5);
  const [dataLoading, setDataLoading] = useState(true);  // background fetch state

  // Fullscreen + flag state
  const [isFullscreen, setIsFullscreen]   = useState(false);
  const [showFlagPopup, setShowFlagPopup] = useState(false);
  const [flagCount, setFlagCount]         = useState(0);
  const [flagged, setFlagged]             = useState(false);
  const quizContainerRef = useRef<HTMLDivElement>(null);

  const enterFullscreen = async () => {
    try {
      // On mobile, skip native fullscreen — it forces landscape on Android.
      // Instead we use CSS full-viewport overlay (wq-countdown-overlay is already fixed/full)
      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      if (!isMobile) {
        const el = document.documentElement;
        if (el.requestFullscreen) await el.requestFullscreen();
        else if ((el as any).webkitRequestFullscreen) await (el as any).webkitRequestFullscreen();
        // Lock portrait on desktop fullscreen (optional, usually not needed)
        try {
          if (screen.orientation && (screen.orientation as any).lock) {
            await (screen.orientation as any).lock('portrait');
          }
        } catch (_) {}
      }
      setIsFullscreen(true);
    } catch (_) { setIsFullscreen(true); } // still mark as fullscreen for flag detection
  };

  const exitFullscreen = async () => {
    try {
      try {
        if (screen.orientation && (screen.orientation as any).unlock) {
          (screen.orientation as any).unlock();
        }
      } catch (_) {}
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else if ((document as any).webkitFullscreenElement && (document as any).webkitExitFullscreen) {
        await (document as any).webkitExitFullscreen();
      }
    } catch (_) {}
    setIsFullscreen(false);
  };

  // Use a ref to track submitting state so event handlers can read it synchronously
  const isSubmittingRef = React.useRef(false);

  // Fullscreen exit detection (only during active quiz)
  useEffect(() => {
    if (phase !== 'quiz') return;
    const onFsChange = () => {
      if (isSubmittingRef.current) return; // ignore during submit
      const inFs = !!(document.fullscreenElement || (document as any).webkitFullscreenElement);
      if (!inFs && isFullscreen) {
        setIsFullscreen(false);
        setShowFlagPopup(true);
        setFlagCount(prev => prev + 1);
        setFlagged(true);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, [phase, isFullscreen]);

  // Tab-switch detection (only during active quiz)
  useEffect(() => {
    if (phase !== 'quiz') return;
    const onVisibility = () => {
      if (isSubmittingRef.current) return; // ignore during submit
      if (document.hidden) {
        setShowFlagPopup(true);
        setFlagCount(prev => prev + 1);
        setFlagged(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [phase]);

  // Countdown ticker — waits for data if still loading
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdown <= 0) {
      if (quiz) {
        setPhase('quiz');  // data ready, start immediately
      }
      // else stay at 0 — the quiz arrival effect below will fire
      return;
    }
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, countdown, quiz]);

  // When quiz data arrives while countdown is at 0, start quiz
  useEffect(() => {
    if (phase === 'countdown' && countdown <= 0 && quiz) {
      setPhase('quiz');
    }
  }, [quiz, phase, countdown]);

  // ---- Background data fetch on mount ----
  const [retryCount, setRetryCount] = useState(0);

  const fetchQuizBackground = useCallback(async () => {
    setDataLoading(true);
    try {
      const data = await aiApi.getCurrentQuiz();
      setQuiz(data);
      setDataLoading(false);
      // If already submitted, redirect regardless of current phase
      if (data.already_submitted) {
        setPhase('submitted');
      }
      // Otherwise stay in current phase (ready or countdown)
      // countdown ticker will auto-start quiz when data arrives
    } catch (err: any) {
      setDataLoading(false);
      const isNetwork = err?.message?.toLowerCase().includes('network') ||
                        err?.message?.toLowerCase().includes('failed to fetch') ||
                        err?.status === 0;
      if (isNetwork && retryCount < 4) {
        setRetryCount(r => r + 1);
        setTimeout(() => fetchQuizBackground(), 15000);
        return;
      }
      if (err?.status === 404 || err?.message?.includes('404')) {
        setPhase('no_quiz');
      } else {
        setErrorMsg(err?.message || 'Failed to load quiz.');
        setPhase('error');
      }
    }
  }, [retryCount]);

  // Fetch data in background immediately — no loading spinner shown to user
  useEffect(() => { fetchQuizBackground(); }, []);  // eslint-disable-line

  const handleGenerate = async () => {
    setPhase('generating');
    setQuiz(null);       // clear stale quiz so old data never shows after regen
    setAnswers({});
    setCurrent(0);
    setErrorMsg('');
    for (let attempt = 0; attempt <= 4; attempt++) {
      try {
        await aiApi.generateQuiz();
        await fetchQuizBackground();
        setPhase('ready');
        return;
      } catch (err: any) {
        const isNetwork = err?.message?.toLowerCase().includes('network') ||
                          err?.message?.toLowerCase().includes('failed to fetch') ||
                          err?.status === 0;
        if (isNetwork && attempt < 4) {
          await new Promise(r => setTimeout(r, 15000));
          continue;
        }
        setErrorMsg(err?.detail || err?.message || 'Failed to generate quiz. Complete some topics first.');
        setPhase('error');
        break;
      }
    }
  };

  // "Take Quiz" — fullscreen from user gesture, then start countdown
  const handleTakeQuiz = async () => {
    await enterFullscreen();
    setCountdown(5);
    setPhase('countdown');
  };

  const handleSelect = (qNum: number, key: string) => {
    setAnswers(prev => ({ ...prev, [qNum]: key }));
  };

  const handleSubmit = async () => {
    if (!quiz) return;
    const unanswered = quiz.questions.filter(q => !answers[q.question_number]);
    if (unanswered.length > 0) {
      alert(`Please answer all questions. ${unanswered.length} question(s) unanswered.`);
      return;
    }
    // Set isFullscreen false BEFORE exiting — prevents onFsChange from firing flag popup
    setIsFullscreen(false);
    isSubmittingRef.current = true;
    setPhase('submitting');
    await exitFullscreen();
    try {
      const payload = quiz.questions.map(q => ({
        question_number: q.question_number,
        selected_answer: answers[q.question_number],
      }));
      const res = await aiApi.submitQuiz(quiz.assessment_id, payload);
      setResultId(res.result_id);
      setPhase('submitted');
    } catch (err: any) {
      setErrorMsg(err?.detail || err?.message || 'Submission failed.');
      setPhase('error');
    }
  };

  const handleReturnToQuiz = async () => {
    setShowFlagPopup(false);
    await enterFullscreen();
  };

  // Read theme once — used for quiz option styling
  const [isDark, setIsDark] = React.useState(
    () => document.documentElement.getAttribute('data-theme') !== 'light'
  );
  React.useEffect(() => {
    const obs = new MutationObserver(() => {
      setIsDark(document.documentElement.getAttribute('data-theme') !== 'light');
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  // Derived
  const totalQ = quiz?.questions.length ?? 0;
  const answeredCount = quiz
    ? quiz.questions.filter(q => !!answers[q.question_number]).length
    : 0;
  const allAnswered = answeredCount === totalQ && totalQ > 0;
  const progress = totalQ > 0 ? Math.round((answeredCount / totalQ) * 100) : 0;
  const q = quiz?.questions[current];

  return (
    <>
      {/* Fixed overlays — must be OUTSIDE AppShell to cover full viewport */}
      <div ref={quizContainerRef} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0 }} />

      {/* FLAG POPUP */}
      {showFlagPopup && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 99999,
          background: 'rgba(0,0,0,0.75)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(4px)',
        }}>
          <div style={{
            background: '#EEE9FF',
            backgroundColor: '#EEE9FF',
            border: '2px solid #7C5CFC',
            borderRadius: 20,
            padding: '2.5rem 2rem',
            maxWidth: 420,
            width: '90%',
            textAlign: 'center',
            boxShadow: '0 20px 60px rgba(124,92,252,0.25)',
            position: 'relative',
            colorScheme: 'light',
            forcedColorAdjust: 'none',
          } as React.CSSProperties}>
            {/* Close button */}
            <button onClick={() => setShowFlagPopup(false)} style={{
              position: 'absolute', top: 12, right: 14,
              background: 'none', border: 'none',
              color: '#374151', fontSize: 18, cursor: 'pointer', lineHeight: 1,
            }}>✕</button>

            {/* Icon */}
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
              <svg width="52" height="52" viewBox="0 0 52 52" fill="none">
                <circle cx="26" cy="26" r="26" fill="rgba(239,68,68,0.15)"/>
                <path d="M26 14v14" stroke="#ef4444" strokeWidth="3" strokeLinecap="round"/>
                <circle cx="26" cy="34" r="2.5" fill="#ef4444"/>
              </svg>
            </div>

            <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#dc2626', margin: '0 0 0.75rem' }}>
              Warning: Attempt Flagged
            </h2>
            <p style={{ fontSize: '0.9rem', color: '#24212B', lineHeight: 1.6, marginBottom: '1rem' }}>
              You switched away from this tab or window. This attempt has been flagged.
            </p>
            <div style={{
              display: 'inline-block', fontSize: '0.85rem', fontWeight: 700,
              color: '#dc2626', marginBottom: '1.5rem',
              padding: '0.5rem 1rem',
              background: 'rgba(239,68,68,0.1)',
              border: '1px solid rgba(239,68,68,0.3)',
              borderRadius: 8,
            }}>
              Flag count: <strong style={{ color: '#dc2626' }}>{flagCount}</strong>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button onClick={handleReturnToQuiz} style={{
                background: '#7C5CFC', color: '#fff', border: '2px solid #7C5CFC',
                borderRadius: 10, padding: '0.75rem 1.75rem',
                fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer',
              }}>Return to Quiz</button>
              <button onClick={() => { setShowFlagPopup(false); navigate('/dashboard'); }} style={{
                background: '#1a1060', color: '#ffffff',
                border: '2px solid #1a1060',
                borderRadius: 10, padding: '0.72rem 1.5rem',
                fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer',
              }}>Exit Quiz</button>
            </div>
          </div>
        </div>
      )}

      {/* FULLSCREEN BAR */}
      {phase === 'quiz' && !isFullscreen && !showFlagPopup && (
        <div className="wq-fs-bar">
          <span>Quiz requires fullscreen mode</span>
          <button className="wq-fs-btn" onClick={enterFullscreen}>Enter Fullscreen</button>
        </div>
      )}

      {/* FLAG BADGE */}
      {phase === 'quiz' && flagged && (
        <div className="wq-flag-badge">Flagged ({flagCount})</div>
      )}

      <AppShell activePage="Quizzes">
      <div className="wq-page wq-page--shell">
        {/* LOCKED — not Saturday/Sunday */}
        {!QUIZ_AVAIL.available && (
          <div className="wq-ready-card">
            <div className="wq-ready-icon">
              <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
                <circle cx="32" cy="32" r="32" fill="#EEE9FF"/>
                <rect x="20" y="28" width="24" height="18" rx="3" fill="#7C5CFC" opacity="0.15"/>
                <rect x="20" y="28" width="24" height="18" rx="3" stroke="#7C5CFC" strokeWidth="2.5" fill="none"/>
                <path d="M24 28v-6a8 8 0 0116 0v6" stroke="#7C5CFC" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
                <circle cx="32" cy="37" r="2.5" fill="#7C5CFC"/>
                <line x1="32" y1="39.5" x2="32" y2="43" stroke="#7C5CFC" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            </div>
            <h2 className="wq-ready-title">Quiz Locked</h2>
            <p className="wq-ready-meta">Available every Saturday</p>

            <div className="wq-ready-notice" style={{ background: '#EEE9FF', borderColor: '#C4B5FD' }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="wq-notice-icon">
                <circle cx="12" cy="12" r="10" stroke="#7C5CFC" strokeWidth="2"/>
                <path d="M12 7v5" stroke="#7C5CFC" strokeWidth="2" strokeLinecap="round"/>
                <circle cx="12" cy="16" r="1.2" fill="#7C5CFC"/>
              </svg>
              <div>
                <p className="wq-notice-heading" style={{ color: '#4F46E5' }}>Next quiz opens on</p>
                <p style={{ fontSize: '0.9rem', color: '#4F46E5', fontWeight: 700, margin: '0.25rem 0 0' }}>
                  {QUIZ_AVAIL.saturdayDate}
                </p>
                <p style={{ fontSize: '0.8rem', color: '#6B7280', marginTop: '0.4rem' }}>
                  Study Mon{'\u2013'}Fri this week to get personalised questions in your quiz.
                </p>
              </div>
            </div>

            <button className="wq-btn-outline" style={{ marginTop: '0.25rem' }}
              onClick={() => window.history.back()}>
              Go Back
            </button>
          </div>
        )}

        {/* REST OF QUIZ — only shown on Saturday/Sunday */}
        {QUIZ_AVAIL.available && (<>

        {/* Header - only shown on submitted/error which don't have their own card title */}
        {(phase === 'error' || phase === 'submitted') && (
          <div className="wq-header">
            <h1 className="wq-title">Weekly Quiz</h1>
          </div>
        )}

        {/* READY SCREEN */}
        {phase === 'ready' && (
          <div className="wq-ready-card">
            <div className="wq-ready-icon">
              <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
                <circle cx="32" cy="32" r="32" fill="#EEE9FF"/>
                <path d="M24 32h16M32 24v16" stroke="#7C5CFC" strokeWidth="3" strokeLinecap="round"/>
              </svg>
            </div>
            <h2 className="wq-ready-title">Weekly Quiz</h2>
            <p className="wq-ready-meta">
              {quiz ? `${totalQ} questions` : 'Week'} {'\u00B7'} {CURRENT_WEEK.start} {'\u2014'} {CURRENT_WEEK.end}
            </p>

            <div className="wq-ready-notice">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="wq-notice-icon">
                <circle cx="12" cy="12" r="10" stroke="#D97706" strokeWidth="2"/>
                <path d="M12 7v5" stroke="#D97706" strokeWidth="2" strokeLinecap="round"/>
                <circle cx="12" cy="16" r="1.2" fill="#D97706"/>
              </svg>
              <div>
                <p className="wq-notice-heading">Before you begin</p>
                <ul className="wq-notice-list">
                  <li>This quiz tests your knowledge of topics you have studied.</li>
                  <li>The quiz will open in <strong>fullscreen mode</strong>.</li>
                  <li>Exiting fullscreen or switching tabs will be <strong>flagged</strong>.</li>
                  <li>Use of AI assistance is <strong>not encouraged</strong>.</li>
                </ul>
              </div>
            </div>

            <button className="wq-btn-primary wq-btn-take" onClick={handleTakeQuiz}>
              Take Quiz
            </button>
          </div>
        )}

        {/* NO QUIZ — same card style as ready screen */}
        {phase === 'no_quiz' && (
          <div className="wq-ready-card">
            <div className="wq-ready-icon">
              <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
                <circle cx="32" cy="32" r="32" fill="#EEE9FF"/>
                <path d="M24 32h16M32 24v16" stroke="#7C5CFC" strokeWidth="3" strokeLinecap="round"/>
              </svg>
            </div>
            <h2 className="wq-ready-title">Weekly Quiz</h2>
            <p className="wq-ready-meta">
              Week {CURRENT_WEEK.start} {'\u2014'} {CURRENT_WEEK.end}
            </p>

            <div className="wq-ready-notice">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="wq-notice-icon">
                <circle cx="12" cy="12" r="10" stroke="#D97706" strokeWidth="2"/>
                <path d="M12 7v5" stroke="#D97706" strokeWidth="2" strokeLinecap="round"/>
                <circle cx="12" cy="16" r="1.2" fill="#D97706"/>
              </svg>
              <div>
                <p className="wq-notice-heading">Before you begin</p>
                <ul className="wq-notice-list">
                  <li>Complete topics Monday{'\u2013'}Friday to generate your quiz.</li>
                  <li>Questions are based only on what you have studied this week.</li>
                  <li>The quiz will open in <strong>fullscreen mode</strong>.</li>
                  <li>Use of AI assistance is <strong>not encouraged</strong>.</li>
                </ul>
              </div>
            </div>

            <button className="wq-btn-primary wq-btn-take" onClick={handleGenerate}>
              Generate My Quiz
            </button>
            {errorMsg && <p className="wq-error" style={{marginTop:'0.5rem'}}>{errorMsg}</p>}
          </div>
        )}

        {/* GENERATING */}
        {phase === 'generating' && (
          <div className="wq-center">
            <div className="wq-spinner" />
            <p className="wq-hint" style={{ fontWeight: 700, color: '#7C5CFC' }}>Generating your quiz with AI...</p>
            <p className="wq-hint" style={{ fontSize: '0.82rem', marginTop: '-0.5rem' }}>
              This takes about 30&ndash;60 seconds. Please wait.
            </p>
          </div>
        )}

        {/* ERROR */}
        {phase === 'error' && (
          <div className="wq-empty-card">
            <h2 className="wq-empty-title" style={{ color: '#ef4444' }}>Something went wrong</h2>
            <p className="wq-empty-desc">{errorMsg}</p>
            <button className="wq-btn-primary" onClick={fetchQuizBackground}>Try Again</button>
          </div>
        )}

        {/* SUBMITTED */}
        {phase === 'submitted' && (
          <div className="wq-empty-card">
            <div className="wq-check-icon">
              <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
                <circle cx="28" cy="28" r="28" fill="#dcfce7"/>
                <path d="M18 28l7 7 13-13" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <h2 className="wq-empty-title">Quiz Submitted!</h2>
            <p className="wq-empty-desc">You have already submitted this week&apos;s quiz.</p>
            <div className="wq-btn-row">
              {resultId && (
                <button className="wq-btn-primary" onClick={() => navigate(`/quiz-results/${resultId}`)}>
                  View My Results
                </button>
              )}
              <button className="wq-btn-outline" onClick={() => navigate('/dashboard')}>
                Back to Dashboard
              </button>
            </div>
          </div>
        )}

        {/* SUBMITTING */}
        {phase === 'submitting' && (
          <div className="wq-center">
            <div className="wq-spinner" />
            <p className="wq-hint">Scoring your answers...</p>
          </div>
        )}

        {/* COUNTDOWN */}
        {phase === 'countdown' && (
          <div className="wq-countdown-overlay">
            <div className="wq-countdown-card">
              <p className="wq-countdown-label">Quiz starting in</p>
              <div className="wq-countdown-number" key={countdown}>
                {countdown > 0 ? countdown : (quiz ? '!' : '...')}
              </div>
              <p className="wq-countdown-sub">
                {quiz ? 'Get ready \u2014 stay in fullscreen' : 'Loading questions...'}
              </p>
            </div>
          </div>
        )}

        </>)}
      </div>
      </AppShell>

      {/* ACTIVE QUIZ — outside AppShell so fixed overlay truly covers sidebar */}
      {phase === 'quiz' && quiz && q && (
        <div className="wq-quiz-overlay">
          <div className="wq-quiz-layout">
            <div className="wq-main">
              <div className="wq-progress-bar">
                <div className="wq-progress-track">
                  <div className="wq-progress-fill" style={{ width: `${progress}%` }} />
                </div>
                <span className="wq-progress-label">{answeredCount}/{totalQ} answered</span>
              </div>

              <div className="wq-question-card">
                <div className="wq-question-meta">
                  <span className="wq-q-num">Q{q.question_number}</span>
                  <span className="wq-topic-badge">{q.topic_title}</span>
                  <span className="wq-diff-badge"
                    style={{ background: DIFF_COLOR[q.difficulty] + '20', color: DIFF_COLOR[q.difficulty] }}>
                    {q.difficulty}
                  </span>
                  <span className="wq-type-badge">{q.question_type}</span>
                </div>
                <p className="wq-question-text">{q.question_text}</p>

                <div className="wq-options">
                  {q.options.map(opt => {
                    const selected = answers[q.question_number] === opt.key;
                    const optStyle: React.CSSProperties = selected
                      ? { background: isDark ? '#ffffff' : '#1a1060', borderColor: isDark ? '#ffffff' : '#1a1060' }
                      : { background: isDark ? '#1e2b47' : '#ffffff', borderColor: isDark ? '#273554' : '#d1d5db' };
                    const textStyle: React.CSSProperties = selected
                      ? { color: isDark ? '#1a1060' : '#ffffff', fontWeight: 700 }
                      : { color: isDark ? '#e2e8f4' : '#1a2340' };
                    const keyStyle: React.CSSProperties = selected
                      ? { background: isDark ? '#7C5CFC' : '#c5beff', color: isDark ? '#fff' : '#1a1060', borderColor: isDark ? '#7C5CFC' : '#c5beff' }
                      : { background: isDark ? '#0f1724' : '#ffffff', color: '#7C5CFC', borderColor: '#7C5CFC' };
                    return (
                      <button
                        key={opt.key}
                        className={`wq-option${selected ? ' wq-option--selected' : ''}`}
                        style={optStyle}
                        onClick={() => handleSelect(q.question_number, opt.key)}
                      >
                        <span className="wq-opt-key" style={keyStyle}>{opt.key}</span>
                        <span className="wq-opt-text" style={textStyle}>{opt.text}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="wq-nav-btns">
                  <button className="wq-btn-outline"
                    style={{ color: '#7C5CFC', borderColor: '#7C5CFC', fontWeight: 700 }}
                    disabled={current === 0}
                    onClick={() => setCurrent(c => c - 1)}>&#8592; Previous</button>
                  {current < totalQ - 1 ? (
                    <button className="wq-btn-primary"
                      style={{ background: '#7C5CFC', color: '#ffffff', border: '2px solid #7C5CFC' }}
                      onClick={() => setCurrent(c => c + 1)}>
                      Next &#8594;
                    </button>
                  ) : (
                    <button className="wq-btn-submit"
                      style={{ background: '#22c55e', color: '#fff' }}
                      onClick={handleSubmit} disabled={!allAnswered}>
                      Submit Quiz ({answeredCount}/{totalQ})
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="wq-sidebar">
              <div className="wq-sidebar-card">
                <h3 className="wq-sidebar-title">Questions</h3>
                <div className="wq-q-grid">
                  {quiz.questions.map((qs, idx) => {
                    const answered = !!answers[qs.question_number];
                    const isCurrent = idx === current;
                    return (
                      <button
                        key={qs.question_number}
                        className={`wq-q-dot${answered ? ' wq-q-dot--done' : ''}${isCurrent ? ' wq-q-dot--active' : ''}`}
                        onClick={() => setCurrent(idx)}
                        title={`Q${qs.question_number}: ${qs.topic_title}`}
                      >
                        {qs.question_number}
                      </button>
                    );
                  })}
                </div>
                <div className="wq-sidebar-stats">
                  <span>{answeredCount} answered</span>
                  <span>{totalQ - answeredCount} remaining</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
