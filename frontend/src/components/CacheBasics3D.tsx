/**
 * CacheBasics3D — Isometric 3D simulation for Cache Basics module.
 * Uses React Three Fiber + Drei + GSAP.
 * Isometric fixed camera (no user rotation).
 */
import React, {
  useRef, useState, useEffect, useCallback, Suspense, Component,
  type ErrorInfo, type ReactNode,
} from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrthographicCamera, RoundedBox, Html, Text } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import './CacheBasics3D.css';

// ── Error boundary — prevents blank page on WebGL failure ─────────────────────
interface EBState { hasError: boolean; error?: string; }
class ThreeErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, EBState> {
  constructor(props: any) { super(props); this.state = { hasError: false }; }
  static getDerivedStateFromError(e: Error): EBState { return { hasError: true, error: e.message }; }
  componentDidCatch(e: Error, _: ErrorInfo) { console.error('[CacheBasics3D]', e); }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

// ── Color palette ──────────────────────────────────────────────────────────────
const PAL = {
  purple: '#7C5CFC', purpleD: '#5B3FD6', purpleL: '#EEE9FF',
  green: '#22c55e',  red: '#ef4444',    orange: '#f97316',
  floor: '#F0EEFF',  floorGrid: '#C4B5FD', shadow: '#D1C4FF',
  text: '#24212B',   textSec: '#716B7A', bg: '#F8F7FF',
};

// ── Steps ──────────────────────────────────────────────────────────────────────
interface Step {
  id: number; label: string; description: string;
  packet: { from: string; to: string; color: string; label: string } | null;
  highlight: string[]; cacheState: 'idle' | 'hit' | 'miss'; serverLabel: string;
}
const STEPS: Step[] = [
  { id:0, label:'User Request',  description:'User sends a data request to the application server', packet:{ from:'user', to:'server', color:PAL.purple, label:'GET /data' }, highlight:['user','server'], cacheState:'idle', serverLabel:'App Server' },
  { id:1, label:'Check Cache',   description:'App server checks Redis before hitting the database', packet:{ from:'server', to:'cache', color:PAL.purple, label:'LOOKUP' }, highlight:['server','cache'], cacheState:'idle', serverLabel:'App Server' },
  { id:2, label:'Cache Hit',     description:'Data found in cache — returned in under 1ms, no DB needed', packet:{ from:'cache', to:'server', color:PAL.green, label:'HIT <1ms' }, highlight:['cache','server','user'], cacheState:'hit', serverLabel:'App Server' },
  { id:3, label:'Cache Miss',    description:'Data not in cache — must query the database', packet:{ from:'server', to:'db', color:PAL.red, label:'QUERY' }, highlight:['server','db'], cacheState:'miss', serverLabel:'App Server' },
  { id:4, label:'Store & Return',description:'DB result stored in cache for next request, then returned to user', packet:{ from:'db', to:'server', color:PAL.green, label:'DATA' }, highlight:['db','server','cache','user'], cacheState:'idle', serverLabel:'Stores result' },
];

// ── Node positions ─────────────────────────────────────────────────────────────
const POS: Record<string, [number, number, number]> = {
  user:   [-3.2, 0,  1.2],
  server: [-0.4, 0,  0.3],
  cache:  [ 2.4, 0,  1.2],
  db:     [ 2.4, 0, -1.4],
};

// ── Animated packet ────────────────────────────────────────────────────────────
const AnimatedPacket: React.FC<{
  from: [number,number,number]; to: [number,number,number];
  color: string; label: string; onComplete: ()=>void;
}> = ({ from, to, color, label, onComplete }) => {
  const [pos, setPos] = useState<[number,number,number]>([from[0], from[1]+0.5, from[2]]);
  const tl = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    const obj = { x: from[0], y: from[1]+0.5, z: from[2] };
    tl.current = gsap.timeline({ onComplete });
    tl.current.to(obj, {
      x: to[0], y: to[1]+0.5, z: to[2],
      duration: 1.1, ease: 'power2.inOut',
      onUpdate: () => setPos([obj.x, obj.y, obj.z]),
    });
    return () => { tl.current?.kill(); };
  }, []);

  return (
    <mesh position={pos}>
      <sphereGeometry args={[0.16, 14, 14]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} />
      <Html center distanceFactor={5} style={{ pointerEvents:'none' }}>
        <div style={{
          background: color, color:'white', fontSize:'8px', fontWeight:800,
          padding:'2px 7px', borderRadius:'8px', whiteSpace:'nowrap',
          boxShadow:'0 2px 8px rgba(0,0,0,0.25)', transform:'translateY(-20px)',
          fontFamily:'system-ui,sans-serif',
        }}>{label}</div>
      </Html>
    </mesh>
  );
};

