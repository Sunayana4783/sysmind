import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Play, Square } from 'lucide-react';
import AppShell from '../components/AppShell';
import './ArchitectureLab.css';

// ── Scenario definitions ──────────────────────────────────────────────────
interface Step {
  id: string;
  label: string;
  description: string;
  activeNodes: string[];   // node ids to highlight
  activeEdges: string[];   // edge ids to highlight
}

interface Scenario {
  id: string;
  label: string;
  nodes: { id: string; label: string; sub: string; col: number; row: number; type: string }[];
  edges: { id: string; from: string; to: string; label: string }[];
  steps: Step[];
  learnPath: string;
}

const SCENARIOS: Scenario[] = [
  {
    id: 'load-balancing',
    label: 'Round-robin load balancing',
    learnPath: '/learning/hld/load-balancing',
    nodes: [
      { id: 'client',  label: 'Client',         sub: 'Sends request',      col: 0, row: 1, type: 'client'  },
      { id: 'lb',      label: 'Load Balancer',   sub: 'Distributes traffic', col: 1, row: 1, type: 'gateway' },
      { id: 'srv1',    label: 'Server 01',       sub: 'Handles request',    col: 2, row: 0, type: 'server'  },
      { id: 'srv2',    label: 'Server 02',       sub: 'Standby',           col: 2, row: 1, type: 'server'  },
      { id: 'srv3',    label: 'Server 03',       sub: 'Standby',           col: 2, row: 2, type: 'server'  },
    ],
    edges: [
      { id: 'e1', from: 'client', to: 'lb',   label: 'HTTPS' },
      { id: 'e2', from: 'lb',    to: 'srv1',  label: 'Route' },
      { id: 'e3', from: 'lb',    to: 'srv2',  label: 'Route' },
      { id: 'e4', from: 'lb',    to: 'srv3',  label: 'Route' },
    ],
    steps: [
      {
        id: 's1', label: 'Client sends request',
        description: "A user's browser sends an HTTPS request. It doesn't know which server will handle it — it only talks to a single entry point.",
        activeNodes: ['client'], activeEdges: [],
      },
      {
        id: 's2', label: 'Request reaches Load Balancer',
        description: 'The request arrives at the Load Balancer. It inspects the current server health and applies the round-robin algorithm to pick the next server in rotation.',
        activeNodes: ['client', 'lb'], activeEdges: ['e1'],
      },
      {
        id: 's3', label: 'Traffic routed to Server 01',
        description: 'Server 01 is next in the round-robin queue, so the LB forwards the request. Servers 02 and 03 remain idle — ready for the next two requests.',
        activeNodes: ['lb', 'srv1'], activeEdges: ['e2'],
      },
      {
        id: 's4', label: 'Response returns to client',
        description: 'Server 01 processes the request and sends the response back through the Load Balancer to the client. The client never knew another server existed.',
        activeNodes: ['srv1', 'lb', 'client'], activeEdges: ['e1', 'e2'],
      },
    ],
  },
  {
    id: 'api-gateway',
    label: 'API gateway with microservices',
    learnPath: '/learning/hld/api-gateway',
    nodes: [
      { id: 'client',  label: 'Client',          sub: 'Sends request',   col: 0, row: 1, type: 'client'  },
      { id: 'gw',      label: 'API Gateway',      sub: 'Single entry',   col: 1, row: 1, type: 'gateway' },
      { id: 'users',   label: 'User Service',     sub: '/api/users',     col: 2, row: 0, type: 'server'  },
      { id: 'orders',  label: 'Order Service',    sub: '/api/orders',    col: 2, row: 1, type: 'server'  },
      { id: 'payment', label: 'Payment Service',  sub: '/api/payment',   col: 2, row: 2, type: 'server'  },
    ],
    edges: [
      { id: 'e1', from: 'client',  to: 'gw',      label: 'HTTPS' },
      { id: 'e2', from: 'gw',      to: 'users',   label: 'Route' },
      { id: 'e3', from: 'gw',      to: 'orders',  label: 'Route' },
      { id: 'e4', from: 'gw',      to: 'payment', label: 'Route' },
    ],
    steps: [
      {
        id: 's1', label: 'Client sends request',
        description: 'The client calls a single URL — the API Gateway. It doesn\'t know there are three separate services behind it.',
        activeNodes: ['client'], activeEdges: [],
      },
      {
        id: 's2', label: 'Gateway authenticates',
        description: 'The API Gateway validates the JWT token, checks rate limits, and logs the request — all before forwarding it to any service.',
        activeNodes: ['gw'], activeEdges: ['e1'],
      },
      {
        id: 's3', label: 'Route to Order Service',
        description: 'The request path is /api/orders, so the Gateway routes it specifically to the Order Service. The other services are not involved.',
        activeNodes: ['gw', 'orders'], activeEdges: ['e3'],
      },
      {
        id: 's4', label: 'Response back to client',
        description: 'Order Service responds, the Gateway optionally transforms the response, and returns it to the client. Full decoupling achieved.',
        activeNodes: ['orders', 'gw', 'client'], activeEdges: ['e1', 'e3'],
      },
    ],
  },
  {
    id: 'caching',
    label: 'Cache-aside request flow',
    learnPath: '/learning/hld/caching',
    nodes: [
      { id: 'client', label: 'App Server',  sub: 'Handles logic',  col: 0, row: 1, type: 'client'  },
      { id: 'cache',  label: 'Redis Cache', sub: 'Key-value store', col: 1, row: 0, type: 'gateway' },
      { id: 'db',     label: 'Database',    sub: 'Source of truth', col: 1, row: 2, type: 'server'  },
    ],
    edges: [
      { id: 'e1', from: 'client', to: 'cache', label: 'GET key' },
      { id: 'e2', from: 'client', to: 'db',    label: 'Query' },
      { id: 'e3', from: 'db',     to: 'cache', label: 'Populate' },
    ],
    steps: [
      {
        id: 's1', label: 'App checks cache first',
        description: 'On every read, the application checks Redis first. If the key exists (cache hit), it returns immediately without touching the database — sub-millisecond latency.',
        activeNodes: ['client', 'cache'], activeEdges: ['e1'],
      },
      {
        id: 's2', label: 'Cache miss — query DB',
        description: 'The key isn\'t in Redis (cache miss). The app falls back to the database. This is slower but always returns fresh data.',
        activeNodes: ['client', 'db'], activeEdges: ['e2'],
      },
      {
        id: 's3', label: 'Populate the cache',
        description: 'After reading from the database, the app writes the result into Redis with a TTL (time-to-live). Future reads hit the cache until the TTL expires.',
        activeNodes: ['db', 'cache'], activeEdges: ['e3'],
      },
      {
        id: 's4', label: 'Next request — cache hit',
        description: 'The next identical request hits Redis and returns instantly. The database is not involved at all. This is the full cache-aside cycle.',
        activeNodes: ['client', 'cache'], activeEdges: ['e1'],
      },
    ],
  },
];

