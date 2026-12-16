import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import LearningNav from '../components/LearningNav';
import api, { activityAPI } from '../services/api';
import '../styles/learning-theme.css';
import './Dashboard.css';

// ── Keep AI backend warm via main.tsx ping on app load ───────────────────────

// ── Radar chart (SVG, purple) ─────────────────────────────────────────────────
const RadarChart = ({ hld = 0, lld = 0, overall = 0 }: { hld?: number; lld?: number; overall?: number }) => {
  const size = 160;
  const center = size / 2;
  const radius = 55;

  const axes = [
    { label: 'LLD',     angle: -90,  value: lld     },
    { label: 'HLD',     angle: 30,   value: hld     },
    { label: 'Overall', angle: 150,  value: overall },
  ];

  const toXY = (angle: number, r: number) => ({
    x: center + r * Math.cos((angle * Math.PI) / 180),
    y: center + r * Math.sin((angle * Math.PI) / 180),
  });

  const rings = [0.25, 0.5, 0.75, 1].map((scale) => {
    const points = axes.map((a) => toXY(a.angle, radius * scale));
    return points.map((p) => `${p.x},${p.y}`).join(' ');
  });

  // Data polygon — scale each axis by its % value
  const dataPoints = axes.map((a) => toXY(a.angle, radius * (a.value / 100)));
  const dataPolygon = dataPoints.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label="Mastery radar chart">
      {rings.map((pts, i) => (
        <polygon key={i} points={pts} fill="none" stroke="rgba(124,92,252,0.18)" strokeWidth="1" />
      ))}
      {axes.map((a) => {
        const end = toXY(a.angle, radius);
        return (
          <line key={a.label} x1={center} y1={center} x2={end.x} y2={end.y}
            stroke="rgba(124,92,252,0.28)" strokeWidth="1" />
        );
      })}
      {/* Data polygon */}
      <polygon
        points={dataPolygon}
        fill="rgba(124,92,252,0.22)"
        stroke="#7C5CFC"
        strokeWidth="2"
      />
      {/* Data points */}
      {dataPoints.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="3.5" fill="#7C5CFC" />
      ))}
      {axes.map((a) => {
        const pos = toXY(a.angle, radius + 14);
        return (
          <text key={a.label} x={pos.x} y={pos.y} textAnchor="middle"
            dominantBaseline="middle" fill="#716B7A" fontSize="9">
            {a.label}
          </text>
        );
      })}
    </svg>
  );
};

// ── Progress bar ──────────────────────────────────────────────────────────────
const ProgressBar = ({ value = 0 }: { value?: number }) => (
  <div className="db-progress-bar" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
    <div className="db-progress-bar__fill" style={{ width: `${value}%` }} />
  </div>
);

// ── Stat card ─────────────────────────────────────────────────────────────────
const StatCard = ({ label, value, icon }: { label: string; value: string; icon: string }) => (
  <div className="db-stat-card">
    <div className="db-stat-card__label">
      <span className="db-stat-card__icon">{icon}</span>
      {label}
    </div>
    <div className="db-stat-card__value">{value}</div>
  </div>
);

// ── Concept row ───────────────────────────────────────────────────────────────
const ConceptRow = ({ title }: { title: string }) => (
  <div className="db-concept-row">
    <div className="db-concept-row__header">
      <span className="db-concept-row__title">{title}</span>
      <span className="db-badge">In Progress</span>
    </div>
    <div className="db-concept-row__sub">Not Started</div>
    <ProgressBar value={0} />
  </div>
);

