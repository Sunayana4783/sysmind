import React, { useEffect, useState } from 'react';
import {
  BrainCircuit, CheckCircle2, Flame, LockKeyhole,
  Network, Sparkles, Target, Trophy,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import api, { activityAPI } from '../services/api';

interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  Icon: React.FC<{ size?: number }>;
  check: (ctx: { completedTopics: number; streak: number; longestStreak: number; quizAttempts: number }) => boolean;
}

const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-steps',
    name: 'First steps',
    desc: 'Complete your first learning topic',
    Icon: Trophy,
    check: ctx => ctx.completedTopics >= 1,
  },
  {
    id: 'on-a-roll',
    name: 'On a roll',
    desc: 'Maintain a 7-day learning streak',
    Icon: Flame,
    check: ctx => ctx.longestStreak >= 7,
  },
  {
    id: 'curious-mind',
    name: 'Curious mind',
    desc: 'Explore five learning topics',
    Icon: Sparkles,
    check: ctx => ctx.completedTopics >= 5,
  },
  {
    id: 'system-thinker',
    name: 'System thinker',
    desc: 'Complete a weekly quiz',
    Icon: BrainCircuit,
    check: ctx => ctx.quizAttempts >= 1,
  },
  {
    id: 'consistency-pro',
    name: 'Consistency pro',
    desc: 'Reach a 30-day streak',
    Icon: Target,
    check: ctx => ctx.longestStreak >= 30,
  },
  {
    id: 'architecture-explorer',
    name: 'Architecture explorer',
    desc: 'Complete 10 or more topics',
    Icon: Network,
    check: ctx => ctx.completedTopics >= 10,
  },
];

const HLD_SLUGS = [
  'system-architecture','scalability','load-balancing','database-design',
  'microservices','caching','api-gateway','message-queues','cdn',
  'distributed-systems','reliability-patterns','estimation-capacity',
  'realtime-streaming','observability-slos',
];

const Achievements: React.FC = () => {
  const [ctx, setCtx] = useState({
    completedTopics: 0, streak: 0, longestStreak: 0, quizAttempts: 0,
  });

  useEffect(() => {
    let cancelled = false;
    const fetchAll = async () => {
      const [progR, totR, strR] = await Promise.all([
        Promise.all(HLD_SLUGS.map(slug =>
          api.get<{ completedModuleIds: string[] }>(`/learning/topics/${slug}/progress`)
            .then(r => ({ slug, done: r.data.completedModuleIds.length }))
            .catch(() => ({ slug, done: 0 }))
        )),
        Promise.all(HLD_SLUGS.map(slug =>
          api.get<{ modules: any[] }>(`/learning/topics/${slug}/modules`)
            .then(r => ({ slug, total: r.data.modules.length }))
            .catch(() => ({ slug, total: 13 }))
        )),
        activityAPI.getStreak().catch(() => null),
      ]);
      if (cancelled) return;
      const prog: Record<string, number> = {};
      const tot:  Record<string, number> = {};
      progR.forEach(r => { prog[r.slug] = r.done; });
      totR.forEach(r => { tot[r.slug] = r.total; });
      const completedTopics = HLD_SLUGS.filter(slug => {
        const done  = prog[slug] ?? 0;
        const total = tot[slug]  ?? 13;
        return total > 0 && done >= total;
      }).length;
      setCtx({
        completedTopics,
        streak:       strR?.data.currentStreak  ?? 0,
        longestStreak: strR?.data.longestStreak ?? 0,
        quizAttempts: 0, // wire later if needed
      });
    };
    fetchAll();
    return () => { cancelled = true; };
  }, []);

  const earnedCount = ACHIEVEMENTS.filter(a => a.check(ctx)).length;

  return (
    <AppShell activePage="Achievements">
      <div className="sh-page-heading">
        <div>
          <span className="sh-eyebrow">MILESTONES &amp; REWARDS</span>
          <h1>Your achievements</h1>
          <p>Celebrate the progress you make along the way.</p>
        </div>
        <span className="sh-pill violet">{earnedCount} / {ACHIEVEMENTS.length} earned</span>
      </div>

      <div className="ach-grid">
        {ACHIEVEMENTS.map(a => {
          const earned = a.check(ctx);
          const { Icon } = a;
          return (
            <div key={a.id} className={`sh-card ach-card${earned ? ' ach-earned' : ' ach-locked'}`}>
              <div className={`ach-icon${earned ? '' : ' ach-icon--locked'}`}>
                <Icon size={22} />
              </div>
              <div className="ach-info">
                <h3>{a.name}</h3>
                <p>{a.desc}</p>
              </div>
              <span className={`ach-status${earned ? ' ach-status--earned' : ''}`}>
                {earned
                  ? <><CheckCircle2 size={13} /> Earned</>
                  : <><LockKeyhole size={12} /> Locked</>}
              </span>
            </div>
          );
        })}
      </div>

      <style>{`
        .ach-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:12px; }
        .ach-card { padding:16px; display:flex; align-items:center; gap:12px; }
        .ach-icon { width:42px;height:42px;border-radius:11px;background:#302c55;color:#c0b6ff;display:grid;place-items:center;flex-shrink:0; }
        .ach-icon--locked { background:var(--sh-panel2);color:#69758b; }
        .ach-info { flex:1; }
        .ach-info h3 { font-family:'Manrope',sans-serif;font-size:12px;font-weight:700;margin:0 0 4px;color:var(--sh-text); }
        .ach-info p { font-size:9px;color:var(--sh-muted);margin:0; }
        .ach-status { font-size:9px;color:var(--sh-muted);display:flex;align-items:center;gap:4px;white-space:nowrap; }
        .ach-status--earned { color:#79d9b2; }
        @media(max-width:600px){ .ach-grid{grid-template-columns:1fr;} }
      `}</style>
    </AppShell>
  );
};

export default Achievements;
