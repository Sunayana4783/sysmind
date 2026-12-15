/**
 * IsoFlow — Universal isometric diagram engine.
 *
 * Fixes vs v1:
 *  1. Node positions derived from each FlowDef's own {position}/{mobilePosition}
 *     coordinates → every diagram has its own unique topology.
 *  2. Icons rendered INSIDE the CubeNode SVG via <foreignObject> so they are
 *     always centred on the cube face regardless of hex size.
 */

import React, {
  useState, useEffect, useRef, useCallback, useMemo,
} from 'react';
import gsap from 'gsap';
import { type FlowDef } from './HLDFlow';
import './IsoFlow.css';

// ─── Colour palette per node type ────────────────────────────────────────────
interface NodePalette {
  bg: string; active: string; left: string; right: string; shadow: string;
}

const TYPE_PALETTE: Record<string, NodePalette> = {
  user:      { bg:'#818CF8', active:'#4F46E5', left:'#4338CA', right:'#312E81', shadow:'rgba(79,70,229,0.5)' },
  server:    { bg:'#38BDF8', active:'#0284C7', left:'#0369A1', right:'#075985', shadow:'rgba(2,132,199,0.5)' },
  db:        { bg:'#A78BFA', active:'#7C3AED', left:'#6D28D9', right:'#4C1D95', shadow:'rgba(124,58,237,0.5)' },
  cache:     { bg:'#34D399', active:'#059669', left:'#047857', right:'#065F46', shadow:'rgba(5,150,105,0.5)' },
  queue:     { bg:'#FBBF24', active:'#D97706', left:'#B45309', right:'#92400E', shadow:'rgba(217,119,6,0.5)' },
  gateway:   { bg:'#F472B6', active:'#DB2777', left:'#BE185D', right:'#9D174D', shadow:'rgba(219,39,119,0.5)' },
  cloud:     { bg:'#67E8F9', active:'#0891B2', left:'#0E7490', right:'#155E75', shadow:'rgba(8,145,178,0.5)' },
  lb:        { bg:'#86EFAC', active:'#16A34A', left:'#15803D', right:'#14532D', shadow:'rgba(22,163,74,0.5)' },
  monitor:   { bg:'#FCA5A5', active:'#DC2626', left:'#B91C1C', right:'#7F1D1D', shadow:'rgba(220,38,38,0.5)' },
  pattern:   { bg:'#FDE68A', active:'#D97706', left:'#B45309', right:'#78350F', shadow:'rgba(217,119,6,0.5)' },
  data:      { bg:'#6EE7B7', active:'#059669', left:'#047857', right:'#064E3B', shadow:'rgba(5,150,105,0.4)' },
  container: { bg:'#93C5FD', active:'#2563EB', left:'#1D4ED8', right:'#1E3A8A', shadow:'rgba(37,99,235,0.5)' },
  worker:    { bg:'#C084FC', active:'#9333EA', left:'#7E22CE', right:'#581C87', shadow:'rgba(147,51,234,0.5)' },
  resource:  { bg:'#FB923C', active:'#EA580C', left:'#C2410C', right:'#7C2D12', shadow:'rgba(234,88,12,0.5)' },
  arch:      { bg:'#94A3B8', active:'#475569', left:'#334155', right:'#1E293B', shadow:'rgba(71,85,105,0.5)' },
  calc:      { bg:'#A5B4FC', active:'#4F46E5', left:'#4338CA', right:'#312E81', shadow:'rgba(79,70,229,0.4)' },
  protocol:  { bg:'#FCD34D', active:'#B45309', left:'#92400E', right:'#78350F', shadow:'rgba(180,83,9,0.5)' },
  box:       { bg:'#C4B5FD', active:'#7C3AED', left:'#6D28D9', right:'#4C1D95', shadow:'rgba(124,58,237,0.4)' },
};

