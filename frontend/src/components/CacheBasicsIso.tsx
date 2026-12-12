/**
 * CacheBasicsIso — CSS isometric diagram, inspired by designedtoscale.app
 * Pure CSS 3D transforms + SVG icons + GSAP animations.
 * No WebGL, no Three.js, works on all devices.
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import gsap from 'gsap';
import './CacheBasicsIso.css';

// ── Steps ──────────────────────────────────────────────────────────────────────
interface Step {
  id: number; label: string; desc: string;
  active: string[]; cs: 'idle' | 'hit' | 'miss'; srvLabel: string;
  packet: { path: string; color: string; tag: string; dur: number } | null;
}
const STEPS: Step[] = [
  { id:0, label:'User Request',   desc:'User sends a data request to the application server',              active:['user','server'],              cs:'idle', srvLabel:'App Server',    packet:{ path:'user-server',  color:'#7C5CFC', tag:'GET /data', dur:1.1 } },
  { id:1, label:'Check Cache',    desc:'App server checks Redis before hitting the database',              active:['server','cache'],             cs:'idle', srvLabel:'App Server',    packet:{ path:'server-cache', color:'#7C5CFC', tag:'LOOKUP',   dur:1.0 } },
  { id:2, label:'Cache Hit',      desc:'Data found in cache — returned in <1ms, no database needed',      active:['cache','server','user'],      cs:'hit',  srvLabel:'App Server',    packet:{ path:'cache-server', color:'#22c55e', tag:'HIT <1ms', dur:1.0 } },
  { id:3, label:'Cache Miss',     desc:'Not in cache — must query the database',                           active:['server','db'],                cs:'miss', srvLabel:'App Server',    packet:{ path:'server-db',    color:'#ef4444', tag:'QUERY',    dur:1.1 } },
  { id:4, label:'Store & Return', desc:'DB result stored in cache for next request, then returned to user',active:['db','server','cache','user'], cs:'idle', srvLabel:'Stores result', packet:{ path:'db-server',    color:'#22c55e', tag:'DATA',     dur:1.0 } },
];

// ── SVG Icons ──────────────────────────────────────────────────────────────────
const UserIcon = () => (
  <svg viewBox="0 0 48 48" fill="none" width="36" height="36">
    <circle cx="24" cy="16" r="8" fill="#6366F1" opacity="0.9"/>
    <ellipse cx="24" cy="16" rx="8" ry="8" fill="#818CF8" opacity="0.3"/>
    <path d="M8 40c0-8.837 7.163-16 16-16s16 7.163 16 16" stroke="#6366F1" strokeWidth="3" strokeLinecap="round" fill="none"/>
    {/* multiple users hint */}
    <circle cx="10" cy="20" r="5" fill="#A5B4FC" opacity="0.6"/>
    <circle cx="38" cy="20" r="5" fill="#A5B4FC" opacity="0.6"/>
  </svg>
);

const ServerIcon = () => (
  <svg viewBox="0 0 48 48" fill="none" width="36" height="36">
    <rect x="6" y="8"  width="36" height="10" rx="3" fill="#6366F1" opacity="0.9"/>
    <rect x="6" y="21" width="36" height="10" rx="3" fill="#818CF8" opacity="0.75"/>
    <rect x="6" y="34" width="36" height="10" rx="3" fill="#A5B4FC" opacity="0.6"/>
    <circle cx="38" cy="13" r="2.5" fill="#22c55e"/>
    <circle cx="38" cy="26" r="2.5" fill="#fbbf24"/>
    <circle cx="38" cy="39" r="2.5" fill="#A5B4FC"/>
    <rect x="10" y="11" width="16" height="4" rx="1" fill="white" opacity="0.3"/>
  </svg>
);

