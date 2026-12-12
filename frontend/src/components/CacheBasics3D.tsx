/**
 * CacheBasics3D — Isometric 3D simulation for Cache Basics.
 * Uses React Three Fiber + GSAP only (no @react-three/drei font dependency).
 * Labels rendered via Html overlay (no troika-three-text).
 */
import React, {
  useRef, useState, useEffect, useCallback, Suspense, Component,
  type ErrorInfo, type ReactNode,
} from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import './CacheBasics3D.css';

// ── Error boundary ─────────────────────────────────────────────────────────────
class ThreeEB extends Component<{ children: ReactNode; onError: () => void }, { err: boolean }> {
  constructor(p: any) { super(p); this.state = { err: false }; }
  static getDerivedStateFromError(): { err: boolean } { return { err: true }; }
  componentDidCatch(e: Error) { console.warn('[3D] Caught:', e.message); this.props.onError(); }
  render() { return this.state.err ? null : this.props.children; }
}

// ── Palette ────────────────────────────────────────────────────────────────────
const C = {
  purple:'#7C5CFC', purpleE:'#5B3FD6', purpleL:'#EEE9FF',
  green:'#22c55e',  red:'#ef4444',      orange:'#f97316',
  floor:'#F0EEFF',  grid:'#C4B5FD',     shadow:'#D1C4FF',
  bg:'#F5F3FF',
};

// ── Steps ──────────────────────────────────────────────────────────────────────
interface Step {
  id:number; label:string; description:string;
  packet:{ from:string; to:string; color:string; tag:string } | null;
  active:string[]; cacheState:'idle'|'hit'|'miss'; serverLabel:string;
}
const STEPS: Step[] = [
  { id:0, label:'User Request',   description:'User sends a data request to the application server',                    packet:{ from:'user',  to:'server', color:C.purple, tag:'GET /data' }, active:['user','server'],              cacheState:'idle', serverLabel:'App Server'   },
  { id:1, label:'Check Cache',    description:'App server checks Redis before querying the database',                   packet:{ from:'server',to:'cache',  color:C.purple, tag:'LOOKUP'   }, active:['server','cache'],             cacheState:'idle', serverLabel:'App Server'   },
  { id:2, label:'Cache Hit',      description:'Data found in cache — returned in <1ms, no DB needed',                  packet:{ from:'cache', to:'server', color:C.green,  tag:'HIT <1ms' }, active:['cache','server','user'],      cacheState:'hit',  serverLabel:'App Server'   },
  { id:3, label:'Cache Miss',     description:'Not in cache — must query the database',                                 packet:{ from:'server',to:'db',     color:C.red,    tag:'QUERY'    }, active:['server','db'],                cacheState:'miss', serverLabel:'App Server'   },
  { id:4, label:'Store & Return', description:'DB result stored in cache for next request, then returned to user',      packet:{ from:'db',    to:'server', color:C.green,  tag:'DATA'     }, active:['db','server','cache','user'], cacheState:'idle', serverLabel:'Stores result'},
];

// ── Positions ──────────────────────────────────────────────────────────────────
const POS: Record<string,[number,number,number]> = {
  user:  [-3.0, 0,  1.0],
  server:[-0.3, 0,  0.2],
  cache: [ 2.3, 0,  1.0],
  db:    [ 2.3, 0, -1.3],
};

// ── Animated packet ────────────────────────────────────────────────────────────
const Packet: React.FC<{
  from:[number,number,number]; to:[number,number,number];
  color:string; tag:string; onDone:()=>void;
}> = ({ from, to, color, tag, onDone }) => {
  const [p, setP] = useState<[number,number,number]>([from[0], from[1]+0.5, from[2]]);
  const tl = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    const o = { x:from[0], y:from[1]+0.5, z:from[2] };
    tl.current = gsap.timeline({ onComplete: onDone });
    tl.current.to(o, { x:to[0], y:to[1]+0.5, z:to[2], duration:1.1, ease:'power2.inOut',
      onUpdate: () => setP([o.x, o.y, o.z]) });
    return () => { tl.current?.kill(); };
  }, []);

  return (
    <mesh position={p}>
      <sphereGeometry args={[0.15, 14, 14]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9} />
      <Html center distanceFactor={5} style={{ pointerEvents:'none' }}>
        <div style={{
          background:color, color:'#fff', fontSize:'8px', fontWeight:800,
          padding:'2px 7px', borderRadius:8, whiteSpace:'nowrap',
          boxShadow:'0 2px 8px rgba(0,0,0,0.2)', transform:'translateY(-20px)',
          fontFamily:'system-ui,sans-serif', letterSpacing:'0.02em',
        }}>{tag}</div>
      </Html>
    </mesh>
  );
};