function inferType(id: string, label: string): string {
  const i = id.toLowerCase();
  const l = label.toLowerCase();

  // ── ID-first matching (most precise) ─────────────────────────────────────

  // User / client
  if (/^(usr|cl\b|c1\b|c2\b|c3\b|mob|web\b|u\b)/.test(i) || /user|client|browser|mobile/.test(l)) return 'user';

  // Load balancer (must come before server so lb* doesn't become server)
  if (/^(lb\d*|l4|l7|dns|ring|rr|lc|ip)\b/.test(i) || /load.?bal|nlb|alb|dns lb|hash ring|round.?robin/.test(l)) return 'lb';

  // Database / replica / shard / node
  if (/^(db[a-z]?\d*|sh\d+|n\d+|pri\b|rep\b|sql|nos|col|doc|kv|gph)\b/.test(i) || /database|replica|shard|primary|secondary|postgres|mongo|cassandra|dynamo|neo4j/.test(l)) return 'db';

  // Cache / Redis
  if (/^(cache|cch|red\b|redis|lru|lfu|ttl|evict)\b/.test(i) || /redis|cache|memcache|in.?mem|evict/.test(l)) return 'cache';

  // Message queue / broker / topic / producer / consumer
  if (/^(q\d*|mq\b|brk|dlq|que|prod|cons|rmq|sqs|top\b|p\d-q|kafka)\b/.test(i) || /queue|kafka|rabbit|broker|topic|message bus/.test(l)) return 'queue';

  // Gateway / WAF / auth / rate-limit
  if (/^(gw\b|ag\b|waf|auth|rl\b|inet)\b/.test(i) || /gateway|api gw|waf|shield/.test(l)) return 'gateway';

  // CDN / cloud / edge / origin / push/pull cache
  if (/^(cdn|ori|e\d+\b|cld|push|pull|purge)\b/.test(i) || /cdn|cloud|edge\b|region|pop\b/.test(l)) return 'cloud';

  // Monitoring / observability / alerts / SLI/SLO
  if (/^(prom|graf|kb\b|alrt|mon\b|obs|trc|sli|slo|sla)\b/.test(i) || /grafana|kibana|pagerduty|prometheus|alert|observe|trace/.test(l)) return 'monitor';

  // CPU / resource / capacity metric boxes
  if (/^(cpu|mem|bw|sto|sat|cur|hi\b|lo\b|opt|peak|trf|rps|lat|err)\b/.test(i) || /^(cpu|memory|bandwidth|storage|throughput|latency)$/.test(l)) return 'resource';

  // Stream processor / window / Kafka Streams / Flink
  if (/^(str\b|win|wm|fl\b|ks\b|flink)\b/.test(i) || /flink|kafka streams|tumbling|sliding window|stream process/.test(l)) return 'worker';

  // Kubernetes / container / pod / deploy / CI
  if (/^(k8s|pod\b|img|code\b|ci\b|dep\b)\b/.test(i) || /kubernetes|docker|container|pod\b/.test(l)) return 'container';

  // Circuit breaker / retry / fix / pattern
  if (/^(cb\b|ret\b|fb\b|fix\b|pat\b|inv\b|blk|saga)\b/.test(i) || /circuit|retry|fallback|fix\b|pattern|bulkhead/.test(l)) return 'pattern';

  // Data / event / record / schema
  if (/^(evt\b|ent\b|raw\b|enr|fil|rec\b|sch\b)\b/.test(i) || /^(event|record|schema|payload)$/.test(l)) return 'data';

  // Estimation/calculation box nodes (IDs like rps, dau, r-d, d-y, a-p etc.)
  if (/^(dau|rps|calc|day|yr|r-|d-|a-p|w-p|m-s|b-sv|s-sv|s-r\b|q-r|q-s|r-c)\b/.test(i)) return 'calc';

  // Architecture concept boxes
  if (/^(req\b|hld\b|lld\b|nfr\b|trd\b|adr\b|ans\b|est\b|deep\b|prob\b|sys\b|sep\b|sca\b)\b/.test(i)) return 'arch';

  // Communication protocol boxes
  if (/^(rest\b|grpc\b|ws\b|sse\b|poll\b)\b/.test(i) || /^(rest|grpc|websocket|long.?poll|server.?sent)$/.test(l)) return 'protocol';

  // Server / app / service / pool — broad fallback
  if (/^(app\d*|srv\b|s\d+\b|svc[ab]?\b|bl\b|mono\b|rp\b|pool\b|ms\d*)\b/.test(i) || /server|service|svc\b|app\b|microservice/.test(l)) return 'server';

  // Broad label fallbacks
  if (/database|replica|shard|primary|storage|persist/.test(l)) return 'db';
  if (/redis|cache|ttl|lru|lfu/.test(l))                        return 'cache';
  if (/queue|kafka|rabbit|broker|topic/.test(l))                 return 'queue';
  if (/gateway|gw\b|waf|auth\b/.test(l))                        return 'gateway';
  if (/cdn|cloud|edge\b|region/.test(l))                        return 'cloud';
  if (/load.?bal|nlb|alb/.test(l))                              return 'lb';
  if (/monitor|metric|alert|trace/.test(l))                     return 'monitor';

  return 'box';
}

function getPalette(id: string, label: string): NodePalette {
  return TYPE_PALETTE[inferType(id, label)] ?? TYPE_PALETTE.box;
}

// ─── SVG icon paths per type (rendered as inline SVG inside cube) ─────────────
// All icons are drawn in a 44×44 viewBox, white strokes/fills so they pop
// against any palette colour.

