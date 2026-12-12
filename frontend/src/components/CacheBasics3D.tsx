/**
 * CacheBasics3D — Isometric 3D simulation for Cache Basics module.
 * Uses React Three Fiber + Drei + GSAP.
 * Isometric fixed camera (no user rotation).
 * Packets animate between components for each step.
 */
import React, {
  useRef, useState, useEffect, useCallback, Suspense,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  OrthographicCamera, Text, RoundedBox, Cylinder,
  MeshWobbleMaterial, Html, Environment,
} from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import './CacheBasics3D.css';

// ── Color palette ──────────────────────────────────────────────────────────────
const PAL = {
  purple: '#7C5CFC',
  purpleD: '#5B3FD6',
  purpleL: '#EEE9FF',
  green: '#22c55e',
  greenD: '#16a34a',
  red: '#ef4444',
  redD: '#dc2626',
  orange: '#f97316',
  blue: '#3b82f6',
  floor: '#F0EEFF',
  floorGrid: '#C4B5FD',
  shadow: '#D1C4FF',
  text: '#24212B',
  textSec: '#716B7A',
  bg: '#F8F7FF',
};

// ── Step definitions ───────────────────────────────────────────────────────────
interface Step {
  id: number;
  label: string;
  description: string;
  packet: { from: string; to: string; color: string; label: string } | null;
  highlight: string[];
  cacheState: 'idle' | 'hit' | 'miss';
  serverLabel: string;
}

const STEPS: Step[] = [
  {
    id: 0, label: 'User Request',
    description: 'User sends a data request to the application server',
    packet: { from: 'user', to: 'server', color: PAL.purple, label: 'GET /data' },
    highlight: ['user', 'server'], cacheState: 'idle', serverLabel: 'App Server',
  },
  {
    id: 1, label: 'Check Cache',
    description: 'App server checks the cache (Redis) before hitting the database',
    packet: { from: 'server', to: 'cache', color: PAL.purple, label: 'LOOKUP' },
    highlight: ['server', 'cache'], cacheState: 'idle', serverLabel: 'App Server',
  },
  {
    id: 2, label: 'Cache Hit',
    description: 'Data found in cache — returned in under 1ms, no DB needed',
    packet: { from: 'cache', to: 'server', color: PAL.green, label: 'HIT <1ms' },
    highlight: ['cache', 'server', 'user'], cacheState: 'hit', serverLabel: 'App Server',
  },
  {
    id: 3, label: 'Cache Miss',
    description: 'Data not in cache — must query the database',
    packet: { from: 'server', to: 'db', color: PAL.red, label: 'QUERY' },
    highlight: ['server', 'db'], cacheState: 'miss', serverLabel: 'App Server',
  },
  {
    id: 4, label: 'Store & Return',
    description: 'DB result stored in cache for next request, then returned to user',
    packet: { from: 'db', to: 'server', color: PAL.green, label: 'DATA' },
    highlight: ['db', 'server', 'cache', 'user'], cacheState: 'idle', serverLabel: 'Stores result',
  },
];

// ── Isometric positions (x, y, z) ─────────────────────────────────────────────
const POSITIONS: Record<string, [number, number, number]> = {
  user:   [-3.5,  0,  1.5],
  server: [-0.5,  0,  0.5],
  cache:  [ 2.5,  0,  1.5],
  db:     [ 2.5,  0, -1.5],
};

// ── Animated packet ────────────────────────────────────────────────────────────
interface PacketProps {
  from: [number, number, number];
  to:   [number, number, number];
  color: string;
  label: string;
  onComplete: () => void;
}

const AnimatedPacket: React.FC<PacketProps> = ({ from, to, color, label, onComplete }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const [pos, setPos] = useState<[number, number, number]>([...from]);

  useEffect(() => {
    if (!meshRef.current) return;
    const obj = { x: from[0], y: from[1] + 0.3, z: from[2] };
    const tl = gsap.timeline({ onComplete });
    tl.to(obj, {
      x: to[0], y: to[1] + 0.3, z: to[2],
      duration: 1.1,
      ease: 'power2.inOut',
      onUpdate: () => {
        setPos([obj.x, obj.y, obj.z]);
      },
    });
    return () => { tl.kill(); };
  }, []);

  return (
    <mesh ref={meshRef} position={pos}>
      <sphereGeometry args={[0.18, 16, 16]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6} />
      <Html center distanceFactor={6} style={{ pointerEvents: 'none' }}>
        <div style={{
          background: color, color: 'white', fontSize: '8px', fontWeight: 800,
          padding: '2px 6px', borderRadius: '8px', whiteSpace: 'nowrap',
          boxShadow: '0 2px 8px rgba(0,0,0,0.3)', transform: 'translateY(-18px)',
        }}>
          {label}
        </div>
      </Html>
    </mesh>
  );
};

