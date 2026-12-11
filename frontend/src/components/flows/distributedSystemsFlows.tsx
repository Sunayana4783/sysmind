import React from 'react';
import { C, type FlowDef } from '../HLDFlow';

const box = (c: string, bg: string, t: string) => <svg width="32" height="28" viewBox="0 0 48 40" fill="none"><rect x="4" y="4" width="40" height="32" rx="6" fill={bg} stroke={c} strokeWidth="2"/><text x="24" y="24" textAnchor="middle" fontSize="9" fontWeight="700" fill={c}>{t}</text></svg>;
const srv = (c: string, bg: string) => <svg width="32" height="32" viewBox="0 0 48 48" fill="none"><rect x="4" y="8" width="40" height="10" rx="3" fill={c} stroke={c} strokeWidth="1.5"/><rect x="4" y="22" width="40" height="10" rx="3" fill={bg} stroke={c} strokeWidth="1.5"/><rect x="4" y="36" width="40" height="10" rx="3" fill={bg} stroke={c} strokeWidth="1.5"/><circle cx="36" cy="13" r="2" fill="white"/></svg>;

export const dsFundamentalsDef: FlowDef = {
  nodes: [
    { id:'n1', label:'Node 1', sublabel:'Peer',   icon:(a)=>srv(a?C.primary:'#C4B5FD',a?C.primaryBg:'#F5F3FF'), position:{x:30,y:170},  mobilePosition:{x:10,y:170} },
    { id:'n2', label:'Node 2', sublabel:'Peer',   icon:(a)=>srv(a?C.orange:'#fdba74', a?C.orangeBg:'#fff7ed'),  position:{x:250,y:60},  mobilePosition:{x:170,y:60} },
    { id:'n3', label:'Node 3', sublabel:'Peer',   icon:(a)=>srv(a?C.green:'#86efac',  a?C.greenBg:'#f0fff4'),   position:{x:250,y:280}, mobilePosition:{x:170,y:280} },
    { id:'n4', label:'Node 4', sublabel:'Peer',   icon:(a)=>srv(a?C.blue:'#93c5fd',   a?C.blueBg:'#eff6ff'),    position:{x:450,y:170}, mobilePosition:{x:310,y:170} },
  ],
  edges: [
    { id:'1-2', source:'n1', target:'n2', label:'msg', sourceHandle:'top-s',  targetHandle:'left',    type:'smoothstep' },
    { id:'1-3', source:'n1', target:'n3', label:'msg', sourceHandle:'bottom', targetHandle:'left',    type:'smoothstep' },
    { id:'2-4', source:'n2', target:'n4', label:'msg', sourceHandle:'right',  targetHandle:'top',     type:'smoothstep' },
    { id:'3-4', source:'n3', target:'n4', label:'msg', sourceHandle:'right',  targetHandle:'bottom-t',type:'smoothstep' },
    { id:'2-3', source:'n2', target:'n3', label:'sync',sourceHandle:'bottom', targetHandle:'top',     type:'smoothstep' },
  ],
  steps: [
    { label:'Distributed System', description:'Multiple independent nodes work together — appear as one system to users, can span data centers', activeNodes:['n1','n2','n3','n4'], animatedEdges:[], edgeColor:{} },
    { label:'Nodes Communicate via Messages', description:'No shared memory — nodes communicate only by passing messages over the network', activeNodes:['n1','n2'], animatedEdges:['1-2'], edgeColor:{'1-2':C.primary} },
    { label:'Any Node Can Fail', description:'Networks partition, nodes crash — distributed systems must handle partial failures gracefully', activeNodes:['n1','n3'], animatedEdges:['1-3'], edgeColor:{'1-3':C.orange} },
    { label:'No Global Clock', description:'Each node has its own clock — clocks drift, ordering events across nodes is a hard problem', activeNodes:['n2','n3'], animatedEdges:['2-3'], edgeColor:{'2-3':C.blue} },
    { label:'Scale Horizontally', description:'Add nodes to increase capacity — distributed systems scale far beyond what any single machine can do', activeNodes:['n2','n4','n3'], animatedEdges:['2-4','3-4'], edgeColor:{'2-4':C.green,'3-4':C.green} },
  ],
};