// ── SVG diagram ──────────────────────────────────────────────────────────
const NODE_W = 110;
const NODE_H = 56;
const COL_W  = 190;
const ROW_H  = 90;
const PAD    = 20;

function nodePos(col: number, row: number, totalRows: number) {
  const x = PAD + col * COL_W;
  const y = PAD + row * ROW_H + (totalRows === 1 ? ROW_H : 0);
  return { x, y, cx: x + NODE_W / 2, cy: y + NODE_H / 2 };
}

const NODE_COLORS: Record<string, { fill: string; stroke: string; icon: string }> = {
  client:  { fill: 'rgba(147,133,255,0.1)', stroke: '#9385ff', icon: '#9385ff' },
  gateway: { fill: 'rgba(107,160,255,0.1)', stroke: '#7ba8ff', icon: '#7ba8ff' },
  server:  { fill: 'rgba(88,203,161,0.1)',  stroke: '#72d8b2', icon: '#72d8b2' },
};

const ACTIVE_NODE: Record<string, { fill: string; stroke: string }> = {
  client:  { fill: 'rgba(147,133,255,0.28)', stroke: '#c5beff' },
  gateway: { fill: 'rgba(107,160,255,0.28)', stroke: '#b8d8ff' },
  server:  { fill: 'rgba(88,203,161,0.28)',  stroke: '#a8f0d8' },
};

