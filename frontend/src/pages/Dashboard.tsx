import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, BookOpen, BrainCircuit,
  Clock3, Database, Flame, GraduationCap, Network,
  Play, Target, Zap, GitBranch, Gauge,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import api, { activityAPI } from '../services/api';
import './Dashboard.css';

// ── HLD topic slugs ────────────────────────────────────────────────────────
const HLD_TOPICS = [
  { slug: 'system-architecture',  label: 'System Architecture', tone: 'violet' as const },
  { slug: 'scalability',          label: 'Scalability',         tone: 'blue'   as const },
  { slug: 'load-balancing',       label: 'Load Balancing',      tone: 'cyan'   as const },
  { slug: 'database-design',      label: 'Database Design',     tone: 'orange' as const },
  { slug: 'microservices',        label: 'Microservices',       tone: 'pink'   as const },
  { slug: 'caching',              label: 'Caching',             tone: 'green'  as const },
  { slug: 'api-gateway',          label: 'API Gateway',         tone: 'blue'   as const },
  { slug: 'message-queues',       label: 'Message Queues',      tone: 'orange' as const },
  { slug: 'cdn',                  label: 'CDN',                 tone: 'cyan'   as const },
  { slug: 'distributed-systems',  label: 'Distributed Systems', tone: 'violet' as const },
  { slug: 'reliability-patterns', label: 'Reliability Patterns',tone: 'green'  as const },
  { slug: 'estimation-capacity',  label: 'Estimation',          tone: 'pink'   as const },
  { slug: 'realtime-streaming',   label: 'Real-time Streaming', tone: 'blue'   as const },
  { slug: 'observability-slos',   label: 'Observability',       tone: 'orange' as const },
];

const TOPIC_ICONS = [Network, Gauge, GitBranch, Database, Zap, BrainCircuit, ArrowRight, Flame, ArrowRight, Network, ArrowRight, ArrowRight, ArrowRight, ArrowRight];

// ── Activity chart ─────────────────────────────────────────────────────────
const ActivityChart: React.FC<{ data: { day: string; minutes: number }[] }> = ({ data }) => {
  const max = Math.max(...data.map(d => d.minutes), 1);
  return (
    <div className="sh-activity-chart">
      {data.map((d, i) => (
        <div className="sh-bar-col" key={i}>
          <div className="sh-bar-track">
            <span style={{ height: `${Math.round((d.minutes / max) * 100)}%` }} />
          </div>
          <small>{d.day}</small>
        </div>
      ))}
    </div>
  );
};