export const dsConsistencyDef: FlowDef = {
  nodes: [
    { id:'cl',  label:'Client',   sublabel:'Write then read',    icon:(a)=>box(a?C.primary:'#C4B5FD',a?C.primaryBg:'#F5F3FF','CL'), position:{x:20,y:170},  mobilePosition:{x:10,y:170} },
    { id:'sc',  label:'Strong',   sublabel:'Always latest',      icon:(a)=>box(a?C.blue:'#93c5fd',  a?C.blueBg:'#eff6ff', 'SC'),   position:{x:260,y:30},  mobilePosition:{x:170,y:30} },
    { id:'ec',  label:'Eventual', sublabel:'Converges later',    icon:(a)=>box(a?C.green:'#86efac', a?C.greenBg:'#f0fff4','EC'),   position:{x:260,y:170}, mobilePosition:{x:170,y:170} },
    { id:'cc',  label:'Causal',   sublabel:'Cause before effect',icon:(a)=>box(a?C.orange:'#fdba74',a?C.orangeBg:'#fff7ed','CC'),  position:{x:260,y:310}, mobilePosition:{x:170,y:310} },
    { id:'db',  label:'DB',       sublabel:'Distributed',        icon:(a)=>srv(a?C.primary:'#C4B5FD',a?C.primaryBg:'#F5F3FF'),     position:{x:460,y:170}, mobilePosition:{x:310,y:170} },
  ],
  edges: [
    { id:'cl-sc',source:'cl', target:'sc', label:'read-after-write', sourceHandle:'top-s',  targetHandle:'left', type:'smoothstep' },
    { id:'cl-ec',source:'cl', target:'ec', label:'DNS, social',       sourceHandle:'right',  targetHandle:'left', type:'smoothstep' },
    { id:'cl-cc',source:'cl', target:'cc', label:'messaging',         sourceHandle:'bottom', targetHandle:'left', type:'smoothstep' },
    { id:'sc-db',source:'sc', target:'db', label:'ZooKeeper/spanner', sourceHandle:'right',  targetHandle:'top',  type:'smoothstep' },
    { id:'ec-db',source:'ec', target:'db', label:'Cassandra/DNS',     sourceHandle:'right',  targetHandle:'left', type:'smoothstep' },
  ],
  steps: [
    { label:'Strong Consistency', description:'After a write, every read returns the latest value — requires coordination overhead. Used in banking', activeNodes:['cl','sc','db'], animatedEdges:['cl-sc','sc-db'], edgeColor:{'cl-sc':C.blue,'sc-db':C.blue} },
    { label:'Eventual Consistency', description:'All replicas converge to same value eventually — fast but may read stale data temporarily', activeNodes:['cl','ec','db'], animatedEdges:['cl-ec','ec-db'], edgeColor:{'cl-ec':C.green,'ec-db':C.green} },
    { label:'Causal Consistency', description:'Operations causally related are seen in correct order — reply always after the question', activeNodes:['cl','cc'], animatedEdges:['cl-cc'], edgeColor:{'cl-cc':C.orange} },
    { label:'Trade-offs', description:'Strong: safe but slow. Eventual: fast but can serve stale data. Causal: balance — common in social apps', activeNodes:['sc','ec','cc'], animatedEdges:[], edgeColor:{} },
    { label:'Choose Based on Use Case', description:'Bank balance = strong. Social likes = eventual. Messaging thread = causal', activeNodes:['cl','sc','ec','cc'], animatedEdges:['cl-sc','cl-ec','cl-cc'], edgeColor:{'cl-sc':C.blue,'cl-ec':C.green,'cl-cc':C.orange} },
  ],
};