const ArchDiagram: React.FC<{
  scenario: Scenario;
  activeNodes: string[];
  activeEdges: string[];
}> = ({ scenario, activeNodes, activeEdges }) => {
  const rows = Math.max(...scenario.nodes.map(n => n.row)) + 1;
  const cols = Math.max(...scenario.nodes.map(n => n.col)) + 1;
  const svgW = PAD * 2 + cols * COL_W;
  const svgH = PAD * 2 + rows * ROW_H + NODE_H;

  const positions: Record<string, { x: number; y: number; cx: number; cy: number }> = {};
  scenario.nodes.forEach(n => { positions[n.id] = nodePos(n.col, n.row, rows); });

  return (
    <svg viewBox={`0 0 ${svgW} ${svgH}`} width="100%" style={{ maxHeight: 320, display: 'block' }}>
      {/* Grid dots */}
      <defs>
        <pattern id="grid" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="0.8" fill="rgba(255,255,255,0.05)" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#grid)" rx="10" />

      {/* Edges */}
      {scenario.edges.map(e => {
        const from = positions[e.from];
        const to   = positions[e.to];
        if (!from || !to) return null;
        const isActive = activeEdges.includes(e.id);
        // draw from right/left center of nodes
        const x1 = from.x + (from.cx < to.cx ? NODE_W : 0);
        const y1 = from.cy;
        const x2 = to.x + (to.cx > from.cx ? 0 : NODE_W);
        const y2 = to.cy;
        const mx = (x1 + x2) / 2;
        return (
          <g key={e.id}>
            <path
              d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`}
              fill="none"
              stroke={isActive ? '#9385ff' : 'rgba(255,255,255,0.1)'}
              strokeWidth={isActive ? 2 : 1}
              strokeDasharray={isActive ? '5 3' : undefined}
              style={isActive ? { animation: 'dash-move 0.6s linear infinite' } : undefined}
            />
            {/* Arrow */}
            <polygon
              points={`${x2},${y2} ${x2 - 7},${y2 - 4} ${x2 - 7},${y2 + 4}`}
              fill={isActive ? '#9385ff' : 'rgba(255,255,255,0.15)'}
            />
            {/* Label */}
            <text x={mx} y={(y1 + y2) / 2 - 5} textAnchor="middle"
              fontSize="8" fill={isActive ? '#c5beff' : 'rgba(255,255,255,0.3)'} fontFamily="DM Sans,sans-serif">
              {e.label}
            </text>
          </g>
        );
      })}

      {/* Nodes */}
      {scenario.nodes.map(n => {
        const pos = positions[n.id];
        const isActive = activeNodes.includes(n.id);
        const c = isActive ? ACTIVE_NODE[n.type] : NODE_COLORS[n.type];
        return (
          <g key={n.id}>
            <rect
              x={pos.x} y={pos.y}
              width={NODE_W} height={NODE_H}
              rx={10} ry={10}
              fill={c.fill}
              stroke={c.stroke}
              strokeWidth={isActive ? 1.5 : 1}
            />
            {isActive && (
              <rect x={pos.x} y={pos.y} width={NODE_W} height={NODE_H} rx={10} ry={10}
                fill="transparent" stroke={c.stroke} strokeWidth={6} strokeOpacity={0.15} />
            )}
            <text x={pos.cx} y={pos.y + 24} textAnchor="middle"
              fontSize="11" fontWeight="700" fill={isActive ? '#edf1fa' : '#8898b8'} fontFamily="Manrope,sans-serif">
              {n.label}
            </text>
            <text x={pos.cx} y={pos.y + 38} textAnchor="middle"
              fontSize="8.5" fill={isActive ? '#a8b8d8' : 'rgba(136,152,184,0.6)'} fontFamily="DM Sans,sans-serif">
              {n.sub}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

// ── Page ──────────────────────────────────────────────────────────────────
const ArchitectureLab: React.FC = () => {
  const navigate = useNavigate();
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [stepIdx, setStepIdx]         = useState(0);
  const [playing, setPlaying]         = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const scenario = SCENARIOS[scenarioIdx];
  const step     = scenario.steps[stepIdx];

  const changeScenario = (i: number) => {
    setScenarioIdx(i); setStepIdx(0); setPlaying(false);
    if (timer.current) clearInterval(timer.current);
  };

  const advance = () => {
    setStepIdx(i => {
      if (i + 1 >= scenario.steps.length) { setPlaying(false); return i; }
      return i + 1;
    });
  };

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      if (timer.current) clearInterval(timer.current);
    } else {
      if (stepIdx >= scenario.steps.length - 1) setStepIdx(0);
      setPlaying(true);
    }
  };

  useEffect(() => {
    if (playing) {
      timer.current = setInterval(() => {
        setStepIdx(i => {
          if (i + 1 >= scenario.steps.length) {
            setPlaying(false);
            clearInterval(timer.current!);
            return i;
          }
          return i + 1;
        });
      }, 2200);
    }
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [playing, scenario.steps.length]);

  // Reset on scenario change
  useEffect(() => { setStepIdx(0); setPlaying(false); }, [scenarioIdx]);

  return (
    <AppShell activePage="Architecture lab">
      <div className="sh-page-heading">
        <div>
          <span className="sh-eyebrow">HANDS-ON PLAYGROUND</span>
          <h1>Architecture lab</h1>
          <p>Step through animated request flows and understand what happens at each stage.</p>
        </div>
        <span className="sh-pill green-dot">Interactive</span>
      </div>

      {/* Scenario tabs */}
      <div className="arch2-tabs">
        {SCENARIOS.map((s, i) => (
          <button key={s.id}
            className={`arch2-tab${scenarioIdx === i ? ' active' : ''}`}
            onClick={() => changeScenario(i)}>
            {s.label}
          </button>
        ))}
      </div>

      {/* Main card */}
      <div className="sh-card arch2-card">

        {/* SVG diagram */}
        <div className="arch2-diagram">
          <ArchDiagram
            scenario={scenario}
            activeNodes={step.activeNodes}
            activeEdges={step.activeEdges}
          />
        </div>

        {/* Step explanation */}
        <div className="arch2-explain">
          <div className="arch2-step-header">
            <div className="arch2-step-num">Step {stepIdx + 1} / {scenario.steps.length}</div>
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
                : stepIdx >= scenario.steps.length - 1
                  ? <><Play size={12} fill="currentColor" /> Replay</>
                  : <><Play size={12} fill="currentColor" /> {stepIdx === 0 ? 'Play' : 'Resume'}</>
              }
            </button>

            <div className="arch2-step-btns">
              <button
                className="sh-btn-outline"
                style={{ padding: '7px 12px', fontSize: 10 }}
                disabled={stepIdx === 0}
                onClick={() => { setPlaying(false); setStepIdx(i => Math.max(0, i - 1)); }}
              >← Prev</button>
              <button
                className="sh-btn-outline"
                style={{ padding: '7px 12px', fontSize: 10 }}
                disabled={stepIdx >= scenario.steps.length - 1}
                onClick={() => { setPlaying(false); advance(); }}
              >Next →</button>
            </div>
          </div>

          {/* Step dots */}
          <div className="arch2-dots">
            {scenario.steps.map((_, i) => (
              <button
                key={i}
                className={`arch2-dot${stepIdx === i ? ' active' : ''}`}
                onClick={() => { setPlaying(false); setStepIdx(i); }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Deep-dive link */}
      <div style={{ marginTop: 14 }}>
        <button className="sh-btn-outline" style={{ fontSize: 11 }}
          onClick={() => navigate(scenario.learnPath)}>
          <BookOpen size={13} /> Go deeper — open full module
          <ArrowRight size={13} />
        </button>
      </div>

      <style>{`
        @keyframes dash-move {
          to { stroke-dashoffset: -16; }
        }
      `}</style>
    </AppShell>
  );
};

export default ArchitectureLab;
