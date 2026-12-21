import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Square, ArrowRight, BookOpen } from 'lucide-react';
import AppShell, { useShellTheme } from '../components/AppShell';
import { type FlowDef, type FlowStep, C } from '../components/HLDFlow';

// ── Import all 14 flow maps ───────────────────────────────────────────────────
import { cachingFlowMap }           from '../components/flows/cachingFlows';
import { loadBalancingFlowMap }     from '../components/flows/loadBalancingFlows';
import { systemArchFlowMap }        from '../components/flows/systemArchFlows';
import { scalabilityFlowMap }       from '../components/flows/scalabilityFlows';
import { databaseFlowMap }          from '../components/flows/databaseFlows';
import { microservicesFlowMap }     from '../components/flows/microservicesFlows';
import { apiGatewayFlowMap }        from '../components/flows/apiGatewayFlows';
import { messageQueueFlowMap }      from '../components/flows/messageQueueFlows';
import { cdnFlowMap }               from '../components/flows/cdnFlows';
import { distributedSystemsFlowMap } from '../components/flows/distributedSystemsFlows';
import { reliabilityFlowMap }       from '../components/flows/reliabilityFlows';
import { estimationFlowMap }        from '../components/flows/estimationFlows';
import { realtimeFlowMap }          from '../components/flows/realtimeFlows';
import { observabilityFlowMap }     from '../components/flows/observabilityFlows';
import './ArchitectureLab.css';

// ── Topic catalogue ──────────────────────────────────────────────────────────
const TOPICS: { id: string; label: string; path: string; map: Record<string, FlowDef> }[] = [
  { id: 'caching',      label: 'Caching',           path: '/learning/hld/caching',              map: cachingFlowMap },
  { id: 'load-bal',     label: 'Load Balancing',     path: '/learning/hld/load-balancing',       map: loadBalancingFlowMap },
  { id: 'sys-arch',     label: 'System Architecture',path: '/learning/hld/system-architecture',  map: systemArchFlowMap },
  { id: 'scalability',  label: 'Scalability',         path: '/learning/hld/scalability',          map: scalabilityFlowMap },
  { id: 'database',     label: 'Database Design',     path: '/learning/hld/database-design',      map: databaseFlowMap },
  { id: 'microsvcs',    label: 'Microservices',       path: '/learning/hld/microservices',        map: microservicesFlowMap },
  { id: 'api-gw',       label: 'API Gateway',         path: '/learning/hld/api-gateway',          map: apiGatewayFlowMap },
  { id: 'msg-queues',   label: 'Message Queues',      path: '/learning/hld/message-queues',       map: messageQueueFlowMap },
  { id: 'cdn',          label: 'CDN',                 path: '/learning/hld/cdn',                  map: cdnFlowMap },
  { id: 'dist-sys',     label: 'Distributed Systems', path: '/learning/hld/distributed-systems',  map: distributedSystemsFlowMap },
  { id: 'reliability',  label: 'Reliability',         path: '/learning/hld/reliability-patterns', map: reliabilityFlowMap },
  { id: 'estimation',   label: 'Estimation',          path: '/learning/hld/estimation-capacity',  map: estimationFlowMap },
  { id: 'realtime',     label: 'Real-time',           path: '/learning/hld/realtime-streaming',   map: realtimeFlowMap },
  { id: 'observability',label: 'Observability',       path: '/learning/hld/observability-slos',   map: observabilityFlowMap },
];

// ── SVG flow renderer ────────────────────────────────────────────────────────
// Scales existing FlowDef positions into an SVG viewBox
const NODE_W = 118;
const NODE_H = 56;
const PAD    = 28;

function computeViewBox(def: FlowDef) {
  const xs = def.nodes.map(n => n.position.x);
  const ys = def.nodes.map(n => n.position.y);
  const minX = Math.min(...xs) - PAD;
  const minY = Math.min(...ys) - PAD;
  const maxX = Math.max(...xs) + NODE_W + PAD;
  const maxY = Math.max(...ys) + NODE_H + PAD;
  return { minX, minY, w: maxX - minX, h: maxY - minY };
}