export const consensusDef: FlowDef = {
  nodes: [
    { id:'l',   label:'Leader',   sublabel:'Raft leader',      icon:(a)=>box(a?C.orange:'#fdba74',a?C.orangeBg:'#fff7ed','LDR'), position:{x:20,y:170},  mobilePosition:{x:10,y:170} },
    { id:'f1',  label:'Follower 1',sublabel:'Replicates',      icon:(a)=>srv(a?C.primary:'#C4B5FD',a?C.primaryBg:'#F5F3FF'),    position:{x:260,y:30},  mobilePosition:{x:170,y:30} },
    { id:'f2',  label:'Follower 2',sublabel:'Replicates',      icon:(a)=>srv(a?C.primary:'#C4B5FD',a?C.primaryBg:'#F5F3FF'),    position:{x:260,y:170}, mobilePosition:{x:170,y:170} },
    { id:'f3',  label:'Follower 3',sublabel:'Replicates',      icon:(a)=>srv(a?C.primary:'#C4B5FD',a?C.primaryBg:'#F5F3FF'),    position:{x:260,y:310}, mobilePosition:{x:170,y:310} },
    { id:'ok',  label:'Committed', sublabel:'Majority ack',   icon:(a)=>box(a?C.green:'#86efac', a?C.greenBg:'#f0fff4','OK'),   position:{x:470,y:170}, mobilePosition:{x:320,y:170} },
  ],
  edges: [
    { id:'l-f1',source:'l', target:'f1', label:'append',  sourceHandle:'top-s',  targetHandle:'left',    type:'smoothstep' },
    { id:'l-f2',source:'l', target:'f2', label:'append',  sourceHandle:'right',  targetHandle:'left',    type:'smoothstep' },
    { id:'l-f3',source:'l', target:'f3', label:'append',  sourceHandle:'bottom', targetHandle:'left',    type:'smoothstep' },
    { id:'f1-o',source:'f1',target:'ok', label:'ack',     sourceHandle:'right',  targetHandle:'top',     type:'smoothstep' },
    { id:'f2-o',source:'f2',target:'ok', label:'ack',     sourceHandle:'right',  targetHandle:'left',    type:'smoothstep' },
    { id:'f3-o',source:'f3',target:'ok', label:'ack',     sourceHandle:'right',  targetHandle:'bottom-t',type:'smoothstep' },
  ],
  steps: [
    { label:'Leader Election', description:'In Raft, one node is elected leader via voting — leader handles all writes', activeNodes:['l'], animatedEdges:[], edgeColor:{} },
    { label:'Leader Replicates Log', description:'Leader appends entry to its log and sends AppendEntries to all followers', activeNodes:['l','f1','f2','f3'], animatedEdges:['l-f1','l-f2','l-f3'], edgeColor:{'l-f1':C.primary,'l-f2':C.primary,'l-f3':C.primary} },
    { label:'Followers Acknowledge', description:'Followers write to their log and send ACK to leader', activeNodes:['f1','f2','f3','ok'], animatedEdges:['f1-o','f2-o','f3-o'], edgeColor:{'f1-o':C.green,'f2-o':C.green,'f3-o':C.green} },
    { label:'Majority Commits', description:'Once majority (2 of 3) ack — leader commits the entry. Can tolerate 1 failure of 3 nodes', activeNodes:['ok'], animatedEdges:[], edgeColor:{}, nodeOverride:{'ok':{hit:true}} },
    { label:'Leader Failure Recovery', description:'If leader fails, followers elect a new leader — no data loss if committed to majority', activeNodes:['f1','f2'], animatedEdges:['l-f1','l-f2'], edgeColor:{'l-f1':C.orange,'l-f2':C.orange} },
  ],
};

