/**
 * CacheBasicsIso — CSS isometric diagram, designedtoscale.app style.
 * SVG rounded-cube nodes, responsive positions, GSAP packet animation.
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import gsap from 'gsap';
import './CacheBasicsIso.css';

// ── Steps ──────────────────────────────────────────────────────────────────────
interface Step {
  id: number; label: string; desc: string;
  active: string[]; cs: 'idle'|'hit'|'miss'; srvLabel: string;
  pkt: { from: string; to: string; color: string; tag: string } | null;
  nodeStep: Record<string, number>;
}
const STEPS: Step[] = [
  { id:0, label:'User Request',   desc:'User sends a data request to the application server',              active:['user','server'],              cs:'idle', srvLabel:'App Server',    pkt:{from:'user',  to:'server', color:'#7C5CFC', tag:'GET /data'}, nodeStep:{user:0,server:0,cache:1,db:3} },
  { id:1, label:'Check Cache',    desc:'App server checks Redis before hitting the database',              active:['server','cache'],             cs:'idle', srvLabel:'App Server',    pkt:{from:'server',to:'cache',  color:'#7C5CFC', tag:'LOOKUP'  }, nodeStep:{user:0,server:1,cache:2,db:3} },
  { id:2, label:'Cache Hit',      desc:'Data found in cache — returned in <1ms, no database needed',      active:['cache','server','user'],      cs:'hit',  srvLabel:'App Server',    pkt:{from:'cache', to:'server', color:'#22c55e', tag:'HIT <1ms'}, nodeStep:{user:0,server:2,cache:2,db:3} },
  { id:3, label:'Cache Miss',     desc:'Not in cache — must query the database',                           active:['server','db'],                cs:'miss', srvLabel:'App Server',    pkt:{from:'server',to:'db',     color:'#ef4444', tag:'QUERY'   }, nodeStep:{user:0,server:3,cache:1,db:4} },
  { id:4, label:'Store & Return', desc:'DB result stored in cache for next request, then returned to user',active:['db','server','cache','user'], cs:'idle', srvLabel:'Stores result', pkt:{from:'db',    to:'server', color:'#22c55e', tag:'DATA'    }, nodeStep:{user:4,server:4,cache:4,db:4} },
];

// ── Responsive node positions ──────────────────────────────────────────────────
const POS_DESKTOP: Record<string,{cx:number;cy:number}> = {
  user:{cx:13,cy:54}, server:{cx:42,cy:42}, cache:{cx:70,cy:19}, db:{cx:70,cy:70},
};
const POS_MOBILE: Record<string,{cx:number;cy:number}> = {
  user:{cx:12,cy:70}, server:{cx:50,cy:48}, cache:{cx:84,cy:18}, db:{cx:84,cy:80},
};

// ── SVG icons ──────────────────────────────────────────────────────────────────
const UserIcon = () => (
  <svg width="34" height="34" viewBox="0 0 44 44" fill="none">
    <circle cx="22" cy="14" r="7" fill="white" opacity="0.95"/>
    <path d="M6 40c0-8.84 7.16-16 16-16s16 7.16 16 16" stroke="white" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.9"/>
    <circle cx="10" cy="22" r="4" fill="white" opacity="0.4"/>
    <circle cx="34" cy="22" r="4" fill="white" opacity="0.4"/>
  </svg>
);
const ServerIcon = () => (
  <svg width="34" height="34" viewBox="0 0 44 44" fill="none">
    <rect x="4" y="6"  width="36" height="9" rx="3" fill="white" opacity="0.95"/>
    <rect x="4" y="18" width="36" height="9" rx="3" fill="white" opacity="0.75"/>
    <rect x="4" y="30" width="36" height="9" rx="3" fill="white" opacity="0.55"/>
    <circle cx="35" cy="10.5" r="2.5" fill="#22c55e"/>
    <circle cx="35" cy="22.5" r="2.5" fill="#fbbf24"/>
    <rect x="8" y="8.5" width="14" height="4" rx="1" fill="white" opacity="0.4"/>
  </svg>
);
const CacheIcon = ({ cs }: { cs:'idle'|'hit'|'miss' }) => (
  <svg width="34" height="34" viewBox="0 0 44 44" fill="none">
    <path d="M26 4L14 24h10l-4 16 16-20H26L30 4z" fill="white" opacity="0.95"/>
    {cs==='hit' && <circle cx="36" cy="8" r="5" fill="#22c55e"/>}
    {cs==='hit' && <path d="M34 8l1.5 1.5L38 6" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>}
    {cs==='miss' && <path d="M32 4l6 6M38 4l-6 6" stroke="#fca5a5" strokeWidth="2.5" strokeLinecap="round"/>}
  </svg>
);
const DbIcon = () => (
  <svg width="34" height="34" viewBox="0 0 44 44" fill="none">
    <ellipse cx="22" cy="10" rx="14" ry="5.5" fill="white" opacity="0.95"/>
    <rect x="8" y="10" width="28" height="20" fill="white" opacity="0.65"/>
    <ellipse cx="22" cy="30" rx="14" ry="5.5" fill="white" opacity="0.9"/>
    <ellipse cx="22" cy="18" rx="14" ry="4" fill="white" opacity="0.2"/>
    <line x1="8" y1="16" x2="36" y2="16" stroke="white" strokeWidth="1" opacity="0.4"/>
    <line x1="8" y1="22" x2="36" y2="22" stroke="white" strokeWidth="1" opacity="0.4"/>
  </svg>
);

// ── Node config ────────────────────────────────────────────────────────────────
const NODES = [
  { id:'user',   label:'Users',       sub:'Browser / App',
    bg:'#818CF8', active:'#4F46E5', s1:'#4338CA', s2:'#312E81', shadow:'rgba(79,70,229,0.5)',
    icon:()=><UserIcon/> },
  { id:'server', label:'App Server',  sub:'Business Logic',
    bg:'#38BDF8', active:'#0284C7', s1:'#0369A1', s2:'#075985', shadow:'rgba(2,132,199,0.5)',
    icon:()=><ServerIcon/> },
  { id:'cache',  label:'Cache',       sub:'in memory',
    bg:'#34D399', active:'#059669', s1:'#047857', s2:'#065F46', shadow:'rgba(5,150,105,0.5)',
    icon:(cs:any)=><CacheIcon cs={cs}/> },
  { id:'db',     label:'Database',    sub:'Source of Truth',
    bg:'#A78BFA', active:'#7C3AED', s1:'#6D28D9', s2:'#4C1D95', shadow:'rgba(124,58,237,0.5)',
    icon:()=><DbIcon/> },
];

// ── Rounded-cube SVG node ──────────────────────────────────────────────────────
// Proper isometric cube: flat hexagon sides with small corner radius
const CubeNode: React.FC<{
  size: number; top: string; left: string; right: string;
  shadow: string; active: boolean; children: React.ReactNode;
}> = ({ size:s, top, left, right, shadow, active, children }) => {
  const h = s * 0.866; // height = side * √3/2
  const r = s * 0.06;  // small corner rounding — just enough to look polished

  // 6 corner points of a regular hexagon (flat-top orientation)
  // cx=s/2, with vertices at top-left, top-right, right, bottom-right, bottom-left, left
  const pts = [
    [s*0.5,   0    ],   // top
    [s*0.933, h*0.25],  // top-right
    [s*0.933, h*0.75],  // bottom-right
    [s*0.5,   h    ],   // bottom
    [s*0.067, h*0.75],  // bottom-left
    [s*0.067, h*0.25],  // top-left
  ];

  // Build rounded hexagon path: line between points, small arc at each corner
  const roundedHex = pts.map((p, i) => {
    const prev = pts[(i + pts.length - 1) % pts.length];
    const next = pts[(i + 1) % pts.length];
    const dx1 = p[0] - prev[0], dy1 = p[1] - prev[1];
    const dx2 = next[0] - p[0], dy2 = next[1] - p[1];
    const len1 = Math.sqrt(dx1*dx1 + dy1*dy1);
    const len2 = Math.sqrt(dx2*dx2 + dy2*dy2);
    const t1 = Math.min(r, len1/2);
    const t2 = Math.min(r, len2/2);
    const inx = p[0] - (dx1/len1)*t1;
    const iny = p[1] - (dy1/len1)*t1;
    const outx = p[0] + (dx2/len2)*t2;
    const outy = p[1] + (dy2/len2)*t2;
    return `${i===0?'M':'L'}${inx.toFixed(2)},${iny.toFixed(2)} Q${p[0].toFixed(2)},${p[1].toFixed(2)} ${outx.toFixed(2)},${outy.toFixed(2)}`;
  }).join(' ') + ' Z';

  // Centre point for face dividers
  const cx = s * 0.5, cy = h * 0.5;

  // Top face: top → top-right → centre → top-left → top (rounded edges)
  const topFace = `M${s*0.5},0 L${s*0.933},${h*0.25} L${cx},${cy} L${s*0.067},${h*0.25} Z`;
  // Left face: top-left → centre → bottom → bottom-left
  const leftFace = `M${s*0.067},${h*0.25} L${cx},${cy} L${s*0.5},${h} L${s*0.067},${h*0.75} Z`;
  // Right face: top-right → bottom-right → bottom → centre
  const rightFace = `M${s*0.933},${h*0.25} L${s*0.933},${h*0.75} L${s*0.5},${h} L${cx},${cy} Z`;

  return (
    <div style={{ position:'relative', width:s, height:h, flexShrink:0 }}>
      <svg width={s} height={h} viewBox={`0 0 ${s} ${h}`}
        style={{
          position:'absolute', inset:0,
          filter: active
            ? `drop-shadow(0 8px 20px ${shadow})`
            : `drop-shadow(0 4px 10px rgba(0,0,0,0.22))`,
          overflow: 'visible',
        }}>
        {/* Three cube faces */}
        <path d={topFace}   fill={top}/>
        <path d={leftFace}  fill={left}/>
        <path d={rightFace} fill={right}/>
        {/* Face dividers */}
        <line x1={cx} y1={0}    x2={cx} y2={cy}    stroke="rgba(0,0,0,0.08)" strokeWidth="0.8"/>
        <line x1={cx} y1={cy}   x2={cx} y2={h}     stroke="rgba(0,0,0,0.12)" strokeWidth="1"/>
        <line x1={s*0.067} y1={h*0.25} x2={cx} y2={cy} stroke="rgba(0,0,0,0.08)" strokeWidth="0.8"/>
        <line x1={s*0.933} y1={h*0.25} x2={cx} y2={cy} stroke="rgba(0,0,0,0.08)" strokeWidth="0.8"/>
        {/* Top-face highlight */}
        <path d={topFace} fill="rgba(255,255,255,0.12)"/>
        {/* Outer rounded border */}
        <path d={roundedHex} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5"/>
        {/* Active glow ring */}
        {active && (
          <path d={roundedHex} fill="none" stroke={top} strokeWidth="3" opacity="0.4">
            <animate attributeName="opacity" values="0.4;0.8;0.4" dur="1.5s" repeatCount="indefinite"/>
            <animate attributeName="stroke-width" values="3;5;3" dur="1.5s" repeatCount="indefinite"/>
          </path>
        )}
      </svg>
      {/* Icon */}
      <div style={{
        position:'absolute', inset:0,
        display:'flex', alignItems:'center', justifyContent:'center',
        paddingBottom:'10%', pointerEvents:'none',
        filter:'drop-shadow(0 2px 4px rgba(0,0,0,0.3))',
      }}>
        {children}
      </div>
    </div>
  );
};

