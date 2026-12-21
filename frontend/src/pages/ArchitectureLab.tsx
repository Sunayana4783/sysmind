import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity, ArrowRight, BookOpen, Cpu, GitBranch,
  Play, Sparkles, Users, Zap,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import './ArchitectureLab.css';

// ── Scenario definitions ──────────────────────────────────────────────────
const SCENARIOS = [
  {
    id: 'load-balancing',
    label: 'Round robin load balancing',
    middleLabel: 'Load Balancer',
    middleSub: 'Distribute traffic',
    serverLabels: ['Server 01', 'Server 02', 'Server 03'],
    connLabel: 'Route',
    tip: 'A load balancer distributes incoming requests across multiple servers to prevent overload and improve availability.',
    path: '/learning/hld/load-balancing',
  },
  {
    id: 'api-gateway',
    label: 'API gateway with microservices',
    middleLabel: 'API Gateway',
    middleSub: 'Route request',
    serverLabels: ['User service', 'Order service', 'Payment service'],
    connLabel: 'Route',
    tip: 'An API Gateway acts as a single entry point, routing requests to the appropriate microservice based on the path.',
    path: '/learning/hld/api-gateway',
  },
  {
    id: 'caching',
    label: 'Cache-aside request flow',
    middleLabel: 'Cache Layer',
    middleSub: 'Check cache',
    serverLabels: ['App Server', 'Redis Cache', 'Database'],
    connLabel: 'MISS',
    tip: 'In cache-aside, the application checks the cache first. On a miss it fetches from the DB and populates the cache.',
    path: '/learning/hld/caching',
  },
];

// ── Architecture canvas ───────────────────────────────────────────────────
const ArchCanvas: React.FC<{
  scenario: typeof SCENARIOS[0];
  running: boolean;
}> = ({ scenario, running }) => (
  <div className="arch-canvas">
    <div className="arch-canvas-grid" />
    <div className="arch-flow">

      {/* Client node */}
      <div className={`arch-node arch-node--client${running ? ' pulse' : ''}`}>
        <div className="arch-node-icon arch-node-icon--violet"><Users size={18} /></div>
        <b>Client</b>
        <small>Incoming request</small>
      </div>

      {/* Connector 1 */}
      <div className={`arch-connector${running ? ' active' : ''}`}>
        <span>HTTPS</span>
        <i />
      </div>

      {/* Middle node (LB / Gateway / Cache) */}
      <div className={`arch-node arch-node--gateway${running ? ' pulse' : ''}`}>
        <div className="arch-node-icon arch-node-icon--blue"><GitBranch size={18} /></div>
        <b>{scenario.middleLabel}</b>
        <small>{scenario.middleSub}</small>
      </div>

      {/* Connector 2 */}
      <div className={`arch-connector${running ? ' active' : ''}`}>
        <span>{scenario.connLabel}</span>
        <i />
      </div>

      {/* Server stack */}
      <div className="arch-server-stack">
        {scenario.serverLabels.map((name, idx) => (
          <div
            key={name}
            className={`arch-node arch-node--server${running ? ` pulse delay-${idx}` : ''}`}
          >
            <div className="arch-node-icon arch-node-icon--green"><Cpu size={15} /></div>
            <div>
              <b>{name}</b>
              <small>Healthy</small>
            </div>
          </div>
        ))}
      </div>
    </div>

    {/* Legend */}
    <div className="arch-legend">
      <span><i className="arch-dot" /> Active connection</span>
      <span><i className="arch-dot arch-dot--dim" /> Idle connection</span>
      <span>Drag and drop is not enabled in this prototype</span>
    </div>
  </div>
);

// ── Page ──────────────────────────────────────────────────────────────────
const ArchitectureLab: React.FC = () => {
  const navigate = useNavigate();
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [running, setRunning]         = useState(false);

  const scenario = SCENARIOS[scenarioIdx];

  const handleScenarioChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setScenarioIdx(Number(e.target.value));
    setRunning(false);
  };

  return (
    <AppShell activePage="Architecture lab">
      {/* Heading */}
      <div className="sh-page-heading">
        <div>
          <span className="sh-eyebrow">HANDS-ON PLAYGROUND</span>
          <h1>Architecture lab</h1>
          <p>Explore how system components communicate. Select a pattern and run a sample request flow.</p>
        </div>
        <span className="sh-pill green-dot">Interactive lab</span>
      </div>

      {/* Main card */}
      <div className="sh-card arch-lab-card">

        {/* Toolbar */}
        <div className="arch-toolbar">
          <div>
            <span className="sh-eyebrow">SCENARIO</span>
            <select
              className="arch-select"
              value={scenarioIdx}
              onChange={handleScenarioChange}
            >
              {SCENARIOS.map((s, i) => (
                <option key={s.id} value={i}>{s.label}</option>
              ))}
            </select>
          </div>
          <button
            className={`sh-btn-primary sm${running ? ' arch-running' : ''}`}
            onClick={() => setRunning(r => !r)}
          >
            {running
              ? <><Activity size={14} /> Flow running</>
              : <><Play size={13} fill="currentColor" /> Run request flow</>}
          </button>
        </div>

        {/* Canvas */}
        <ArchCanvas scenario={scenario} running={running} />

        {/* Request inspector */}
        <div className="arch-inspector">
          <div>
            <b style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 10 }}>
              <Activity size={15} /> Request inspector
            </b>
            <p style={{ fontSize: 9, color: 'var(--sh-muted)', margin: '6px 0 0', lineHeight: 1.5 }}>
              {running
                ? 'Request completed successfully. The selected pattern routed traffic to a healthy service.'
                : 'Run the flow to see a sample request move through the architecture.'}
            </p>
          </div>
          <div className="arch-stats">
            <div>
              <small>LATENCY</small>
              <b>{running ? '24 ms' : '—'}</b>
            </div>
            <div>
              <small>STATUS</small>
              <b style={{ color: running ? '#79d9b2' : 'inherit' }}>{running ? '200 OK' : 'Waiting'}</b>
            </div>
            <div>
              <small>ROUTED TO</small>
              <b>{running ? scenario.serverLabels[1] : '—'}</b>
            </div>
          </div>
        </div>
      </div>

      {/* Tip card */}
      <div className="sh-tip-card">
        <Sparkles size={16} />
        <div>
          <b>Learning tip</b>
          <p>{scenario.tip}</p>
        </div>
      </div>

      {/* Quick links to full module */}
      <div className="arch-quick-links">
        <p style={{ fontSize: 10, color: 'var(--sh-muted)', marginBottom: 10 }}>
          Go deeper — open the full module for this scenario:
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {SCENARIOS.map(s => (
            <button key={s.id} className="sh-btn-outline"
              style={{ fontSize: 10, padding: '7px 12px' }}
              onClick={() => navigate(s.path)}>
              <BookOpen size={12} /> {s.label.split(' ').slice(0, 2).join(' ')}
              <ArrowRight size={12} />
            </button>
          ))}
        </div>
      </div>
    </AppShell>
  );
};

export default ArchitectureLab;