export const capTheoremDsDef: FlowDef = {
  nodes: [
    { id:'n1', label:'Node 1',    sublabel:'Data v1',          icon:(a)=>srv(a?C.primary:'#C4B5FD',a?C.primaryBg:'#F5F3FF'),     position:{x:30,y:170},  mobilePosition:{x:10,y:170} },
    { id:'n2', label:'Node 2',    sublabel:'Data v?',          icon:(a)=>srv(a?C.orange:'#fdba74', a?C.orangeBg:'#fff7ed'),       position:{x:250,y:60},  mobilePosition:{x:170,y:60} },
    { id:'n3', label:'Node 3',    sublabel:'Data v?',          icon:(a)=>srv(a?C.blue:'#93c5fd',   a?C.blueBg:'#eff6ff'),         position:{x:250,y:280}, mobilePosition:{x:170,y:280} },
    { id:'net',label:'Network Partition',sublabel:'Split!',    icon:(a)=>box(a?C.red:'#fca5a5',  a?C.redBg:'#fff5f5', '✕'),      position:{x:450,y:170}, mobilePosition:{x:310,y:170} },
  ],
  edges: [
    { id:'1-2',  source:'n1',  target:'n2',  label:'blocked',  sourceHandle:'top-s',  targetHandle:'left',    type:'smoothstep' },
    { id:'1-3',  source:'n1',  target:'n3',  label:'blocked',  sourceHandle:'bottom', targetHandle:'left',    type:'smoothstep' },
    { id:'n2-p', source:'n2',  target:'net', label:'partition',sourceHandle:'right',  targetHandle:'top',     type:'smoothstep' },
    { id:'n3-p', source:'n3',  target:'net', label:'partition',sourceHandle:'right',  targetHandle:'bottom-t',type:'smoothstep' },
  ],
  steps: [
    { label:'Network Partition Occurs', description:'Node 2 and Node 3 cannot reach Node 1 — network split, messages lost', activeNodes:['n1','n2','n3','net'], animatedEdges:['1-2','1-3'], edgeColor:{'1-2':C.red,'1-3':C.red} },
    { label:'Choose CP (Consistency)', description:'Reject writes on partitioned nodes — data stays consistent, availability sacrificed', activeNodes:['n2','n3'], animatedEdges:[], edgeColor:{}, nodeOverride:{'n2':{miss:true},'n3':{miss:true}} },
    { label:'Choose AP (Availability)', description:'Accept writes on all nodes — system stays available but data diverges temporarily', activeNodes:['n2','n3'], animatedEdges:[], edgeColor:{}, nodeOverride:{'n2':{hit:true},'n3':{hit:true}} },
    { label:'Partition Always Happens', description:'Networks are unreliable — partition tolerance is a must in any distributed system', activeNodes:['net'], animatedEdges:['n2-p','n3-p'], edgeColor:{'n2-p':C.red,'n3-p':C.red} },
    { label:'Real Systems Choose AP', description:'Most internet systems choose AP with eventual consistency — be available, converge later', activeNodes:['n1','n2','n3'], animatedEdges:[], edgeColor:{} },
  ],
};

