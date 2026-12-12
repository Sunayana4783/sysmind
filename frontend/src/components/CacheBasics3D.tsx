/**
 * CacheBasics3D — Pure @react-three/fiber + three.js + gsap.
 * Zero @react-three/drei usage.
 * Labels are CSS-positioned divs outside the canvas.
 */
import React, {
  useRef, useState, useEffect, useCallback, Suspense,
  Component, type ErrorInfo, type ReactNode,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import './CacheBasics3D.css';

// ── Error boundary ─────────────────────────────────────────────────────────────
class EB extends Component<
  { children: ReactNode; onErr: () => void },
  { dead: boolean }
> {
  constructor(p: any) { super(p); this.state = { dead: false }; }
  static getDerivedStateFromError(): { dead: boolean } { return { dead: true }; }
  componentDidCatch(e: Error, _: ErrorInfo) {
    console.warn('[CacheBasics3D] Error caught:', e.message);
    this.props.onErr();
  }
  render() { return this.state.dead ? null : this.props.children; }
}

// ── Colors ─────────────────────────────────────────────────────────────────────
const C = {
  purple: '#7C5CFC', purpleL: '#EEE9FF',
  green:  '#22c55e', red: '#ef4444', orange: '#f97316',
  floor:  '#F0EEFF', grid: '#C4B5FD', bg: '#F5F3FF', shadow: '#D1C4FF',
};

// ── Steps ──────────────────────────────────────────────────────────────────────
interface Step {
  id: number; label: string; desc: string;
  pkt: { from: string; to: string; color: string; tag: string } | null;
  active: string[]; cs: 'idle' | 'hit' | 'miss'; srvLabel: string;
}
const STEPS: Step[] = [
  { id:0, label:'User Request',   desc:'User sends a data request to the application server',              pkt:{from:'user',  to:'server',color:C.purple,tag:'GET /data'}, active:['user','server'],              cs:'idle', srvLabel:'App Server'   },
  { id:1, label:'Check Cache',    desc:'App server checks Redis before hitting the database',              pkt:{from:'server',to:'cache', color:C.purple,tag:'LOOKUP'  }, active:['server','cache'],             cs:'idle', srvLabel:'App Server'   },
  { id:2, label:'Cache Hit',      desc:'Data found in cache — returned in <1ms, no database needed',      pkt:{from:'cache', to:'server',color:C.green, tag:'HIT <1ms'}, active:['cache','server','user'],      cs:'hit',  srvLabel:'App Server'   },
  { id:3, label:'Cache Miss',     desc:'Not in cache — must query the database',                           pkt:{from:'server',to:'db',    color:C.red,   tag:'QUERY'   }, active:['server','db'],                cs:'miss', srvLabel:'App Server'   },
  { id:4, label:'Store & Return', desc:'DB result stored in cache for next request, then returned to user',pkt:{from:'db',    to:'server',color:C.green, tag:'DATA'    }, active:['db','server','cache','user'], cs:'idle', srvLabel:'Stores result'},
];

// ── 3D positions ───────────────────────────────────────────────────────────────
const POS3D: Record<string, [number,number,number]> = {
  user:  [-2.8, 0,  1.0],
  server:[-0.2, 0,  0.2],
  cache: [ 2.2, 0,  1.0],
  db:    [ 2.2, 0, -1.2],
};

// ── CSS label positions (% of container, tweaked for isometric view) ───────────
// These are manually calibrated for the isometric camera angle
const LABEL_CSS: Record<string, { left: string; top: string }> = {
  user:   { left: '12%',  top: '52%' },
  server: { left: '37%',  top: '56%' },
  cache:  { left: '71%',  top: '28%' },
  db:     { left: '71%',  top: '72%' },
};

// ── Camera setup inside Canvas ─────────────────────────────────────────────────
const IsoCamera: React.FC = () => {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(7, 8, 7);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera]);
  return null;
};

// ── Floor ──────────────────────────────────────────────────────────────────────
const Floor: React.FC = () => (
  <group position={[0, -0.5, 0]}>
    <mesh rotation={[-Math.PI/2, 0, 0]}>
      <planeGeometry args={[11, 7]} />
      <meshStandardMaterial color={C.floor} />
    </mesh>
    {[-5,-4,-3,-2,-1,0,1,2,3,4,5].map(x => (
      <mesh key={`v${x}`} position={[x, 0.001, 0]} rotation={[-Math.PI/2,0,0]}>
        <planeGeometry args={[0.016, 7]} />
        <meshStandardMaterial color={C.grid} transparent opacity={0.38} />
      </mesh>
    ))}
    {[-3,-2,-1,0,1,2,3].map(z => (
      <mesh key={`h${z}`} position={[0, 0.001, z]} rotation={[-Math.PI/2,0,0]}>
        <planeGeometry args={[11, 0.016]} />
        <meshStandardMaterial color={C.grid} transparent opacity={0.38} />
      </mesh>
    ))}
  </group>
);