function renderIcon(type: string, active: boolean): React.ReactNode {
  const op = active ? 1 : 0.85;
  switch (type) {
    case 'user':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <circle cx="22" cy="14" r="8" fill="white" opacity={op}/>
          <path d="M6 42c0-8.84 7.16-16 16-16s16 7.16 16 16"
            stroke="white" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity={op}/>
        </svg>
      );
    case 'server':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <rect x="4" y="5"  width="36" height="10" rx="3" fill="white" opacity={op}/>
          <rect x="4" y="18" width="36" height="10" rx="3" fill="white" opacity={op * 0.8}/>
          <rect x="4" y="31" width="36" height="10" rx="3" fill="white" opacity={op * 0.6}/>
          <circle cx="36" cy="10" r="3" fill="#22c55e"/>
          <circle cx="29" cy="10" r="2" fill="white" opacity="0.5"/>
        </svg>
      );
    case 'db':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <ellipse cx="22" cy="10" rx="15" ry="6" fill="white" opacity={op}/>
          <path d="M7 10v22c0 3.31 6.72 6 15 6s15-2.69 15-6V10"
            fill="white" opacity={op * 0.65}/>
          <ellipse cx="22" cy="22" rx="15" ry="6" fill="white" opacity={op * 0.35}/>
          <ellipse cx="22" cy="32" rx="15" ry="6" fill="white" opacity={op * 0.9}/>
        </svg>
      );
    case 'cache':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <path d="M27 3L13 25h11l-4 16 18-22H27L31 3z"
            fill="white" opacity={op}/>
        </svg>
      );
    case 'queue':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <rect x="3" y="7"  width="32" height="8" rx="2.5" fill="white" opacity={op}/>
          <rect x="3" y="18" width="32" height="8" rx="2.5" fill="white" opacity={op * 0.8}/>
          <rect x="3" y="29" width="32" height="8" rx="2.5" fill="white" opacity={op * 0.6}/>
          <path d="M38 11l5 5-5 5" stroke="white" strokeWidth="2.5"
            strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={op}/>
        </svg>
      );
    case 'gateway':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <path d="M22 3L5 12v9c0 10.5 7.3 20.3 17 22 9.7-1.7 17-11.5 17-22v-9L22 3z"
            fill="white" opacity={op * 0.9}/>
          <path d="M14 22l6 6 10-11"
            stroke="rgba(219,39,119,0.9)" strokeWidth="3.5"
            strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      );
    case 'cloud':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <path d="M36 34H10a10 10 0 010-20c.34 0 .67.02 1 .05A11 11 0 0133 20a9 9 0 013 14z"
            fill="white" opacity={op}/>
        </svg>
      );
    case 'lb':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <line x1="22" y1="8" x2="22" y2="22" stroke="white" strokeWidth="3" strokeLinecap="round" opacity={op}/>
          <line x1="6" y1="8" x2="38" y2="8" stroke="white" strokeWidth="3" strokeLinecap="round" opacity={op}/>
          <circle cx="6"  cy="8"  r="4.5" fill="white" opacity={op}/>
          <circle cx="38" cy="8"  r="4.5" fill="white" opacity={op}/>
          <line x1="6"  y1="12" x2="6"  y2="22" stroke="white" strokeWidth="2.5" strokeLinecap="round" opacity={op * 0.7}/>
          <line x1="38" y1="12" x2="38" y2="22" stroke="white" strokeWidth="2.5" strokeLinecap="round" opacity={op * 0.7}/>
          <rect x="14" y="22" width="16" height="8" rx="2" fill="white" opacity={op * 0.8}/>
          <line x1="22" y1="30" x2="22" y2="38" stroke="white" strokeWidth="3" strokeLinecap="round" opacity={op * 0.7}/>
        </svg>
      );
    case 'monitor':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <rect x="3" y="5" width="38" height="28" rx="4" fill="white" opacity={op * 0.9}/>
          <path d="M10 25l6-8 6 10 5-6 5 4"
            stroke="rgba(220,38,38,0.8)" strokeWidth="2.8"
            strokeLinecap="round" strokeLinejoin="round"/>
          <rect x="17" y="34" width="10" height="5" rx="1.5" fill="white" opacity={op * 0.7}/>
          <line x1="12" y1="39" x2="32" y2="39" stroke="white" strokeWidth="2.5" strokeLinecap="round" opacity={op * 0.6}/>
        </svg>
      );
    // Pattern / Fix / Circuit breaker / Retry (wrench/gear icon)
    case 'pattern':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <circle cx="22" cy="22" r="10" stroke="white" strokeWidth="3.5" fill="none" opacity={op}/>
          <circle cx="22" cy="22" r="4"  fill="white" opacity={op}/>
          <line x1="22" y1="4"  x2="22" y2="12" stroke="white" strokeWidth="3.5" strokeLinecap="round" opacity={op}/>
          <line x1="22" y1="32" x2="22" y2="40" stroke="white" strokeWidth="3.5" strokeLinecap="round" opacity={op}/>
          <line x1="4"  y1="22" x2="12" y2="22" stroke="white" strokeWidth="3.5" strokeLinecap="round" opacity={op}/>
          <line x1="32" y1="22" x2="40" y2="22" stroke="white" strokeWidth="3.5" strokeLinecap="round" opacity={op}/>
        </svg>
      );
    // Data / Event / Record (document with lines icon)
    case 'data':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <rect x="8" y="4" width="28" height="36" rx="4" fill="white" opacity={op * 0.9}/>
          <line x1="13" y1="14" x2="31" y2="14" stroke="rgba(124,58,237,0.6)" strokeWidth="2.5" strokeLinecap="round"/>
          <line x1="13" y1="21" x2="31" y2="21" stroke="rgba(124,58,237,0.6)" strokeWidth="2.5" strokeLinecap="round"/>
          <line x1="13" y1="28" x2="24" y2="28" stroke="rgba(124,58,237,0.4)" strokeWidth="2.5" strokeLinecap="round"/>
        </svg>
      );
    // Container / Pod / Docker (box with whale-stripe icon)
    case 'container':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <rect x="4" y="4"  width="17" height="17" rx="3" fill="white" opacity={op}/>
          <rect x="23" y="4"  width="17" height="17" rx="3" fill="white" opacity={op * 0.8}/>
          <rect x="4" y="23" width="17" height="17" rx="3" fill="white" opacity={op * 0.8}/>
          <rect x="23" y="23" width="17" height="17" rx="3" fill="white" opacity={op * 0.6}/>
        </svg>
      );
    // Worker / Processor / Function (cog/process icon)
    case 'worker':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <path d="M22 6l3 6h-6l3-6z" fill="white" opacity={op}/>
          <path d="M22 38l3-6h-6l3 6z" fill="white" opacity={op}/>
          <path d="M6 22l6 3v-6L6 22z"  fill="white" opacity={op}/>
          <path d="M38 22l-6 3v-6l6 3z" fill="white" opacity={op}/>
          <circle cx="22" cy="22" r="9" stroke="white" strokeWidth="3.5" fill="none" opacity={op}/>
          <circle cx="22" cy="22" r="4" fill="white" opacity={op}/>
        </svg>
      );
    // Resource / CPU / Memory / Bandwidth (chip/gauge icon)
    case 'resource':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <rect x="10" y="10" width="24" height="24" rx="4" stroke="white" strokeWidth="3" fill="none" opacity={op}/>
          <rect x="15" y="15" width="14" height="14" rx="2" fill="white" opacity={op * 0.9}/>
          <line x1="16" y1="6"  x2="16" y2="10" stroke="white" strokeWidth="3" strokeLinecap="round" opacity={op}/>
          <line x1="22" y1="6"  x2="22" y2="10" stroke="white" strokeWidth="3" strokeLinecap="round" opacity={op}/>
          <line x1="28" y1="6"  x2="28" y2="10" stroke="white" strokeWidth="3" strokeLinecap="round" opacity={op}/>
          <line x1="16" y1="34" x2="16" y2="38" stroke="white" strokeWidth="3" strokeLinecap="round" opacity={op}/>
          <line x1="22" y1="34" x2="22" y2="38" stroke="white" strokeWidth="3" strokeLinecap="round" opacity={op}/>
          <line x1="28" y1="34" x2="28" y2="38" stroke="white" strokeWidth="3" strokeLinecap="round" opacity={op}/>
          <line x1="6"  y1="16" x2="10" y2="16" stroke="white" strokeWidth="3" strokeLinecap="round" opacity={op}/>
          <line x1="6"  y1="22" x2="10" y2="22" stroke="white" strokeWidth="3" strokeLinecap="round" opacity={op}/>
          <line x1="6"  y1="28" x2="10" y2="28" stroke="white" strokeWidth="3" strokeLinecap="round" opacity={op}/>
          <line x1="34" y1="16" x2="38" y2="16" stroke="white" strokeWidth="3" strokeLinecap="round" opacity={op}/>
          <line x1="34" y1="22" x2="38" y2="22" stroke="white" strokeWidth="3" strokeLinecap="round" opacity={op}/>
          <line x1="34" y1="28" x2="38" y2="28" stroke="white" strokeWidth="3" strokeLinecap="round" opacity={op}/>
        </svg>
      );
    // Architecture concept (blueprint/diagram icon)
    case 'arch':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <rect x="4" y="4" width="36" height="36" rx="4" stroke="white" strokeWidth="2.5" fill="none" opacity={op * 0.7}/>
          <line x1="4"  y1="16" x2="40" y2="16" stroke="white" strokeWidth="1.5" opacity={op * 0.5}/>
          <line x1="16" y1="4"  x2="16" y2="40" stroke="white" strokeWidth="1.5" opacity={op * 0.5}/>
          <circle cx="16" cy="16" r="4" fill="white" opacity={op}/>
          <circle cx="30" cy="30" r="4" fill="white" opacity={op}/>
          <line x1="16" y1="16" x2="30" y2="30" stroke="white" strokeWidth="2.5" strokeLinecap="round" opacity={op * 0.9}/>
        </svg>
      );
    // Calculation / estimation (calculator/formula icon)
    case 'calc':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <rect x="6" y="6" width="32" height="32" rx="5" fill="white" opacity={op * 0.9}/>
          <rect x="10" y="10" width="10" height="6"  rx="1.5" fill="rgba(79,70,229,0.5)"/>
          <rect x="24" y="10" width="10" height="6"  rx="1.5" fill="rgba(79,70,229,0.5)"/>
          <rect x="10" y="20" width="10" height="6"  rx="1.5" fill="rgba(79,70,229,0.4)"/>
          <rect x="24" y="20" width="10" height="6"  rx="1.5" fill="rgba(79,70,229,0.4)"/>
          <rect x="10" y="30" width="10" height="6"  rx="1.5" fill="rgba(79,70,229,0.3)"/>
          <rect x="24" y="30" width="10" height="6"  rx="1.5" fill="rgba(79,70,229,0.3)"/>
        </svg>
      );
    // Protocol (REST / gRPC / WS — arrows icon)
    case 'protocol':
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <path d="M6 14h26l-6-6M6 14l6 6" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={op}/>
          <path d="M38 30H12l6-6M38 30l-6 6" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={op * 0.8}/>
        </svg>
      );
    case 'box':
    default:
      return (
        <svg width="32" height="32" viewBox="0 0 44 44" fill="none" style={{display:'block'}}>
          <rect x="5" y="5" width="34" height="34" rx="6" fill="white" opacity={op * 0.9}/>
          <line x1="5" y1="17" x2="39" y2="17" stroke="rgba(124,58,237,0.5)" strokeWidth="2"/>
          <line x1="17" y1="5"  x2="17" y2="39" stroke="rgba(124,58,237,0.3)" strokeWidth="1.5"/>
        </svg>
      );
  }
}