// ── Dashboard ─────────────────────────────────────────────────────────────────
const HLD_SLUGS = [
  'caching','system-architecture','scalability','load-balancing',
  'database-design','microservices','api-gateway','message-queues',
  'cdn','distributed-systems','reliability-patterns',
  'estimation-capacity','realtime-streaming','observability-slos',
];

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [hldCompleted, setHldCompleted] = useState(0);
  const [hldTotal, setHldTotal]         = useState(0);
  const [loadingProgress, setLoadingProgress] = useState(true);
  const [streak, setStreak]               = useState(0);
  const [longestStreak, setLongestStreak] = useState(0);
  const [totalActivities, setTotalActivities] = useState(0);

  useEffect(() => {
    // Warm up AI backend in background while user is on dashboard (via main.tsx ping)
    let cancelled = false;
    const fetchProgress = async () => {
      try {
        // Fetch HLD progress + streak in parallel
        const [results, streakRes] = await Promise.all([
          Promise.all(
            HLD_SLUGS.map(slug =>
              api.get<{ completedModuleIds: string[] }>(`/learning/topics/${slug}/progress`)
                .then(r => r.data.completedModuleIds.length)
                .catch(() => 0)
            )
          ),
          activityAPI.getStreak().catch(() => null),
        ]);
        // Also fetch actual total module count per topic
        const totalResults = await Promise.all(
          HLD_SLUGS.map(slug =>
            api.get<{ modules: any[] }>(`/learning/topics/${slug}/modules`)
              .then(r => r.data.modules.length)   // count ALL module types
              .catch(() => 13)                     // safe fallback
          )
        );
        if (!cancelled) {
          setHldCompleted(results.reduce((a, b) => a + b, 0));
          setHldTotal(totalResults.reduce((a, b) => a + b, 0));
          if (streakRes) {
            setStreak(streakRes.data.currentStreak);
            setLongestStreak(streakRes.data.longestStreak);
            setTotalActivities(streakRes.data.total);
          }
        }
      } catch (_) {}
      if (!cancelled) setLoadingProgress(false);
    };
    fetchProgress();
    return () => { cancelled = true; };
  }, []);

  // HLD % — use actual total fetched from DB, not hardcoded 140
  const effectiveTotal = hldTotal > 0 ? hldTotal : 140;
  const hldPct     = Math.min(100, Math.round((hldCompleted / effectiveTotal) * 100));
  const lldPct     = 0;
  const overallPct = Math.round((hldPct + lldPct) / 2);

  const concepts = [
    'System Design Fundamentals & NFRs',
    '2-Tier, 3-Tier, N-Tier Architecture',
    'Monolithic Architecture',
    'Microservices Architecture',
  ];

  return (
    <div className="learn-root">
      <LearningNav />

      <main className="dashboard">
        {/* ── Header ──────────────────────────────────────────────────── */}
        <header className="db-header">
          <div className="db-welcome">
            <h1 className="db-title">Welcome back, {user?.username}</h1>
            <p className="db-meta">
              <span className="db-concepts-link">{hldCompleted}/{effectiveTotal} HLD modules completed</span>
              &nbsp;·&nbsp; Phase: <strong>Foundation</strong>
            </p>
          </div>
          <div className="db-actions">
            <button className="db-btn-continue" onClick={() => navigate('/learning')}>
              Continue Learning
            </button>
          </div>
        </header>

        {/* ── Stats row ────────────────────────────────────────────────── */}
        <section className="db-stats" aria-label="Progress stats">
          <StatCard label="LLD Progress" value={`${lldPct}%`}     icon="▣" />
          <StatCard label="HLD Progress" value={loadingProgress ? '...' : `${hldPct}%`} icon="◈" />
          <StatCard label="Overall"      value={loadingProgress ? '...' : `${overallPct}%`} icon="⊕" />
        </section>

        {/* ── Streak banner ─────────────────────────────────────────────── */}
        <section className="db-streak-banner" aria-label="Learning streak">
          <div className="db-streak-main">
            <div className="db-streak-flame">
              <svg width="32" height="38" viewBox="0 0 32 38" fill="none">
                <path d="M16 2C16 2 22 10 22 17C22 20.3 20.1 22.5 18 24C18.5 21.5 17 19 15 18C15 21 12 23 12 26C12 28.5 13.5 30.5 16 31C10.5 31 6 27.3 6 22C6 15 12 8 16 2Z" fill="#F97316"/>
                <path d="M16 14C16 14 19 19 19 22C19 24.2 17.7 25.5 16 26C16.3 24.5 15 23 14 22C14 24 12.5 25 12.5 26.5C12.5 28 13.5 29 15 29.5C12 29 10 27 10 24.5C10 20 13 16 16 14Z" fill="#FBBF24"/>
                <circle cx="16" cy="29" r="4" fill="#FEF3C7" opacity="0.6"/>
              </svg>
            </div>
            <div className="db-streak-info">
              <span className="db-streak-number">{streak}</span>
              <span className="db-streak-label">
                {streak === 1 ? 'day streak' : 'day streak'}
                {streak >= 7 && <span className="db-streak-badge">On fire!</span>}
                {streak >= 30 && <span className="db-streak-badge db-streak-badge--gold">Legend!</span>}
              </span>
            </div>
          </div>
          <div className="db-streak-stats">
            <div className="db-streak-stat">
              <span className="db-streak-stat__val">{longestStreak}</span>
              <span className="db-streak-stat__lbl">Best streak</span>
            </div>
            <div className="db-streak-divider" />
            <div className="db-streak-stat">
              <span className="db-streak-stat__val">{totalActivities}</span>
              <span className="db-streak-stat__lbl">Total activities</span>
            </div>
            <div className="db-streak-divider" />
            <div className="db-streak-stat">
              <span className="db-streak-stat__val">{hldCompleted}</span>
              <span className="db-streak-stat__lbl">Modules done</span>
            </div>
          </div>
        </section>

        {/* ── Weekly Assessment card ───────────────────────────────────── */}
        <section className="db-weekly-banner" aria-label="Weekly Assessment">
          <div className="db-weekly-left">
            <div className="db-weekly-icon">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <rect x="2" y="6" width="24" height="20" rx="4" fill="#EEE9FF" stroke="#7C5CFC" strokeWidth="1.8"/>
                <path d="M8 2v4M20 2v4" stroke="#7C5CFC" strokeWidth="1.8" strokeLinecap="round"/>
                <path d="M9 15l3 3 7-7" stroke="#7C5CFC" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <div>
              <p className="db-weekly-title">Weekly Quiz</p>
              <p className="db-weekly-sub">
                {(() => {
                  const day = new Date().getDay();
                  if (day === 6 || day === 0) return "Quiz is open — take it now!";
                  const diff = 6 - day;
                  const sat = new Date(); sat.setDate(sat.getDate() + diff);
                  return `Opens Saturday ${sat.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
                })()}
              </p>
            </div>
          </div>
          <button className="db-weekly-btn" onClick={() => navigate('/weekly-quiz')}>
            {(() => { const d = new Date().getDay(); return (d === 6 || d === 0) ? 'Take Quiz' : 'View'; })()}
          </button>
        </section>

        {/* ── Middle row ───────────────────────────────────────────────── */}
        <section className="db-middle">
          <div className="db-card db-card--radar">
            <h3 className="db-card__title">Mastery Overview</h3>
            <div className="db-card__radar">
              <RadarChart hld={hldPct} lld={lldPct} overall={overallPct} />
            </div>
          </div>

          <div className="db-card">
            <h3 className="db-card__title">Weak Areas</h3>
            <p className="db-card__empty">No weak areas detected yet.</p>
          </div>

          <div className="db-card">
            <h3 className="db-card__title">Due for Review</h3>
            <p className="db-card__empty">Nothing due today.</p>
          </div>
        </section>

        {/* ── Concept progress ─────────────────────────────────────────── */}
        <section className="db-concepts-section" aria-label="Concept progress">
          <div className="db-card db-card--full">
            <div className="db-concepts-header">
              <h3 className="db-card__title">Concept Progress (0/48 mastered)</h3>
              <span className="db-phase-label">IN PROGRESS</span>
            </div>
            <div className="db-concepts-grid">
              {concepts.map((c) => <ConceptRow key={c} title={c} />)}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default Dashboard;