// Convert sourceHandle/targetHandle strings to actual cx/cy offsets
function handleOffset(handle: string, nw: number, nh: number): [number, number] {
  switch (handle) {
    case 'right': case 'right-t': return [nw, nh / 2];
    case 'left':  case 'left-s':  return [0,  nh / 2];
    case 'top':   case 'top-s':   return [nw / 2, 0];
    case 'bottom':case 'bottom-t':return [nw / 2, nh];
    default: return [nw, nh / 2];
  }
}

const FlowDiagram: React.FC<{
  def: FlowDef;
  step: FlowStep;
  dark: boolean;
}> = ({ def, step, dark }) => {
  const vb = useMemo(() => computeViewBox(def), [def]);

  // Map node id -> position
  const positions = useMemo(() => {
    const m: Record<string, { x: number; y: number }> = {};
    def.nodes.forEach(n => { m[n.id] = n.position; });
    return m;
  }, [def]);

  // Theme-aware colours
  const idleEdge   = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.12)';
  const idleArrow  = dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.15)';
  const edgeLbl    = dark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.35)';
  const idleBorder = dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.14)';
  const idleFill   = dark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)';
  const gridDot    = dark ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,30,0.07)';
  const labelMain  = dark ? '#edf1fa' : '#1a2340';
  const labelSub   = dark ? '#a8b8d8' : '#6a788f';
  const idleLabel  = dark ? '#8898b8' : '#8898b8';
  const idleSub    = dark ? 'rgba(136,152,184,0.5)' : 'rgba(100,120,150,0.6)';
  const activeLbl  = dark ? '#c5beff' : '#6b52f5';

  return (
    <svg
      viewBox={`${vb.minX} ${vb.minY} ${vb.w} ${vb.h}`}
      preserveAspectRatio="xMidYMid meet"
      style={{ width: '100%', maxHeight: 320, display: 'block' }}
    >
      {/* grid dots */}
      <defs>
        <pattern id="arch-grid" x="0" y="0" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="0.9" fill={gridDot} />
        </pattern>
        <marker id="arch-arrow-active" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L0,6 L8,3 z" fill="#9385ff" />
        </marker>
        <marker id="arch-arrow-idle" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L0,6 L8,3 z" fill={idleArrow} />
        </marker>
      </defs>
      <rect
        x={vb.minX} y={vb.minY} width={vb.w} height={vb.h}
        fill="url(#arch-grid)" rx="10"
      />

      {/* Edges */}
      {def.edges.map(e => {
        const fp = positions[e.source];
        const tp = positions[e.target];
        if (!fp || !tp) return null;

        const isActive = step.animatedEdges.includes(e.id);
        const edgeCol = isActive
          ? (step.edgeColor?.[e.id] ?? '#9385ff')
          : idleEdge;

        const [ox1, oy1] = handleOffset(e.sourceHandle, NODE_W, NODE_H);
        const [ox2, oy2] = handleOffset(e.targetHandle, NODE_W, NODE_H);
        const x1 = fp.x + ox1, y1 = fp.y + oy1;
        const x2 = tp.x + ox2, y2 = tp.y + oy2;
        const mx = (x1 + x2) / 2;
        const d = `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;

        return (
          <g key={e.id}>
            <path
              d={d}
              fill="none"
              stroke={edgeCol}
              strokeWidth={isActive ? 2 : 1}
              strokeDasharray={isActive ? '6 3' : undefined}
              markerEnd={isActive ? 'url(#arch-arrow-active)' : 'url(#arch-arrow-idle)'}
              style={isActive ? { animation: 'lab-dash 0.5s linear infinite' } : undefined}
            />
            {e.label && (
              <text
                x={midX} y={midY - 4}
                textAnchor="middle"
                fontSize="8"
                fill={isActive ? activeLbl : edgeLbl}
                fontFamily="DM Sans,sans-serif"
              >{e.label}</text>
            )}
          </g>
        );
      })}

      {/* Nodes */}
      {def.nodes.map(n => {
        const p = positions[n.id];
        if (!p) return null;
        const isActive = step.activeNodes.includes(n.id);
        const override = step.nodeOverride?.[n.id];
        const hit  = isActive && (override?.hit  ?? false);
        const miss = isActive && (override?.miss ?? false);
        const warn = isActive && (override?.warn ?? false);

        const borderCol = warn ? C.orange : miss ? C.red : hit ? C.green
          : isActive ? C.primary : 'rgba(255,255,255,0.12)';
        const fillCol   = warn ? 'rgba(249,115,22,0.15)' : miss ? 'rgba(220,38,38,0.15)' : hit ? 'rgba(34,197,94,0.15)'
          : isActive ? 'rgba(124,92,252,0.15)' : 'rgba(255,255,255,0.03)';

        return (
          <g key={n.id}>
            {/* Glow ring for active */}
            {isActive && (
              <rect
                x={p.x - 3} y={p.y - 3}
                width={NODE_W + 6} height={NODE_H + 6}
                rx={13} fill="transparent"
                stroke={borderCol} strokeWidth={6} strokeOpacity={0.18}
              />
            )}
            <rect
              x={p.x} y={p.y}
              width={NODE_W} height={NODE_H}
              rx={10}
              fill={fillCol}
              stroke={borderCol}
              strokeWidth={isActive ? 1.5 : 1}
            />
            {/* Icon area */}
            <foreignObject x={p.x + 6} y={p.y + 6} width={28} height={28}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28 }}>
                {n.icon(isActive, override)}
              </div>
            </foreignObject>
            {/* Label — clipped so it never overflows the node box */}
            <clipPath id={`clip-${n.id}`}>
              <rect x={p.x + 38} y={p.y} width={NODE_W - 44} height={NODE_H} />
            </clipPath>
            <text
              x={p.x + 40} y={p.y + 21}
              fontSize="10" fontWeight="700"
              fill={isActive ? labelMain : idleLabel}
              fontFamily="Manrope,sans-serif"
              clipPath={`url(#clip-${n.id})`}
            >{n.label}</text>
            {n.sublabel && (
              <text
                x={p.x + 40} y={p.y + 35}
                fontSize="8"
                fill={isActive ? labelSub : idleSub}
                fontFamily="DM Sans,sans-serif"
                clipPath={`url(#clip-${n.id})`}
              >{n.sublabel.length > 16 ? n.sublabel.slice(0,15)+'…' : n.sublabel}</text>
            )}
          </g>
        );
      })}

      <style>{`
        @keyframes lab-dash { to { stroke-dashoffset: -18; } }
      `}</style>
    </svg>
  );
};