// ─── Convert FlowDef pixel positions → percentage of bounding box ─────────────
function flowDefsToPercent(
  nodeDefs: FlowDef['nodes'],
  isMobile: boolean,
): Record<string, { cx: number; cy: number }> {
  // Gather raw pixel coords
  const coords = nodeDefs.map(n => {
    const pos = isMobile && n.mobilePosition ? n.mobilePosition : n.position;
    return { id: n.id, x: pos.x, y: pos.y };
  });

  // Bounding box with padding so nodes aren't clipped at edges
  const PAD_X = 60; // extra horizontal margin in px so nodes don't sit at the border
  const PAD_Y = 50;
  const xs = coords.map(c => c.x);
  const ys = coords.map(c => c.y);
  const minX = Math.min(...xs) - PAD_X;
  const maxX = Math.max(...xs) + PAD_X;
  const minY = Math.min(...ys) - PAD_Y;
  const maxY = Math.max(...ys) + PAD_Y;
  const rangeX = maxX - minX || 1;
  const rangeY = maxY - minY || 1;

  // Map to 8%–92% range so nodes stay inside stage
  const pMin = 8, pMax = 92;
  const map: Record<string, { cx: number; cy: number }> = {};
  coords.forEach(c => {
    map[c.id] = {
      cx: pMin + ((c.x - minX) / rangeX) * (pMax - pMin),
      cy: pMin + ((c.y - minY) / rangeY) * (pMax - pMin),
    };
  });
  return map;
}

