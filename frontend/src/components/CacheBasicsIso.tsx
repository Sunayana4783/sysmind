/**
 * CacheBasicsIso — CSS isometric diagram, designedtoscale.app style.
 * Absolute SVG connections between node centers.
 * Click any node to jump to its relevant step.
 * GSAP packet animation along paths.
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import gsap from 'gsap';
import './CacheBasicsIso.css';

// ── Steps ──────────────────────────────────────────────────────────────────────
interface Step {
  id: number; label: string; desc: string;
  active: string[]; cs: 'idle'|'hit'|'miss'; srvLabel: string;
  pkt: { from: string; to: string; color: string; tag: string } | null;
  nodeStep: Record<string, number>;      // which step clicking a node jumps to
}
const STEPS: Step[] = [
  { id:0, label:'User Request',   desc:'User sends a data request to the application server',              active:['user','server'],              cs:'idle', srvLabel:'App Server',    pkt:{from:'user',  to:'server', color:'#7C5CFC', tag:'GET /data'}, nodeStep:{user:0,server:0,cache:1,db:3}  },
  { id:1, label:'Check Cache',    desc:'App server checks Redis before hitting the database',              active:['server','cache'],             cs:'idle', srvLabel:'App Server',    pkt:{from:'server',to:'cache',  color:'#7C5CFC', tag:'LOOKUP'  }, nodeStep:{user:0,server:1,cache:2,db:3}  },
  { id:2, label:'Cache Hit',      desc:'Data found in cache — returned in <1ms, no database needed',      active:['cache','server','user'],      cs:'hit',  srvLabel:'App Server',    pkt:{from:'cache', to:'server', color:'#22c55e', tag:'HIT <1ms'}, nodeStep:{user:0,server:2,cache:2,db:3}  },
  { id:3, label:'Cache Miss',     desc:'Not in cache — must query the database',                           active:['server','db'],                cs:'miss', srvLabel:'App Server',    pkt:{from:'server',to:'db',     color:'#ef4444', tag:'QUERY'   }, nodeStep:{user:0,server:3,cache:1,db:4}  },
  { id:4, label:'Store & Return', desc:'DB result stored in cache for next request, then returned to user',active:['db','server','cache','user'], cs:'idle', srvLabel:'Stores result', pkt:{from:'db',    to:'server', color:'#22c55e', tag:'DATA'    }, nodeStep:{user:4,server:4,cache:4,db:4}  },
];

// ── Node layout (percentage of stage 100%×100%) ────────────────────────────────
// These are CENTER positions of each node
const NODE_POS: Record<string,{cx:number;cy:number}> = {
  user:   { cx: 14, cy: 54 },
  server: { cx: 42, cy: 42 },
  cache:  { cx: 70, cy: 20 },
  db:     { cx: 70, cy: 70 },
};

// ── SVG Icons ──────────────────────────────────────────────────────────────────
const UserIcon = () => (
  <svg width="38" height="38" viewBox="0 0 44 44" fill="none">
    <circle cx="22" cy="14" r="7" fill="white" opacity="0.95"/>
    <path d="M6 40c0-8.84 7.16-16 16-16s16 7.16 16 16" stroke="white" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.9"/>
    <circle cx="10" cy="22" r="4" fill="white" opacity="0.4"/>
    <circle cx="34" cy="22" r="4" fill="white" opacity="0.4"/>
  </svg>
);
const ServerIcon = () => (
  <svg width="38" height="38" viewBox="0 0 44 44" fill="none">
    <rect x="4" y="6"  width="36" height="9" rx="3" fill="white" opacity="0.95"/>
    <rect x="4" y="18" width="36" height="9" rx="3" fill="white" opacity="0.75"/>
    <rect x="4" y="30" width="36" height="9" rx="3" fill="white" opacity="0.55"/>
    <circle cx="35" cy="10.5" r="2.5" fill="#22c55e"/>
    <circle cx="35" cy="22.5" r="2.5" fill="#fbbf24"/>
    <rect x="8" y="8.5" width="14" height="4" rx="1" fill="white" opacity="0.4"/>
  </svg>
);
const CacheIcon = ({ cs }: { cs:'idle'|'hit'|'miss' }) => (
  <svg width="38" height="38" viewBox="0 0 44 44" fill="none">
    <path d="M26 4L14 24h10l-4 16 16-20H26L30 4z" fill="white" opacity="0.95"/>
    {cs==='hit' && <circle cx="36" cy="8" r="5" fill="#22c55e"/>}
    {cs==='hit' && <path d="M34 8l1.5 1.5L38 6" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>}
    {cs==='miss' && <path d="M32 4l6 6M38 4l-6 6" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round"/>}
  </svg>
);
const DbIcon = () => (
  <svg width="38" height="38" viewBox="0 0 44 44" fill="none">
    <ellipse cx="22" cy="10" rx="14" ry="5.5" fill="white" opacity="0.95"/>
    <rect x="8" y="10" width="28" height="20" fill="white" opacity="0.7"/>
    <ellipse cx="22" cy="30" rx="14" ry="5.5" fill="white" opacity="0.9"/>
    <ellipse cx="22" cy="18" rx="14" ry="4" fill="white" opacity="0.25"/>
    <line x1="8" y1="16" x2="36" y2="16" stroke="white" strokeWidth="1" opacity="0.4"/>
    <line x1="8" y1="22" x2="36" y2="22" stroke="white" strokeWidth="1" opacity="0.4"/>
  </svg>
);

// ── Node config ────────────────────────────────────────────────────────────────
interface NodeCfg {
  id: string; label: string; sub: string;
  bg: string; activeBg: string; shadow: string;
  shade1: string; shade2: string;   // left face, right face shades
  icon: (cs:'idle'|'hit'|'miss') => React.ReactNode;
}
const NODE_CFG: NodeCfg[] = [
  { id:'user',   label:'Users',    sub:'Browser / App',
    bg:'#818CF8', activeBg:'#4F46E5', shadow:'rgba(79,70,229,0.4)',
    shade1:'#4338CA', shade2:'#312E81',
    icon:()=><UserIcon/> },
  { id:'server', label:'App Server', sub:'Business Logic',
    bg:'#38BDF8', activeBg:'#0284C7', shadow:'rgba(2,132,199,0.4)',
    shade1:'#0369A1', shade2:'#075985',
    icon:()=><ServerIcon/> },
  { id:'cache',  label:'Cache',    sub:'in memory',
    bg:'#34D399', activeBg:'#059669', shadow:'rgba(5,150,105,0.4)',
    shade1:'#047857', shade2:'#065F46',
    icon:(cs)=><CacheIcon cs={cs}/> },
  { id:'db',     label:'Database', sub:'Source of Truth',
    bg:'#A78BFA', activeBg:'#7C3AED', shadow:'rgba(124,58,237,0.4)',
    shade1:'#6D28D9', shade2:'#4C1D95',
    icon:()=><DbIcon/> },
];

// ── Connection definitions ─────────────────────────────────────────────────────
interface ConnDef { id:string; from:string; to:string }
const CONNS: ConnDef[] = [
  { id:'user-server',  from:'user',   to:'server' },
  { id:'server-cache', from:'server', to:'cache'  },
  { id:'server-db',    from:'server', to:'db'     },
];

// ── SVG connection line ────────────────────────────────────────────────────────
interface ConnProps { def:ConnDef; active:boolean; color:string; stageW:number; stageH:number; }
const ConnLine: React.FC<ConnProps> = ({ def, active, color, stageW, stageH }) => {
  const f = NODE_POS[def.from], t = NODE_POS[def.to];
  const HEX_R = 46; // px — radius of hex to offset line start/end
  const x1 = f.cx/100*stageW, y1 = f.cy/100*stageH;
  const x2 = t.cx/100*stageW, y2 = t.cy/100*stageH;
  const dx = x2-x1, dy = y2-y1;
  const len = Math.sqrt(dx*dx+dy*dy);
  const ux = dx/len, uy = dy/len;
  const sx = x1+ux*HEX_R, sy = y1+uy*HEX_R;
  const ex = x2-ux*HEX_R, ey = y2-uy*HEX_R;
  const mid = `M${sx},${sy} L${ex},${ey}`;
  const id = `arr-${def.id}`;
  const c = active ? color : '#C4B5FD';
  const dash = active ? '10 6' : '5 5';

  return (
    <svg style={{ position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',overflow:'visible' }}>
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX="8" refY="5"
          markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 1.5 L8 5 L0 8.5z" fill={c}/>
        </marker>
      </defs>
      <path d={mid} stroke={c} strokeWidth={active?2.8:1.6}
        strokeDasharray={dash} fill="none"
        markerEnd={`url(#${id})`}
        style={{ transition:'stroke 0.3s, stroke-width 0.3s' }}>
        {active && (
          <animate attributeName="stroke-dashoffset"
            from="160" to="-20" dur="1.2s" repeatCount="indefinite"/>
        )}
      </path>
    </svg>
  );
};

// ── Main component ─────────────────────────────────────────────────────────────
const CacheBasicsIso: React.FC = () => {
  const [idx,    setIdx]    = useState(0);
  const [paused, setPaused] = useState(false);
  const [done,   setDone]   = useState(false);
  const pktRef   = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ w:800, h:400 });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const step = STEPS[idx];

  // Measure stage
  useEffect(() => {
    if (!stageRef.current) return;
    const ro = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      setStageSize({ w:width, h:height });
    });
    ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, []);

  const goTo = useCallback((i:number) => {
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
    return () => { if(timerRef.current) clearTimeout(timerRef.current); };
  }, [paused, done]);

  // GSAP packet animation
  useEffect(() => {
    if (!step.pkt || !pktRef.current || !stageRef.current) return;
    const { w, h } = stageSize;
    const f = NODE_POS[step.pkt.from], t = NODE_POS[step.pkt.to];
    const x1 = f.cx/100*w, y1 = f.cy/100*h;
    const x2 = t.cx/100*w, y2 = t.cy/100*h;
    const el = pktRef.current;
    gsap.killTweensOf(el);
    gsap.set(el, { x:x1, y:y1, opacity:1, scale:1.2 });
    const tl = gsap.timeline({ onComplete:()=>{
      gsap.to(el,{ opacity:0, scale:0.4, duration:0.3, onComplete:()=>setDone(true) });
    }});
    tl.to(el, { x:x2, y:y2, duration:step.pkt.tag==='HIT <1ms'?0.7:1.1, ease:'power2.inOut' });
  }, [idx, stageSize]);

  // Which active connections to show
  const activeConns: Record<string,string> = {};
  if (step.active.includes('user')   && step.active.includes('server')) activeConns['user-server']  = step.pkt?.color || '#7C5CFC';
  if (step.active.includes('server') && step.active.includes('cache'))  activeConns['server-cache'] = step.pkt?.color || '#7C5CFC';
  if (step.active.includes('server') && step.active.includes('db'))     activeConns['server-db']    = step.pkt?.color || '#ef4444';

  return (
    <div className="iso-wrapper">

      {/* Stage */}
      <div className="iso-stage" ref={stageRef}>
        <div className="iso-grid"/>

        {/* SVG connections — rendered under nodes */}
        {CONNS.map(c => (
          <ConnLine key={c.id} def={c}
            active={!!activeConns[c.id]}
            color={activeConns[c.id] || '#C4B5FD'}
            stageW={stageSize.w} stageH={stageSize.h}
          />
        ))}

        {/* Nodes */}
        {NODE_CFG.map(n => {
          const active = step.active.includes(n.id);
          const pos    = NODE_POS[n.id];
          const bg     = active ? n.activeBg : n.bg;
          // compute cube face shades based on active state
          const shade1 = active ? n.shade1 : n.shade1 + 'BB';
          const shade2 = active ? n.shade2 : n.shade2 + '99';
          // override cache shades for hit/miss
          const cacheHit  = n.id==='cache' && step.cs==='hit';
          const cacheMiss = n.id==='cache' && step.cs==='miss';
          const faceBg    = cacheHit ? '#22c55e' : cacheMiss ? '#ef4444' : bg;
          const face1     = cacheHit ? '#15803D' : cacheMiss ? '#B91C1C' : shade1;
          const face2     = cacheHit ? '#14532D' : cacheMiss ? '#7F1D1D' : shade2;
          // sub label
          let sub = n.id==='server' ? step.srvLabel
            : n.id==='cache'
              ? (step.cs==='hit'?'HIT <1ms ✓':step.cs==='miss'?'MISS ✗':'in memory')
              : n.sub;
          // which step clicking this node jumps to
          const targetStep = step.nodeStep[n.id];

          return (
            <div
              key={n.id}
              className={`iso-node iso-node--${n.id}${active?' iso-node--active':''}`}
              style={{
                left: `${pos.cx}%`,
                top:  `${pos.cy}%`,
                '--bg': bg,
                '--shadow': active ? n.shadow : 'transparent',
                cursor: 'pointer',
              } as React.CSSProperties}
              onClick={() => goTo(targetStep)}
              role="button"
              tabIndex={0}
              onKeyDown={e => e.key==='Enter' && goTo(targetStep)}
              title={`Jump to: ${STEPS[targetStep]?.label}`}
            >
              <div className="iso-node__hex" style={{ boxShadow:active?`0 0 0 4px ${n.shadow},0 8px 32px ${n.shadow}`:'none' }}>
                <div className="iso-node__cube-top"   style={{ background: faceBg }}/>
                <div className="iso-node__cube-left"  style={{ background: face1 }}/>
                <div className="iso-node__cube-right" style={{ background: face2 }}/>
                <div className="iso-node__icon-wrap">
                  {n.icon(n.id==='cache'?step.cs:'idle')}
                </div>
                {active && <div className="iso-node__ring" style={{ background: faceBg }}/>}
              </div>
              <div className="iso-node__label" style={{ color:active?n.activeBg:'#1E1B4B' }}>{n.id==='server'?step.srvLabel:n.label}</div>
              <div className="iso-node__sub">{sub}</div>
              {active && <div className="iso-node__badge">active</div>}
            </div>
          );
        })}

        {/* Animated packet */}
        {step.pkt && (
          <div ref={pktRef} className="iso-packet" style={{
            '--pkt-color': step.pkt.color,
            background: step.pkt.color,
            boxShadow: `0 0 14px ${step.pkt.color}, 0 0 4px ${step.pkt.color}`,
          } as React.CSSProperties}>
            <span className="iso-packet__tag" style={{ background:step.pkt.color }}>{step.pkt.tag}</span>
          </div>
        )}

        {/* Cache state chip */}
        {step.cs!=='idle' && (
          <div className={`iso-chip iso-chip--${step.cs}`}>
            {step.cs==='hit' ? '⚡ Cache HIT' : '✗ Cache MISS'}
          </div>
        )}

        {/* Click hint */}
        <div className="iso-hint">Tap any node to jump to that step</div>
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
            <button key={i} className={`iso-dot${i===idx?' iso-dot--active':''}`} onClick={()=>goTo(i)} aria-label={`Step ${i+1}`}/>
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
