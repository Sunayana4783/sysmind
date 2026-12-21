import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, BookOpen, CheckCircle2, MoreHorizontal,
  Network, Gauge, GitBranch, Database, Code2, Zap,
  Workflow, Shield, Radio, Activity, Globe, Calculator,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import api from '../services/api';
import './HLD.css';

// ── Topic definitions ──────────────────────────────────────────────────────
const TOPICS = [
  { slug: 'system-architecture',  label: 'System Architecture', desc: 'Foundations of designing scalable systems',       tone: 'violet' as const, Icon: Network    },
  { slug: 'scalability',          label: 'Scalability',         desc: 'Vertical and horizontal scaling patterns',        tone: 'blue'   as const, Icon: Gauge      },
  { slug: 'load-balancing',       label: 'Load Balancing',      desc: 'Distribute traffic across healthy servers',       tone: 'cyan'   as const, Icon: GitBranch  },
  { slug: 'database-design',      label: 'Database Design',     desc: 'Data modelling, indexing and replication',        tone: 'orange' as const, Icon: Database   },
  { slug: 'microservices',        label: 'Microservices',       desc: 'Service boundaries and communication patterns',   tone: 'pink'   as const, Icon: Code2      },
  { slug: 'caching',              label: 'Caching',             desc: 'Reduce latency with caching strategies',          tone: 'green'  as const, Icon: Zap        },
  { slug: 'api-gateway',          label: 'API Gateway',         desc: 'Routing, auth and rate limiting at the edge',     tone: 'blue'   as const, Icon: Workflow   },
  { slug: 'message-queues',       label: 'Message Queues',      desc: 'Asynchronous communication patterns',             tone: 'orange' as const, Icon: Radio      },
  { slug: 'cdn',                  label: 'CDN',                 desc: 'Deliver content closer to users globally',        tone: 'cyan'   as const, Icon: Globe      },
  { slug: 'distributed-systems',  label: 'Distributed Systems', desc: 'Consistency, availability and partitioning',      tone: 'violet' as const, Icon: Network    },
  { slug: 'estimation-capacity',  label: 'Capacity Planning',   desc: 'Estimation and traffic calculations',             tone: 'pink'   as const, Icon: Calculator },
  { slug: 'reliability-patterns', label: 'Reliability Patterns',desc: 'Retries, circuit breakers and failover',          tone: 'green'  as const, Icon: Shield     },
  { slug: 'realtime-streaming',   label: 'Real-time & Streaming',desc: 'Events, streams and live updates',               tone: 'blue'   as const, Icon: Activity   },
  { slug: 'observability-slos',   label: 'Observability & SLOs', desc: 'Metrics, logs, traces and service health',       tone: 'orange' as const, Icon: Activity   },
];

type Filter = 'All' | 'In progress' | 'Completed';

const HLD: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlQuery = searchParams.get('q') ?? '';

  const [filter, setFilter]   = useState<Filter>('All');
  const [query,  setQuery]    = useState(urlQuery);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [totals,   setTotals]   = useState<Record<string, number>>({});
  const [loading,  setLoading]  = useState(true);

  // Sync query param
  useEffect(() => { setQuery(urlQuery); }, [urlQuery]);

  useEffect(() => {
    let cancelled = false;
    const fetchAll = async () => {
      const [progResults, totalResults] = await Promise.all([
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
      ]);
      if (cancelled) return;
      const prog: Record<string, number> = {};
      const tot:  Record<string, number> = {};
      progResults.forEach(r => { prog[r.slug] = r.done; });
      totalResults.forEach(r => { tot[r.slug] = r.total; });
      setProgress(prog);
      setTotals(tot);
      setLoading(false);
    };
    fetchAll();
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    return TOPICS.filter(t => {
      const done  = progress[t.slug] ?? 0;
      const total = totals[t.slug]   ?? 13;
      const pct   = total > 0 ? Math.round((done / total) * 100) : 0;

      const matchQ = query === '' || t.label.toLowerCase().includes(query.toLowerCase());

      let matchF = true;
      if (filter === 'Completed')  matchF = pct === 100;
      if (filter === 'In progress') matchF = done > 0 && pct < 100;

      return matchQ && matchF;
    });
  }, [filter, query, progress, totals]);

  return (
    <AppShell activePage="Learning paths">
      {/* Page heading */}
      <div className="sh-page-heading">
        <div>
          <span className="sh-eyebrow">YOUR LEARNING JOURNEY</span>
          <h1>System design roadmap</h1>
          <p>Build strong foundations, one concept at a time.</p>
        </div>
        <span className="sh-pill violet">
          <BookOpen size={12} /> {TOPICS.length} learning modules
        </span>
      </div>

      {/* Filters */}
      <div className="hld2-filter-row">
        {(['All', 'In progress', 'Completed'] as Filter[]).map(f => (
          <button
            key={f}
            className={`hld2-filter-chip${filter === f ? ' selected' : ''}`}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
        <span className="hld2-filter-count">{filtered.length} modules</span>
      </div>

      {/* Card grid */}
      <div className="hld2-grid">
        {filtered.map((t, i) => {
          const done  = progress[t.slug] ?? 0;
          const total = totals[t.slug]   ?? 13;
          const pct   = total > 0 ? Math.round((done / total) * 100) : 0;
          const isComplete = pct === 100;
          const { Icon } = t;

          return (
            <article className="sh-card hld2-card" key={t.slug}>
              <div className="hld2-card-top">
                <div className={`hld2-module-sym ${t.tone}`}>
                  <Icon size={18} />
                </div>
                <button className="sh-icon-btn" style={{ width: 28, height: 28 }}>
                  <MoreHorizontal size={15} />
                </button>
              </div>

              <div className="hld2-module-num">
                MODULE {String(TOPICS.findIndex(x => x.slug === t.slug) + 1).padStart(2, '0')}
              </div>
              <h3 className="hld2-module-title">{t.label}</h3>
              <p className="hld2-module-desc">{t.desc}</p>

              <div className="hld2-progress-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, marginBottom: 6 }}>
                  <span style={{ color: 'var(--sh-muted)' }}>
                    {loading ? 'Loading...' : `${done} / ${total} modules`}
                  </span>
                  <b style={{ color: 'var(--sh-text)' }}>{loading ? '' : `${pct}%`}</b>
                </div>
                <div className="sh-progress">
                  <div className={`sh-progress-fill ${t.tone}`} style={{ width: `${pct}%` }} />
                </div>
              </div>

              <button
                className={isComplete ? 'hld2-btn-completed' : 'sh-btn-outline hld2-btn-explore'}
                onClick={() => navigate(`/learning/hld/${t.slug}`)}
              >
                {isComplete
                  ? <><CheckCircle2 size={14} /> Completed · Revisit</>
                  : <>Explore module <ArrowRight size={13} /></>}
              </button>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="hld2-empty">
          <BookOpen size={36} style={{ color: 'var(--sh-muted)', marginBottom: 12 }} />
          <p>No modules match your filter. Try changing the filter or search.</p>
        </div>
      )}
    </AppShell>
  );
};

export default HLD;
