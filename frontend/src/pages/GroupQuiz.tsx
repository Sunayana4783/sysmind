import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { groupsAPI } from '../services/api';
import './GroupQuiz.css';

interface Option  { key: string; text: string; }
interface Question {
  id: string; topic: string; difficulty: string;
  question_text: string; options: Option[];
}

const DIFF_COLOR: Record<string, string> = {
  easy: '#22c55e', medium: '#f59e0b', hard: '#ef4444',
};

const GroupQuiz: React.FC = () => {
  const { id }   = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState('');
  const [questions,   setQuestions]   = useState<Question[]>([]);
  const [day,         setDay]         = useState(0);
  const [windowClose, setWindowClose] = useState<Date | null>(null);
  const [alreadyDone, setAlreadyDone] = useState(false);
  const [prevScore,   setPrevScore]   = useState<{ correct: number; total: number } | null>(null);

  const [current, setCurrent]   = useState(0);
  const [answers, setAnswers]   = useState<Record<string, string>>({});
  const [phase,   setPhase]     = useState<'quiz' | 'submitting' | 'result'>('quiz');
  const [result,  setResult]    = useState<any>(null);

  useEffect(() => {
    if (!id) return;
    groupsAPI.getTodayQuiz(id)
      .then(r => {
        const d = r.data as any;
        if (d.alreadySubmitted) {
          setAlreadyDone(true);
          setPrevScore(d.score);
        } else {
          setQuestions(d.questions || []);
          setDay(d.day);
          setWindowClose(d.windowClosesAt ? new Date(d.windowClosesAt) : null);
        }
      })
      .catch(err => setError(err?.response?.data?.message || 'Failed to load quiz'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSelect = (questionId: string, key: string) => {
    setAnswers(a => ({ ...a, [questionId]: key }));
  };

  const handleSubmit = async () => {
    if (!id) return;
    setPhase('submitting');
    try {
      const r = await groupsAPI.submitQuiz(id, answers);
      setResult(r.data);
      setPhase('result');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Submission failed');
      setPhase('quiz');
    }
  };

  const q         = questions[current];
  const answered  = Object.keys(answers).length;
  const total     = questions.length;
  const allDone   = answered === total;

  if (loading) return (
    <AppShell activePage="Groups">
      <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
        <div className="rag-spinner" />
      </div>
    </AppShell>
  );

  // Already submitted
  if (alreadyDone) return (
    <AppShell activePage="Groups">
      <div className="gq-done-card">
        <div className="gq-done-icon">✓</div>
        <h2>Already submitted today</h2>
        {prevScore && (
          <p className="gq-done-score">
            You scored <strong>{prevScore.correct}/{prevScore.total}</strong> today.
          </p>
        )}
        <div className="gq-done-actions">
          <button className="sh-btn-primary" onClick={() => navigate(`/groups/${id}?tab=leaderboard`)}>
            View Leaderboard
          </button>
          <button className="sh-btn-outline" onClick={() => navigate(`/groups/${id}`)}>
            Back to Group
          </button>
        </div>
      </div>
    </AppShell>
  );

  // Error
  if (error) return (
    <AppShell activePage="Groups">
      <div className="gq-done-card" style={{ borderColor: 'rgba(239,68,68,0.3)' }}>
        <p style={{ color: '#f87171', fontWeight: 600 }}>{error}</p>
        <button className="sh-btn-outline" onClick={() => navigate(`/groups/${id}`)}>Back to Group</button>
      </div>
    </AppShell>
  );

  // Result screen
  if (phase === 'result' && result) return (
    <AppShell activePage="Groups">
      <div className="gq-result">
        <div className="gq-result-score">
          <div className="gq-result-num">{result.correct}<span>/{result.total}</span></div>
          <div className="gq-result-label">Correct Answers</div>
        </div>

        <div className="gq-review-list">
          {result.review?.map((r: any, i: number) => (
            <div key={r.id} className={`gq-review-item${r.is_correct ? ' correct' : ' wrong'}`}>
              <div className="gq-review-num">Q{i + 1}</div>
              <div className="gq-review-body">
                <p className="gq-review-q">{r.question_text}</p>
                <p className="gq-review-ans">
                  Your answer: <strong>{r.your_answer || 'Not answered'}</strong>
                  {!r.is_correct && <> · Correct: <strong>{r.correct_answer}</strong></>}
                </p>
                {r.explanation && <p className="gq-review-exp">{r.explanation}</p>}
              </div>
              <div className="gq-review-icon">{r.is_correct ? '✓' : '✗'}</div>
            </div>
          ))}
        </div>

        <div className="gq-result-actions">
          <button className="sh-btn-primary" onClick={() => navigate(`/groups/${id}`)}>
            View Leaderboard
          </button>
        </div>
      </div>
    </AppShell>
  );

  if (!q) return null;

  return (
    <AppShell activePage="Groups">
      {/* Header */}
      <div className="gq-header">
        <div>
          <span className="sh-eyebrow">DAY {day} QUIZ</span>
          <div className="gq-progress-label">Question {current + 1} of {total} · {answered}/{total} answered</div>
        </div>
        {windowClose && (
          <div className="gq-window">
            Window closes {windowClose.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
          </div>
        )}
      </div>

      {/* Progress bar */}
      <div className="gq-progress-track">
        <div className="gq-progress-fill" style={{ width: `${(answered / total) * 100}%` }} />
      </div>

      {/* Question card */}
      <div className="gq-question-card">
        <div className="gq-q-meta">
          <span className="gq-topic">{q.topic.replace(/-/g, ' ')}</span>
          <span className="gq-diff" style={{ color: DIFF_COLOR[q.difficulty] }}>{q.difficulty}</span>
        </div>
        <p className="gq-q-text">{q.question_text}</p>

        <div className="gq-options">
          {q.options.map(opt => {
            const selected = answers[q.id] === opt.key;
            return (
              <button key={opt.key}
                className={`gq-option${selected ? ' gq-option--selected' : ''}`}
                onClick={() => handleSelect(q.id, opt.key)}>
                <span className={`gq-opt-key${selected ? ' selected' : ''}`}>{opt.key}</span>
                <span className="gq-opt-text">{opt.text}</span>
              </button>
            );
          })}
        </div>

        {/* Nav */}
        <div className="gq-nav">
          <button className="sh-btn-outline" style={{ padding: '8px 14px', fontSize: 11 }}
            disabled={current === 0} onClick={() => setCurrent(c => c - 1)}>
            ← Previous
          </button>
          <div className="gq-dots">
            {questions.map((_, i) => (
              <button key={i} onClick={() => setCurrent(i)}
                className={`gq-dot${i === current ? ' active' : ''}${answers[questions[i].id] ? ' answered' : ''}`} />
            ))}
          </div>
          {current < total - 1 ? (
            <button className="sh-btn-primary" style={{ padding: '8px 16px', fontSize: 11 }}
              onClick={() => setCurrent(c => c + 1)}>
              Next →
            </button>
          ) : (
            <button className="sh-btn-primary" style={{ background: '#22c55e', border: 'none', padding: '8px 16px', fontSize: 11 }}
              disabled={!allDone || phase === 'submitting'} onClick={handleSubmit}>
              {phase === 'submitting' ? 'Submitting…' : `Submit (${answered}/${total})`}
            </button>
          )}
        </div>
      </div>
    </AppShell>
  );
};

export default GroupQuiz;