const CacheIcon = ({ state }: { state: 'idle'|'hit'|'miss' }) => {
  const col = state==='hit' ? '#22c55e' : state==='miss' ? '#ef4444' : '#10b981';
  const col2 = state==='hit' ? '#86efac' : state==='miss' ? '#fca5a5' : '#6ee7b7';
  return (
    <svg viewBox="0 0 48 48" fill="none" width="36" height="36">
      {/* lightning bolt */}
      <path d="M28 6L16 26h10l-4 16 16-22H28L32 6z" fill={col} opacity="0.9"/>
      <path d="M28 6L16 26h10l-4 16 16-22H28L32 6z" fill={col2} opacity="0.3" transform="translate(1,1)"/>
      {state==='hit'  && <circle cx="38" cy="10" r="5" fill="#22c55e" opacity="0.9"/>}
      {state==='miss' && <path d="M34 6l8 8M42 6l-8 8" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round"/>}
    </svg>
  );
};

const DatabaseIcon = () => (
  <svg viewBox="0 0 48 48" fill="none" width="36" height="36">
    <ellipse cx="24" cy="12" rx="16" ry="6" fill="#8B5CF6" opacity="0.9"/>
    <rect x="8" y="12" width="32" height="20" fill="#7C3AED" opacity="0.75"/>
    <ellipse cx="24" cy="32" rx="16" ry="6" fill="#6D28D9" opacity="0.9"/>
    <ellipse cx="24" cy="20" rx="16" ry="4" fill="#A78BFA" opacity="0.4"/>
    <line x1="8" y1="18" x2="40" y2="18" stroke="#C4B5FD" strokeWidth="1" opacity="0.5"/>
    <line x1="8" y1="24" x2="40" y2="24" stroke="#C4B5FD" strokeWidth="1" opacity="0.5"/>
  </svg>
);

// ── Hexagon shape component ────────────────────────────────────────────────────
interface HexNodeProps {
  id: string; label: string; sub: string;
  color: string; borderColor: string; glowColor: string;
  active: boolean; icon: React.ReactNode;
  style?: React.CSSProperties;
}
const HexNode: React.FC<HexNodeProps> = ({
  id, label, sub, color, borderColor, glowColor, active, icon, style
}) => (
  <div
    className={`iso-node iso-node--${id}${active ? ' iso-node--active' : ''}`}
    style={{
      '--node-color':       color,
      '--node-border':      borderColor,
      '--node-glow':        glowColor,
    } as React.CSSProperties}
    id={`iso-node-${id}`}
  >
    <div className="iso-node__hex">
      <div className="iso-node__icon">{icon}</div>
    </div>
    <div className="iso-node__label">{label}</div>
    <div className="iso-node__sub">{sub}</div>
  </div>
);

// ── Animated connection line ───────────────────────────────────────────────────
interface ConnProps {
  id: string; active: boolean; color: string;
}
const Conn: React.FC<ConnProps> = ({ id, active, color }) => (
  <svg className={`iso-conn iso-conn--${id}${active?' iso-conn--active':''}`}
    style={{ '--conn-color': color } as React.CSSProperties}
    aria-hidden="true">
    <defs>
      <marker id={`arrow-${id}`} viewBox="0 0 10 10" refX="9" refY="5"
        markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z" fill={active?color:'#C4B5FD'}/>
      </marker>
    </defs>
    <line className="iso-conn__line"
      x1="0%" y1="50%" x2="100%" y2="50%"
      stroke={active?color:'#C4B5FD'}
      strokeWidth={active?2.5:1.5}
      strokeDasharray={active?"8 5":"4 4"}
      markerEnd={`url(#arrow-${id})`}
    />
    {active && <line className="iso-conn__pulse"
      x1="0%" y1="50%" x2="100%" y2="50%"
      stroke={color} strokeWidth="3" strokeDasharray="6 100" opacity="0.7"
    >
      <animate attributeName="stroke-dashoffset" from="200" to="-20" dur="1s" repeatCount="indefinite"/>
    </line>}
  </svg>
);

// ── Main component ─────────────────────────────────────────────────────────────
const CacheBasicsIso: React.FC = () => {
  const [idx,    setIdx]    = useState(0);
  const [paused, setPaused] = useState(false);
  const [done,   setDone]   = useState(false);
  const [pktPos, setPktPos] = useState({ left: '0%', top: '50%', opacity: 0 });
  const pktRef  = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const step = STEPS[idx];

  const goTo = useCallback((i: number) => {
    setIdx(Math.max(0, Math.min(STEPS.length-1, i)));
    setPaused(true); setDone(false);
  }, []);

  // Auto-advance
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (paused) {
      timerRef.current = setTimeout(() => setPaused(false), 7000);
      return;
    }
    if (!done) return;
    timerRef.current = setTimeout(() => { setIdx(i=>(i+1)%STEPS.length); setDone(false); }, 1800);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [paused, done]);

  // Animate packet along path when step changes
  useEffect(() => {
    if (!step.packet || !pktRef.current) return;
    const paths: Record<string, { start:{l:string;t:string}; end:{l:string;t:string} }> = {
      'user-server':  { start:{l:'14%',t:'62%'}, end:{l:'38%',t:'52%'} },
      'server-cache': { start:{l:'42%',t:'48%'}, end:{l:'66%',t:'28%'} },
      'cache-server': { start:{l:'66%',t:'28%'}, end:{l:'42%',t:'48%'} },
      'server-db':    { start:{l:'42%',t:'52%'}, end:{l:'66%',t:'72%'} },
      'db-server':    { start:{l:'66%',t:'72%'}, end:{l:'42%',t:'52%'} },
    };
    const p = paths[step.packet.path];
    if (!p) return;

    const el = pktRef.current;
    gsap.killTweensOf(el);
    gsap.set(el, { left:p.start.l, top:p.start.t, opacity:1, scale:1 });
    gsap.to(el, {
      left: p.end.l, top: p.end.t,
      duration: step.packet.dur,
      ease: 'power2.inOut',
      onComplete: () => {
        gsap.to(el, { opacity:0, scale:0.5, duration:0.3, onComplete: () => setDone(true) });
      }
    });
  }, [idx]);

  const nodes: HexNodeProps[] = [
    {
      id:'user', label:'Users', sub:'Browser / App',
      color:'#EEF2FF', borderColor:'#6366F1', glowColor:'rgba(99,102,241,0.3)',
      active: step.active.includes('user'),
      icon: <UserIcon/>,
    },
    {
      id:'server', label:step.srvLabel, sub:'Business Logic',
      color:'#EFF6FF', borderColor:'#3B82F6', glowColor:'rgba(59,130,246,0.3)',
      active: step.active.includes('server'),
      icon: <ServerIcon/>,
    },
    {
      id:'cache', label:'Cache',
      sub: step.cs==='hit' ? 'in memory · HIT ✓' : step.cs==='miss' ? 'MISS ✗' : 'in memory',
      color: step.cs==='hit' ? '#F0FDF4' : step.cs==='miss' ? '#FEF2F2' : '#ECFDF5',
      borderColor: step.cs==='hit' ? '#22c55e' : step.cs==='miss' ? '#ef4444' : '#10b981',
      glowColor: step.cs==='hit' ? 'rgba(34,197,94,0.35)' : step.cs==='miss' ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)',
      active: step.active.includes('cache'),
      icon: <CacheIcon state={step.cs}/>,
    },
    {
      id:'db', label:'Database', sub:'Source of Truth',
      color:'#F5F3FF', borderColor:'#7C3AED', glowColor:'rgba(124,58,237,0.3)',
      active: step.active.includes('db'),
      icon: <DatabaseIcon/>,
    },
  ];

  const conns = [
    { id:'user-server',  active: step.active.includes('user')   && step.active.includes('server'), color: '#7C5CFC' },
    { id:'server-cache', active: step.active.includes('server') && step.active.includes('cache'),  color: step.cs==='hit'?'#22c55e':step.cs==='miss'?'#ef4444':'#7C5CFC' },
    { id:'server-db',    active: step.active.includes('server') && step.active.includes('db'),     color: '#ef4444' },
  ];

  return (
    <div className="iso-wrapper">
      {/* Stage */}
      <div className="iso-stage">
        {/* Grid background */}
        <div className="iso-grid" />

        {/* Connections */}
        {conns.map(c => <Conn key={c.id} id={c.id} active={c.active} color={c.color}/>)}

        {/* Nodes */}
        {nodes.map(n => <HexNode key={n.id} {...n}/>)}

        {/* Animated packet dot */}
        {step.packet && (
          <div
            ref={pktRef}
            className="iso-packet"
            style={{ background: step.packet.color }}
          >
            <span className="iso-packet__tag">{step.packet.tag}</span>
          </div>
        )}

        {/* Cache state chip */}
        {step.cs !== 'idle' && (
          <div className={`iso-cache-chip iso-cache-chip--${step.cs}`}>
            {step.cs==='hit' ? '⚡ Cache HIT' : '✗ Cache MISS'}
          </div>
        )}
      </div>

      {/* Info panel */}
      <div className="iso-info">
        <span className="iso-pill">{idx+1} / {STEPS.length}</span>
        <div className="iso-info__text">
          <span className="iso-info__label">{step.label}</span>
          <span className="iso-info__desc">{step.desc}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="iso-controls">
        <button className="iso-btn" onClick={()=>goTo(idx-1)} disabled={idx===0}>&#8592; Prev</button>
        <div className="iso-dots">
          {STEPS.map((_,i)=>(
            <button key={i} className={`iso-dot${i===idx?' iso-dot--active':''}`} onClick={()=>goTo(i)}/>
          ))}
        </div>
        <button className="iso-btn iso-btn--play" onClick={()=>setPaused(p=>!p)}>
          {paused?'▶ Play':'⏸ Pause'}
        </button>
        <button className="iso-btn" onClick={()=>goTo(idx+1)} disabled={idx===STEPS.length-1}>Next &#8594;</button>
      </div>
    </div>
  );
};

export default CacheBasicsIso;