// ── Beam ───────────────────────────────────────────────────────────────────────
const Beam: React.FC<{
  a: [number,number,number]; b: [number,number,number]; active: boolean; color: string;
}> = ({ a, b, active, color }) => {
  const ref = useRef<THREE.Mesh>(null);
  const dx = b[0]-a[0], dz = b[2]-a[2];
  const len = Math.sqrt(dx*dx + dz*dz);
  const ang = Math.atan2(dz, dx);
  const mid: [number,number,number] = [(a[0]+b[0])/2, 0.05, (a[2]+b[2])/2];

  useFrame(({ clock }) => {
    if (ref.current && active) {
      const m = ref.current.material as THREE.MeshStandardMaterial;
      m.opacity = 0.35 + 0.3 * Math.sin(clock.getElapsedTime() * 5);
    }
  });

  return (
    <mesh ref={ref} position={mid} rotation={[0, -ang + Math.PI/2, Math.PI/2]}>
      <cylinderGeometry args={[0.02, 0.02, len, 8]} />
      <meshStandardMaterial
        color={active ? color : '#C4B5FD'}
        emissive={active ? color : '#9b8dcc'}
        emissiveIntensity={active ? 0.6 : 0.04}
        transparent opacity={active ? 0.75 : 0.2}
      />
    </mesh>
  );
};

// ── Node box ───────────────────────────────────────────────────────────────────
const NodeBox: React.FC<{
  id: string; pos: [number,number,number];
  type: 'user'|'server'|'cache'|'db';
  active: boolean; cs: 'idle'|'hit'|'miss';
}> = ({ id, pos, type, active, cs }) => {
  const gRef = useRef<THREE.Group>(null);
  const prevActive = useRef(active);

  useEffect(() => {
    if (!gRef.current) return;
    if (active && !prevActive.current) {
      gsap.fromTo(gRef.current.position,
        { y: pos[1] },
        { y: pos[1]+0.18, duration:0.18, yoyo:true, repeat:1, ease:'power2.out' }
      );
    }
    prevActive.current = active;
  }, [active]);

  const color = (() => {
    if (!active) return '#8B7EC8';
    if (type==='cache' && cs==='hit')  return C.green;
    if (type==='cache' && cs==='miss') return C.red;
    return C.purple;
  })();

  const W = type==='db'?1.0:1.2, H = type==='cache'?1.0:0.85, D = 0.68;

  return (
    <group ref={gRef} position={pos}>
      {/* shadow */}
      <mesh position={[0, -H/2-0.08, 0]} rotation={[-Math.PI/2,0,0]}>
        <circleGeometry args={[0.6, 32]} />
        <meshStandardMaterial color={C.shadow} transparent opacity={0.22} />
      </mesh>
      {/* body */}
      <mesh>
        <boxGeometry args={[W, H, D]} />
        <meshStandardMaterial
          color={color} emissive={active?color:'#3D3270'}
          emissiveIntensity={active?0.28:0.04} roughness={0.3} metalness={0.08}
        />
      </mesh>
      {/* top shine */}
      <mesh position={[0, H/2+0.004, 0]} rotation={[-Math.PI/2,0,0]}>
        <planeGeometry args={[W-0.1, D-0.1]} />
        <meshStandardMaterial color="white" transparent opacity={active?0.18:0.07} />
      </mesh>
      {/* DB lines */}
      {type==='db' && [0.1,0,-0.1].map((y,i) => (
        <mesh key={i} position={[0, y, D/2+0.001]}>
          <boxGeometry args={[W-0.2, 0.04, 0.01]} />
          <meshStandardMaterial color="white" transparent opacity={active?0.5:0.22}/>
        </mesh>
      ))}
      {/* Server rack */}
      {type==='server' && [0.15,0,-0.15].map((y,i) => (
        <mesh key={i} position={[0, y, D/2+0.001]}>
          <boxGeometry args={[W-0.1, 0.055, 0.01]} />
          <meshStandardMaterial color="white" transparent opacity={active?0.45:0.18}/>
        </mesh>
      ))}
      {/* Cache cylinder cap */}
      {type==='cache' && (
        <mesh position={[0, H/2+0.09, 0]}>
          <cylinderGeometry args={[0.37,0.37,0.14,32]}/>
          <meshStandardMaterial
            color={cs==='hit'?C.green:cs==='miss'?C.red:color}
            emissive={cs==='hit'?C.green:cs==='miss'?C.red:color}
            emissiveIntensity={active?0.5:0.06} roughness={0.2}
          />
        </mesh>
      )}
      {/* Status dot */}
      {active && (
        <mesh position={[W/2-0.08, H/2+0.04, D/2-0.04]}>
          <sphereGeometry args={[0.08,14,14]}/>
          <meshStandardMaterial
            color={cs==='hit'?C.green:cs==='miss'?C.red:C.orange}
            emissive={cs==='hit'?C.green:cs==='miss'?C.red:C.orange}
            emissiveIntensity={1.5}
          />
        </mesh>
      )}
    </group>
  );
};

