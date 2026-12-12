/**
 * CacheBasics3D — Pure React Three Fiber (zero @react-three/drei usage).
 * Labels rendered via absolute-positioned DOM overlay.
 * Isometric orthographic camera, GSAP packet animations.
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
class EB extends Component<{ children:ReactNode; onErr:()=>void }, { dead:boolean }> {
  constructor(p: any) { super(p); this.state = { dead:false }; }
  static getDerivedStateFromError(): { dead:boolean } { return { dead:true }; }
  componentDidCatch(e: Error, _: ErrorInfo) {
    console.warn('[CacheBasics3D] crashed:', e.message);
    this.props.onErr();
  }
  render() { return this.state.dead ? null : this.props.children; }
}

// ── Colors ─────────────────────────────────────────────────────────────────────
const C = {
  purple:'#7C5CFC', green:'#22c55e', red:'#ef4444', orange:'#f97316',
  floor:'#F0EEFF', grid:'#C4B5FD', bg:'#F5F3FF', shadow:'#D1C4FF',
};

// ── Steps ──────────────────────────────────────────────────────────────────────
interface Step {
  id:number; label:string; desc:string;
  pkt:{ from:string; to:string; color:string; tag:string } | null;
  active:string[]; cs:'idle'|'hit'|'miss'; srvLabel:string;
}
const STEPS:Step[] = [
  { id:0, label:'User Request',   desc:'User sends a data request to the application server',              pkt:{ from:'user',  to:'server', color:C.purple, tag:'GET /data' }, active:['user','server'],              cs:'idle', srvLabel:'App Server'   },
  { id:1, label:'Check Cache',    desc:'App server checks Redis before hitting the database',              pkt:{ from:'server',to:'cache',  color:C.purple, tag:'LOOKUP'   }, active:['server','cache'],             cs:'idle', srvLabel:'App Server'   },
  { id:2, label:'Cache Hit',      desc:'Data found in cache — returned in <1ms, no database needed',      pkt:{ from:'cache', to:'server', color:C.green,  tag:'HIT <1ms' }, active:['cache','server','user'],      cs:'hit',  srvLabel:'App Server'   },
  { id:3, label:'Cache Miss',     desc:'Not in cache — must query the database',                           pkt:{ from:'server',to:'db',     color:C.red,    tag:'QUERY'    }, active:['server','db'],                cs:'miss', srvLabel:'App Server'   },
  { id:4, label:'Store & Return', desc:'DB result stored in cache for next request, then returned to user',pkt:{ from:'db',    to:'server', color:C.green,  tag:'DATA'     }, active:['db','server','cache','user'], cs:'idle', srvLabel:'Stores result'},
];

// ── 3D positions ───────────────────────────────────────────────────────────────
const POS:Record<string,[number,number,number]> = {
  user:  [-2.8, 0,  1.0],
  server:[-0.2, 0,  0.2],
  cache: [ 2.2, 0,  1.0],
  db:    [ 2.2, 0, -1.2],
};

// ── Camera setup ───────────────────────────────────────────────────────────────
const IsoCamera:React.FC = () => {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(7, 8, 7);
    camera.lookAt(0, 0, 0);
  }, [camera]);
  return null;
};

// ── Floor grid ─────────────────────────────────────────────────────────────────
const Floor:React.FC = () => {
  const floorGeo  = new THREE.PlaneGeometry(10,7);
  const floorMat  = new THREE.MeshStandardMaterial({ color: C.floor });
  const lineMatV  = new THREE.MeshStandardMaterial({ color: C.grid, transparent:true, opacity:0.38 });
  const lineMatH  = new THREE.MeshStandardMaterial({ color: C.grid, transparent:true, opacity:0.38 });
  const lineGeoV  = new THREE.PlaneGeometry(0.015, 7);
  const lineGeoH  = new THREE.PlaneGeometry(10, 0.015);

  return (
    <group position={[0,-0.5,0]}>
      <mesh rotation={[-Math.PI/2,0,0]} geometry={floorGeo} material={floorMat} />
      {[-5,-4,-3,-2,-1,0,1,2,3,4,5].map(x=>(
        <mesh key={x} position={[x,0.001,0]} rotation={[-Math.PI/2,0,0]} geometry={lineGeoV} material={lineMatV} />
      ))}
      {[-3,-2,-1,0,1,2,3].map(z=>(
        <mesh key={z} position={[0,0.001,z]} rotation={[-Math.PI/2,0,0]} geometry={lineGeoH} material={lineMatH} />
      ))}
    </group>
  );
};

// ── Connection beam ─────────────────────────────────────────────────────────────
const Beam:React.FC<{
  a:[number,number,number]; b:[number,number,number]; active:boolean; color:string;
}> = ({ a, b, active, color }) => {
  const ref = useRef<THREE.Mesh>(null);
  const dx = b[0]-a[0], dz = b[2]-a[2];
  const len = Math.sqrt(dx*dx+dz*dz);
  const ang = Math.atan2(dz,dx);
  const mid:[number,number,number] = [(a[0]+b[0])/2,(a[1]+b[1])/2+0.05,(a[2]+b[2])/2];

  useFrame(({ clock }) => {
    if (ref.current && active) {
      const m = ref.current.material as THREE.MeshStandardMaterial;
      m.opacity = 0.35+0.3*Math.sin(clock.getElapsedTime()*5);
    }
  });

  return (
    <mesh ref={ref} position={mid} rotation={[0,-ang+Math.PI/2,Math.PI/2]}>
      <cylinderGeometry args={[0.02,0.02,len,8]} />
      <meshStandardMaterial
        color={active?color:'#C4B5FD'}
        emissive={active?color:'#9b8dcc'}
        emissiveIntensity={active?0.6:0.04}
        transparent opacity={active?0.8:0.2}
      />
    </mesh>
  );
};

// ── 3D Node box ────────────────────────────────────────────────────────────────
const NodeBox:React.FC<{
  pos:[number,number,number]; active:boolean;
  type:'user'|'server'|'cache'|'db'; cs:'idle'|'hit'|'miss';
}> = ({ pos, active, type, cs }) => {
  const gRef = useRef<THREE.Group>(null);
  const prevActive = useRef(active);

  useEffect(() => {
    if (!gRef.current) return;
    if (active && !prevActive.current) {
      gsap.fromTo(gRef.current.position, { y:pos[1] },
        { y:pos[1]+0.18, duration:0.18, yoyo:true, repeat:1, ease:'power2.out' });
    }
    prevActive.current = active;
  }, [active]);

  const color = (() => {
    if (!active) return '#8B7EC8';
    if (type==='cache' && cs==='hit')  return C.green;
    if (type==='cache' && cs==='miss') return C.red;
    return C.purple;
  })();

  const W=type==='db'?1.0:1.2, H=type==='cache'?1.0:0.85, D=0.68;

  return (
    <group ref={gRef} position={pos}>
      {/* shadow */}
      <mesh position={[0,-H/2-0.08,0]} rotation={[-Math.PI/2,0,0]}>
        <circleGeometry args={[0.6,32]} />
        <meshStandardMaterial color={C.shadow} transparent opacity={0.22} />
      </mesh>
      {/* body */}
      <mesh>
        <boxGeometry args={[W,H,D]} />
        <meshStandardMaterial color={color} emissive={active?color:'#3D3270'}
          emissiveIntensity={active?0.28:0.04} roughness={0.3} metalness={0.08} />
      </mesh>
      {/* top shine */}
      <mesh position={[0,H/2+0.004,0]} rotation={[-Math.PI/2,0,0]}>
        <planeGeometry args={[W-0.1,D-0.1]} />
        <meshStandardMaterial color="white" transparent opacity={active?0.18:0.07} />
      </mesh>
      {/* DB lines */}
      {type==='db' && [0.1,0,-0.1].map((y,i)=>(
        <mesh key={i} position={[0,y,D/2+0.001]}>
          <boxGeometry args={[W-0.2,0.04,0.01]} />
          <meshStandardMaterial color="white" transparent opacity={active?0.5:0.22} />
        </mesh>
      ))}
      {/* Server rack */}
      {type==='server' && [0.15,0,-0.15].map((y,i)=>(
        <mesh key={i} position={[0,y,D/2+0.001]}>
          <boxGeometry args={[W-0.1,0.055,0.01]} />
          <meshStandardMaterial color="white" transparent opacity={active?0.45:0.18} />
        </mesh>
      ))}
      {/* Cache cylinder cap */}
      {type==='cache' && (
        <mesh position={[0,H/2+0.09,0]}>
          <cylinderGeometry args={[0.37,0.37,0.14,32]} />
          <meshStandardMaterial
            color={cs==='hit'?C.green:cs==='miss'?C.red:color}
            emissive={cs==='hit'?C.green:cs==='miss'?C.red:color}
            emissiveIntensity={active?0.5:0.06} roughness={0.2} />
        </mesh>
      )}
      {/* Status dot */}
      {active && (
        <mesh position={[W/2-0.08,H/2+0.04,D/2-0.04]}>
          <sphereGeometry args={[0.08,14,14]} />
          <meshStandardMaterial
            color={cs==='hit'?C.green:cs==='miss'?C.red:C.orange}
            emissive={cs==='hit'?C.green:cs==='miss'?C.red:C.orange}
            emissiveIntensity={1.5} />
        </mesh>
      )}
    </group>
  );
};