export const dsArchComponentsDef: FlowDef = {
  nodes: [
    { id:'cl',  label:'Client',      sublabel:'Request',         icon:(a)=>box(a?C.primary:'#C4B5FD',a?C.primaryBg:'#F5F3FF','CL'), position:{x:20,y:170},  mobilePosition:{x:10,y:170} },
    { id:'lb',  label:'Load Bal.',   sublabel:'Entry point',     icon:(a)=>box(a?C.orange:'#fdba74',a?C.orangeBg:'#fff7ed','LB'),  position:{x:200,y:170}, mobilePosition:{x:140,y:170} },
    { id:'s1',  label:'Node A',      sublabel:'Region US',       icon:(a)=>srv(a?C.primary:'#C4B5FD',a?C.primaryBg:'#F5F3FF'),    position:{x:380,y:60},  mobilePosition:{x:270,y:60} },
    { id:'s2',  label:'Node B',      sublabel:'Region EU',       icon:(a)=>srv(a?C.blue:'#93c5fd',  a?C.blueBg:'#eff6ff'),        position:{x:380,y:280}, mobilePosition:{x:270,y:280} },
    { id:'db',  label:'Distributed DB',sublabel:'Shared state',  icon:(a)=>cyl(a?C.green:'#86efac', a?C.greenBg:'#f0fff4'),       position:{x:560,y:170}, mobilePosition:{x:390,y:170} },
  ],
  edges: [
    { id:'cl-lb', source:'cl',  target:'lb', label:'request',  sourceHandle:'right',  targetHandle:'left',    type:'smoothstep' },
    { id:'lb-s1', source:'lb',  target:'s1', label:'route',    sourceHandle:'top-s',  targetHandle:'left',    type:'smoothstep' },
    { id:'lb-s2', source:'lb',  target:'s2', label:'route',    sourceHandle:'bottom', targetHandle:'left',    type:'smoothstep' },
    { id:'s1-db', source:'s1',  target:'db', label:'read/write',sourceHandle:'right', targetHandle:'top',     type:'smoothstep' },
    { id:'s2-db', source:'s2',  target:'db', label:'read/write',sourceHandle:'right', targetHandle:'bottom-t',type:'smoothstep' },
  ],
  steps: [
    { label:'Distributed Architecture', description:'Nodes spread across regions — each handles requests independently, shares state via distributed DB', activeNodes:['lb','s1','s2'], animatedEdges:[], edgeColor:{} },
    { label:'Client Enters via LB', description:'Load balancer routes request to nearest available node', activeNodes:['cl','lb'], animatedEdges:['cl-lb'], edgeColor:{'cl-lb':C.primary} },
    { label:'Node A (US Region)', description:'Node A serves US traffic — lower latency for US users', activeNodes:['lb','s1'], animatedEdges:['lb-s1'], edgeColor:{'lb-s1':C.primary} },
    { label:'Node B (EU Region)', description:'Node B serves EU traffic — data residency compliance', activeNodes:['lb','s2'], animatedEdges:['lb-s2'], edgeColor:{'lb-s2':C.blue} },
    { label:'Shared Distributed DB', description:'Both nodes read/write to distributed DB — consistency managed by replication protocol', activeNodes:['s1','s2','db'], animatedEdges:['s1-db','s2-db'], edgeColor:{'s1-db':C.green,'s2-db':C.green} },
  ],
};

