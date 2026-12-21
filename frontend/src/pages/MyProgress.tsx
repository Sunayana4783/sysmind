import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight, CheckCircle2, Clock3, Flame, Target,
  Network, Gauge, GitBranch, Database, Code2, Zap,
  Workflow, Shield, Radio, Activity, Globe, Calculator,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import api, { activityAPI } from '../services/api';

const TOPICS = [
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
  { slug: 'estimation-capacity',  label: 'Capacity Planning',   tone: 'pink'   as const },
  { slug: 'reliability-patterns', label: 'Reliability Patterns',tone: 'green'  as const },
  { slug: 'realtime-streaming',   label: 'Real-time Streaming', tone: 'blue'   as const },
  { slug: 'observability-slos',   label: 'Observability',       tone: 'orange' as const },
];

const MyProgress: React.FC = () => {
  const [progress,  setProgress]  = useState<Record<string, number>>({});
  const [totals,    setTotals]    = useState<Record<string, number>>({});
  const [streak,    setStreak]    = useState(0);
  const [longestStreak, setLongest] = useState(0);
  const [totalActs, setTotalActs] = useState(0);
  const [loading,   setLoading]   = useState(true);

  useEffect(() => {
    let cancelled = false;
    const fetchAll = async () => {
      const [progR, totR, strR] = await Promise.all([
        Promise.all(TOPICS.map(t =>
          api.get<{ completedModuleIds: string[] }>(`/learning/topics/${t.slug}/progress`)
            .then(r => ({ slug: t.slug, done: r.data.completedModuleIds.length }))
            .catch(() => ({ slug: t.slug, done: 0 }))
        )),
        Promise.all(TOPICS.map(t =>
          api.get<{ modules: any[] }>(`/learning/topics/${t.slug}/modules`)
            .then(r => ({ slug: t.slug, total: r.data.modules.length }))
            .catch(() => ({ slug: t.slug, total: 13 }))
        )),
        activityAPI.getStreak().catch(() => null),
      ]);
      if (cancelled) return;
      const prog: Record<string, number> = {};
      const tot:  Record<string, number> = {};
      progR.forEach(r => { prog[r.slug] = r.done; });
      totR.forEach(r => { tot[r.slug] = r.total; });
      setProgress(prog);
      setTotals(tot);
      if (strR) {
        setStreak(strR.data.currentStreak ?? 0);
        setLongest(strR.data.longestStreak ?? 0);
        setTotalActs(strR.data.total ?? 0);
      }
      setLoading(false);
    };
    fetchAll();
    return () => { cancelled = true; };
  }, []);

  const totalDone  = Object.values(progress).reduce((a, b) => a + b, 0);
  const grandTotal = Object.values(totals).reduce((a, b) => a + b, 0) || 140;
  const hldPct     = Math.min(100, Math.round((totalDone / grandTotal) * 100));
  const completedTopics = TOPICS.filter(t => {
    const done  = progress[t.slug] ?? 0;
    const total = totals[t.slug]   ?? 13;
    return total > 0 && done >= total;
  }).length;

  return (
    <AppShell activePage="My progress">
      <div className="sh-page-heading">
        <div>
          <span className="sh-eyebrow">YOUR LEARNING ANALYTICS</span>
          <h1>My progress</h1>
          <p>A snapshot of your consistency and learning journey.</p>
        </div>
      </div>

      {/* Metric cards */}
      <div className="sh-metric-grid">
        <div className="sh-metric">
          <div className="sh-metric-top">
            <div className="sh-icon-box green"><CheckCircle2 size={17}/></div>
            <span className="sh-metric-change"><ArrowUpRight size={12}/>Keep going</span>
          </div>
          <div className="sh-metric-value">{completedTopics}</div>
          <div className="sh-metric-label">Topics completed</div>
        </div>
        <div className="sh-metric">
          <div className="sh-metric-top">
            <div className="sh-icon-box violet"><Target size={17}/></div>
            <span className="sh-metric-change"><ArrowUpRight size={12}/>+{hldPct}%</span>
          </div>
          <div className="sh-metric-value">{loading ? '...' : `${hldPct}%`}</div>
          <div className="sh-metric-label">HLD progress</div>
        </div>
        <div className="sh-metric">
          <div className="sh-metric-top">
            <div className="sh-icon-box orange"><Flame size={17}/></div>
            <span className="sh-metric-change"><ArrowUpRight size={12}/>Great work</span>
          </div>
          <div className="sh-metric-value">{streak} {streak === 1 ? 'day' : 'days'}</div>
          <div className="sh-metric-label">Current streak</div>
        </div>
        <div className="sh-metric">
          <div className="sh-metric-top">
            <div className="sh-icon-box blue"><Clock3 size={17}/></div>
            <span className="sh-metric-change"><ArrowUpRight size={12}/>{totalActs} activities</span>
          </div>
          <div className="sh-metric-value">{longestStreak}</div>
          <div className="sh-metric-label">Best streak (days)</div>
        </div>
      </div>

      {/* Roadmap */}
      <div className="sh-card" style={{ padding: '18px' }}>
        <div className="sh-section-head" style={{ marginBottom: 16 }}>
          <div>
            <span className="sh-eyebrow">ROADMAP</span>
            <h2>Module completion</h2>
          </div>
          <span className="sh-pill violet">{TOPICS.length} topics</span>
        </div>
        {TOPICS.map(t => {
          const done  = progress[t.slug] ?? 0;
          const total = totals[t.slug]   ?? 13;
          const pct   = total > 0 ? Math.round((done / total) * 100) : 0;
          return (
            <div key={t.slug} style={{
              display: 'grid',
              gridTemplateColumns: '180px 1fr 50px',
              alignItems: 'center',
              gap: 14,
              marginTop: 16,
              fontSize: 10,
            }}>
              <span style={{ color: 'var(--sh-text)', fontWeight: 500 }}>{t.label}</span>
              <div className="sh-progress">
                <div className={`sh-progress-fill ${t.tone}`} style={{ width: `${pct}%` }} />
              </div>
              <b style={{ textAlign: 'right', fontSize: 9, color: 'var(--sh-muted)' }}>
                {loading ? '...' : `${done}/${total}`}
              </b>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
};

export default MyProgress;