// ── Packet (animated sphere) ────────────────────────────────────────────────────
const Packet:React.FC<{
  from:[number,number,number]; to:[number,number,number];
  color:string; onDone:()=>void;
}> = ({ from, to, color, onDone }) => {
  const ref = useRef<THREE.Mesh>(null);

  useEffect(() => {
    if (!ref.current) return;
    const o = { x:from[0], y:from[1]+0.5, z:from[2] };
    ref.current.position.set(o.x, o.y, o.z);
    const tl = gsap.timeline({ onComplete:onDone });
    tl.to(o, { x:to[0], y:to[1]+0.5, z:to[2], duration:1.1, ease:'power2.inOut',
      onUpdate:()=>{ if(ref.current) ref.current.position.set(o.x,o.y,o.z); }
    });
    return () => { tl.kill(); };
  }, []);

  return (
    <mesh ref={ref}>
      <sphereGeometry args={[0.16,14,14]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9} />
    </mesh>
  );
};

// ── 2D label overlay (DOM, projected via useFrame) ─────────────────────────────
// We calculate screen positions manually and overlay divs
interface LabelData { id:string; pos:[number,number,number]; label:string; sub:string; active:boolean; }

const LabelsOverlay:React.FC<{ labels:LabelData[]; containerRef:React.RefObject<HTMLDivElement> }> = ({ labels, containerRef }) => {
  const { camera, size } = useThree();
  const [positions, setPositions] = useState<Record<string,{x:number;y:number}>>({});

  useFrame(() => {
    const result:Record<string,{x:number;y:number}> = {};
    labels.forEach(l => {
      const v = new THREE.Vector3(l.pos[0], l.pos[1]-0.6, l.pos[2]);
      v.project(camera);
      result[l.id] = {
        x: (v.x+1)/2 * size.width,
        y: (1-v.y)/2 * size.height,
      };
    });
    setPositions(result);
  });

  if (!containerRef.current) return null;

  return (
    <>
      {labels.map(l => {
        const p = positions[l.id];
        if (!p) return null;
        return (
          <div key={l.id} style={{
            position:'absolute', left:p.x, top:p.y,
            transform:'translate(-50%,-50%)',
            pointerEvents:'none', textAlign:'center', userSelect:'none',
          }}>
            <div style={{ fontSize:'11px', fontWeight:800, color:l.active?C.purple:'#24212B', fontFamily:'system-ui,sans-serif', whiteSpace:'nowrap', textShadow:'0 1px 3px rgba(255,255,255,0.8)' }}>{l.label}</div>
            <div style={{ fontSize:'8px', color:'#716B7A', fontFamily:'system-ui,sans-serif', whiteSpace:'nowrap' }}>{l.sub}</div>
          </div>
        );
      })}
    </>
  );
};