// ── Floor grid ─────────────────────────────────────────────────────────────────
const Floor: React.FC = () => (
  <group position={[0,-0.52,0]}>
    <mesh rotation={[-Math.PI/2,0,0]}>
      <planeGeometry args={[11,7]} />
      <meshStandardMaterial color={C.floor} />
    </mesh>
    {[-5,-4,-3,-2,-1,0,1,2,3,4,5].map(x=>(
      <mesh key={`v${x}`} position={[x,0.001,0]} rotation={[-Math.PI/2,0,0]}>
        <planeGeometry args={[0.016,7]} />
        <meshStandardMaterial color={C.grid} transparent opacity={0.4} />
      </mesh>
    ))}
    {[-3,-2,-1,0,1,2,3].map(z=>(
      <mesh key={`h${z}`} position={[0,0.001,z]} rotation={[-Math.PI/2,0,0]}>
        <planeGeometry args={[11,0.016]} />
        <meshStandardMaterial color={C.grid} transparent opacity={0.4} />
      </mesh>
    ))}
  </group>
);

// ── Connection beam ─────────────────────────────────────────────────────────────
const Beam: React.FC<{
  a:[number,number,number]; b:[number,number,number]; active:boolean; color:string;
}> = ({ a, b, active, color }) => {
  const ref = useRef<THREE.Mesh>(null);
  const dx = b[0]-a[0], dz = b[2]-a[2];
  const len = Math.sqrt(dx*dx+dz*dz);
  const angle = Math.atan2(dz,dx);
  const mid:[number,number,number] = [(a[0]+b[0])/2, (a[1]+b[1])/2+0.05, (a[2]+b[2])/2];

  useFrame(({ clock }) => {
    if (ref.current && active) {
      const m = ref.current.material as THREE.MeshStandardMaterial;
      m.opacity = 0.35 + 0.3*Math.sin(clock.getElapsedTime()*5);
    }
  });

  return (
    <mesh ref={ref} position={mid} rotation={[0,-angle+Math.PI/2,Math.PI/2]}>
      <cylinderGeometry args={[0.02,0.02,len,8]} />
      <meshStandardMaterial
        color={active?color:'#C4B5FD'}
        emissive={active?color:'#9b8dcc'}
        emissiveIntensity={active?0.6:0.04}
        transparent opacity={active?0.75:0.2}
      />
    </mesh>
  );
};

