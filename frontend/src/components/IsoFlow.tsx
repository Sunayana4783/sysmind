/**
 * IsoFlow — Universal isometric diagram engine.
 * Accepts any FlowDef and renders it as an interactive hexagonal-cube diagram.
 * Modelled after CacheBasicsIso but driven entirely by data, not hardcoded.
 *
 * Features:
 *  - Auto-layouts nodes in a smart grid based on count (2–8 nodes)
 *  - Hexagonal SVG cube nodes with 3-face shading (top/left/right)
 *  - Per-node-type colours and icons
 *  - SVG connection lines computed from real pixel positions via ResizeObserver
 *  - GSAP packet animation along each active edge
 *  - Click any node → jump to its first appearance step
 *  - Auto-play, pause/resume, prev/next controls
 *  - Fully responsive: mobile positions + smaller hex size
 */

import React, {
  useState, useEffect, useRef, useCallback, useMemo,
} from 'react';
import gsap from 'gsap';
import { type FlowDef } from './HLDFlow';
import './IsoFlow.css';

// ─── Colour palette per node type ────────────────────────────────────────────
interface NodePalette {
  bg: string; active: string; left: string; right: string; shadow: string;
}

const TYPE_PALETTE: Record<string, NodePalette> = {
  user:    { bg:'#818CF8', active:'#4F46E5', left:'#4338CA', right:'#312E81', shadow:'rgba(79,70,229,0.5)' },
  server:  { bg:'#38BDF8', active:'#0284C7', left:'#0369A1', right:'#075985', shadow:'rgba(2,132,199,0.5)' },
  db:      { bg:'#A78BFA', active:'#7C3AED', left:'#6D28D9', right:'#4C1D95', shadow:'rgba(124,58,237,0.5)' },
  cache:   { bg:'#34D399', active:'#059669', left:'#047857', right:'#065F46', shadow:'rgba(5,150,105,0.5)' },
  queue:   { bg:'#FBBF24', active:'#D97706', left:'#B45309', right:'#92400E', shadow:'rgba(217,119,6,0.5)' },
  gateway: { bg:'#F472B6', active:'#DB2777', left:'#BE185D', right:'#9D174D', shadow:'rgba(219,39,119,0.5)' },
  cloud:   { bg:'#67E8F9', active:'#0891B2', left:'#0E7490', right:'#155E75', shadow:'rgba(8,145,178,0.5)' },
  lb:      { bg:'#86EFAC', active:'#16A34A', left:'#15803D', right:'#14532D', shadow:'rgba(22,163,74,0.5)' },
  monitor: { bg:'#FCA5A5', active:'#DC2626', left:'#B91C1C', right:'#7F1D1D', shadow:'rgba(220,38,38,0.5)' },
  box:     { bg:'#C4B5FD', active:'#7C3AED', left:'#6D28D9', right:'#4C1D95', shadow:'rgba(124,58,237,0.4)' },
};

function inferType(id: string, label: string): string {
  const s = (id + ' ' + label).toLowerCase();
  if (/user|client|browser|mobile/.test(s))               return 'user';
  if (/redis|cache|memcache/.test(s))                     return 'cache';
  if (/db|database|sql|nosql|postgres|mongo|dynamo|cassandra/.test(s)) return 'db';
  if (/queue|mq|kafka|rabbit|sqs|msg|stream/.test(s))     return 'queue';
  if (/gateway|gw|api.?gw|entry/.test(s))                 return 'gateway';
  if (/cloud|cdn|edge/.test(s))                           return 'cloud';
  if (/lb|load.?bal|nlb|alb/.test(s))                     return 'lb';
  if (/monitor|metric|observe|trace|log|obs/.test(s))     return 'monitor';
  if (/server|svc|service|app|worker|node/.test(s))       return 'server';
  return 'box';
}

function getPalette(id: string, label: string): NodePalette {
  const t = inferType(id, label);
  return TYPE_PALETTE[t] ?? TYPE_PALETTE.box;
}