// ─── Rounded-hex cube node — renders icon inside via foreignObject ─────────────
const CubeNode: React.FC<{
  size: number;
  top: string; left: string; right: string;
  shadow: string;
  active: boolean;
  iconType: string;
}> = ({ size: s, top, left, right, shadow, active, iconType }) => {
  const h = s * 0.866;
  const r = s * 0.06;
  const pts = [
    [s*0.5,   0      ],
    [s*0.933, h*0.25 ],
    [s*0.933, h*0.75 ],
    [s*0.5,   h      ],
    [s*0.067, h*0.75 ],
    [s*0.067, h*0.25 ],
  ];
  const roundedHex = pts.map((p, i) => {
    const prev = pts[(i + pts.length - 1) % pts.length];
    const next = pts[(i + 1) % pts.length];
    const dx1 = p[0]-prev[0], dy1 = p[1]-prev[1];
    const dx2 = next[0]-p[0], dy2 = next[1]-p[1];
    const len1 = Math.sqrt(dx1*dx1+dy1*dy1)||1;
    const len2 = Math.sqrt(dx2*dx2+dy2*dy2)||1;
    const t1 = Math.min(r, len1/2), t2 = Math.min(r, len2/2);
    const inx = p[0]-(dx1/len1)*t1, iny = p[1]-(dy1/len1)*t1;
    const outx = p[0]+(dx2/len2)*t2, outy = p[1]+(dy2/len2)*t2;
    return `${i===0?'M':'L'}${inx.toFixed(2)},${iny.toFixed(2)} Q${p[0].toFixed(2)},${p[1].toFixed(2)} ${outx.toFixed(2)},${outy.toFixed(2)}`;
  }).join(' ')+' Z';

  const cx = s*0.5, cy = h*0.5;
  const topFace   = `M${s*0.5},0 L${s*0.933},${h*0.25} L${cx},${cy} L${s*0.067},${h*0.25} Z`;
  const leftFace  = `M${s*0.067},${h*0.25} L${cx},${cy} L${s*0.5},${h} L${s*0.067},${h*0.75} Z`;
  const rightFace = `M${s*0.933},${h*0.25} L${s*0.933},${h*0.75} L${s*0.5},${h} L${cx},${cy} Z`;

  // Icon centred on the top face (which sits in upper half of the hex)
  const iconSize = s * 0.42;
  const iconX = cx - iconSize / 2;
  const iconY = h * 0.1;

  return (
    <svg
      width={s} height={h} viewBox={`0 0 ${s} ${h}`}
      style={{
        display: 'block', overflow: 'visible',
        filter: active
          ? `drop-shadow(0 8px 22px ${shadow})`
          : `drop-shadow(0 3px 8px rgba(0,0,0,0.22))`,
      }}
    >
      {/* Three cube faces */}
      <path d={topFace}   fill={top}/>
      <path d={leftFace}  fill={left}/>
      <path d={rightFace} fill={right}/>
      {/* Face edge lines */}
      <line x1={cx} y1={0}  x2={cx} y2={cy} stroke="rgba(0,0,0,0.08)" strokeWidth="0.8"/>
      <line x1={cx} y1={cy} x2={cx} y2={h}  stroke="rgba(0,0,0,0.12)" strokeWidth="1"/>
      <line x1={s*0.067} y1={h*0.25} x2={cx} y2={cy} stroke="rgba(0,0,0,0.08)" strokeWidth="0.8"/>
      <line x1={s*0.933} y1={h*0.25} x2={cx} y2={cy} stroke="rgba(0,0,0,0.08)" strokeWidth="0.8"/>
      {/* Top face highlight */}
      <path d={topFace} fill="rgba(255,255,255,0.13)"/>
      {/* Outer border */}
      <path d={roundedHex} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="1.5"/>
      {/* Active glow ring */}
      {active && (
        <path d={roundedHex} fill="none" stroke={top} strokeWidth="3" opacity="0.4">
          <animate attributeName="opacity"      values="0.4;0.85;0.4" dur="1.4s" repeatCount="indefinite"/>
          <animate attributeName="stroke-width" values="3;5;3"        dur="1.4s" repeatCount="indefinite"/>
        </path>
      )}
      {/* Icon via foreignObject — centred on top face */}
      <foreignObject x={iconX} y={iconY} width={iconSize} height={iconSize}
        style={{ pointerEvents:'none', overflow:'visible' }}>
        <div
          // @ts-ignore — xmlns needed for foreignObject in SVG
          xmlns="http://www.w3.org/1999/xhtml"
          style={{
            width: iconSize, height: iconSize,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))',
          }}
        >
          {renderIcon(iconType, active)}
        </div>
      </foreignObject>
    </svg>
  );
};