// ── 3D Node ─────────────────────────────────────────────────────────────────────
const Node: React.FC<{
  id:string; pos:[number,number,number];
  label:string; sub:string;
  type:'user'|'server'|'cache'|'db';
  active:boolean; cacheState:'idle'|'hit'|'miss';
}> = ({ id, pos, label, sub, type, active, cacheState }) => {
  const gRef = useRef<THREE.Group>(null);
  const prevActive = useRef(active);

  useEffect(() => {
    if (!gRef.current) return;
    if (active && !prevActive.current) {
      gsap.fromTo(gRef.current.position, { y:pos[1] }, { y:pos[1]+0.18, duration:0.18, yoyo:true, repeat:1, ease:'power2.out' });
    }
    prevActive.current = active;
  }, [active]);

  const bodyColor = (() => {
    if (!active) return '#8B7EC8';
    if (type==='cache' && cacheState==='hit')  return C.green;
    if (type==='cache' && cacheState==='miss') return C.red;
    return C.purple;
  })();

  const W = type==='db'?1.0:1.2, H = type==='cache'?1.0:0.85, D = 0.68;

  // Node label shown via Html so no font loading needed
  const labelColor = active ? C.purple : '#24212B';

  return (
    <group ref={gRef} position={pos}>
      {/* shadow ellipse */}
      <mesh position={[0,-H/2-0.1,0]} rotation={[-Math.PI/2,0,0]}>
        <ellipseGeometry args={[0.6,0.35,32]} />
        <meshStandardMaterial color={C.shadow} transparent opacity={0.25} />
      </mesh>

      {/* main box — using plain BoxGeometry, no drei dependency */}
      <mesh>
        <boxGeometry args={[W,H,D]} />
        <meshStandardMaterial
          color={bodyColor}
          emissive={active?bodyColor:'#3D3270'}
          emissiveIntensity={active?0.28:0.04}
          roughness={0.3} metalness={0.08}
        />
      </mesh>

      {/* top highlight */}
      <mesh position={[0,H/2+0.005,0]} rotation={[-Math.PI/2,0,0]}>
        <planeGeometry args={[W-0.08,D-0.08]} />
        <meshStandardMaterial color="white" transparent opacity={active?0.18:0.07} />
      </mesh>

      {/* DB rows */}
      {type==='db' && [0.1,0,-0.1].map((y,i)=>(
        <mesh key={i} position={[0,y,D/2+0.001]}>
          <boxGeometry args={[W-0.2,0.04,0.01]} />
          <meshStandardMaterial color="white" transparent opacity={active?0.5:0.25} />
        </mesh>
      ))}

      {/* Server rack */}
      {type==='server' && [0.15,0,-0.15].map((y,i)=>(
        <mesh key={i} position={[0,y,D/2+0.001]}>
          <boxGeometry args={[W-0.1,0.055,0.01]} />
          <meshStandardMaterial color="white" transparent opacity={active?0.45:0.2} />
        </mesh>
      ))}

      {/* Cache cylinder cap */}
      {type==='cache' && (
        <mesh position={[0,H/2+0.09,0]}>
          <cylinderGeometry args={[0.38,0.38,0.14,32]} />
          <meshStandardMaterial
            color={cacheState==='hit'?C.green:cacheState==='miss'?C.red:bodyColor}
            emissive={cacheState==='hit'?C.green:cacheState==='miss'?C.red:bodyColor}
            emissiveIntensity={active?0.5:0.06}
            roughness={0.2}
          />
        </mesh>
      )}

      {/* Status dot */}
      {active && (
        <mesh position={[W/2-0.08,H/2+0.04,D/2-0.05]}>
          <sphereGeometry args={[0.08,14,14]} />
          <meshStandardMaterial
            color={cacheState==='hit'?C.green:cacheState==='miss'?C.red:C.orange}
            emissive={cacheState==='hit'?C.green:cacheState==='miss'?C.red:C.orange}
            emissiveIntensity={1.4}
          />
        </mesh>
      )}

      {/* HTML label — no font loading, fully reliable */}
      <Html position={[0,-H/2-0.22,0]} center distanceFactor={6} style={{ pointerEvents:'none' }}>
        <div style={{ textAlign:'center', userSelect:'none' }}>
          <div style={{ fontSize:'11px', fontWeight:800, color:labelColor, whiteSpace:'nowrap', fontFamily:'system-ui,sans-serif', textShadow:'0 1px 3px rgba(0,0,0,0.12)' }}>{label}</div>
          <div style={{ fontSize:'8px', color:'#716B7A', whiteSpace:'nowrap', fontFamily:'system-ui,sans-serif', marginTop:1 }}>{sub}</div>
        </div>
      </Html>
    </group>
  );
};

// ── Scene ───────────────────────────────────────────────────────────────────────
const Scene: React.FC<{ step:Step; onDone:()=>void }> = ({ step, onDone }) => {
  const [pKey, setPKey] = useState(0);
  const [show, setShow]  = useState(false);

  useEffect(() => {
    setShow(false);
    const t = setTimeout(() => { setShow(true); setPKey(k=>k+1); }, 350);
    return () => clearTimeout(t);
  }, [step.id]);

  const nodes = [
    { id:'user',   label:'User',           sub:'Browser / App',   type:'user'   as const },
    { id:'server', label:step.serverLabel, sub:'Business Logic',  type:'server' as const },
    { id:'cache',  label:'Redis Cache',    sub:step.cacheState==='hit'?'HIT <1ms':step.cacheState==='miss'?'MISS':'Memcached', type:'cache' as const },
    { id:'db',     label:'Database',       sub:'Source of Truth', type:'db'     as const },
  ];

  const beams = [
    { a:POS.user,   b:POS.server, on:step.active.includes('user')   && step.active.includes('server'), col:C.purple },
    { a:POS.server, b:POS.cache,  on:step.active.includes('server') && step.active.includes('cache'),  col:step.cacheState==='hit'?C.green:step.cacheState==='miss'?C.red:C.purple },
    { a:POS.server, b:POS.db,     on:step.active.includes('server') && step.active.includes('db'),     col:C.red },
    { a:POS.cache,  b:POS.db,     on:false, col:'#C4B5FD' },
  ];

  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight position={[5,8,5]}  intensity={1.1} />
      <directionalLight position={[-3,4,-3]} intensity={0.3} color="#EEE9FF" />
      <Floor />
      {beams.map((b,i)=><Beam key={i} a={b.a} b={b.b} active={b.on} color={b.col} />)}
      {nodes.map(n=>(
        <Node key={n.id} id={n.id} pos={POS[n.id]}
          label={n.label} sub={n.sub} type={n.type}
          active={step.active.includes(n.id)}
          cacheState={n.id==='cache'?step.cacheState:'idle'}
        />
      ))}
      {show && step.packet && (
        <Packet key={pKey}
          from={POS[step.packet.from]} to={POS[step.packet.to]}
          color={step.packet.color}   tag={step.packet.tag}
          onDone={onDone}
        />
      )}
    </>
  );
};

