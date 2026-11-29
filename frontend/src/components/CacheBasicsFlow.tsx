import React, { useCallback, useEffect, useState } from 'react';
import {
  ReactFlow,
  Background,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  Handle,
  Position,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import './CacheBasicsFlow.css';

// ── Color tokens ──────────────────────────────────────────────────────────────
const C = {
  primary:   '#7C5CFC',
  primaryBg: '#EEE9FF',
  border:    '#E5E0EF',
  text:      '#24212B',
  textSec:   '#716B7A',
  card:      '#ffffff',
  green:     '#22c55e',
  greenBg:   '#dcfce7',
  red:       '#DC2626',
  redBg:     '#FEE2E2',
  bg:        '#F0EEFF',
};

// ── Step definitions ──────────────────────────────────────────────────────────
// clickNodeStep: maps node id -> which step index clicking it jumps to
const STEPS = [
  {
    label: 'Request',
    description: 'User requests data from the application server',
    activeNodes: ['user', 'server'],
    animatedEdges: ['user-server'],
    edgeColor: { 'user-server': C.primary },
    serverLabel: 'App Server',
    clickNodeStep: { user: 0, server: 0, cache: 1, db: 3 },
  },
  {
    label: 'Check Cache',
    description: 'App checks Redis / Memcached before touching the database',
    activeNodes: ['server', 'cache'],
    animatedEdges: ['server-cache'],
    edgeColor: { 'server-cache': C.primary },
    serverLabel: 'App Server',
    clickNodeStep: { user: 0, server: 1, cache: 2, db: 3 },
  },
  {
    label: 'Cache Hit',
    description: 'Data found in cache - returned in under 1ms',
    activeNodes: ['cache', 'server', 'user'],
    animatedEdges: ['cache-server', 'server-user'],
    edgeColor: { 'cache-server': C.green, 'server-user': C.green },
    serverLabel: 'App Server',
    cacheHit: true,
    clickNodeStep: { user: 0, server: 2, cache: 2, db: 3 },
  },
  {
    label: 'Cache Miss',
    description: 'Not in cache - must query the database',
    activeNodes: ['server', 'db'],
    animatedEdges: ['server-db'],
    edgeColor: { 'server-db': C.red },
    serverLabel: 'App Server',
    cacheMiss: true,
    clickNodeStep: { user: 0, server: 3, cache: 1, db: 4 },
  },
  {
    label: 'Store & Return',
    description: 'Save result in cache for next time, then return to user',
    activeNodes: ['db', 'cache', 'server', 'user'],
    animatedEdges: ['db-server', 'server-cache', 'server-user'],
    edgeColor: { 'db-server': C.green, 'server-cache': C.primary, 'server-user': C.green },
    serverLabel: 'Stores in cache',
    clickNodeStep: { user: 4, server: 4, cache: 4, db: 4 },
  },
];

// ── Custom Node ───────────────────────────────────────────────────────────────
interface FlowNodeData {
  label: string;
  sublabel?: string;
  icon: React.ReactNode;
  active?: boolean;
  hit?: boolean;
  miss?: boolean;
  [key: string]: unknown;
}

const FlowNode = ({ data }: { data: FlowNodeData }) => {
  const borderColor = data.miss ? C.red : data.hit ? C.green : data.active ? C.primary : C.border;
  const bg          = data.miss ? C.redBg : data.hit ? C.greenBg : data.active ? C.primaryBg : C.card;
  const shadow      = data.active
    ? `0 0 0 3px ${data.miss ? 'rgba(220,38,38,0.2)' : data.hit ? 'rgba(34,197,94,0.2)' : 'rgba(124,92,252,0.2)'}, 0 8px 24px rgba(124,92,252,0.15)`
    : '0 2px 8px rgba(0,0,0,0.06)';

  return (
    <>
      <Handle type="target" position={Position.Left}   id="left"   style={{ opacity: 0 }} />
      <Handle type="target" position={Position.Top}    id="top"    style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Right}  id="right"  style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Bottom} id="bottom" style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Left}   id="left-s" style={{ opacity: 0 }} />
      <Handle type="target" position={Position.Right}  id="right-t" style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Top}    id="top-s"  style={{ opacity: 0 }} />
      <Handle type="target" position={Position.Bottom} id="bottom-t" style={{ opacity: 0 }} />
      <div
        className={`flow-node${data.active ? ' flow-node--active' : ''}`}
        style={{ background: bg, border: `2px solid ${borderColor}`, boxShadow: shadow, cursor: 'pointer' }}
      >
        <div className="flow-node__icon">{data.icon}</div>
        <div className="flow-node__label" style={{ color: data.active ? borderColor : C.text }}>{data.label}</div>
        {data.sublabel && <div className="flow-node__sublabel">{data.sublabel}</div>}
        {data.active && <div className="flow-node__pulse" style={{ background: borderColor }} />}
        {!data.active && <div className="flow-node__tap-hint" />}
      </div>
    </>
  );
};