export const dsCommNodesDef: FlowDef = {
  nodes: [
    { id:'n1', label:'Node 1', sublabel:'Sender',   icon:(a)=>srv(a?C.primary:'#C4B5FD',a?C.primaryBg:'#F5F3FF'), position:{x:30,y:170},  mobilePosition:{x:10,y:170} },
    { id:'n2', label:'Node 2', sublabel:'Receiver', icon:(a)=>srv(a?C.blue:'#93c5fd',  a?C.blueBg:'#eff6ff'),     position:{x:280,y:60},  mobilePosition:{x:190,y:60} },
    { id:'n3', label:'Node 3', sublabel:'Receiver', icon:(a)=>srv(a?C.green:'#86efac', a?C.greenBg:'#f0fff4'),    position:{x:280,y:280}, mobilePosition:{x:190,y:280} },
    { id:'net',label:'Network',sublabel:'May fail', icon:(a)=>box(a?C.orange:'#fdba74',a?C.orangeBg:'#fff7ed','NET'), position:{x:460,y:170}, mobilePosition:{x:320,y:170} },
  ],
  edges: [
    { id:'1-2', source:'n1', target:'n2', label:'RPC call',  sourceHandle:'top-s',  targetHandle:'left',    type:'smoothstep' },
    { id:'1-3', source:'n1', target:'n3', label:'RPC call',  sourceHandle:'bottom', targetHandle:'left',    type:'smoothstep' },
    { id:'2-net',source:'n2',target:'net',label:'via network',sourceHandle:'right', targetHandle:'top',     type:'smoothstep' },
    { id:'3-net',source:'n3',target:'net',label:'via network',sourceHandle:'right', targetHandle:'bottom-t',type:'smoothstep' },
  ],
  steps: [
    { label:'Message Passing Only', description:'Nodes have no shared memory — all communication is via messages over the network', activeNodes:['n1','n2'], animatedEdges:['1-2'], edgeColor:{'1-2':C.primary} },
    { label:'RPC Calls', description:'Remote Procedure Calls let Node 1 call functions on Node 2 as if they were local — but network can fail', activeNodes:['n1','n2','n3'], animatedEdges:['1-2','1-3'], edgeColor:{'1-2':C.primary,'1-3':C.blue} },
    { label:'Network is Unreliable', description:'Messages can be delayed, lost, or duplicated — always design for partial failure', activeNodes:['n2','n3','net'], animatedEdges:['2-net','3-net'], edgeColor:{'2-net':C.orange,'3-net':C.orange} },
    { label:'Idempotent Operations', description:'Design operations that can be safely retried — same result if called once or many times', activeNodes:['n1'], animatedEdges:[], edgeColor:{} },
    { label:'Async vs Sync', description:'Synchronous RPC blocks the caller. Async messaging (queues) decouples sender and receiver', activeNodes:['n1','n2','n3'], animatedEdges:['1-2','1-3'], edgeColor:{'1-2':C.blue,'1-3':C.green} },
  ],
};

export const dsClocksOrderingDef: FlowDef = {
  nodes: [
    { id:'n1', label:'Node 1',       sublabel:'Clock: 10:00:01', icon:(a)=>srv(a?C.primary:'#C4B5FD',a?C.primaryBg:'#F5F3FF'), position:{x:30,y:60},   mobilePosition:{x:10,y:60} },
    { id:'n2', label:'Node 2',       sublabel:'Clock: 10:00:03', icon:(a)=>srv(a?C.orange:'#fdba74', a?C.orangeBg:'#fff7ed'),  position:{x:30,y:280},  mobilePosition:{x:10,y:280} },
    { id:'lc', label:'Logical Clock',sublabel:'Lamport stamps',  icon:(a)=>box(a?C.blue:'#93c5fd', a?C.blueBg:'#eff6ff','LC'), position:{x:270,y:170}, mobilePosition:{x:190,y:170} },
    { id:'vc', label:'Vector Clock', sublabel:'Causal order',    icon:(a)=>box(a?C.green:'#86efac',a?C.greenBg:'#f0fff4','VC'), position:{x:460,y:170}, mobilePosition:{x:320,y:170} },
  ],
  edges: [
    { id:'n1-lc', source:'n1', target:'lc', label:'event A', sourceHandle:'right',  targetHandle:'top',     type:'smoothstep' },
    { id:'n2-lc', source:'n2', target:'lc', label:'event B', sourceHandle:'right',  targetHandle:'bottom-t',type:'smoothstep' },
    { id:'lc-vc', source:'lc', target:'vc', label:'causal',  sourceHandle:'right',  targetHandle:'left',    type:'smoothstep' },
  ],
  steps: [
    { label:'No Global Clock', description:'Each node has its own clock — clocks drift and cannot be perfectly synchronized across machines', activeNodes:['n1','n2'], animatedEdges:[], edgeColor:{} },
    { label:'Clock Skew Problem', description:'Node 1 says 10:00:01, Node 2 says 10:00:03 — which event happened first?', activeNodes:['n1','n2','lc'], animatedEdges:['n1-lc','n2-lc'], edgeColor:{'n1-lc':C.orange,'n2-lc':C.orange} },
    { label:'Lamport Logical Clocks', description:'Assign monotonic counters to events — not wall-clock time. If A causes B, A.clock < B.clock', activeNodes:['n1','n2','lc'], animatedEdges:['n1-lc','n2-lc'], edgeColor:{'n1-lc':C.blue,'n2-lc':C.blue} },
    { label:'Vector Clocks', description:'Track causality across multiple nodes — {N1:3, N2:1} means N1 sent 3 events, N2 sent 1', activeNodes:['lc','vc'], animatedEdges:['lc-vc'], edgeColor:{'lc-vc':C.green} },
    { label:'Why It Matters', description:'Event ordering is critical for replication, conflict resolution, and debugging distributed bugs', activeNodes:['n1','n2','lc','vc'], animatedEdges:['n1-lc','n2-lc','lc-vc'], edgeColor:{'n1-lc':C.primary,'n2-lc':C.blue,'lc-vc':C.green} },
  ],
};