// ── Main page ────────────────────────────────────────────────────────────────
const ArchitectureLab: React.FC = () => {
  const navigate = useNavigate();
  const { dark } = useShellTheme();
  const [topicIdx,    setTopicIdx]    = useState(0);
  const [subIdx,      setSubIdx]      = useState(0);
  const [stepIdx,     setStepIdx]     = useState(0);
  const [playing,     setPlaying]     = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const topic  = TOPICS[topicIdx];
  const subKeys = Object.keys(topic.map);
  const subKey  = subKeys[subIdx];
  const def     = topic.map[subKey] as FlowDef;
  const steps   = def?.steps ?? [];
  const step    = steps[stepIdx] ?? steps[0];

  const changeTopic = (i: number) => {
    setTopicIdx(i); setSubIdx(0); setStepIdx(0); setPlaying(false);
    if (timer.current) clearInterval(timer.current);
  };
  const changeSub = (i: number) => {
    setSubIdx(i); setStepIdx(0); setPlaying(false);
    if (timer.current) clearInterval(timer.current);
  };

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      if (timer.current) clearInterval(timer.current);
    } else {
      if (stepIdx >= steps.length - 1) setStepIdx(0);
      setPlaying(true);
    }
  };

  useEffect(() => {
    if (!playing) return;
    timer.current = setInterval(() => {
      setStepIdx(i => {
        if (i + 1 >= steps.length) {
          setPlaying(false);
          clearInterval(timer.current!);
          return i;
        }
        return i + 1;
      });
    }, 2400);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [playing, steps.length]);

  // Reset step on sub-module change
  useEffect(() => { setStepIdx(0); setPlaying(false); }, [subKey]);

  if (!def || !step) {
    return (
      <AppShell activePage="Architecture lab">
        <div style={{ padding: 40, color: 'var(--sh-muted)' }}>Loading...</div>
      </AppShell>
    );
  }

  return (
    <AppShell activePage="Architecture lab">
      {/* Heading */}
      <div className="sh-page-heading">
        <div>
          <span className="sh-eyebrow">HANDS-ON PLAYGROUND</span>
          <h1>Architecture lab</h1>
          <p>Step through animated flows for all 14 HLD modules. See exactly what happens at each stage.</p>
        </div>
        <span className="sh-pill green-dot">{TOPICS.length} modules · {subKeys.length} flows</span>
      </div>

      {/* Topic tabs — horizontal scroll */}
      <div className="arch2-topic-row">
        {TOPICS.map((t, i) => (
          <button
            key={t.id}
            className={`arch2-topic-btn${topicIdx === i ? ' active' : ''}`}
            onClick={() => changeTopic(i)}
          >{t.label}</button>
        ))}
      </div>

      {/* Sub-module tabs */}
      <div className="arch2-sub-row">
        {subKeys.map((k, i) => (
          <button
            key={k}
            className={`arch2-sub-btn${subIdx === i ? ' active' : ''}`}
            onClick={() => changeSub(i)}
          >{k}</button>
        ))}
      </div>

      {/* Main card: diagram + explain */}
      <div className="sh-card arch2-card">

        {/* Diagram */}
        <div className="arch2-diagram">
          <FlowDiagram def={def} step={step} dark={dark} />
        </div>

        {/* Step panel */}
        <div className="arch2-explain">
          <div className="arch2-step-header">
            <div className="arch2-step-num">
              {subKey} &nbsp;·&nbsp; Step {stepIdx + 1} / {steps.length}
            </div>
            <h3 className="arch2-step-title">{step.label}</h3>
          </div>
          <p className="arch2-step-desc">{step.description}</p>

          {/* Controls */}
          <div className="arch2-controls">
            <button
              className={`sh-btn-primary sm${playing ? ' arch2-playing' : ''}`}
              onClick={togglePlay}
            >
              {playing
                ? <><Square size={12} fill="currentColor" /> Pause</>
                : stepIdx >= steps.length - 1
                  ? <><Play size={12} fill="currentColor" /> Replay</>
                  : <><Play size={12} fill="currentColor" /> {stepIdx === 0 ? 'Play' : 'Resume'}</>}
            </button>
            <div className="arch2-step-btns">
              <button
                className="sh-btn-outline" style={{ padding: '7px 11px', fontSize: 10 }}
                disabled={stepIdx === 0}
                onClick={() => { setPlaying(false); setStepIdx(i => Math.max(0, i - 1)); }}
              >&#8592; Prev</button>
              <button
                className="sh-btn-outline" style={{ padding: '7px 11px', fontSize: 10 }}
                disabled={stepIdx >= steps.length - 1}
                onClick={() => { setPlaying(false); setStepIdx(i => Math.min(steps.length - 1, i + 1)); }}
              >Next &#8594;</button>
            </div>
          </div>

          {/* Step dots */}
          <div className="arch2-dots">
            {steps.map((_, i) => (
              <button
                key={i}
                className={`arch2-dot${stepIdx === i ? ' active' : ''}`}
                onClick={() => { setPlaying(false); setStepIdx(i); }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Deep-dive */}
      <div style={{ marginTop: 14 }}>
        <button className="sh-btn-outline" style={{ fontSize: 11 }}
          onClick={() => navigate(topic.path)}>
          <BookOpen size={13} />
          Open full {topic.label} module
          <ArrowRight size={13} />
        </button>
      </div>
    </AppShell>
  );
};

export default ArchitectureLab;