// ─── SVG icons per type ───────────────────────────────────────────────────────
const Icons: Record<string, React.FC<{active:boolean}>> = {
  user: ({ active }) => (
    <svg width="30" height="30" viewBox="0 0 44 44" fill="none">
      <circle cx="22" cy="14" r="7" fill="white" opacity={active ? 0.98 : 0.8}/>
      <path d="M6 40c0-8.84 7.16-16 16-16s16 7.16 16 16"
        stroke="white" strokeWidth="3" strokeLinecap="round" fill="none" opacity={active ? 0.95 : 0.7}/>
    </svg>
  ),
  server: ({ active }) => (
    <svg width="30" height="30" viewBox="0 0 44 44" fill="none">
      <rect x="4" y="6"  width="36" height="9"  rx="3" fill="white" opacity={active ? 0.95 : 0.7}/>
      <rect x="4" y="18" width="36" height="9"  rx="3" fill="white" opacity={active ? 0.75 : 0.55}/>
      <rect x="4" y="30" width="36" height="9"  rx="3" fill="white" opacity={active ? 0.55 : 0.4}/>
      <circle cx="35" cy="10.5" r="2.5" fill="#22c55e"/>
    </svg>
  ),
  db: ({ active }) => (
    <svg width="30" height="30" viewBox="0 0 44 44" fill="none">
      <ellipse cx="22" cy="10" rx="14" ry="5.5" fill="white" opacity={active ? 0.95 : 0.75}/>
      <rect x="8" y="10" width="28" height="20" fill="white" opacity={active ? 0.65 : 0.45}/>
      <ellipse cx="22" cy="30" rx="14" ry="5.5" fill="white" opacity={active ? 0.9 : 0.7}/>
      <line x1="8" y1="16" x2="36" y2="16" stroke="white" strokeWidth="1" opacity="0.4"/>
      <line x1="8" y1="22" x2="36" y2="22" stroke="white" strokeWidth="1" opacity="0.4"/>
    </svg>
  ),
  cache: ({ active }) => (
    <svg width="30" height="30" viewBox="0 0 44 44" fill="none">
      <path d="M26 4L14 24h10l-4 16 16-20H26L30 4z"
        fill="white" opacity={active ? 0.95 : 0.75}/>
    </svg>
  ),
  queue: ({ active }) => (
    <svg width="30" height="30" viewBox="0 0 44 44" fill="none">
      <rect x="4" y="8"  width="36" height="7" rx="2" fill="white" opacity={active ? 0.95 : 0.75}/>
      <rect x="4" y="19" width="36" height="7" rx="2" fill="white" opacity={active ? 0.75 : 0.55}/>
      <rect x="4" y="30" width="36" height="7" rx="2" fill="white" opacity={active ? 0.55 : 0.4}/>
      <path d="M38 3l5 5-5 5" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.9"/>
    </svg>
  ),
  gateway: ({ active }) => (
    <svg width="30" height="30" viewBox="0 0 44 44" fill="none">
      <path d="M22 4L6 12v8c0 9.4 6.9 18.1 16 20 9.1-1.9 16-10.6 16-20v-8L22 4z"
        fill="white" opacity={active ? 0.9 : 0.65}/>
      <path d="M15 22l5 5 9-10" stroke="#F472B6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  ),
  cloud: ({ active }) => (
    <svg width="30" height="30" viewBox="0 0 44 44" fill="none">
      <path d="M34 32H12a9 9 0 010-18 9 9 0 0118-2A7 7 0 1134 32z"
        fill="white" opacity={active ? 0.9 : 0.65}/>
    </svg>
  ),
  lb: ({ active }) => (
    <svg width="30" height="30" viewBox="0 0 44 44" fill="none">
      <circle cx="22" cy="22" r="3" fill="white" opacity="0.9"/>
      <path d="M22 19V8" stroke="white" strokeWidth="2.5" strokeLinecap="round"/>
      <path d="M8 8h28" stroke="white" strokeWidth="2.5" strokeLinecap="round"/>
      <circle cx="8"  cy="8"  r="4" fill="white" opacity={active ? 0.95 : 0.7}/>
      <circle cx="36" cy="8"  r="4" fill="white" opacity={active ? 0.95 : 0.7}/>
      <path d="M8 12v8" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.7"/>
      <path d="M36 12v8" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.7"/>
    </svg>
  ),
  monitor: ({ active }) => (
    <svg width="30" height="30" viewBox="0 0 44 44" fill="none">
      <rect x="4" y="6" width="36" height="26" rx="4" fill="white" opacity={active ? 0.9 : 0.65}/>
      <path d="M12 22l5-6 5 8 4-5 4 3" stroke="#FCA5A5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="17" y="34" width="10" height="4" rx="1" fill="white" opacity="0.7"/>
    </svg>
  ),
  box: ({ active }) => (
    <svg width="30" height="30" viewBox="0 0 44 44" fill="none">
      <rect x="6" y="6" width="32" height="32" rx="5" fill="white" opacity={active ? 0.9 : 0.65}/>
      <path d="M6 18h32" stroke="#C4B5FD" strokeWidth="1.5" opacity="0.6"/>
    </svg>
  ),
};

function NodeIcon({ id, label, active }: { id: string; label: string; active: boolean }) {
  const type = inferType(id, label);
  const Icon = Icons[type] ?? Icons.box;
  return <Icon active={active} />;
}

// ─── Auto-layout: map N nodes to percentage positions ─────────────────────────
// For each count we have a preset desktop + mobile layout.
// Nodes are ordered: left-to-right, top-to-bottom like a flow diagram.

const LAYOUTS_DESKTOP: Array<Array<{cx:number; cy:number}>> = [
  /* 1 */ [
    {cx:50, cy:50},
  ],
  /* 2 */ [
    {cx:22, cy:50}, {cx:78, cy:50},
  ],
  /* 3 */ [
    {cx:15, cy:50}, {cx:50, cy:50}, {cx:85, cy:50},
  ],
  /* 4 */ [
    {cx:15, cy:35}, {cx:50, cy:20}, {cx:85, cy:35}, {cx:50, cy:72},
  ],
  /* 5 */ [
    {cx:12, cy:50}, {cx:35, cy:22}, {cx:65, cy:22}, {cx:88, cy:50}, {cx:50, cy:76},
  ],
  /* 6 */ [
    {cx:12, cy:30}, {cx:50, cy:16}, {cx:88, cy:30}, {cx:12, cy:70}, {cx:50, cy:84}, {cx:88, cy:70},
  ],
  /* 7 */ [
    {cx:50, cy:12}, {cx:14, cy:32}, {cx:86, cy:32}, {cx:50, cy:50}, {cx:14, cy:70}, {cx:86, cy:70}, {cx:50, cy:86},
  ],
  /* 8 */ [
    {cx:12, cy:22}, {cx:40, cy:14}, {cx:70, cy:14}, {cx:88, cy:35},
    {cx:88, cy:65}, {cx:70, cy:82}, {cx:40, cy:82}, {cx:12, cy:65},
  ],
];

const LAYOUTS_MOBILE: Array<Array<{cx:number; cy:number}>> = [
  /* 1 */ [{cx:50, cy:50}],
  /* 2 */ [{cx:18, cy:50}, {cx:82, cy:50}],
  /* 3 */ [{cx:12, cy:50}, {cx:50, cy:50}, {cx:88, cy:50}],
  /* 4 */ [
    {cx:16, cy:32}, {cx:84, cy:32}, {cx:16, cy:72}, {cx:84, cy:72},
  ],
  /* 5 */ [
    {cx:14, cy:50}, {cx:40, cy:18}, {cx:76, cy:18}, {cx:88, cy:50}, {cx:50, cy:80},
  ],
  /* 6 */ [
    {cx:14, cy:26}, {cx:50, cy:12}, {cx:86, cy:26}, {cx:14, cy:72}, {cx:50, cy:86}, {cx:86, cy:72},
  ],
  /* 7 */ [
    {cx:50, cy:10}, {cx:12, cy:30}, {cx:88, cy:30}, {cx:50, cy:52}, {cx:12, cy:72}, {cx:88, cy:72}, {cx:50, cy:90},
  ],
  /* 8 */ [
    {cx:12, cy:18}, {cx:40, cy:10}, {cx:72, cy:10}, {cx:90, cy:30},
    {cx:90, cy:66}, {cx:72, cy:84}, {cx:40, cy:84}, {cx:12, cy:66},
  ],
];

function getPositions(count: number, isMobile: boolean) {
  const layouts = isMobile ? LAYOUTS_MOBILE : LAYOUTS_DESKTOP;
  const idx = Math.min(count, layouts.length) - 1;
  return layouts[Math.max(0, idx)];
}

// ─── Rounded-hex cube node (same maths as CacheBasicsIso) ─────────────────────
const CubeNode: React.FC<{
  size: number;
  top: string; left: string; right: string;
  shadow: string;
  active: boolean;
}> = ({ size: s, top, left, right, shadow, active }) => {
  const h = s * 0.866;
  const r = s * 0.06;
  const pts = [
    [s*0.5, 0],
    [s*0.933, h*0.25],
    [s*0.933, h*0.75],
    [s*0.5, h],
    [s*0.067, h*0.75],
    [s*0.067, h*0.25],
  ];
  const roundedHex = pts.map((p, i) => {
    const prev = pts[(i + pts.length - 1) % pts.length];
    const next = pts[(i + 1) % pts.length];
    const dx1 = p[0] - prev[0], dy1 = p[1] - prev[1];
    const dx2 = next[0] - p[0], dy2 = next[1] - p[1];
    const len1 = Math.sqrt(dx1*dx1 + dy1*dy1) || 1;
    const len2 = Math.sqrt(dx2*dx2 + dy2*dy2) || 1;
    const t1 = Math.min(r, len1/2), t2 = Math.min(r, len2/2);
    const inx = p[0] - (dx1/len1)*t1, iny = p[1] - (dy1/len1)*t1;
    const outx = p[0] + (dx2/len2)*t2, outy = p[1] + (dy2/len2)*t2;
    return `${i===0?'M':'L'}${inx.toFixed(2)},${iny.toFixed(2)} Q${p[0].toFixed(2)},${p[1].toFixed(2)} ${outx.toFixed(2)},${outy.toFixed(2)}`;
  }).join(' ') + ' Z';

  const cx = s*0.5, cy = h*0.5;
  const topFace   = `M${s*0.5},0 L${s*0.933},${h*0.25} L${cx},${cy} L${s*0.067},${h*0.25} Z`;
  const leftFace  = `M${s*0.067},${h*0.25} L${cx},${cy} L${s*0.5},${h} L${s*0.067},${h*0.75} Z`;
  const rightFace = `M${s*0.933},${h*0.25} L${s*0.933},${h*0.75} L${s*0.5},${h} L${cx},${cy} Z`;

  return (
    <div style={{ position:'relative', width:s, height:h, flexShrink:0 }}>
      <svg width={s} height={h} viewBox={`0 0 ${s} ${h}`}
        style={{
          position:'absolute', inset:0, overflow:'visible',
          filter: active
            ? `drop-shadow(0 8px 22px ${shadow})`
            : `drop-shadow(0 3px 8px rgba(0,0,0,0.2))`,
        }}>
        <path d={topFace}   fill={top}/>
        <path d={leftFace}  fill={left}/>
        <path d={rightFace} fill={right}/>
        <line x1={cx} y1={0}  x2={cx} y2={cy} stroke="rgba(0,0,0,0.08)" strokeWidth="0.8"/>
        <line x1={cx} y1={cy} x2={cx} y2={h}  stroke="rgba(0,0,0,0.12)" strokeWidth="1"/>
        <line x1={s*0.067} y1={h*0.25} x2={cx} y2={cy} stroke="rgba(0,0,0,0.08)" strokeWidth="0.8"/>
        <line x1={s*0.933} y1={h*0.25} x2={cx} y2={cy} stroke="rgba(0,0,0,0.08)" strokeWidth="0.8"/>
        <path d={topFace} fill="rgba(255,255,255,0.12)"/>
        <path d={roundedHex} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5"/>
        {active && (
          <path d={roundedHex} fill="none" stroke={top} strokeWidth="3" opacity="0.4">
            <animate attributeName="opacity"      values="0.4;0.85;0.4" dur="1.4s" repeatCount="indefinite"/>
            <animate attributeName="stroke-width" values="3;5;3"        dur="1.4s" repeatCount="indefinite"/>
          </path>
        )}
      </svg>
    </div>
  );
};

// ─── SVG connection line ───────────────────────────────────────────────────────
const ConnLine: React.FC<{
  from: string; to: string;
  active: boolean; color: string;
  stageW: number; stageH: number; hexR: number;
  nodePos: Record<string, {cx:number; cy:number}>;
  lineId: string;
}> = ({ from, to, active, color, stageW, stageH, hexR, nodePos, lineId }) => {
  const f = nodePos[from], t = nodePos[to];
  if (!f || !t) return null;
  const x1r = f.cx/100*stageW, y1r = f.cy/100*stageH;
  const x2r = t.cx/100*stageW, y2r = t.cy/100*stageH;
  const dx = x2r-x1r, dy = y2r-y1r;
  const len = Math.sqrt(dx*dx+dy*dy) || 1;
  const ux = dx/len, uy = dy/len;
  const sx = x1r+ux*hexR, sy = y1r+uy*hexR;
  const ex = x2r-ux*hexR, ey = y2r-uy*hexR;
  const c = active ? color : '#C4B5FD';
  const mid = { x:(sx+ex)/2, y:(sy+ey)/2 };
  // slight curve via quadratic bezier for aesthetics
  const perpX = -uy * 18, perpY = ux * 18;
  const qx = mid.x + perpX, qy = mid.y + perpY;

  return (
    <svg style={{ position:'absolute', inset:0, width:'100%', height:'100%',
                  pointerEvents:'none', overflow:'visible', zIndex:5 }}>
      <defs>
        <marker id={lineId} viewBox="0 0 10 10" refX="8" refY="5"
          markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 1.5L8 5L0 8.5z" fill={c}/>
        </marker>
      </defs>
      <path d={`M${sx},${sy} Q${qx},${qy} ${ex},${ey}`}
        stroke={c}
        strokeWidth={active ? 2.6 : 1.4}
        strokeDasharray={active ? '10 5' : '5 6'}
        fill="none"
        markerEnd={`url(#${lineId})`}
        style={{ transition:'stroke 0.3s, stroke-width 0.3s' }}>
        {active && (
          <animate attributeName="stroke-dashoffset"
            from="150" to="-20" dur="1.1s" repeatCount="indefinite"/>
        )}
      </path>
    </svg>
  );
};

// ─── Main IsoFlow component ────────────────────────────────────────────────────
interface IsoFlowProps { def: FlowDef }

const IsoFlow: React.FC<IsoFlowProps> = ({ def }) => {
  const { nodes: nodeDefs, edges: edgeDefs, steps } = def;

  const [idx,    setIdx]    = useState(0);
  const [paused, setPaused] = useState(false);
  const [done,   setDone]   = useState(false);
  const pktRef   = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ w: 800, h: 400 });
  const [isMobile,  setIsMobile]  = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const step = steps[idx];
  const HEX_SIZE = isMobile ? 72 : 94;
  const HEX_R    = HEX_SIZE * 0.5;

  // ── Build node position map ────────────────────────────────────────────────
  const nodePos = useMemo<Record<string, {cx:number; cy:number}>>(() => {
    const positions = getPositions(nodeDefs.length, isMobile);
    const map: Record<string, {cx:number; cy:number}> = {};
    nodeDefs.forEach((n, i) => {
      map[n.id] = positions[i] ?? { cx: 50, cy: 50 };
    });
    return map;
  }, [nodeDefs, isMobile]);

  // ── ResizeObserver ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!stageRef.current) return;
    const ro = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      setStageSize({ w: width, h: height });
      setIsMobile(width < 500);
    });
    ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, []);

  // ── Reset to step 0 when def changes ──────────────────────────────────────
  useEffect(() => {
    setIdx(0);
    setPaused(false);
    setDone(false);
  }, [def]);

  // ── Navigation ─────────────────────────────────────────────────────────────
  const goTo = useCallback((i: number) => {
    setIdx(Math.max(0, Math.min(steps.length - 1, i)));
    setPaused(true);
    setDone(false);
  }, [steps.length]);

  // ── Auto-advance ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (paused) {
      timerRef.current = setTimeout(() => setPaused(false), 7000);
      return;
    }
    if (!done) return;
    timerRef.current = setTimeout(() => {
      setIdx(i => (i + 1) % steps.length);
      setDone(false);
    }, 1800);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [paused, done, steps.length]);

  // ── GSAP packet animation ──────────────────────────────────────────────────
  const activeEdgeId = step.animatedEdges?.[0];
  const activeEdge   = edgeDefs.find(e => e.id === activeEdgeId);
  const edgeColor    = activeEdge
    ? (step.edgeColor?.[activeEdgeId!] ?? '#7C5CFC')
    : '#7C5CFC';

  useEffect(() => {
    if (!pktRef.current) return;
    if (!activeEdge) {
      gsap.set(pktRef.current, { opacity: 0 });
      setDone(true);
      return;
    }
    const { w, h } = stageSize;
    const f = nodePos[activeEdge.source];
    const t = nodePos[activeEdge.target];
    if (!f || !t) { setDone(true); return; }

    const el = pktRef.current;
    gsap.killTweensOf(el);
    gsap.set(el, { x: f.cx/100*w, y: f.cy/100*h, opacity: 1, scale: 1 });
    gsap.timeline({
      onComplete: () =>
        gsap.to(el, { opacity: 0, scale: 0.3, duration: 0.25,
          onComplete: () => setDone(true) }),
    }).to(el, {
      x: t.cx/100*w,
      y: t.cy/100*h,
      duration: 1.0,
      ease: 'power2.inOut',
    });
  }, [idx, stageSize, activeEdge, nodePos]);

  // ── Build connections to render ────────────────────────────────────────────
  // Show: (a) all animated edges for this step, (b) dimmed structural edges
  const activeEdgeSet = new Set(step.animatedEdges ?? []);
  const connectionsToRender = useMemo(() => {
    // Deduplicate: render each pair only once
    const seen = new Set<string>();
    const result: Array<{ id: string; from: string; to: string; active: boolean; color: string }> = [];
    edgeDefs.forEach(e => {
      const key = [e.source, e.target].sort().join('--');
      if (seen.has(key)) return;
      seen.add(key);
      const isActive = activeEdgeSet.has(e.id);
      const color = isActive ? (step.edgeColor?.[e.id] ?? '#7C5CFC') : '#C4B5FD';
      result.push({ id: e.id, from: e.source, to: e.target, active: isActive, color });
    });
    return result;
  }, [edgeDefs, activeEdgeSet, step.edgeColor]);

  // ── Node → step target (click to jump) ────────────────────────────────────
  const nodeStepTarget = useMemo(() => {
    const map: Record<string, number> = {};
    nodeDefs.forEach(n => {
      const stepIdx = steps.findIndex(s => s.activeNodes.includes(n.id));
      map[n.id] = stepIdx >= 0 ? stepIdx : 0;
    });
    return map;
  }, [nodeDefs, steps]);

  return (
    <div className="isoflow-wrapper">
      <div className="isoflow-stage" ref={stageRef}>
        <div className="isoflow-grid" />

        {/* Connection lines */}
        {connectionsToRender.map(conn => (
          <ConnLine
            key={conn.id}
            from={conn.from} to={conn.to}
            active={conn.active} color={conn.color}
            stageW={stageSize.w} stageH={stageSize.h}
            hexR={HEX_R} nodePos={nodePos}
            lineId={`ifl-${conn.id}`}
          />
        ))}

        {/* Nodes */}
        {nodeDefs.map(n => {
          const active  = step.activeNodes.includes(n.id);
          const pos     = nodePos[n.id];
          const pal     = getPalette(n.id, n.label);
          const override = step.nodeOverride?.[n.id] ?? {};
          const isHit  = (override as any).hit;
          const isMiss = (override as any).miss;
          const isWarn = (override as any).warn;

          const fTop   = isHit ? '#22c55e' : isMiss ? '#ef4444' : isWarn ? '#f97316'
                       : active ? pal.active : pal.bg;
          const fLeft  = isHit ? '#15803D' : isMiss ? '#B91C1C' : isWarn ? '#c2410c'
                       : active ? pal.left  : pal.left + 'BB';
          const fRight = isHit ? '#14532D' : isMiss ? '#7F1D1D' : isWarn ? '#9a3412'
                       : active ? pal.right : pal.right + '99';

          const sublabel = n.sublabel ?? '';
          const target   = nodeStepTarget[n.id] ?? 0;

          return (
            <div
              key={n.id}
              className={`isoflow-node${active ? ' isoflow-node--active' : ''}`}
              style={{ left: `${pos.cx}%`, top: `${pos.cy}%` }}
              onClick={() => goTo(target)}
              role="button" tabIndex={0}
              onKeyDown={e => e.key === 'Enter' && goTo(target)}
              aria-label={`Jump to step for ${n.label}`}
            >
              <CubeNode
                size={HEX_SIZE}
                top={fTop} left={fLeft} right={fRight}
                shadow={pal.shadow}
                active={active}
              >
              </CubeNode>
              {/* Icon overlay on the cube */}
              <div className="isoflow-node__icon">
                <NodeIcon id={n.id} label={n.label} active={active} />
              </div>
              <div className="isoflow-node__label"
                style={{ color: active ? pal.active : '#1E1B4B',
                         fontSize: isMobile ? '10px' : '12px' }}>
                {n.label}
              </div>
              {sublabel && (
                <div className="isoflow-node__sub"
                  style={{ fontSize: isMobile ? '8px' : '10px' }}>
                  {isHit ? 'HIT ✓' : isMiss ? 'MISS ✗' : isWarn ? '⚠ warn' : sublabel}
                </div>
              )}
              {active && (
                <div className="isoflow-node__badge" style={{ background: pal.active }}>
                  active
                </div>
              )}
            </div>
          );
        })}

        {/* Animated packet */}
        {activeEdge && (
          <div
            ref={pktRef}
            className="isoflow-packet"
            style={{ background: edgeColor, boxShadow: `0 0 14px ${edgeColor}` }}
          >
            <span className="isoflow-packet__tag" style={{ background: edgeColor }}>
              {activeEdge.label}
            </span>
          </div>
        )}

        <div className="isoflow-hint">Tap any node to jump to that step</div>
      </div>

      {/* Info panel */}
      <div className="isoflow-info">
        <span className="isoflow-pill">{idx + 1} / {steps.length}</span>
        <div className="isoflow-info__text">
          <span className="isoflow-info__label">{step.label}</span>
          <span className="isoflow-info__desc">{step.description}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="isoflow-controls">
        <button className="isoflow-btn" onClick={() => goTo(idx - 1)} disabled={idx === 0}>
          ← Prev
        </button>
        <div className="isoflow-dots">
          {steps.map((_, i) => (
            <button
              key={i}
              className={`isoflow-dot${i === idx ? ' isoflow-dot--active' : ''}`}
              onClick={() => goTo(i)}
              aria-label={`Step ${i + 1}`}
            />
          ))}
        </div>
        <button className="isoflow-btn isoflow-btn--play" onClick={() => setPaused(p => !p)}>
          {paused ? '▶ Play' : '⏸ Pause'}
        </button>
        <button className="isoflow-btn" onClick={() => goTo(idx + 1)} disabled={idx === steps.length - 1}>
          Next →
        </button>
      </div>
    </div>
  );
};

export default IsoFlow;