const nodeTypes = { flowNode: FlowNode };

// ── SVG Icons ─────────────────────────────────────────────────────────────────
const UserSVG = (active: boolean) => (
  <svg width="28" height="34" viewBox="0 0 44 52" fill="none">
    <circle cx="22" cy="14" r="10" fill={active ? C.primary : C.primaryBg} stroke={active ? C.primary : '#C4B5FD'} strokeWidth="2"/>
    <path d="M4 46c0-9.941 8.059-18 18-18s18 8.059 18 18" fill={active ? C.primaryBg : '#F5F3FF'} stroke={active ? C.primary : '#C4B5FD'} strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

const ServerSVG = (active: boolean) => (
  <svg width="32" height="32" viewBox="0 0 48 48" fill="none">
    <rect x="4" y="8"  width="40" height="10" rx="3" fill={active ? C.primary : C.primaryBg} stroke={active ? C.primary : '#C4B5FD'} strokeWidth="1.5"/>
    <rect x="4" y="22" width="40" height="10" rx="3" fill={active ? C.primaryBg : '#F5F3FF'} stroke={active ? C.primary : '#C4B5FD'} strokeWidth="1.5"/>
    <rect x="4" y="36" width="40" height="10" rx="3" fill={active ? C.primaryBg : '#F5F3FF'} stroke={active ? C.primary : '#C4B5FD'} strokeWidth="1.5"/>
    <circle cx="36" cy="13" r="2" fill={active ? 'white' : C.primary}/>
  </svg>
);

const CacheSVG = (active: boolean, hit?: boolean, miss?: boolean) => {
  const color = miss ? C.red : hit ? C.green : active ? C.primary : '#C4B5FD';
  const bg    = miss ? C.redBg : hit ? C.greenBg : active ? C.primaryBg : '#F9F8FF';
  return (
    <svg width="32" height="36" viewBox="0 0 48 52" fill="none">
      <ellipse cx="24" cy="10" rx="20" ry="7" fill={active ? color : bg} stroke={color} strokeWidth="2"/>
      <rect x="4" y="10" width="40" height="28" fill={bg} stroke={color} strokeWidth="2"/>
      <ellipse cx="24" cy="38" rx="20" ry="7" fill={bg} stroke={color} strokeWidth="2"/>
      {active && <line x1="14" y1="22" x2="34" y2="22" stroke={color} strokeWidth="2" strokeLinecap="round"/>}
    </svg>
  );
};

const DatabaseSVG = (active: boolean) => (
  <svg width="32" height="36" viewBox="0 0 44 52" fill="none">
    <ellipse cx="22" cy="10" rx="18" ry="6" fill={active ? '#22c55e' : '#dcfce7'} stroke={active ? '#16a34a' : '#86efac'} strokeWidth="2"/>
    <rect x="4" y="10" width="36" height="28" fill={active ? '#f0fdf4' : '#f9fffe'} stroke={active ? '#16a34a' : '#86efac'} strokeWidth="2"/>
    <ellipse cx="22" cy="38" rx="18" ry="6" fill={active ? '#dcfce7' : '#f0fff4'} stroke={active ? '#16a34a' : '#86efac'} strokeWidth="2"/>
  </svg>
);

// ── Node positions — responsive ───────────────────────────────────────────────
// We use a compact layout that works on both mobile and desktop
// Desktop: horizontal with cache top-right, db bottom-right
// We keep it simple: left->right flow with cache/db stacked on right
const getPositions = () => {
  const mobile = typeof window !== 'undefined' && window.innerWidth < 600;
  if (mobile) {
    return {
      user:   { x: 10,  y: 110 },
      server: { x: 150, y: 110 },
      cache:  { x: 300, y: 10  },
      db:     { x: 300, y: 230 },
    };
  }
  return {
    user:   { x: 20,  y: 150 },
    server: { x: 210, y: 150 },
    cache:  { x: 430, y: 20  },
    db:     { x: 430, y: 290 },
  };
};

// ── Build nodes ───────────────────────────────────────────────────────────────
function buildNodes(step: typeof STEPS[0]): Node[] {
  const isActive = (id: string) => step.activeNodes.includes(id);
  const pos = getPositions();
  return [
    {
      id: 'user', type: 'flowNode', position: pos.user,
      data: { label: 'User', sublabel: 'Browser / App', icon: UserSVG(isActive('user')), active: isActive('user') },
    },
    {
      id: 'server', type: 'flowNode', position: pos.server,
      data: { label: step.serverLabel || 'App Server', sublabel: 'Business logic', icon: ServerSVG(isActive('server')), active: isActive('server') },
    },
    {
      id: 'cache', type: 'flowNode', position: pos.cache,
      data: { label: 'Cache',
              sublabel: step.cacheHit ? 'HIT - <1ms' : step.cacheMiss ? 'MISS' : 'Redis',
              icon: CacheSVG(isActive('cache'), step.cacheHit, step.cacheMiss),
              active: isActive('cache'), hit: !!step.cacheHit, miss: !!step.cacheMiss },
    },
    {
      id: 'db', type: 'flowNode', position: pos.db,
      data: { label: 'Database', sublabel: 'Source of truth', icon: DatabaseSVG(isActive('db')), active: isActive('db') },
    },
  ];
}

// ── Build edges ───────────────────────────────────────────────────────────────
function buildEdges(step: typeof STEPS[0]): Edge[] {
  // server→cache goes top-right diagonal; cache→server comes back left→right
  // server→db and db→server use right/left handles so they go around the outside,
  // never crossing the server↔cache path.
  const defs = [
    { id: 'user-server',  source: 'user',   target: 'server', label: 'request',  sourceHandle: 'right',    targetHandle: 'left',    type: 'smoothstep' },
    { id: 'server-user',  source: 'server', target: 'user',   label: 'response', sourceHandle: 'left',     targetHandle: 'right',   type: 'smoothstep' },
    // server→cache: exit top of server, enter left of cache (goes up-right, no overlap with db path)
    { id: 'server-cache', source: 'server', target: 'cache',  label: 'lookup',   sourceHandle: 'top-s',    targetHandle: 'left',    type: 'smoothstep' },
    // cache→server: exit left of cache, enter right of server
    { id: 'cache-server', source: 'cache',  target: 'server', label: 'hit',      sourceHandle: 'left',     targetHandle: 'right',   type: 'smoothstep' },
    // server→db: exit bottom of server, enter left of db (goes down-right)
    { id: 'server-db',    source: 'server', target: 'db',     label: 'query',    sourceHandle: 'bottom',   targetHandle: 'left',    type: 'smoothstep' },
    // db→server: exit left of db, enter right of server
    { id: 'db-server',    source: 'db',     target: 'server', label: 'data',     sourceHandle: 'left',     targetHandle: 'right',   type: 'smoothstep' },
  ];
  return defs.map(def => {
    const on    = step.animatedEdges.includes(def.id);
    const color = (step.edgeColor as unknown as Record<string, string>)?.[def.id] ?? C.border;
    return {
      id: def.id, source: def.source, target: def.target,
      sourceHandle: def.sourceHandle,
      targetHandle: def.targetHandle,
      label: on ? def.label : '',
      animated: on,
      style: { stroke: on ? color : C.border, strokeWidth: on ? 2.5 : 1.5, opacity: on ? 1 : 0.3 },
      labelStyle: { fontSize: 10, fontWeight: 700, fill: color },
      labelBgStyle: { fill: C.bg, fillOpacity: 0.9, rx: 4 },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: on ? color : C.border,
        width: on ? 16 : 12, height: on ? 16 : 12,
      },
      type: def.type || 'smoothstep',
    };
  });
}