// ─── SVG connection line ───────────────────────────────────────────────────────
const ConnLine: React.FC<{
  from: string; to: string;
  active: boolean; color: string;
  stageW: number; stageH: number; hexR: number;
  nodePos: Record<string, { cx: number; cy: number }>;
  lineId: string;
}> = ({ from, to, active, color, stageW, stageH, hexR, nodePos, lineId }) => {
  const f = nodePos[from], t = nodePos[to];
  if (!f || !t) return null;
  const x1 = f.cx/100*stageW, y1 = f.cy/100*stageH;
  const x2 = t.cx/100*stageW, y2 = t.cy/100*stageH;
  const dx = x2-x1, dy = y2-y1;
  const len = Math.sqrt(dx*dx+dy*dy)||1;
  const ux = dx/len, uy = dy/len;
  const sx = x1+ux*hexR, sy = y1+uy*hexR;
  const ex = x2-ux*hexR, ey = y2-uy*hexR;
  // Gentle quadratic curve (perpendicular offset = 16px)
  const mx = (sx+ex)/2 - uy*16;
  const my = (sy+ey)/2 + ux*16;
  const c = active ? color : '#C4B5FD';

  return (
    <svg style={{ position:'absolute', inset:0, width:'100%', height:'100%',
                  pointerEvents:'none', overflow:'visible', zIndex:5 }}>
      <defs>
        <marker id={lineId} viewBox="0 0 10 10" refX="8" refY="5"
          markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 1.5L8 5L0 8.5z" fill={c}/>
        </marker>
      </defs>
      <path
        d={`M${sx},${sy} Q${mx},${my} ${ex},${ey}`}
        stroke={c}
        strokeWidth={active ? 2.6 : 1.4}
        strokeDasharray={active ? '10 5' : '5 6'}
        fill="none"
        markerEnd={`url(#${lineId})`}
        style={{ transition:'stroke 0.3s, stroke-width 0.3s' }}
      >
        {active && (
          <animate attributeName="stroke-dashoffset"
            from="150" to="-20" dur="1.1s" repeatCount="indefinite"/>
        )}
      </path>
    </svg>
  );
};