// ── Animated packet ────────────────────────────────────────────────────────────
const Packet: React.FC<{
  from:[number,number,number]; to:[number,number,number]; color:string; onDone:()=>void;
}> = ({ from, to, color, onDone }) => {
  const ref = useRef<THREE.Mesh>(null);

  useEffect(() => {
    if (!ref.current) return;
    ref.current.position.set(from[0], from[1]+0.5, from[2]);
    const o = { x:from[0], y:from[1]+0.5, z:from[2] };
    const tl = gsap.timeline({ onComplete: onDone });
    tl.to(o, {
      x:to[0], y:to[1]+0.5, z:to[2], duration:1.1, ease:'power2.inOut',
      onUpdate: () => { if (ref.current) ref.current.position.set(o.x,o.y,o.z); },
    });
    return () => { tl.kill(); };
  }, []);

  return (
    <mesh ref={ref}>
      <sphereGeometry args={[0.16,14,14]}/>
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9}/>
    </mesh>
  );
};

// ── Scene (pure Three.js, zero drei) ──────────────────────────────────────────
const Scene: React.FC<{ step:Step; onDone:()=>void }> = ({ step, onDone }) => {
  const [pKey, setPKey] = useState(0);
  const [show, setShow] = useState(false);

  useEffect(() => {
    setShow(false);
    const t = setTimeout(() => { setShow(true); setPKey(k=>k+1); }, 350);
    return () => clearTimeout(t);
  }, [step.id]);

  const beams = [
    { a:POS3D.user,  b:POS3D.server, on:step.active.includes('user')   &&step.active.includes('server'), col:C.purple },
    { a:POS3D.server,b:POS3D.cache,  on:step.active.includes('server') &&step.active.includes('cache'),  col:step.cs==='hit'?C.green:step.cs==='miss'?C.red:C.purple },
    { a:POS3D.server,b:POS3D.db,     on:step.active.includes('server') &&step.active.includes('db'),     col:C.red },
    { a:POS3D.cache, b:POS3D.db,     on:false, col:'#C4B5FD' },
  ];

  return (
    <>
      <ambientLight intensity={0.7}/>
      <directionalLight position={[5,8,5]} intensity={1.1}/>
      <directionalLight position={[-3,4,-3]} intensity={0.3} color="#EEE9FF"/>
      <IsoCamera/>
      <Floor/>
      {beams.map((b,i)=><Beam key={i} a={b.a} b={b.b} active={b.on} color={b.col}/>)}
      {(['user','server','cache','db'] as const).map(id=>(
        <NodeBox key={id} id={id} pos={POS3D[id]}
          type={id}
          active={step.active.includes(id)}
          cs={id==='cache'?step.cs:'idle'}
        />
      ))}
      {show && step.pkt && (
        <Packet key={pKey}
          from={POS3D[step.pkt.from]} to={POS3D[step.pkt.to]}
          color={step.pkt.color} onDone={onDone}
        />
      )}
    </>
  );
};