// ── Packet tag overlay ──────────────────────────────────────────────────────────
const PacketTagOverlay:React.FC<{
  pktRef:React.RefObject<THREE.Mesh>; tag:string; color:string; show:boolean;
  containerRef:React.RefObject<HTMLDivElement>;
}> = ({ pktRef, tag, color, show, containerRef }) => {
  const { camera, size } = useThree();
  const [pos, setPos] = useState({ x:-200, y:-200 });

  useFrame(() => {
    if (!pktRef.current || !show) return;
    const v = pktRef.current.position.clone();
    v.project(camera);
    setPos({ x:(v.x+1)/2*size.width, y:(1-v.y)/2*size.height - 20 });
  });

  if (!show || !containerRef.current) return null;
  return (
    <div style={{
      position:'absolute', left:pos.x, top:pos.y,
      transform:'translate(-50%,-50%)',
      background:color, color:'white', fontSize:'8px', fontWeight:800,
      padding:'2px 7px', borderRadius:8, whiteSpace:'nowrap',
      boxShadow:'0 2px 8px rgba(0,0,0,0.2)', pointerEvents:'none',
      fontFamily:'system-ui,sans-serif',
    }}>{tag}</div>
  );
};

// ── Scene ───────────────────────────────────────────────────────────────────────
const Scene:React.FC<{
  step:Step; onDone:()=>void;
  containerRef:React.RefObject<HTMLDivElement>;
}> = ({ step, onDone, containerRef }) => {
  const [pKey, setPKey] = useState(0);
  const [show, setShow]  = useState(false);
  const pktRef = useRef<THREE.Mesh>(null);

  useEffect(()=>{
    setShow(false);
    const t = setTimeout(()=>{ setShow(true); setPKey(k=>k+1); },350);
    return ()=>clearTimeout(t);
  },[step.id]);

  const nodes:[string,'user'|'server'|'cache'|'db',string,string][] = [
    ['user',   'user',   'User',           'Browser / App'],
    ['server', 'server', step.srvLabel,    'Business Logic'],
    ['cache',  'cache',  'Redis Cache',    step.cs==='hit'?'HIT <1ms':step.cs==='miss'?'MISS':'Memcached'],
    ['db',     'db',     'Database',       'Source of Truth'],
  ];

  const beams = [
    { a:POS.user,   b:POS.server, on:step.active.includes('user')   &&step.active.includes('server'), col:C.purple },
    { a:POS.server, b:POS.cache,  on:step.active.includes('server') &&step.active.includes('cache'),  col:step.cs==='hit'?C.green:step.cs==='miss'?C.red:C.purple },
    { a:POS.server, b:POS.db,     on:step.active.includes('server') &&step.active.includes('db'),     col:C.red },
    { a:POS.cache,  b:POS.db,     on:false, col:'#C4B5FD' },
  ];

  const labels:LabelData[] = nodes.map(([id,,label,sub])=>({
    id, pos:POS[id], label, sub, active:step.active.includes(id),
  }));

  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight position={[5,8,5]} intensity={1.1} />
      <directionalLight position={[-3,4,-3]} intensity={0.3} color="#EEE9FF" />
      <IsoCamera />
      <Floor />
      {beams.map((b,i)=><Beam key={i} a={b.a} b={b.b} active={b.on} color={b.col}/>)}
      {nodes.map(([id,type])=>(
        <NodeBox key={id} pos={POS[id]} active={step.active.includes(id)}
          type={type} cs={id==='cache'?step.cs:'idle'} />
      ))}
      {show && step.pkt && (
        <Packet key={pKey} ref={pktRef as any}
          from={POS[step.pkt.from]} to={POS[step.pkt.to]}
          color={step.pkt.color} onDone={onDone}
        />
      )}
      <LabelsOverlay labels={labels} containerRef={containerRef} />
      {show && step.pkt && (
        <PacketTagOverlay pktRef={pktRef} tag={step.pkt.tag}
          color={step.pkt.color} show={show} containerRef={containerRef} />
      )}
    </>
  );
};