// ─── Main IsoFlow component ────────────────────────────────────────────────────
const IsoFlow: React.FC<{ def: FlowDef }> = ({ def }) => {
  const { nodes: nodeDefs, edges: edgeDefs, steps } = def;

  const [idx,    setIdx]    = useState(0);
  const [paused, setPaused] = useState(false);
  const [done,   setDone]   = useState(false);
  const pktRef   = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ w: 800, h: 420 });
  const [isMobile,  setIsMobile]  = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>|null>(null);

  const step    = steps[idx];
  const HEX_SIZE = isMobile ? 72 : 94;
  const HEX_R    = HEX_SIZE * 0.5;

  // ── Positions from FlowDef data ────────────────────────────────────────────
  const nodePos = useMemo(
    () => flowDefsToPercent(nodeDefs, isMobile),
    [nodeDefs, isMobile],
  );

  // ── ResizeObserver ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!stageRef.current) return;
    const ro = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      setStageSize({ w: width, h: height });
      setIsMobile(width < 500);
    });
    ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, []);

  // ── Reset on def change ────────────────────────────────────────────────────
  useEffect(() => { setIdx(0); setPaused(false); setDone(false); }, [def]);

  // ── Navigation ─────────────────────────────────────────────────────────────
  const goTo = useCallback((i: number) => {
    setIdx(Math.max(0, Math.min(steps.length - 1, i)));
    setPaused(true); setDone(false);
  }, [steps.length]);

  // ── Auto-advance ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (paused) { timerRef.current = setTimeout(() => setPaused(false), 7000); return; }
    if (!done) return;
    timerRef.current = setTimeout(() => { setIdx(i => (i+1) % steps.length); setDone(false); }, 1800);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [paused, done, steps.length]);

  // ── GSAP packet ───────────────────────────────────────────────────────────
  const activeEdgeId = step.animatedEdges?.[0];
  const activeEdge   = edgeDefs.find(e => e.id === activeEdgeId);
  const edgeColor    = activeEdge ? (step.edgeColor?.[activeEdgeId!] ?? '#7C5CFC') : '#7C5CFC';

  useEffect(() => {
    if (!pktRef.current) return;
    if (!activeEdge) { gsap.set(pktRef.current, { opacity:0 }); setDone(true); return; }
    const { w, h } = stageSize;
    const f = nodePos[activeEdge.source], t = nodePos[activeEdge.target];
    if (!f || !t) { setDone(true); return; }
    const el = pktRef.current;
    gsap.killTweensOf(el);
    gsap.set(el, { x: f.cx/100*w, y: f.cy/100*h, opacity:1, scale:1 });
    gsap.timeline({
      onComplete: () => gsap.to(el, { opacity:0, scale:0.3, duration:0.25, onComplete: ()=>setDone(true) }),
    }).to(el, { x: t.cx/100*w, y: t.cy/100*h, duration:1.0, ease:'power2.inOut' });
  }, [idx, stageSize, activeEdge, nodePos]);

  // ── Connections ────────────────────────────────────────────────────────────
  const activeEdgeSet = new Set(step.animatedEdges ?? []);
  const connections = useMemo(() => {
    const seen = new Set<string>();
    return edgeDefs.reduce<Array<{ id:string; from:string; to:string; active:boolean; color:string }>>((acc, e) => {
      const key = [e.source, e.target].sort().join('--');
      if (seen.has(key)) return acc;
      seen.add(key);
      const isActive = activeEdgeSet.has(e.id);
      acc.push({ id: e.id, from: e.source, to: e.target, active: isActive,
        color: isActive ? (step.edgeColor?.[e.id] ?? '#7C5CFC') : '#C4B5FD' });
      return acc;
    }, []);
  }, [edgeDefs, activeEdgeSet, step.edgeColor]);

  // ── Node → step target ────────────────────────────────────────────────────
  const nodeStepTarget = useMemo(() => {
    const map: Record<string, number> = {};
    nodeDefs.forEach(n => {
      const si = steps.findIndex(s => s.activeNodes.includes(n.id));
      map[n.id] = si >= 0 ? si : 0;
    });
    return map;
  }, [nodeDefs, steps]);

  return (
    <div className="isoflow-wrapper">
      <div className="isoflow-stage" ref={stageRef}>
        <div className="isoflow-grid"/>

        {/* Connections */}
        {connections.map(c => (
          <ConnLine key={c.id} from={c.from} to={c.to}
            active={c.active} color={c.color}
            stageW={stageSize.w} stageH={stageSize.h}
            hexR={HEX_R} nodePos={nodePos}
            lineId={`ifl-${c.id}`}/>
        ))}

        {/* Nodes */}
        {nodeDefs.map(n => {
          const active   = step.activeNodes.includes(n.id);
          const pos      = nodePos[n.id];
          const pal      = getPalette(n.id, n.label);
          const override = step.nodeOverride?.[n.id] ?? {};
          const isHit    = !!(override as any).hit;
          const isMiss   = !!(override as any).miss;
          const isWarn   = !!(override as any).warn;
          const iconType = inferType(n.id, n.label);

          const fTop   = isHit ? '#22c55e' : isMiss ? '#ef4444' : isWarn ? '#f97316'
                       : active ? pal.active : pal.bg;
          const fLeft  = isHit ? '#15803D' : isMiss ? '#B91C1C' : isWarn ? '#c2410c'
                       : active ? pal.left  : pal.left + 'BB';
          const fRight = isHit ? '#14532D' : isMiss ? '#7F1D1D' : isWarn ? '#9a3412'
                       : active ? pal.right : pal.right + '99';

          return (
            <div
              key={n.id}
              className={`isoflow-node${active ? ' isoflow-node--active' : ''}`}
              style={{ left:`${pos.cx}%`, top:`${pos.cy}%` }}
              onClick={() => goTo(nodeStepTarget[n.id] ?? 0)}
              role="button" tabIndex={0}
              onKeyDown={e => e.key === 'Enter' && goTo(nodeStepTarget[n.id] ?? 0)}
              aria-label={`Jump to step for ${n.label}`}
            >
              <CubeNode
                size={HEX_SIZE}
                top={fTop} left={fLeft} right={fRight}
                shadow={pal.shadow} active={active}
                iconType={iconType}
              />
              <div className="isoflow-node__label"
                style={{ color: active ? pal.active : '#1E1B4B',
                         fontSize: isMobile ? '10px' : '12px' }}>
                {n.label}
              </div>
              {n.sublabel && (
                <div className="isoflow-node__sub"
                  style={{ fontSize: isMobile ? '8px' : '10px' }}>
                  {isHit ? 'HIT ✓' : isMiss ? 'MISS ✗' : isWarn ? '⚠ warn' : n.sublabel}
                </div>
              )}
              {active && (
                <div className="isoflow-node__badge" style={{ background: pal.active }}>
                  active
                </div>
              )}
            </div>
          );
        })}

        {/* Packet dot */}
        {activeEdge && (
          <div ref={pktRef} className="isoflow-packet"
            style={{ background: edgeColor, boxShadow:`0 0 14px ${edgeColor}` }}>
            <span className="isoflow-packet__tag" style={{ background: edgeColor }}>
              {activeEdge.label}
            </span>
          </div>
        )}

        <div className="isoflow-hint">Tap any node to jump to that step</div>
      </div>

      {/* Info panel */}
      <div className="isoflow-info">
        <span className="isoflow-pill">{idx+1} / {steps.length}</span>
        <div className="isoflow-info__text">
          <span className="isoflow-info__label">{step.label}</span>
          <span className="isoflow-info__desc">{step.description}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="isoflow-controls">
        <button className="isoflow-btn" onClick={() => goTo(idx-1)} disabled={idx===0}>← Prev</button>
        <div className="isoflow-dots">
          {steps.map((_,i) => (
            <button key={i}
              className={`isoflow-dot${i===idx?' isoflow-dot--active':''}`}
              onClick={() => goTo(i)} aria-label={`Step ${i+1}`}/>
          ))}
        </div>
        <button className="isoflow-btn isoflow-btn--play" onClick={() => setPaused(p=>!p)}>
          {paused ? '▶ Play' : '⏸ Pause'}
        </button>
        <button className="isoflow-btn" onClick={() => goTo(idx+1)} disabled={idx===steps.length-1}>Next →</button>
      </div>
    </div>
  );
};

export default IsoFlow;