// ── Floor grid ────────────────────────────────────────────────────────────────
const FloorGrid: React.FC = () => (
  <group position={[0, -0.42, 0]}>
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[12, 8]} />
      <meshStandardMaterial color={PAL.floor} />
    </mesh>
    {/* grid lines */}
    {Array.from({ length: 13 }, (_, i) => i - 6).map(x => (
      <mesh key={`v${x}`} position={[x, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.02, 8]} />
        <meshStandardMaterial color={PAL.floorGrid} transparent opacity={0.4} />
      </mesh>
    ))}
    {Array.from({ length: 9 }, (_, i) => i - 4).map(z => (
      <mesh key={`h${z}`} position={[0, 0.001, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12, 0.02]} />
        <meshStandardMaterial color={PAL.floorGrid} transparent opacity={0.4} />
      </mesh>
    ))}
  </group>
);

// ── Component Node ────────────────────────────────────────────────────────────
interface NodeProps {
  id: string;
  position: [number, number, number];
  label: string;
  sublabel: string;
  type: 'user' | 'server' | 'cache' | 'db';
  highlight: boolean;
  cacheState?: 'idle' | 'hit' | 'miss';
}

const ComponentNode: React.FC<NodeProps> = ({
  id, position, label, sublabel, type, highlight, cacheState,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const prevHighlight = useRef(highlight);

  // Bounce on highlight change
  useEffect(() => {
    if (!groupRef.current) return;
    if (highlight && !prevHighlight.current) {
      gsap.fromTo(
        groupRef.current.position,
        { y: position[1] },
        { y: position[1] + 0.18, duration: 0.2, yoyo: true, repeat: 1, ease: 'power2.out' }
      );
    }
    prevHighlight.current = highlight;
  }, [highlight]);

  const color = (() => {
    if (!highlight) return '#8B7EC8';
    if (type === 'cache') {
      if (cacheState === 'hit') return PAL.green;
      if (cacheState === 'miss') return PAL.red;
    }
    return PAL.purple;
  })();

  const emissive = highlight ? color : '#3D3270';
  const emissiveIntensity = highlight ? 0.35 : 0.05;

  const H = type === 'db' ? 0.9 : type === 'cache' ? 1.1 : type === 'server' ? 1.0 : 0.85;
  const W = type === 'db' ? 1.1 : 1.3;

  return (
    <group ref={groupRef} position={position}>
      {/* Shadow blob */}
      <mesh position={[0, -0.4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ellipseGeometry args={[0.7, 0.4, 32]} />
        <meshStandardMaterial color={PAL.shadow} transparent opacity={0.3} />
      </mesh>

      {/* Main body */}
      <RoundedBox args={[W, H, 0.75]} radius={0.12} smoothness={4}>
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          roughness={0.3}
          metalness={0.1}
        />
      </RoundedBox>

      {/* Top face accent */}
      <mesh position={[0, H / 2 + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W - 0.1, 0.65]} />
        <meshStandardMaterial
          color={highlight ? 'white' : '#B8AAFF'}
          transparent opacity={0.15}
        />
      </mesh>

      {/* DB cylinder stack lines */}
      {type === 'db' && [0.15, 0, -0.15].map((y, i) => (
        <mesh key={i} position={[0, y, 0.38]}>
          <boxGeometry args={[0.9, 0.04, 0.02]} />
          <meshStandardMaterial color={highlight ? 'white' : '#B8AAFF'} transparent opacity={0.5} />
        </mesh>
      ))}

      {/* Server rack lines */}
      {type === 'server' && [0.2, 0, -0.2].map((y, i) => (
        <mesh key={i} position={[0, y, 0.38]}>
          <boxGeometry args={[1.0, 0.06, 0.02]} />
          <meshStandardMaterial color={highlight ? 'white' : '#B8AAFF'} transparent opacity={0.4} />
        </mesh>
      ))}

      {/* Cache cylinder top */}
      {type === 'cache' && (
        <mesh position={[0, H / 2 + 0.08, 0]}>
          <cylinderGeometry args={[0.45, 0.45, 0.16, 32]} />
          <meshStandardMaterial
            color={cacheState === 'hit' ? PAL.green : cacheState === 'miss' ? PAL.red : color}
            emissive={cacheState === 'hit' ? PAL.green : cacheState === 'miss' ? PAL.red : emissive}
            emissiveIntensity={highlight ? 0.5 : 0.1}
            roughness={0.2}
          />
        </mesh>
      )}

      {/* Status dot */}
      {highlight && (
        <mesh position={[W / 2 - 0.1, H / 2 + 0.05, 0.4]}>
          <sphereGeometry args={[0.1, 16, 16]} />
          <meshStandardMaterial
            color={cacheState === 'hit' ? PAL.green : cacheState === 'miss' ? PAL.red : PAL.orange}
            emissive={cacheState === 'hit' ? PAL.green : cacheState === 'miss' ? PAL.red : PAL.orange}
            emissiveIntensity={1.2}
          />
        </mesh>
      )}

      {/* Labels */}
      <Text
        position={[0, -H / 2 - 0.28, 0]}
        fontSize={0.22}
        color={highlight ? PAL.purple : PAL.text}
        fontWeight={800}
        anchorX="center"
        anchorY="middle"
        renderOrder={10}
      >
        {label}
      </Text>
      <Text
        position={[0, -H / 2 - 0.52, 0]}
        fontSize={0.15}
        color={PAL.textSec}
        anchorX="center"
        anchorY="middle"
        renderOrder={10}
      >
        {sublabel}
      </Text>
    </group>
  );
};

// ── Connection beam ───────────────────────────────────────────────────────────
const ConnectionBeam: React.FC<{
  from: [number, number, number];
  to:   [number, number, number];
  active: boolean;
  color: string;
}> = ({ from, to, active, color }) => {
  const ref = useRef<THREE.Mesh>(null);
  const mid: [number, number, number] = [
    (from[0] + to[0]) / 2,
    (from[1] + to[1]) / 2 + 0.05,
    (from[2] + to[2]) / 2,
  ];
  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  const len = Math.sqrt(dx * dx + dz * dz);
  const angle = Math.atan2(dz, dx);

  useFrame(({ clock }) => {
    if (ref.current && active) {
      (ref.current.material as THREE.MeshStandardMaterial).opacity =
        0.4 + 0.3 * Math.sin(clock.getElapsedTime() * 4);
    }
  });

  return (
    <mesh
      ref={ref}
      position={mid}
      rotation={[0, -angle + Math.PI / 2, Math.PI / 2]}
    >
      <cylinderGeometry args={[0.025, 0.025, len, 8]} />
      <meshStandardMaterial
        color={active ? color : '#C4B5FD'}
        emissive={active ? color : '#C4B5FD'}
        emissiveIntensity={active ? 0.6 : 0.05}
        transparent
        opacity={active ? 0.75 : 0.25}
      />
    </mesh>
  );
};

// ── Scene ─────────────────────────────────────────────────────────────────────
interface SceneProps {
  step: Step;
  onPacketDone: () => void;
  playing: boolean;
}

const Scene: React.FC<SceneProps> = ({ step, onPacketDone, playing }) => {
  const [packetKey, setPacketKey] = useState(0);
  const [showPacket, setShowPacket] = useState(false);

  useEffect(() => {
    setShowPacket(false);
    const t = setTimeout(() => {
      setShowPacket(true);
      setPacketKey(k => k + 1);
    }, 300);
    return () => clearTimeout(t);
  }, [step.id]);

  const nodes = [
    { id: 'user',   label: 'User',       sublabel: 'Browser / App', type: 'user'   as const },
    { id: 'server', label: step.serverLabel, sublabel: 'Business Logic', type: 'server' as const },
    { id: 'cache',  label: 'Redis Cache', sublabel: step.cacheState === 'hit' ? 'HIT <1ms' : step.cacheState === 'miss' ? 'MISS' : 'Memcached', type: 'cache' as const },
    { id: 'db',     label: 'Database',   sublabel: 'Source of Truth', type: 'db'     as const },
  ];

  const connections = [
    { from: POSITIONS.user,   to: POSITIONS.server, active: step.highlight.includes('user')   && step.highlight.includes('server'), color: PAL.purple },
    { from: POSITIONS.server, to: POSITIONS.cache,  active: step.highlight.includes('server') && step.highlight.includes('cache'),  color: step.cacheState === 'hit' ? PAL.green : step.cacheState === 'miss' ? PAL.red : PAL.purple },
    { from: POSITIONS.server, to: POSITIONS.db,     active: step.highlight.includes('server') && step.highlight.includes('db'),     color: PAL.red },
    { from: POSITIONS.cache,  to: POSITIONS.db,     active: false, color: PAL.textSec },
  ];

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.7} />
      <directionalLight position={[5, 8, 5]} intensity={1.2} castShadow />
      <directionalLight position={[-3, 4, -3]} intensity={0.4} color="#EEE9FF" />

      {/* Floor */}
      <FloorGrid />

      {/* Connection beams */}
      {connections.map((c, i) => (
        <ConnectionBeam key={i} from={c.from} to={c.to} active={c.active} color={c.color} />
      ))}

      {/* Component nodes */}
      {nodes.map(n => (
        <ComponentNode
          key={n.id}
          id={n.id}
          position={POSITIONS[n.id]}
          label={n.label}
          sublabel={n.sublabel}
          type={n.type}
          highlight={step.highlight.includes(n.id)}
          cacheState={n.id === 'cache' ? step.cacheState : 'idle'}
        />
      ))}

      {/* Animated packet */}
      {showPacket && step.packet && (
        <AnimatedPacket
          key={packetKey}
          from={POSITIONS[step.packet.from]}
          to={POSITIONS[step.packet.to]}
          color={step.packet.color}
          label={step.packet.label}
          onComplete={onPacketDone}
        />
      )}
    </>
  );
};

// ── Main component ────────────────────────────────────────────────────────────
const CacheBasics3D: React.FC = () => {
  const [stepIdx, setStepIdx] = useState(0);
  const [paused, setPaused]   = useState(false);
  const [packetDone, setPacketDone] = useState(false);

  const step = STEPS[stepIdx];

  const goTo = useCallback((i: number) => {
    setStepIdx(Math.max(0, Math.min(STEPS.length - 1, i)));
    setPaused(true);
    setPacketDone(false);
  }, []);

  const handlePacketDone = useCallback(() => setPacketDone(true), []);

  // Auto-advance
  useEffect(() => {
    if (paused) {
      const t = setTimeout(() => setPaused(false), 7000);
      return () => clearTimeout(t);
    }
    if (!packetDone) return;
    const t = setTimeout(() => {
      setStepIdx(i => (i + 1) % STEPS.length);
      setPacketDone(false);
    }, 1800);
    return () => clearTimeout(t);
  }, [paused, packetDone]);

  return (
    <div className="cb3d-wrapper">
      {/* 3D Canvas */}
      <div className="cb3d-canvas">
        <Canvas
          shadows
          gl={{ antialias: true, alpha: false }}
          style={{ background: PAL.bg }}
        >
          <OrthographicCamera
            makeDefault
            position={[8, 9, 8]}
            zoom={68}
            near={0.1}
            far={100}
          />
          <Suspense fallback={null}>
            <Scene
              step={step}
              onPacketDone={handlePacketDone}
              playing={!paused}
            />
          </Suspense>
        </Canvas>
      </div>

      {/* Info panel */}
      <div className="cb3d-info">
        <span className="cb3d-pill">{stepIdx + 1} / {STEPS.length}</span>
        <div className="cb3d-info-text">
          <span className="cb3d-step-label">{step.label}</span>
          <span className="cb3d-step-desc">{step.description}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="cb3d-controls">
        <button className="cb3d-ctrl-btn" onClick={() => goTo(stepIdx - 1)} disabled={stepIdx === 0} title="Previous">
          &#8592;
        </button>
        <button className="cb3d-ctrl-btn" onClick={() => { setStepIdx(0); setPacketDone(false); setPaused(false); }} title="Restart">
          &#8635;
        </button>
        <button
          className="cb3d-ctrl-btn cb3d-ctrl-btn--play"
          onClick={() => setPaused(p => !p)}
          title={paused ? 'Play' : 'Pause'}
        >
          {paused ? '▶' : '⏸'}
        </button>
        <button className="cb3d-ctrl-btn" onClick={() => goTo(stepIdx + 1)} disabled={stepIdx === STEPS.length - 1} title="Next">
          &#8594;
        </button>

        {/* Step dots */}
        <div className="cb3d-dots">
          {STEPS.map((_, i) => (
            <button
              key={i}
              className={`cb3d-dot${i === stepIdx ? ' cb3d-dot--active' : ''}`}
              onClick={() => goTo(i)}
              aria-label={`Step ${i + 1}`}
            />
          ))}
        </div>
      </div>

      {/* Cache state badge */}
      {step.cacheState !== 'idle' && (
        <div className={`cb3d-cache-badge cb3d-cache-badge--${step.cacheState}`}>
          Cache {step.cacheState === 'hit' ? 'HIT' : 'MISS'}
        </div>
      )}
    </div>
  );
};

export default CacheBasics3D;