// ── Floor ──────────────────────────────────────────────────────────────────────
const Floor: React.FC = () => (
  <group position={[0, -0.5, 0]}>
    <mesh rotation={[-Math.PI/2, 0, 0]}>
      <planeGeometry args={[11, 7]} />
      <meshStandardMaterial color={PAL.floor} />
    </mesh>
    {[-5,-4,-3,-2,-1,0,1,2,3,4,5].map(x => (
      <mesh key={`v${x}`} position={[x,0.001,0]} rotation={[-Math.PI/2,0,0]}>
        <planeGeometry args={[0.018,7]} />
        <meshStandardMaterial color={PAL.floorGrid} transparent opacity={0.35} />
      </mesh>
    ))}
    {[-3,-2,-1,0,1,2,3].map(z => (
      <mesh key={`h${z}`} position={[0,0.001,z]} rotation={[-Math.PI/2,0,0]}>
        <planeGeometry args={[11,0.018]} />
        <meshStandardMaterial color={PAL.floorGrid} transparent opacity={0.35} />
      </mesh>
    ))}
  </group>
);

// ── Connection beam ────────────────────────────────────────────────────────────
const Beam: React.FC<{
  a: [number,number,number]; b: [number,number,number];
  active: boolean; color: string;
}> = ({ a, b, active, color }) => {
  const ref = useRef<THREE.Mesh>(null);
  const mid: [number,number,number] = [(a[0]+b[0])/2, (a[1]+b[1])/2+0.05, (a[2]+b[2])/2];
  const dx = b[0]-a[0], dz = b[2]-a[2];
  const len = Math.sqrt(dx*dx+dz*dz);
  const angle = Math.atan2(dz,dx);

  useFrame(({ clock }) => {
    if (ref.current && active) {
      const mat = ref.current.material as THREE.MeshStandardMaterial;
      mat.opacity = 0.35 + 0.3*Math.sin(clock.getElapsedTime()*5);
    }
  });

  return (
    <mesh ref={ref} position={mid} rotation={[0, -angle+Math.PI/2, Math.PI/2]}>
      <cylinderGeometry args={[0.022,0.022,len,8]} />
      <meshStandardMaterial
        color={active ? color : '#C4B5FD'}
        emissive={active ? color : '#9b8dcc'}
        emissiveIntensity={active ? 0.7 : 0.05}
        transparent opacity={active ? 0.8 : 0.22}
      />
    </mesh>
  );
};

// ── Component node ────────────────────────────────────────────────────────────
const Node3D: React.FC<{
  id: string; position: [number,number,number];
  label: string; sublabel: string; type: 'user'|'server'|'cache'|'db';
  highlight: boolean; cacheState?: 'idle'|'hit'|'miss';
}> = ({ id, position, label, sublabel, type, highlight, cacheState }) => {
  const gRef = useRef<THREE.Group>(null);
  const prevHL = useRef(highlight);

  useEffect(() => {
    if (!gRef.current) return;
    if (highlight && !prevHL.current) {
      gsap.fromTo(gRef.current.position,
        { y: position[1] },
        { y: position[1]+0.2, duration:0.18, yoyo:true, repeat:1, ease:'power2.out' }
      );
    }
    prevHL.current = highlight;
  }, [highlight]);

  const bodyColor = (() => {
    if (!highlight) return '#8B7EC8';
    if (type==='cache' && cacheState==='hit')  return PAL.green;
    if (type==='cache' && cacheState==='miss') return PAL.red;
    return PAL.purple;
  })();

  const H = type==='db' ? 0.85 : type==='cache' ? 1.05 : type==='server' ? 0.95 : 0.8;
  const W = type==='db' ? 1.05 : 1.25;

  return (
    <group ref={gRef} position={position}>
      {/* shadow */}
      <mesh position={[0,-H/2-0.08,0]} rotation={[-Math.PI/2,0,0]}>
        <ellipseGeometry args={[0.65,0.38,32]} />
        <meshStandardMaterial color={PAL.shadow} transparent opacity={0.28} />
      </mesh>

      {/* body */}
      <RoundedBox args={[W, H, 0.72]} radius={0.11} smoothness={4}>
        <meshStandardMaterial
          color={bodyColor}
          emissive={highlight ? bodyColor : '#3D3270'}
          emissiveIntensity={highlight ? 0.3 : 0.04}
          roughness={0.28} metalness={0.08}
        />
      </RoundedBox>

      {/* top face shine */}
      <mesh position={[0,H/2+0.01,0]} rotation={[-Math.PI/2,0,0]}>
        <planeGeometry args={[W-0.1,0.6]} />
        <meshStandardMaterial color="white" transparent opacity={highlight ? 0.18 : 0.08} />
      </mesh>

      {/* DB lines */}
      {type==='db' && [0.12,0,-0.12].map((y,i) => (
        <mesh key={i} position={[0,y,0.37]}>
          <boxGeometry args={[0.85,0.04,0.015]} />
          <meshStandardMaterial color="white" transparent opacity={highlight ? 0.55 : 0.3} />
        </mesh>
      ))}

      {/* Server rack lines */}
      {type==='server' && [0.18,0,-0.18].map((y,i) => (
        <mesh key={i} position={[0,y,0.37]}>
          <boxGeometry args={[0.95,0.055,0.015]} />
          <meshStandardMaterial color="white" transparent opacity={highlight ? 0.5 : 0.25} />
        </mesh>
      ))}

      {/* Cache cylinder cap */}
      {type==='cache' && (
        <mesh position={[0,H/2+0.09,0]}>
          <cylinderGeometry args={[0.42,0.42,0.14,32]} />
          <meshStandardMaterial
            color={cacheState==='hit' ? PAL.green : cacheState==='miss' ? PAL.red : bodyColor}
            emissive={cacheState==='hit' ? PAL.green : cacheState==='miss' ? PAL.red : bodyColor}
            emissiveIntensity={highlight ? 0.55 : 0.08}
            roughness={0.2}
          />
        </mesh>
      )}

      {/* Status dot */}
      {highlight && (
        <mesh position={[W/2-0.08, H/2+0.04, 0.37]}>
          <sphereGeometry args={[0.09,16,16]} />
          <meshStandardMaterial
            color={cacheState==='hit' ? PAL.green : cacheState==='miss' ? PAL.red : PAL.orange}
            emissive={cacheState==='hit' ? PAL.green : cacheState==='miss' ? PAL.red : PAL.orange}
            emissiveIntensity={1.5}
          />
        </mesh>
      )}

      {/* Labels */}
      <Text position={[0,-H/2-0.26,0]} fontSize={0.21} color={highlight ? PAL.purple : PAL.text}
        fontWeight={800} anchorX="center" anchorY="middle" renderOrder={10}>{label}</Text>
      <Text position={[0,-H/2-0.49,0]} fontSize={0.14} color={PAL.textSec}
        anchorX="center" anchorY="middle" renderOrder={10}>{sublabel}</Text>
    </group>
  );
};