export const dsFaultToleranceDef: FlowDef = {
  nodes: [
    { id:'n1', label:'Node 1',    sublabel:'Primary',           icon:(a)=>srv(a?C.primary:'#C4B5FD',a?C.primaryBg:'#F5F3FF'), position:{x:30,y:60},   mobilePosition:{x:10,y:60} },
    { id:'n2', label:'Node 2',    sublabel:'Replica',           icon:(a)=>srv(a?C.blue:'#93c5fd',  a?C.blueBg:'#eff6ff'),     position:{x:30,y:280},  mobilePosition:{x:10,y:280} },
    { id:'fail',label:'Failure',  sublabel:'Node 1 crashes',    icon:(a)=>box(a?C.red:'#fca5a5',  a?C.redBg:'#fff5f5', '✕'), position:{x:260,y:60},  mobilePosition:{x:170,y:60} },
    { id:'ok',  label:'Recovery', sublabel:'Node 2 takes over', icon:(a)=>box(a?C.green:'#86efac',a?C.greenBg:'#f0fff4','OK'), position:{x:450,y:170}, mobilePosition:{x:310,y:170} },
  ],
  edges: [
    { id:'n1-f',  source:'n1', target:'fail',label:'crashes',  sourceHandle:'right',  targetHandle:'left',    type:'smoothstep' },
    { id:'n2-ok', source:'n2', target:'ok',  label:'promotes', sourceHandle:'right',  targetHandle:'bottom-t',type:'smoothstep' },
    { id:'n1-n2', source:'n1', target:'n2',  label:'replicates',sourceHandle:'bottom',targetHandle:'top',     type:'smoothstep' },
    { id:'f-ok',  source:'fail',target:'ok', label:'detected', sourceHandle:'bottom', targetHandle:'top',     type:'smoothstep' },
  ],
  steps: [
    { label:'Replication for Fault Tolerance', description:'Every write to Node 1 is replicated to Node 2 — two copies means one can fail safely', activeNodes:['n1','n2'], animatedEdges:['n1-n2'], edgeColor:{'n1-n2':C.primary} },
    { label:'Node 1 Crashes', description:'Hardware failure, OOM, or network partition — Node 1 becomes unavailable', activeNodes:['n1','fail'], animatedEdges:['n1-f'], edgeColor:{'n1-f':C.red} },
    { label:'Failure Detected', description:'Health checks or heartbeat timeout — cluster detects Node 1 is down within seconds', activeNodes:['fail','ok'], animatedEdges:['f-ok'], edgeColor:{'f-ok':C.orange} },
    { label:'Node 2 Promotes', description:'Node 2 is promoted to primary — it already has all the data from replication', activeNodes:['n2','ok'], animatedEdges:['n2-ok'], edgeColor:{'n2-ok':C.green} },
    { label:'Zero Data Loss', description:'Because data was replicated before crash — no transactions lost. System continues with minimal downtime', activeNodes:['ok'], animatedEdges:[], edgeColor:{}, nodeOverride:{'ok':{hit:true}} },
  ],
};

