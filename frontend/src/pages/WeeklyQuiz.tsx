import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LearningNav from '../components/LearningNav';
import { aiApi } from '../services/api';
import '../styles/learning-theme.css';
import './WeeklyQuiz.css';

// â”€â”€ Keep AI backend warm â€” ping every 8 min from quiz page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

// 'countdown' phase added between ready and active quiz
type Phase = 'loading' | 'no_quiz' | 'ready' | 'countdown' | 'quiz' | 'submitting' | 'submitted' | 'error';

const DIFF_COLOR: Record<string, string> = {
  easy: '#22c55e', medium: '#f59e0b', hard: '#ef4444',
};

export default function WeeklyQuiz() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [phase, setPhase]         = useState<Phase>('loading');
  const [quiz, setQuiz]           = useState<QuizData | null>(null);
  const [answers, setAnswers]     = useState<Record<number, string>>({});
  const [current, setCurrent]     = useState(0);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg]   = useState('');
  const [resultId, setResultId]   = useState('');

  // â”€â”€ Countdown state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [countdown, setCountdown] = useState(5);

  // â”€â”€ Fullscreen + flag state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [isFullscreen, setIsFullscreen]   = useState(false);
  const [showFlagPopup, setShowFlagPopup] = useState(false);
  const [flagCount, setFlagCount]         = useState(0);
  const [flagged, setFlagged]             = useState(false);
  const quizContainerRef = useRef<HTMLDivElement>(null);

  // Enter fullscreen â€” always called from a user gesture
  const enterFullscreen = async () => {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen();
      else if ((el as any).webkitRequestFullscreen) await (el as any).webkitRequestFullscreen();
      setIsFullscreen(true);
    } catch (_) {
      setIsFullscreen(false);
    }
  };

  const exitFullscreen = async () => {
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if ((document as any).webkitExitFullscreen) await (document as any).webkitExitFullscreen();
    } catch (_) {}
    setIsFullscreen(false);
  };

  // Detect fullscreen exit (ESC key or browser button) â€” only during active quiz
  useEffect(() => {
    if (phase !== 'quiz') return;

    const onFsChange = () => {
      const inFs = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement
      );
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

  // Block visibility change (tab switch) â€” only during active quiz
  useEffect(() => {
    if (phase !== 'quiz') return;
    const onVisibility = () => {
      if (document.hidden) {
        setShowFlagPopup(true);
        setFlagCount(prev => prev + 1);
        setFlagged(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [phase]);

  // â”€â”€ Countdown ticker â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdown <= 0) {
      setPhase('quiz');
      return;
    }
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, countdown]);

  // â”€â”€ Quiz data â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [retryCount, setRetryCount] = useState(0);
  const [waking, setWaking]         = useState(false);

  const fetchQuiz = useCallback(async () => {
    setPhase('loading');
    try {
      const data = await aiApi.getCurrentQuiz();
      setWaking(false);
      setRetryCount(0);
      setQuiz(data);
      // If already submitted go straight to submitted; otherwise show 'ready' screen
      setPhase(data.already_submitted ? 'submitted' : 'ready');
    } catch (err: any) {
      const isNetwork = err?.message?.toLowerCase().includes('network') ||
                        err?.message?.toLowerCase().includes('failed to fetch') ||
                        err?.status === 0;
      if (isNetwork && retryCount < 4) {
        setWaking(true);
        setRetryCount(r => r + 1);
        setTimeout(() => fetchQuiz(), 15000);
        return;
      }
      setWaking(false);
      if (err?.status === 404 || err?.message?.includes('404')) {
        setPhase('no_quiz');
      } else {
        setErrorMsg(err?.message || 'Failed to load quiz.');
        setPhase('error');
      }
    }
  }, []);

  useEffect(() => { fetchQuiz(); }, [fetchQuiz]);

  const handleGenerate = async () => {
    setGenerating(true);
    setErrorMsg('');
    for (let attempt = 0; attempt <= 4; attempt++) {
      try {
        await aiApi.generateQuiz();
        await fetchQuiz();
        setGenerating(false);
        return;
      } catch (err: any) {
        const isNetwork = err?.message?.toLowerCase().includes('network') ||
                          err?.message?.toLowerCase().includes('failed to fetch') ||
                          err?.status === 0;
        if (isNetwork && attempt < 4) {
          await new Promise(r => setTimeout(r, 15000));
          continue;
        }
        setErrorMsg(err?.detail || err?.message || 'Failed to generate quiz. Make sure you have completed topics this week.');
        setPhase('error');
        break;
      }
    }
    setGenerating(false);
  };

  // "Take Quiz" clicked â€” request fullscreen HERE (user gesture) then start countdown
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

  // Return to fullscreen from flag popup
  const handleReturnToQuiz = async () => {
    setShowFlagPopup(false);
    await enterFullscreen();
  };

  // â”€â”€ Derived values â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const totalQ = quiz?.questions.length ?? 0;
  const answeredExisting = quiz
    ? quiz.questions.filter(q => !!answers[q.question_number]).length
    : 0;
  const allAnswered = answeredExisting === totalQ && totalQ > 0;
  const progress = totalQ > 0 ? Math.round((answeredExisting / totalQ) * 100) : 0;
  const q = quiz?.questions[current];

  return (
    <div className="learn-root" ref={quizContainerRef}>

      {/* â”€â”€ FLAG POPUP OVERLAY â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {showFlagPopup && (
        <div className="wq-flag-overlay">
          <div className="wq-flag-modal">
            <div className="wq-flag-icon">
              <svg width="52" height="52" viewBox="0 0 52 52" fill="none">
                <circle cx="26" cy="26" r="26" fill="#FEE2E2"/>
                <path d="M26 14v14" stroke="#DC2626" strokeWidth="3" strokeLinecap="round"/>
                <circle cx="26" cy="34" r="2.5" fill="#DC2626"/>
              </svg>
            </div>
            <h2 className="wq-flag-title">Suspicious Activity Detected</h2>
            <p className="wq-flag-desc">
              You exited fullscreen mode during the quiz.<br />
              This has been recorded.
            </p>
            <div className="wq-flag-count">
              Flag count: <strong>{flagCount}</strong>
            </div>
            <div className="wq-flag-actions">
              <button className="wq-btn-primary" onClick={handleReturnToQuiz}>
                Return to Quiz
              </button>
              <button className="wq-btn-outline" onClick={() => {
                setShowFlagPopup(false);
                navigate('/dashboard');
              }}>
                Exit Quiz
              </button>
            </div>
          </div>
        </div>
      )}

      {/* â”€â”€ FULLSCREEN BAR (shows when not in fullscreen during quiz) â”€â”€â”€â”€â”€â”€ */}
      {phase === 'quiz' && !isFullscreen && !showFlagPopup && (
        <div className="wq-fs-bar">
          <span>Quiz requires fullscreen mode</span>
          <button className="wq-fs-btn" onClick={enterFullscreen}>
            Enter Fullscreen
          </button>
        </div>
      )}

      {/* â”€â”€ FLAG BADGE (top right during quiz) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {phase === 'quiz' && flagged && (
        <div className="wq-flag-badge">
          Flagged ({flagCount})
        </div>
      )}

      <LearningNav />
      <div className="wq-page">

        {/* â”€â”€ Header â€” only shown outside active quiz / countdown â”€â”€ */}
        {phase !== 'quiz' && phase !== 'countdown' && (
          <div className="wq-header">
            <div>
              <h1 className="wq-title">Weekly Quiz</h1>
            </div>
            {quiz && (
              <div className="wq-week-badge">
                Week: {quiz.week_start} â€” {quiz.week_end}
              </div>
            )}
          </div>
        )}

        {/* â”€â”€ LOADING / WAKING â”€â”€ */}
        {phase === 'loading' && (
          <div className="wq-center">
            <div className="wq-spinner" />
            {waking ? (
              <>
                <p className="wq-hint" style={{ fontWeight: 700, color: '#7C5CFC' }}>
                  Starting AI server...
                </p>
                <p className="wq-hint" style={{ fontSize: '0.82rem', marginTop: '-0.5rem' }}>
                  This takes up to 60 seconds on first load. Please wait.
                </p>
                <div className="wq-wake-dots">
                  <span /><span /><span />
                </div>
              </>
            ) : (
              <p className="wq-hint">Loading your quiz...</p>
            )}
          </div>
        )}

        {/* â”€â”€ NO QUIZ â”€â”€ */}
        {phase === 'no_quiz' && (
          <div className="wq-empty-card">
            <div className="wq-empty-icon">
              <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
                <circle cx="28" cy="28" r="28" fill="#EEE9FF"/>
                <path d="M20 28h16M28 20v16" stroke="#7C5CFC" strokeWidth="2.5" strokeLinecap="round"/>
              </svg>
            </div>
            <h2 className="wq-empty-title">No Quiz This Week Yet</h2>
            <p className="wq-empty-desc">
              Complete topics Mondayâ€“Friday and generate your personalised 20-question quiz.
              The quiz is created by AI based only on what you have studied.
            </p>
            <button
              className="wq-btn-primary"
              onClick={handleGenerate}
              disabled={generating}
            >
              {generating ? (
                <><span className="wq-btn-spinner" /> Generating with AI...</>
              ) : 'Generate My Weekly Quiz'}
            </button>
            {generating && (
              <p className="wq-gen-note">
                AI is generating 20 personalised questions from your completed topics.<br/>
                This takes about 30â€“60 seconds. Please wait...
              </p>
            )}
            {errorMsg && <p className="wq-error">{errorMsg}</p>}
          </div>
        )}

        {/* â”€â”€ ERROR â”€â”€ */}
        {phase === 'error' && (
          <div className="wq-empty-card">
            <h2 className="wq-empty-title" style={{ color: '#ef4444' }}>Something went wrong</h2>
            <p className="wq-empty-desc">{errorMsg}</p>
            <button className="wq-btn-primary" onClick={fetchQuiz}>Try Again</button>
          </div>
        )}

        {/* â”€â”€ ALREADY SUBMITTED â”€â”€ */}
        {phase === 'submitted' && (
          <div className="wq-empty-card">
            <div className="wq-check-icon">
              <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
                <circle cx="28" cy="28" r="28" fill="#dcfce7"/>
                <path d="M18 28l7 7 13-13" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <h2 className="wq-empty-title">Quiz Submitted!</h2>
            <p className="wq-empty-desc">You have already submitted this week's quiz.</p>
            <div className="wq-btn-row">
              {resultId && (
                <button className="wq-btn-primary"
                  onClick={() => navigate(`/quiz-results/${resultId}`)}>
                  View My Results
                </button>
              )}
              <button className="wq-btn-outline"
                onClick={() => navigate('/dashboard')}>
                Back to Dashboard
              </button>
            </div>
          </div>
        )}

        {/* â”€â”€ SUBMITTING â”€â”€ */}
        {phase === 'submitting' && (
          <div className="wq-center">
            <div className="wq-spinner" />
            <p className="wq-hint">Scoring your answers...</p>
          </div>
        )}

        {/* â”€â”€ READY SCREEN (quiz loaded, not started yet) â”€â”€ */}
        {phase === 'ready' && quiz && (
          <div className="wq-ready-card">
            <div className="wq-ready-icon">
              <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
                <circle cx="32" cy="32" r="32" fill="#EEE9FF"/>
                <path d="M24 32h16M32 24v16" stroke="#7C5CFC" strokeWidth="3" strokeLinecap="round"/>
              </svg>
            </div>
            <h2 className="wq-ready-title">Weekly Quiz</h2>
            <p className="wq-ready-meta">{totalQ} questions Â· Week {quiz.week_start} â€” {quiz.week_end}</p>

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

        {/* â”€â”€ COUNTDOWN SCREEN â”€â”€ */}
        {phase === 'countdown' && (
          <div className="wq-countdown-overlay">
            <div className="wq-countdown-card">
              <p className="wq-countdown-label">Quiz starting in</p>
              <div className="wq-countdown-number" key={countdown}>
                {countdown}
              </div>
              <p className="wq-countdown-sub">Get ready â€” stay in fullscreen</p>
            </div>
          </div>
        )}

        {/* â”€â”€ ACTIVE QUIZ â”€â”€ */}
        {phase === 'quiz' && quiz && q && (
          <div className="wq-quiz-layout">

            {/* Left â€” question card */}
            <div className="wq-main">
              {/* Progress bar */}
              <div className="wq-progress-bar">
                <div className="wq-progress-track">
                  <div className="wq-progress-fill" style={{ width: `${progress}%` }} />
                </div>
                <span className="wq-progress-label">{answeredExisting}/{totalQ} answered</span>
              </div>

              {/* Question card */}
              <div className="wq-question-card">
                <div className="wq-question-meta">
                  <span className="wq-q-num">Q{q.question_number}</span>
                  <span className="wq-topic-badge">{q.topic_title}</span>
                  <span className="wq-diff-badge"
                    style={{ background: DIFF_COLOR[q.difficulty] + '20',
                             color: DIFF_COLOR[q.difficulty] }}>
                    {q.difficulty}
                  </span>
                  <span className="wq-type-badge">{q.question_type}</span>
                </div>
                <p className="wq-question-text">{q.question_text}</p>

                <div className="wq-options">
                  {q.options.map(opt => {
                    const selected = answers[q.question_number] === opt.key;
                    return (
                      <button
                        key={opt.key}
                        className={`wq-option${selected ? ' wq-option--selected' : ''}`}
                        onClick={() => handleSelect(q.question_number, opt.key)}
                      >
                        <span className="wq-opt-key">{opt.key}</span>
                        <span className="wq-opt-text">{opt.text}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Nav buttons */}
                <div className="wq-nav-btns">
                  <button className="wq-btn-outline"
                    disabled={current === 0}
                    onClick={() => setCurrent(c => c - 1)}>
                    Previous
                  </button>
                  {current < totalQ - 1 ? (
                    <button className="wq-btn-primary"
                      onClick={() => setCurrent(c => c + 1)}>
                      Next Question
                    </button>
                  ) : (
                    <button
                      className="wq-btn-submit"
                      onClick={handleSubmit}
                      disabled={!allAnswered}
                    >
                      Submit Quiz ({answeredExisting}/{totalQ})
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Right â€” question map */}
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
                  <span>{answeredExisting} answered</span>
                  <span>{totalQ - answeredExisting} remaining</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