// ── Main component ────────────────────────────────────────────────────────────
const CacheBasicsFlow: React.FC = () => {
  const [stepIdx, setStepIdx]   = useState(0);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [paused, setPaused]     = useState(false);

  // React Flow's onNodeClick — receives the node object, id is node.id
  const handleNodeClick = useCallback((_event: React.MouseEvent, node: Node) => {
    const target = STEPS[stepIdx].clickNodeStep[node.id as keyof typeof STEPS[0]['clickNodeStep']];
    if (target !== undefined) {
      setStepIdx(target);
      setPaused(true);
    }
  }, [stepIdx]);

  // Rebuild graph whenever step changes
  useEffect(() => {
    setNodes(buildNodes(STEPS[stepIdx]));
    setEdges(buildEdges(STEPS[stepIdx]));
  }, [stepIdx]);

  // Auto-play (resumes after 6s of inactivity)
  useEffect(() => {
    if (paused) {
      const t = setTimeout(() => setPaused(false), 6000);
      return () => clearTimeout(t);
    }
    const iv = setInterval(() => setStepIdx(i => (i + 1) % STEPS.length), 2800);
    return () => clearInterval(iv);
  }, [paused]);

  const goTo = (i: number) => { setStepIdx(i); setPaused(true); };

  const step = STEPS[stepIdx];

  return (
    <div className="cbf-wrapper">
      <div className="cbf-tap-hint">Tap any node to jump to that step</div>

      <div className="cbf-graph">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          onNodeClick={handleNodeClick}
          fitView
          fitViewOptions={{ padding: 0.28 }}
          panOnDrag={false}
          panOnScroll={false}
          zoomOnScroll={false}
          zoomOnPinch={false}
          zoomOnDoubleClick={false}
          preventScrolling={false}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          minZoom={0.5}
          maxZoom={1}
          proOptions={{ hideAttribution: true }}
        >
          <Background color={C.border} gap={20} size={1} />
        </ReactFlow>
      </div>

      <div className="cbf-info">
        <span className="cbf-info__pill">{stepIdx + 1} / {STEPS.length}</span>
        <div className="cbf-info__content">
          <span className="cbf-info__label">{step.label}</span>
          <span className="cbf-info__desc">{step.description}</span>
        </div>
      </div>

      <div className="cbf-nav">
        <button className="cbf-nav__btn" onClick={() => goTo(stepIdx - 1)} disabled={stepIdx === 0}>
          &#8592; Prev
        </button>
        <div className="cbf-nav__dots">
          {STEPS.map((_, i) => (
            <button key={i}
              className={`cbf-nav__dot${i === stepIdx ? ' cbf-nav__dot--active' : ''}`}
              onClick={() => goTo(i)} aria-label={`Step ${i + 1}`} />
          ))}
        </div>
        <button className="cbf-nav__btn" onClick={() => goTo(stepIdx + 1)} disabled={stepIdx === STEPS.length - 1}>
          Next &#8594;
        </button>
      </div>
    </div>
  );
};

export default CacheBasicsFlow;