// ── SVG connection line ────────────────────────────────────────────────────────
const ConnLine: React.FC<{
  from:string; to:string; active:boolean; color:string;
  stageW:number; stageH:number; hexR:number;
  nodePos:Record<string,{cx:number;cy:number}>;
}> = ({ from, to, active, color, stageW, stageH, hexR, nodePos }) => {
  const f = nodePos[from], t = nodePos[to];
  const x1r = f.cx/100*stageW, y1r = f.cy/100*stageH;
  const x2r = t.cx/100*stageW, y2r = t.cy/100*stageH;
  const dx = x2r-x1r, dy = y2r-y1r;
  const len = Math.sqrt(dx*dx+dy*dy) || 1;
  const ux = dx/len, uy = dy/len;
  const sx = x1r+ux*hexR, sy = y1r+uy*hexR;
  const ex = x2r-ux*hexR, ey = y2r-uy*hexR;
  const id = `a-${from}-${to}`;
  const c = active ? color : '#C4B5FD';
  return (
    <svg style={{ position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',overflow:'visible' }}>
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 1.5L8 5L0 8.5z" fill={c}/>
        </marker>
      </defs>
      <path d={`M${sx},${sy} L${ex},${ey}`}
        stroke={c} strokeWidth={active?2.8:1.6}
        strokeDasharray={active?'10 6':'5 5'}
        fill="none" markerEnd={`url(#${id})`}
        style={{ transition:'stroke 0.3s' }}>
        {active && <animate attributeName="stroke-dashoffset" from="160" to="-20" dur="1.2s" repeatCount="indefinite"/>}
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
  const [isMobile,  setIsMobile]  = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>|null>(null);

  const step = STEPS[idx];
  const NODE_POS = isMobile ? POS_MOBILE : POS_DESKTOP;
  const HEX_SIZE = isMobile ? 68 : 96;
  const HEX_R    = HEX_SIZE * 0.5;

  useEffect(() => {
    if (!stageRef.current) return;
    const ro = new ResizeObserver(e => {
      const { width, height } = e[0].contentRect;
      setStageSize({ w:width, h:height });
      setIsMobile(width < 480);
    });
    ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, []);

  const goTo = useCallback((i:number) => {
    setIdx(Math.max(0,Math.min(STEPS.length-1,i)));
    setPaused(true); setDone(false);
  }, []);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (paused) { timerRef.current=setTimeout(()=>setPaused(false),7000); return; }
    if (!done) return;
    timerRef.current = setTimeout(()=>{ setIdx(i=>(i+1)%STEPS.length); setDone(false); },1800);
    return ()=>{ if(timerRef.current) clearTimeout(timerRef.current); };
  }, [paused, done]);

  // GSAP packet
  useEffect(() => {
    if (!step.pkt||!pktRef.current) return;
    const {w,h} = stageSize;
    const f=NODE_POS[step.pkt.from], t=NODE_POS[step.pkt.to];
    const el=pktRef.current;
    gsap.killTweensOf(el);
    gsap.set(el,{x:f.cx/100*w,y:f.cy/100*h,opacity:1,scale:1});
    gsap.timeline({onComplete:()=>gsap.to(el,{opacity:0,scale:.4,duration:.3,onComplete:()=>setDone(true)})})
      .to(el,{x:t.cx/100*w,y:t.cy/100*h,duration:step.pkt.tag==='HIT <1ms'?.7:1.1,ease:'power2.inOut'});
  }, [idx, stageSize, isMobile]);

  const CONNS=[
    {from:'user',  to:'server', active:step.active.includes('user')   &&step.active.includes('server'), color:'#7C5CFC'},
    {from:'server',to:'cache',  active:step.active.includes('server') &&step.active.includes('cache'),  color:step.cs==='hit'?'#22c55e':step.cs==='miss'?'#ef4444':'#7C5CFC'},
    {from:'server',to:'db',     active:step.active.includes('server') &&step.active.includes('db'),     color:'#ef4444'},
  ];

  return (
    <div className="iso-wrapper">
      <div className="iso-stage" ref={stageRef}>
        <div className="iso-grid"/>

        {CONNS.map((c,i)=>(
          <ConnLine key={i} from={c.from} to={c.to} active={c.active} color={c.color}
            stageW={stageSize.w} stageH={stageSize.h} hexR={HEX_R} nodePos={NODE_POS}/>
        ))}

        {NODES.map(n => {
          const active  = step.active.includes(n.id);
          const pos     = NODE_POS[n.id];
          const hit     = n.id==='cache' && step.cs==='hit';
          const miss    = n.id==='cache' && step.cs==='miss';
          const fTop    = hit?'#22c55e':miss?'#ef4444':active?n.active:n.bg;
          const fLeft   = hit?'#15803D':miss?'#B91C1C':active?n.s1:n.s1+'BB';
          const fRight  = hit?'#14532D':miss?'#7F1D1D':active?n.s2:n.s2+'99';
          const sub     = n.id==='cache'?(step.cs==='hit'?'HIT <1ms ✓':step.cs==='miss'?'MISS ✗':'in memory'):n.id==='server'?step.srvLabel:n.sub;
          const target  = step.nodeStep[n.id];
          return (
            <div key={n.id}
              className={`iso-node${active?' iso-node--active':''}`}
              style={{ left:`${pos.cx}%`, top:`${pos.cy}%`, cursor:'pointer' }}
              onClick={()=>goTo(target)}
              role="button" tabIndex={0} onKeyDown={e=>e.key==='Enter'&&goTo(target)}
            >
              <CubeNode size={HEX_SIZE} top={fTop} left={fLeft} right={fRight}
                shadow={n.shadow} active={active}>
                {n.icon(n.id==='cache'?step.cs:'idle')}
              </CubeNode>
              <div className="iso-node__label" style={{color:active?n.active:'#1E1B4B',fontSize:isMobile?'10px':'13px'}}>
                {n.id==='server'?step.srvLabel:n.label}
              </div>
              <div className="iso-node__sub" style={{fontSize:isMobile?'8px':'10px'}}>{sub}</div>
              {active && <div className="iso-node__badge" style={{background:n.active}}>active</div>}
            </div>
          );
        })}

        {step.pkt && (
          <div ref={pktRef} className="iso-packet" style={{background:step.pkt.color,boxShadow:`0 0 14px ${step.pkt.color}`}}>
            <span className="iso-packet__tag" style={{background:step.pkt.color}}>{step.pkt.tag}</span>
          </div>
        )}

        {step.cs!=='idle' && (
          <div className={`iso-chip iso-chip--${step.cs}`}>
            {step.cs==='hit'?'⚡ Cache HIT':'✗ Cache MISS'}
          </div>
        )}
        <div className="iso-hint">Tap any node to jump to that step</div>
      </div>

      <div className="iso-info">
        <span className="iso-pill">{idx+1} / {STEPS.length}</span>
        <div className="iso-info__text">
          <span className="iso-info__label">{step.label}</span>
          <span className="iso-info__desc">{step.desc}</span>
        </div>
      </div>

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