// Need forwardRef for Packet
const PacketFwd = React.forwardRef<THREE.Mesh, {
  from:[number,number,number]; to:[number,number,number];
  color:string; onDone:()=>void;
}>(({ from, to, color, onDone }, ref) => {
  const internalRef = useRef<THREE.Mesh>(null);
  const r = (ref as React.RefObject<THREE.Mesh>) || internalRef;

  useEffect(() => {
    if (!r.current) return;
    const o = { x:from[0], y:from[1]+0.5, z:from[2] };
    r.current.position.set(o.x,o.y,o.z);
    const tl = gsap.timeline({ onComplete:onDone });
    tl.to(o, { x:to[0], y:to[1]+0.5, z:to[2], duration:1.1, ease:'power2.inOut',
      onUpdate:()=>{ if(r.current) r.current.position.set(o.x,o.y,o.z); }
    });
    return ()=>{ tl.kill(); };
  },[]);

  return (
    <mesh ref={r}>
      <sphereGeometry args={[0.16,14,14]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9}/>
    </mesh>
  );
});

// ── Main component ──────────────────────────────────────────────────────────────
const Inner:React.FC<{ onErr:()=>void }> = ({ onErr }) => {
  const [idx,setIdx]     = useState(0);
  const [paused,setPaused] = useState(false);
  const [done,setDone]   = useState(false);
  const containerRef     = useRef<HTMLDivElement>(null);

  const step = STEPS[idx];
  const goTo = useCallback((i:number)=>{ setIdx(Math.max(0,Math.min(STEPS.length-1,i))); setPaused(true); setDone(false); },[]);

  useEffect(()=>{
    if(paused){ const t=setTimeout(()=>setPaused(false),7000); return ()=>clearTimeout(t); }
    if(!done) return;
    const t=setTimeout(()=>{ setIdx(i=>(i+1)%STEPS.length); setDone(false); },1800);
    return ()=>clearTimeout(t);
  },[paused,done]);

  return (
    <div className="cb3d-wrapper">
      <div className="cb3d-canvas" ref={containerRef} style={{position:'relative'}}>
        <Canvas
          orthographic
          camera={{ position:[7,8,7], zoom:72, near:0.1, far:200 }}
          gl={{ antialias:true, alpha:false, powerPreference:'default', failIfMajorPerformanceCaveat:false }}
          style={{ background:C.bg }}
          onCreated={({ gl })=>{
            if (!(gl.getContext())) { onErr(); }
          }}
        >
          <Suspense fallback={null}>
            <Scene step={step} onDone={()=>setDone(true)} containerRef={containerRef} />
          </Suspense>
        </Canvas>

        {/* DOM label overlays rendered inside the canvas container */}
        <div style={{ position:'absolute', inset:0, pointerEvents:'none' }} id="cb3d-dom-overlay" />
      </div>

      <div className="cb3d-info">
        <span className="cb3d-pill">{idx+1} / {STEPS.length}</span>
        <div className="cb3d-info-text">
          <span className="cb3d-step-label">{step.label}</span>
          <span className="cb3d-step-desc">{step.desc}</span>
        </div>
      </div>

      <div className="cb3d-controls">
        <button className="cb3d-ctrl-btn" onClick={()=>goTo(idx-1)} disabled={idx===0}>&#8592;</button>
        <button className="cb3d-ctrl-btn" onClick={()=>{ setIdx(0); setDone(false); setPaused(false); }}>&#8635;</button>
        <button className="cb3d-ctrl-btn cb3d-ctrl-btn--play" onClick={()=>setPaused(p=>!p)}>{paused?'▶':'⏸'}</button>
        <button className="cb3d-ctrl-btn" onClick={()=>goTo(idx+1)} disabled={idx===STEPS.length-1}>&#8594;</button>
        <div className="cb3d-dots">
          {STEPS.map((_,i)=>(
            <button key={i} className={`cb3d-dot${i===idx?' cb3d-dot--active':''}`} onClick={()=>goTo(i)}/>
          ))}
        </div>
      </div>

      {step.cs!=='idle' && (
        <div className={`cb3d-cache-badge cb3d-cache-badge--${step.cs}`}>
          Cache {step.cs==='hit'?'HIT ✓':'MISS ✗'}
        </div>
      )}
    </div>
  );
};

// ── Export ──────────────────────────────────────────────────────────────────────
const CacheBasics3D:React.FC = () => {
  const [fallback, setFallback] = useState(false);

  if (fallback) {
    const Flow = React.lazy(()=>import('./CacheBasicsFlow'));
    return (
      <Suspense fallback={<div style={{height:420,display:'flex',alignItems:'center',justifyContent:'center',color:C.purple,fontWeight:700}}>Loading...</div>}>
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