// ── 2D fallback chip ────────────────────────────────────────────────────────────
const FallbackChip: React.FC<{ onUse2D:()=>void }> = ({ onUse2D }) => (
  <div className="cb3d-fallback">
    <span style={{ fontSize:'2.2rem' }}>🖥️</span>
    <p className="cb3d-fallback__title">3D not available</p>
    <p className="cb3d-fallback__sub">WebGL is not supported on this device.<br/>Switching to 2D animation.</p>
    <button className="cb3d-fallback__btn" onClick={onUse2D}>Use 2D Animation</button>
  </div>
);

// ── Main ────────────────────────────────────────────────────────────────────────
const CacheBasics3DInner: React.FC<{ onErr:()=>void }> = ({ onErr }) => {
  const [idx,  setIdx]  = useState(0);
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState(false);

  const step = STEPS[idx];
  const goTo = useCallback((i:number) => { setIdx(Math.max(0,Math.min(STEPS.length-1,i))); setPaused(true); setDone(false); }, []);

  useEffect(() => {
    if (paused) { const t = setTimeout(()=>setPaused(false),7000); return ()=>clearTimeout(t); }
    if (!done) return;
    const t = setTimeout(() => { setIdx(i=>(i+1)%STEPS.length); setDone(false); }, 1800);
    return () => clearTimeout(t);
  }, [paused, done]);

  return (
    <div className="cb3d-wrapper">
      <div className="cb3d-canvas">
        <Canvas
          shadows={false}
          gl={{ antialias:true, alpha:false, powerPreference:'default', failIfMajorPerformanceCaveat:false }}
          style={{ background:C.bg }}
          camera={{ position:[7,8,7], zoom:72, near:0.1, far:200 }}
          orthographic
        >
          <Suspense fallback={null}>
            <Scene step={step} onDone={()=>setDone(true)} />
          </Suspense>
        </Canvas>
      </div>

      {/* Info */}
      <div className="cb3d-info">
        <span className="cb3d-pill">{idx+1} / {STEPS.length}</span>
        <div className="cb3d-info-text">
          <span className="cb3d-step-label">{step.label}</span>
          <span className="cb3d-step-desc">{step.description}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="cb3d-controls">
        <button className="cb3d-ctrl-btn" onClick={()=>goTo(idx-1)} disabled={idx===0}>&#8592;</button>
        <button className="cb3d-ctrl-btn" onClick={()=>{ setIdx(0); setDone(false); setPaused(false); }}>&#8635;</button>
        <button className="cb3d-ctrl-btn cb3d-ctrl-btn--play" onClick={()=>setPaused(p=>!p)}>{paused?'▶':'⏸'}</button>
        <button className="cb3d-ctrl-btn" onClick={()=>goTo(idx+1)} disabled={idx===STEPS.length-1}>&#8594;</button>
        <div className="cb3d-dots">
          {STEPS.map((_,i)=>(
            <button key={i} className={`cb3d-dot${i===idx?' cb3d-dot--active':''}`} onClick={()=>goTo(i)} />
          ))}
        </div>
      </div>

      {/* Cache badge */}
      {step.cacheState!=='idle' && (
        <div className={`cb3d-cache-badge cb3d-cache-badge--${step.cacheState}`}>
          Cache {step.cacheState==='hit'?'HIT ✓':'MISS ✗'}
        </div>
      )}
    </div>
  );
};

const CacheBasics3D: React.FC = () => {
  const [fallback, setFallback] = useState(false);
  const CacheBasicsFlow = React.lazy(()=>import('./CacheBasicsFlow'));

  if (fallback) {
    return (
      <Suspense fallback={<div style={{height:420,display:'flex',alignItems:'center',justifyContent:'center',color:'#7C5CFC',fontWeight:700}}>Loading...</div>}>
        <CacheBasicsFlow />
      </Suspense>
    );
  }

  return (
    <ThreeEB onError={()=>setFallback(true)}>
      <CacheBasics3DInner onErr={()=>setFallback(true)} />
    </ThreeEB>
  );
};

export default CacheBasics3D;