// ── Main 3D component ──────────────────────────────────────────────────────────
const Inner: React.FC<{ onErr: ()=>void }> = ({ onErr }) => {
  const [idx,    setIdx]    = useState(0);
  const [paused, setPaused] = useState(false);
  const [done,   setDone]   = useState(false);
  const step = STEPS[idx];

  const goTo = useCallback((i:number) => {
    setIdx(Math.max(0, Math.min(STEPS.length-1, i)));
    setPaused(true); setDone(false);
  }, []);

  useEffect(() => {
    if (paused) { const t=setTimeout(()=>setPaused(false),7000); return ()=>clearTimeout(t); }
    if (!done) return;
    const t = setTimeout(()=>{ setIdx(i=>(i+1)%STEPS.length); setDone(false); }, 1800);
    return ()=>clearTimeout(t);
  }, [paused,done]);

  const nodes = [
    { id:'user',   label:'User',           sub:'Browser / App'  },
    { id:'server', label:step.srvLabel,    sub:'Business Logic'  },
    { id:'cache',  label:'Redis Cache',    sub:step.cs==='hit'?'HIT <1ms':step.cs==='miss'?'MISS':'Memcached' },
    { id:'db',     label:'Database',       sub:'Source of Truth' },
  ];

  return (
    <div className="cb3d-wrapper">
      {/* 3D canvas */}
      <div className="cb3d-canvas">
        <Canvas
          orthographic
          camera={{ position:[7,8,7], zoom:72, near:0.1, far:200 }}
          gl={{ antialias:true, alpha:false, powerPreference:'default', failIfMajorPerformanceCaveat:false }}
          style={{ background:C.bg, display:'block' }}
        >
          <Suspense fallback={null}>
            <Scene step={step} onDone={()=>setDone(true)}/>
          </Suspense>
        </Canvas>

        {/* CSS labels — positioned absolutely over canvas, NO drei/Html */}
        {nodes.map(n => {
          const css = LABEL_CSS[n.id];
          const active = step.active.includes(n.id);
          return (
            <div key={n.id} className="cb3d-node-label" style={{ left:css.left, top:css.top }}>
              <div className="cb3d-node-label__name" style={{ color:active?C.purple:'#24212B' }}>{n.label}</div>
              <div className="cb3d-node-label__sub">{n.sub}</div>
            </div>
          );
        })}

        {/* packet tag */}
        {step.pkt && (
          <div className={`cb3d-pkt-tag cb3d-pkt-tag--${step.id}`}
            style={{ background:step.pkt.color }}>
            {step.pkt.tag}
          </div>
        )}
      </div>

      {/* Info panel */}
      <div className="cb3d-info">
        <span className="cb3d-pill">{idx+1} / {STEPS.length}</span>
        <div className="cb3d-info-text">
          <span className="cb3d-step-label">{step.label}</span>
          <span className="cb3d-step-desc">{step.desc}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="cb3d-controls">
        <button className="cb3d-ctrl-btn" onClick={()=>goTo(idx-1)} disabled={idx===0}>&#8592;</button>
        <button className="cb3d-ctrl-btn" onClick={()=>{setIdx(0);setDone(false);setPaused(false);}}>&#8635;</button>
        <button className="cb3d-ctrl-btn cb3d-ctrl-btn--play" onClick={()=>setPaused(p=>!p)}>
          {paused?'▶':'⏸'}
        </button>
        <button className="cb3d-ctrl-btn" onClick={()=>goTo(idx+1)} disabled={idx===STEPS.length-1}>&#8594;</button>
        <div className="cb3d-dots">
          {STEPS.map((_,i)=>(
            <button key={i} className={`cb3d-dot${i===idx?' cb3d-dot--active':''}`} onClick={()=>goTo(i)}/>
          ))}
        </div>
      </div>

      {/* Cache badge */}
      {step.cs!=='idle' && (
        <div className={`cb3d-cache-badge cb3d-cache-badge--${step.cs}`}>
          Cache {step.cs==='hit'?'HIT ✓':'MISS ✗'}
        </div>
      )}
    </div>
  );
};

// ── Export with error boundary + 2D fallback ───────────────────────────────────
const CacheBasics3D: React.FC = () => {
  const [fallback, setFallback] = useState(false);

  if (fallback) {
    const Flow = React.lazy(()=>import('./CacheBasicsFlow'));
    return (
      <Suspense fallback={
        <div style={{height:420,display:'flex',alignItems:'center',justifyContent:'center',color:C.purple,fontWeight:700}}>
          Loading animation...
        </div>
      }>
        <Flow/>
      </Suspense>
    );
  }

  return (
    <EB onErr={()=>setFallback(true)}>
      <Inner onErr={()=>setFallback(true)}/>
    </EB>
  );
};

export default CacheBasics3D;