export const dsTransactionsDef: FlowDef = {
  nodes: [
    { id:'svc', label:'Service',    sublabel:'Transaction init', icon:(a)=>srv(a?C.primary:'#C4B5FD',a?C.primaryBg:'#F5F3FF'), position:{x:20,y:170},  mobilePosition:{x:10,y:170} },
    { id:'2pc', label:'2PC',        sublabel:'Two-phase commit', icon:(a)=>box(a?C.orange:'#fdba74',a?C.orangeBg:'#fff7ed','2PC'), position:{x:230,y:60},  mobilePosition:{x:160,y:60} },
    { id:'saga',label:'Saga',       sublabel:'Compensating txn', icon:(a)=>box(a?C.green:'#86efac',a?C.greenBg:'#f0fff4','SAGA'), position:{x:230,y:280}, mobilePosition:{x:160,y:280} },
    { id:'ok',  label:'Committed',  sublabel:'All or nothing',   icon:(a)=>box(a?C.blue:'#93c5fd', a?C.blueBg:'#eff6ff', 'OK'), position:{x:440,y:170}, mobilePosition:{x:300,y:170} },
  ],
  edges: [
    { id:'s-2',  source:'svc',  target:'2pc', label:'prepare', sourceHandle:'top-s',  targetHandle:'left',    type:'smoothstep' },
    { id:'s-sg', source:'svc',  target:'saga',label:'publish', sourceHandle:'bottom', targetHandle:'left',    type:'smoothstep' },
    { id:'2-ok', source:'2pc',  target:'ok',  label:'commit',  sourceHandle:'right',  targetHandle:'top',     type:'smoothstep' },
    { id:'sg-ok',source:'saga', target:'ok',  label:'complete',sourceHandle:'right',  targetHandle:'bottom-t',type:'smoothstep' },
  ],
  steps: [
    { label:'Distributed Transaction Problem', description:'Two services must both succeed or both fail — no shared DB to use ACID transactions', activeNodes:['svc'], animatedEdges:[], edgeColor:{} },
    { label:'2-Phase Commit (2PC)', description:'Phase 1: coordinator asks all nodes "can you commit?" Phase 2: if all say yes, commit; else abort', activeNodes:['svc','2pc'], animatedEdges:['s-2'], edgeColor:{'s-2':C.orange} },
    { label:'2PC Problems', description:'Blocking protocol — if coordinator crashes during phase 2, participants wait forever (stuck)', activeNodes:['2pc'], animatedEdges:[], edgeColor:{}, nodeOverride:{'2pc':{warn:true}} },
    { label:'Saga Pattern', description:'Break transaction into steps — each step publishes an event, next step consumes it. On failure, run compensating actions', activeNodes:['svc','saga'], animatedEdges:['s-sg'], edgeColor:{'s-sg':C.green} },
    { label:'Both Approaches', description:'2PC: strong consistency, blocking. Saga: eventual consistency, non-blocking — Saga preferred for microservices', activeNodes:['2pc','saga','ok'], animatedEdges:['2-ok','sg-ok'], edgeColor:{'2-ok':C.orange,'sg-ok':C.green} },
  ],
};

export const distributedSystemsFlowMap: Record<string, FlowDef> = {
  'Distributed Systems Fundamentals':  dsFundamentalsDef,
  'Architecture and Components':       dsArchComponentsDef,
  'Communication Between Nodes':       dsCommNodesDef,
  'Time, Clocks and Event Ordering':   dsClocksOrderingDef,
  'Consistency Models':                dsConsistencyDef,
  'Consensus Algorithms':              consensusDef,
  'Distributed Transactions':          dsTransactionsDef,
  'Fault Tolerance and Replication':   dsFaultToleranceDef,
  'Partition Tolerance and CAP Theorem': capTheoremDsDef,
  'Observability in Distributed Systems': dsFundamentalsDef,
};