// ── Scene ──────────────────────────────────────────────────────────────────────
const Scene: React.FC<{ step: Step; onPacketDone: ()=>void }> = ({ step, onPacketDone }) => {
  const [packetKey, setPacketKey] = useState(0);
  const [showPacket, setShowPacket] = useState(false);

  useEffect(() => {
    setShowPacket(false);
    const t = setTimeout(() => { setShowPacket(true); setPacketKey(k=>k+1); }, 350);
    return () => clearTimeout(t);
  }, [step.id]);

  const nodes = [
    { id:'user',   label:'User',              sublabel:'Browser / App',                       type:'user'   as const },
    { id:'server', label:step.serverLabel,    sublabel:'Business Logic',                      type:'server' as const },
    { id:'cache',  label:'Redis Cache',       sublabel:step.cacheState==='hit'?'HIT <1ms':step.cacheState==='miss'?'MISS':'Memcached', type:'cache' as const },
    { id:'db',     label:'Database',          sublabel:'Source of Truth',                     type:'db'     as const },
  ];

  const beams = [
    { a:POS.user,   b:POS.server, active:step.highlight.includes('user')   && step.highlight.includes('server'), color:PAL.purple },
    { a:POS.server, b:POS.cache,  active:step.highlight.includes('server') && step.highlight.includes('cache'),  color:step.cacheState==='hit'?PAL.green:step.cacheState==='miss'?PAL.red:PAL.purple },
    { a:POS.server, b:POS.db,     active:step.highlight.includes('server') && step.highlight.includes('db'),     color:PAL.red },
    { a:POS.cache,  b:POS.db,     active:false, color:'#C4B5FD' },
  ];

  return (
    <>
      <ambientLight intensity={0.65} />
      <directionalLight position={[5,8,5]} intensity={1.1} />
      <directionalLight position={[-3,4,-3]} intensity={0.35} color="#EEE9FF" />
      <Floor />
      {beams.map((b,i) => <Beam key={i} a={b.a} b={b.b} active={b.active} color={b.color} />)}
      {nodes.map(n => (
        <Node3D key={n.id} id={n.id} position={POS[n.id]}
          label={n.label} sublabel={n.sublabel} type={n.type}
          highlight={step.highlight.includes(n.id)}
          cacheState={n.id==='cache' ? step.cacheState : 'idle'}
        />
      ))}
      {showPacket && step.packet && (
        <AnimatedPacket
          key={packetKey}
          from={POS[step.packet.from]} to={POS[step.packet.to]}
          color={step.packet.color} label={step.packet.label}
          onComplete={onPacketDone}
        />
      )}
    </>
  );
};