// ── Dashboard ──────────────────────────────────────────────────────────────
const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Real data state
  const [hldCompleted, setHldCompleted] = useState(0);
  const [hldTotal, setHldTotal]         = useState(0);
  const [streak, setStreak]             = useState(0);
  const [longestStreak, setLongestStreak] = useState(0);
  const [totalMinutes, setTotalMinutes] = useState(0);
  const [loading, setLoading]           = useState(true);
  const [topicProgress, setTopicProgress] = useState<Record<string, number>>({});
  const [topicTotals, setTopicTotals]     = useState<Record<string, number>>({});
  // Weekly activity chart data (Mon-Sun)
  const [weekActivity, setWeekActivity] = useState([
    { day: 'M', minutes: 0 }, { day: 'T', minutes: 0 }, { day: 'W', minutes: 0 },
    { day: 'T', minutes: 0 }, { day: 'F', minutes: 0 }, { day: 'S', minutes: 0 },
    { day: 'S', minutes: 0 },
  ]);

  useEffect(() => {
    let cancelled = false;
    const fetchAll = async () => {
      try {
        const [progressResults, totalResults, streakRes] = await Promise.all([
          Promise.all(
            HLD_TOPICS.map(t =>
              api.get<{ completedModuleIds: string[] }>(`/learning/topics/${t.slug}/progress`)
                .then(r => ({ slug: t.slug, done: r.data.completedModuleIds.length }))
                .catch(() => ({ slug: t.slug, done: 0 }))
            )
          ),
          Promise.all(
            HLD_TOPICS.map(t =>
              api.get<{ modules: any[] }>(`/learning/topics/${t.slug}/modules`)
                .then(r => ({ slug: t.slug, total: r.data.modules.length }))
                .catch(() => ({ slug: t.slug, total: 13 }))
            )
          ),
          activityAPI.getStreak().catch(() => null),
        ]);

        if (cancelled) return;

        const progMap: Record<string, number> = {};
        const totMap: Record<string, number>  = {};
        let totalDone = 0, grandTotal = 0;
        progressResults.forEach(r => { progMap[r.slug] = r.done; totalDone += r.done; });
        totalResults.forEach(r => { totMap[r.slug] = r.total; grandTotal += r.total; });

        setTopicProgress(progMap);
        setTopicTotals(totMap);
        setHldCompleted(totalDone);
        setHldTotal(grandTotal);

        if (streakRes) {
          setStreak(streakRes.data.currentStreak ?? 0);
          setLongestStreak(streakRes.data.longestStreak ?? 0);
          // Estimate total hours from activities count (1 activity ≈ 5 min)
          setTotalMinutes((streakRes.data.total ?? 0) * 5);

          // Populate weekly chart from activityMap
          const map = streakRes.data.activityMap ?? {};
          const now = new Date();
          // Get Mon-Sun of current week
          const dayOfWeek = now.getDay(); // 0=Sun
          const monday = new Date(now);
          monday.setDate(now.getDate() - ((dayOfWeek + 6) % 7));
          const DAY_LABELS = ['M','T','W','T','F','S','S'];
          const week = DAY_LABELS.map((lbl, i) => {
            const d = new Date(monday);
            d.setDate(monday.getDate() + i);
            const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
            return { day: lbl, minutes: (map[key] ?? 0) * 5 };
          });
          setWeekActivity(week);
        }
      } catch (_) {}
      if (!cancelled) setLoading(false);
    };
    fetchAll();
    return () => { cancelled = true; };
  }, []);

  const effectiveTotal = hldTotal > 0 ? hldTotal : 140;
  const hldPct     = Math.min(100, Math.round((hldCompleted / effectiveTotal) * 100));
  const lldPct     = 0;
  const overallPct = Math.round((hldPct + lldPct) / 2);
  const totalHours = (totalMinutes / 60).toFixed(1);

  // Find the first in-progress topic (has some but not all modules done)
  const inProgressTopic = HLD_TOPICS.find(t => {
    const done  = topicProgress[t.slug] ?? 0;
    const total = topicTotals[t.slug]   ?? 13;
    return done > 0 && done < total;
  }) ?? HLD_TOPICS.find(t => (topicProgress[t.slug] ?? 0) === 0) ?? HLD_TOPICS[0];
  const ipDone  = topicProgress[inProgressTopic.slug] ?? 0;
  const ipTotal = topicTotals[inProgressTopic.slug]   ?? 13;
  const ipPct   = ipTotal > 0 ? Math.round((ipDone / ipTotal) * 100) : 0;

  // Greeting
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const dayStr = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase();

  return (
    <AppShell activePage="Overview">
      {/* ── Page heading ─────────────────────────────────────────────── */}
      <div className="sh-page-heading">
        <div>
          <span className="sh-eyebrow">{dayStr}</span>
          <h1>{greeting}, {user?.username ?? 'learner'} ✨</h1>
          <p>Ready to make your next system design concept click?</p>
        </div>
        <button className="sh-btn-primary" onClick={() => navigate('/learning/hld')}>
          <Play size={14} fill="currentColor" /> Continue learning
        </button>
      </div>

      {/* ── Metric cards ──────────────────────────────────────────────── */}
      <div className="sh-metric-grid">
        <div className="sh-metric">
          <div className="sh-metric-top">
            <div className="sh-icon-box violet"><BookOpen size={17} /></div>
            <span className="sh-metric-change"><ArrowUpRight size={12} />{hldCompleted} done</span>
          </div>
          <div className="sh-metric-value">{effectiveTotal}</div>
          <div className="sh-metric-label">Modules explored</div>
        </div>
        <div className="sh-metric">
          <div className="sh-metric-top">
            <div className="sh-icon-box blue"><Target size={17} /></div>
            <span className="sh-metric-change"><ArrowUpRight size={12} />+{hldPct}%</span>
          </div>
          <div className="sh-metric-value">{loading ? '...' : `${hldPct}%`}</div>
          <div className="sh-metric-label">HLD progress</div>
        </div>
        <div className="sh-metric">
          <div className="sh-metric-top">
            <div className="sh-icon-box orange"><Flame size={17} /></div>
            <span className="sh-metric-change"><ArrowUpRight size={12} />Best {longestStreak}</span>
          </div>
          <div className="sh-metric-value">{streak} {streak === 1 ? 'day' : 'days'}</div>
          <div className="sh-metric-label">Current streak</div>
        </div>
        <div className="sh-metric">
          <div className="sh-metric-top">
            <div className="sh-icon-box cyan"><Clock3 size={17} /></div>
            <span className="sh-metric-change"><ArrowUpRight size={12} />Total</span>
          </div>
          <div className="sh-metric-value">{totalHours}h</div>
          <div className="sh-metric-label">Learning time</div>
        </div>
      </div>

      {/* ── Main grid row ─────────────────────────────────────────────── */}
      <div className="db2-grid">

        {/* Continue learning card */}
        <section className="sh-card db2-continue">
          <div className="sh-section-head" style={{ padding: '18px 18px 0' }}>
            <div>
              <span className="sh-eyebrow">PICK UP WHERE YOU LEFT OFF</span>
              <h2>Continue learning</h2>
            </div>
            <button className="sh-text-btn" onClick={() => navigate('/learning/hld')}>
              All modules <ArrowRight size={13} />
            </button>
          </div>

          <div className="db2-continue-body">
            {/* Animated art */}
            <div className="db2-module-art">
              <div className="db2-art-orbit db2-orbit-one" />
              <div className="db2-art-orbit db2-orbit-two" />
              <div className="db2-art-core"><Network size={36} /></div>
              <span className="db2-art-chip db2-chip-a">API</span>
              <span className="db2-art-chip db2-chip-b">DB</span>
              <span className="db2-art-chip db2-chip-c">LB</span>
            </div>

            <div className="db2-continue-info">
              <span className="sh-pill violet">
                {ipDone === 0 ? 'NOT STARTED' : ipPct === 100 ? 'COMPLETED' : 'IN PROGRESS'}
              </span>
              <h3>{inProgressTopic.label}</h3>
              <p>Keep building your system design foundation — one module at a time.</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '12px 0' }}>
                <div className="sh-progress" style={{ flex: 1 }}>
                  <div className="sh-progress-fill" style={{ width: `${ipPct}%` }} />
                </div>
                <b style={{ fontSize: 10 }}>{ipPct}%</b>
              </div>
              <button className="sh-btn-primary" style={{ fontSize: 10, padding: '8px 12px' }}
                onClick={() => navigate(`/learning/hld/${inProgressTopic.slug}`)}>
                {ipDone === 0 ? 'Start module' : 'Resume module'} <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </section>

        {/* Weekly activity chart */}
        <section className="sh-card db2-activity">
          <div className="sh-section-head" style={{ padding: '18px 18px 0' }}>
            <div>
              <span className="sh-eyebrow">YOUR CONSISTENCY</span>
              <h2>Weekly activity</h2>
            </div>
            <span className="sh-pill green">+Active</span>
          </div>
          <div style={{ padding: '16px 18px 0' }}>
            <ActivityChart data={weekActivity} />
          </div>
          <div className="db2-chart-foot">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--sh-muted)', fontSize: 9 }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#8b7cff', display: 'inline-block' }} />
              Learning minutes
            </span>
            <b style={{ fontSize: 10 }}>{totalHours} hrs <span style={{ color: 'var(--sh-muted)' }}>total</span></b>
          </div>
        </section>
      </div>

      {/* ── Lower grid ───────────────────────────────────────────────── */}
      <div className="db2-lower">

        {/* Module roadmap */}
        <section className="sh-card db2-modules">
          <div className="sh-section-head" style={{ padding: '18px 18px 8px' }}>
            <div>
              <span className="sh-eyebrow">YOUR ROADMAP</span>
              <h2>HLD modules</h2>
            </div>
            <button className="sh-text-btn" onClick={() => navigate('/learning/hld')}>
              View all <ArrowRight size={13} />
            </button>
          </div>
          <div style={{ padding: '0 4px' }}>
            {HLD_TOPICS.slice(0, 5).map((t, i) => {
              const done  = topicProgress[t.slug] ?? 0;
              const total = topicTotals[t.slug]   ?? 13;
              const pct   = total > 0 ? Math.round((done / total) * 100) : 0;
              const Icon  = TOPIC_ICONS[i];
              return (
                <div className="db2-module-row" key={t.slug}
                  onClick={() => navigate(`/learning/hld/${t.slug}`)}
                  style={{ cursor: 'pointer' }}>
                  <div className={`db2-module-sym ${t.tone}`}><Icon size={15} /></div>
                  <div className="db2-module-row-info">
                    <b style={{ fontSize: 10 }}>{t.label}</b>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                      <div className="sh-progress" style={{ height: 4 }}>
                        <div className={`sh-progress-fill ${t.tone}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </div>
                  <span style={{ fontSize: 10, color: 'var(--sh-muted)', width: 32, textAlign: 'right' }}>{pct}%</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Up next / Weekly quiz card */}
        <section className="sh-card db2-next">
          <div style={{ padding: '18px' }}>
            <span className="sh-eyebrow">WEEKLY ASSESSMENT</span>
            <div className="db2-next-icon"><BrainCircuit size={22} /></div>
            <h2 style={{ fontFamily: 'Manrope', fontWeight: 700, fontSize: 15, margin: '10px 0 7px', color: 'var(--sh-text)' }}>
              Weekly Quiz
            </h2>
            <p style={{ fontSize: 10, color: 'var(--sh-muted)', lineHeight: 1.6, marginBottom: 16 }}>
              {(() => {
                const day = new Date().getDay();
                if (day === 6 || day === 0) return 'Quiz is open — test your knowledge from this week\'s completed topics.';
                const diff = 6 - day;
                const sat = new Date(); sat.setDate(sat.getDate() + diff);
                return `Opens Saturday ${sat.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} — study Mon–Fri to unlock.`;
              })()}
            </p>
            <div className="db2-next-meta">
              <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 9, color: 'var(--sh-muted)' }}>
                <Clock3 size={13} /> Sat–Sun only
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 9, color: 'var(--sh-muted)' }}>
                <GraduationCap size={13} /> AI generated
              </span>
            </div>
            <button className="sh-btn-outline" style={{ width: '100%', marginTop: 'auto' }}
              onClick={() => navigate('/weekly-quiz')}>
              {(() => { const d = new Date().getDay(); return (d === 6 || d === 0) ? 'Take Quiz' : 'View Quiz'; })()}
              <ArrowRight size={13} />
            </button>
          </div>
        </section>
      </div>
    </AppShell>
  );
};

export default Dashboard;