// ── Fallback (shown if WebGL not supported or error) ─────────────────────────
const Fallback: React.FC<{ onSwitch: ()=>void }> = ({ onSwitch }) => (
  <div style={{
    display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
    height:420, background:'#F0EEFF', borderRadius:16, gap:'1rem', padding:'2rem',
  }}>
    <div style={{ fontSize:'2.5rem' }}>🖥️</div>
    <p style={{ color:'#7C5CFC', fontWeight:800, fontSize:'1rem', margin:0 }}>3D not available</p>
    <p style={{ color:'#716B7A', fontSize:'0.85rem', margin:0, textAlign:'center' }}>
      WebGL is not supported on this device.<br/>Switching to 2D animation.
    </p>
    <button onClick={onSwitch} style={{
      background:'#7C5CFC', color:'white', border:'none', borderRadius:10,
      padding:'0.6rem 1.5rem', fontWeight:700, cursor:'pointer', fontSize:'0.9rem',
    }}>Use 2D Animation</button>
  </div>
);

// ── Main export ───────────────────────────────────────────────────────────────
const CacheBasics3DInner: React.FC<{ onFallback: ()=>void }> = ({ onFallback }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [paused, setPaused]   = useState(false);
  const [packetDone, setPacketDone] = useState(false);

  const step = STEPS[stepIdx];

  const goTo = useCallback((i: number) => {
    setStepIdx(Math.max(0, Math.min(STEPS.length-1, i)));
    setPaused(true);
    setPacketDone(false);
  }, []);

  useEffect(() => {
    if (paused) { const t = setTimeout(() => setPaused(false), 7000); return () => clearTimeout(t); }
    if (!packetDone) return;
    const t = setTimeout(() => { setStepIdx(i => (i+1) % STEPS.length); setPacketDone(false); }, 1800);
    return () => clearTimeout(t);
  }, [paused, packetDone]);

  return (
    <div className="cb3d-wrapper">
      <div className="cb3d-canvas">
        <Canvas
          shadows={false}
          gl={{ antialias: true, alpha: false, powerPreference: 'default' }}
          style={{ background: PAL.bg }}
          onCreated={({ gl }) => {
            if (!gl.getContext()) onFallback();
          }}
        >
          <OrthographicCamera makeDefault position={[7,8,7]} zoom={72} near={0.1} far={100} />
          <Suspense fallback={null}>
            <Scene step={step} onPacketDone={() => setPacketDone(true)} />
          </Suspense>
        </Canvas>
      </div>

      <div className="cb3d-info">
        <span className="cb3d-pill">{stepIdx+1} / {STEPS.length}</span>
        <div className="cb3d-info-text">
          <span className="cb3d-step-label">{step.label}</span>
          <span className="cb3d-step-desc">{step.description}</span>
        </div>
      </div>

      <div className="cb3d-controls">
        <button className="cb3d-ctrl-btn" onClick={() => goTo(stepIdx-1)} disabled={stepIdx===0}>&#8592;</button>
        <button className="cb3d-ctrl-btn" onClick={() => { setStepIdx(0); setPacketDone(false); setPaused(false); }}>&#8635;</button>
        <button className="cb3d-ctrl-btn cb3d-ctrl-btn--play" onClick={() => setPaused(p=>!p)}>
          {paused ? '▶' : '⏸'}
        </button>
        <button className="cb3d-ctrl-btn" onClick={() => goTo(stepIdx+1)} disabled={stepIdx===STEPS.length-1}>&#8594;</button>
        <div className="cb3d-dots">
          {STEPS.map((_,i) => (
            <button key={i} className={`cb3d-dot${i===stepIdx?' cb3d-dot--active':''}`}
              onClick={() => goTo(i)} aria-label={`Step ${i+1}`} />
          ))}
        </div>
      </div>

      {step.cacheState !== 'idle' && (
        <div className={`cb3d-cache-badge cb3d-cache-badge--${step.cacheState}`}>
          Cache {step.cacheState==='hit' ? 'HIT ✓' : 'MISS ✗'}
        </div>
      )}
    </div>
  );
};

const CacheBasics3D: React.FC = () => {
  const [useFallback, setUseFallback] = useState(false);

  if (useFallback) {
    // Dynamically import CacheBasicsFlow as fallback
    const CacheBasicsFlow = React.lazy(() => import('./CacheBasicsFlow'));
    return (
      <Suspense fallback={<div style={{height:420,display:'flex',alignItems:'center',justifyContent:'center'}}>Loading...</div>}>
        <CacheBasicsFlow />
      </Suspense>
    );
  }

  return (
    <ThreeErrorBoundary fallback={<Fallback onSwitch={() => setUseFallback(true)} />}>
      <CacheBasics3DInner onFallback={() => setUseFallback(true)} />
    </ThreeErrorBoundary>
  );
};

export default CacheBasics3D;
