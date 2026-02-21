"use client";
import { useState, useRef, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ChevronRight, Search, ChevronDown, Copy, Check, Send, FileJson, FileText as FileTextIcon, GitBranch, Settings, Sparkles, X } from "lucide-react";

// ── Types ─────────────────────────────────────────────────
interface ColMeta { name:string; type:string; nullable:boolean; description:string; businessLabel:string; sampleValues?:string; usageNote?:string; pii?:boolean; }
interface RelatedTable { name:string; role:string; joinKey:string; columns:ColMeta[]; quality:{ completeness:string; keyHealth:string; freshness:string; uniqueness:string; score:number }; description:string; }
interface DataQuality { score:number; completeness:string; keyHealth:string; freshness:string; uniqueness:string; }
interface Entity { id:string; name:string; owner:string; team:string; sensitivity:"Public"|"Internal"|"Confidential"|"PII"; health:number; updated:string; definition:string; formula?:string; aiExplanation:string; relatedTables:RelatedTable[]; impactedMetrics:string[]; sql:string; quality:DataQuality; }

// ── Lineage ───────────────────────────────────────────────
interface LNode { id:string; label:string; x:number; y:number; }
interface LEdge { from:string; to:string; label?:string; }
const LNODES:LNode[] = [
  {id:"customers",label:"customers",x:120,y:50},{id:"orders",label:"orders",x:340,y:150},
  {id:"order_items",label:"order_items",x:560,y:80},{id:"products",label:"products",x:700,y:200},
  {id:"payments",label:"payments",x:200,y:300},{id:"refunds",label:"refunds",x:480,y:310},
  {id:"invoices",label:"invoices",x:90,y:220},{id:"subscriptions",label:"subscriptions",x:650,y:370},
  {id:"users",label:"users",x:380,y:30},{id:"events",label:"events",x:600,y:220},
];
const LEDGES:LEdge[] = [
  {from:"users",to:"customers",label:"1:1"},{from:"customers",to:"orders",label:"1:n"},
  {from:"orders",to:"order_items",label:"1:n"},{from:"order_items",to:"products",label:"n:1"},
  {from:"orders",to:"payments",label:"1:n"},{from:"orders",to:"refunds",label:"1:n"},
  {from:"customers",to:"invoices",label:"1:n"},{from:"invoices",to:"subscriptions",label:"1:1"},
  {from:"customers",to:"events",label:"1:n"},{from:"orders",to:"events",label:"1:n"},
];

const METRIC_TOOLTIPS: Record<string,string> = {
  MRR: "Monthly Recurring Revenue.\nThis entity contributes to MRR via amount_due.",
  ARR: "Annual Recurring Revenue.\nDerived from MRR × 12. Affected by subscription changes.",
  LTV: "Customer Lifetime Value.\nAggregate of net revenue per customer over their lifespan.",
  "Net Revenue Retention": "NRR measures revenue retained from existing customers over time.",
  DAU: "Daily Active Users. Tracked via the events table.",
  MAU: "Monthly Active Users. Aggregated from daily sessions.",
  "Churn Rate": "% of customers who cancelled in a given period.",
  NPS: "Net Promoter Score. Sourced from survey response data.",
  AOV: "Average Order Value. Mean of order_total across completed orders.",
  "Conversion Rate": "% of sessions that result in a completed order.",
  "Fulfillment Time": "Mean time from order placed to completed_at.",
  "Collection Rate": "% of invoiced amount that has been paid.",
  WAU: "Weekly Active Users.",
  "Activation Rate": "% of users who complete the onboarding funnel.",
  Retention: "% of users returning after 30 days.",
};

// ── Mock data ─────────────────────────────────────────────
const ENTITIES:Entity[] = [
  {
    id:"revenue", name:"Revenue", owner:"Sarah Chen", team:"Data Platform", sensitivity:"Internal",
    health:96, updated:"2 hr ago",
    definition:"Total monetary value received from customers for goods and services in a given period, net of refunds and discounts.",
    formula:"SUM(order_total) - SUM(refund_amount) WHERE status = 'completed'",
    aiExplanation:"Revenue is your primary top-line metric. It flows from confirmed orders and is adjusted by any refunds processed. Referenced across 14 downstream dashboards and 3 executive reports.",
    impactedMetrics:["MRR","ARR","Net Revenue Retention","LTV"],
    quality:{score:94,completeness:"98%",keyHealth:"100%",freshness:"2 hr ago",uniqueness:"100%"},
    sql:`SELECT\n  DATE_TRUNC('month', completed_at) AS month,\n  SUM(o.order_total) - COALESCE(SUM(r.refund_amount), 0) AS net_revenue\nFROM orders o\nLEFT JOIN refunds r ON r.order_id = o.id\nWHERE o.status = 'completed'\nGROUP BY 1 ORDER BY 1 DESC;`,
    relatedTables:[
      { name:"orders", role:"Primary source", joinKey:"orders.id", description:"Central transactional table storing all order records and their lifecycle status.", quality:{score:92,completeness:"98%",keyHealth:"100%",freshness:"2 hr ago",uniqueness:"100%"},
        columns:[
          {name:"id",type:"UUID",nullable:false,businessLabel:"Order ID",description:"Unique identifier",sampleValues:"a1b2-...",usageNote:"FK in 23 tables"},
          {name:"order_total",type:"DECIMAL(12,2)",nullable:false,businessLabel:"Gross Value",description:"Total before refunds",sampleValues:"49.99, 129.00",usageNote:"Used in revenue calculations"},
          {name:"currency",type:"VARCHAR(3)",nullable:false,businessLabel:"Currency",description:"ISO 4217 code",sampleValues:"USD, EUR"},
          {name:"status",type:"VARCHAR(32)",nullable:false,businessLabel:"Status",description:"Lifecycle state",sampleValues:"pending, completed",usageNote:"Filtered in all revenue reports"},
          {name:"completed_at",type:"TIMESTAMPTZ",nullable:true,businessLabel:"Completed At",description:"Fulfilment timestamp"},
          {name:"customer_id",type:"UUID",nullable:false,businessLabel:"Customer",description:"FK → customers.id",pii:true,usageNote:"Join key for segments"},
        ]},
      { name:"refunds", role:"Deduction source", joinKey:"refunds.order_id → orders.id", description:"Stores refund events; amount_due is subtracted from gross revenue in all revenue calculations.", quality:{score:88,completeness:"94%",keyHealth:"96%",freshness:"2 hr ago",uniqueness:"100%"},
        columns:[
          {name:"id",type:"UUID",nullable:false,businessLabel:"Refund ID",description:"Unique refund"},
          {name:"order_id",type:"UUID",nullable:false,businessLabel:"Order",description:"FK → orders.id",usageNote:"Join key"},
          {name:"refund_amount",type:"DECIMAL(12,2)",nullable:false,businessLabel:"Amount",description:"Subtracted from revenue",sampleValues:"9.99, 49.99"},
          {name:"reason",type:"VARCHAR(255)",nullable:true,businessLabel:"Reason",description:"Customer reason",sampleValues:"damaged, duplicate"},
          {name:"created_at",type:"TIMESTAMPTZ",nullable:false,businessLabel:"Date",description:"Refund processed at"},
        ]},
      { name:"payments", role:"Payment records", joinKey:"payments.order_id → orders.id", description:"One payment record per order attempt. Multiple records possible for retries.", quality:{score:90,completeness:"96%",keyHealth:"98%",freshness:"3 hr ago",uniqueness:"100%"},
        columns:[
          {name:"id",type:"UUID",nullable:false,businessLabel:"Payment ID",description:"Unique payment"},
          {name:"order_id",type:"UUID",nullable:false,businessLabel:"Order",description:"FK → orders.id"},
          {name:"amount",type:"DECIMAL(12,2)",nullable:false,businessLabel:"Amount",description:"Charged",sampleValues:"49.99"},
          {name:"gateway",type:"VARCHAR(64)",nullable:false,businessLabel:"Gateway",description:"Processor",sampleValues:"stripe, paypal"},
          {name:"status",type:"VARCHAR(32)",nullable:false,businessLabel:"Status",description:"Outcome",sampleValues:"succeeded, failed"},
        ]},
    ],
  },
  {
    id:"customers", name:"Customers", owner:"Marcus Webb", team:"CRM Team", sensitivity:"PII",
    health:91, updated:"5 min ago",
    definition:"Unique individuals or organizations that have made at least one confirmed purchase.",
    aiExplanation:"A customer record is created upon first successful order. PII fields (email, name) are encrypted at rest. The users table holds identity while customers stores purchase history.",
    impactedMetrics:["DAU","MAU","Churn Rate","NPS"],
    quality:{score:91,completeness:"96%",keyHealth:"100%",freshness:"5 min ago",uniqueness:"100%"},
    sql:`SELECT COUNT(DISTINCT id) AS total_customers,\n  COUNT(DISTINCT CASE WHEN created_at > NOW() - INTERVAL '30 days' THEN id END) AS new_30d\nFROM customers WHERE deleted_at IS NULL;`,
    relatedTables:[
      { name:"customers", role:"Primary entity", joinKey:"customers.id", description:"Core identity table for all paying customers. PII fields encrypted at rest.", quality:{score:91,completeness:"96%",keyHealth:"100%",freshness:"5 min ago",uniqueness:"100%"},
        columns:[
          {name:"id",type:"UUID",nullable:false,businessLabel:"Customer ID",description:"Primary key"},
          {name:"email",type:"VARCHAR(255)",nullable:false,businessLabel:"Email",description:"Contact email",pii:true,usageNote:"Encrypted at rest"},
          {name:"full_name",type:"VARCHAR(255)",nullable:true,businessLabel:"Name",description:"Display name",pii:true},
          {name:"created_at",type:"TIMESTAMPTZ",nullable:false,businessLabel:"Signup Date",description:"Account created"},
          {name:"ltv",type:"DECIMAL(12,2)",nullable:true,businessLabel:"LTV",description:"Lifetime value",usageNote:"Recalculated nightly"},
        ]},
      { name:"users", role:"Identity layer", joinKey:"users.id = customers.user_id", description:"Auth system identity. Users without a customers row are free/trial accounts.", quality:{score:95,completeness:"99%",keyHealth:"100%",freshness:"5 min ago",uniqueness:"100%"},
        columns:[
          {name:"id",type:"UUID",nullable:false,businessLabel:"User ID",description:"System ID"},
          {name:"email",type:"VARCHAR(255)",nullable:false,businessLabel:"Login Email",description:"Auth email",pii:true},
          {name:"role",type:"VARCHAR(32)",nullable:false,businessLabel:"Role",description:"Access level",sampleValues:"admin, viewer"},
          {name:"is_active",type:"BOOLEAN",nullable:false,businessLabel:"Active",description:"Enabled flag"},
        ]},
    ],
  },
  {
    id:"orders", name:"Orders", owner:"Alex Rivera", team:"Commerce", sensitivity:"Internal",
    health:88, updated:"8 min ago",
    definition:"A confirmed transaction composed of one or more items purchased by a customer.",
    aiExplanation:"Orders is the central transactional entity with 23 FK relationships. Status flows: pending → confirmed → shipped → completed.",
    impactedMetrics:["AOV","Conversion Rate","Fulfillment Time"],
    quality:{score:88,completeness:"94%",keyHealth:"88%",freshness:"8 min ago",uniqueness:"100%"},
    sql:`SELECT status, COUNT(*) AS count, AVG(order_total) AS avg_value\nFROM orders GROUP BY status;`,
    relatedTables:[
      { name:"orders", role:"Primary entity", joinKey:"orders.id", description:"Central transactional table. 23 downstream FK relationships.", quality:{score:88,completeness:"94%",keyHealth:"88%",freshness:"8 min ago",uniqueness:"100%"},
        columns:[
          {name:"id",type:"UUID",nullable:false,businessLabel:"Order ID",description:"Primary key"},
          {name:"customer_id",type:"UUID",nullable:false,businessLabel:"Customer",description:"FK → customers.id",pii:true},
          {name:"status",type:"VARCHAR(32)",nullable:false,businessLabel:"Status",description:"State",sampleValues:"pending, completed"},
          {name:"order_total",type:"DECIMAL(12,2)",nullable:false,businessLabel:"Total",description:"Gross value"},
        ]},
      { name:"order_items", role:"Line items", joinKey:"order_items.order_id → orders.id", description:"Each row is one product line within an order. Multiply quantity × unit_price to get line total.", quality:{score:86,completeness:"92%",keyHealth:"90%",freshness:"8 min ago",uniqueness:"100%"},
        columns:[
          {name:"id",type:"UUID",nullable:false,businessLabel:"Line Item",description:"Unique"},
          {name:"order_id",type:"UUID",nullable:false,businessLabel:"Order",description:"FK → orders.id"},
          {name:"product_id",type:"UUID",nullable:false,businessLabel:"Product",description:"FK → products.id"},
          {name:"quantity",type:"INTEGER",nullable:false,businessLabel:"Qty",description:"Units",sampleValues:"1,2,5"},
          {name:"unit_price",type:"DECIMAL(10,2)",nullable:false,businessLabel:"Unit Price",description:"Price at order time"},
        ]},
    ],
  },
  {
    id:"billing", name:"Billing", owner:"Finance Team", team:"Finance", sensitivity:"Confidential",
    health:74, updated:"1 day ago",
    definition:"Subscription and invoice data representing recurring payment obligations.",
    aiExplanation:"Billing captures recurring revenue streams. Health score is lower due to 2 broken FK relationships. The invoices table has a 34% null rate on paid_at — expected for pending invoices.",
    impactedMetrics:["MRR","Churn Rate","Collection Rate"],
    quality:{score:74,completeness:"82%",keyHealth:"74%",freshness:"1 day ago",uniqueness:"98%"},
    sql:`SELECT\n  SUM(CASE WHEN paid_at IS NOT NULL THEN amount_due ELSE 0 END) AS collected,\n  SUM(CASE WHEN paid_at IS NULL THEN amount_due ELSE 0 END) AS outstanding\nFROM invoices;`,
    relatedTables:[
      { name:"invoices", role:"Primary entity", joinKey:"invoices.id", description:"Stores billing records for each subscription period. 34% null rate on paid_at is expected.", quality:{score:74,completeness:"82%",keyHealth:"74%",freshness:"1 day ago",uniqueness:"98%"},
        columns:[
          {name:"id",type:"UUID",nullable:false,businessLabel:"Invoice ID",description:"Unique"},
          {name:"amount_due",type:"DECIMAL(12,2)",nullable:false,businessLabel:"Amount Due",description:"Total owed",usageNote:"MRR calc"},
          {name:"paid_at",type:"TIMESTAMPTZ",nullable:true,businessLabel:"Paid At",description:"Settlement time",usageNote:"34% null — normal"},
          {name:"status",type:"VARCHAR(32)",nullable:false,businessLabel:"Status",description:"State",sampleValues:"pending, paid, overdue"},
        ]},
    ],
  },
  {
    id:"users", name:"Users", owner:"Priya Nakamura", team:"Product", sensitivity:"PII",
    health:97, updated:"12 min ago",
    definition:"Any account holder who has authenticated to the platform, regardless of purchase status.",
    aiExplanation:"Users is the identity layer. Unlike Customers, Users includes free and trial accounts. Differentiating them is critical for accurate funnel conversion metrics.",
    impactedMetrics:["WAU","MAU","Activation Rate","Retention"],
    quality:{score:97,completeness:"99%",keyHealth:"100%",freshness:"12 min ago",uniqueness:"100%"},
    sql:`SELECT role, COUNT(*) FROM users WHERE is_active = true GROUP BY role;`,
    relatedTables:[
      { name:"users", role:"Primary entity", joinKey:"users.id", description:"Auth identity table. Includes free/trial users, unlike the customers table.", quality:{score:97,completeness:"99%",keyHealth:"100%",freshness:"12 min ago",uniqueness:"100%"},
        columns:[
          {name:"id",type:"UUID",nullable:false,businessLabel:"User ID",description:"Primary key"},
          {name:"email",type:"VARCHAR(255)",nullable:false,businessLabel:"Email",description:"Login email",pii:true},
          {name:"role",type:"VARCHAR(32)",nullable:false,businessLabel:"Role",description:"Level",sampleValues:"admin, viewer"},
          {name:"is_active",type:"BOOLEAN",nullable:false,businessLabel:"Active",description:"Enabled"},
          {name:"last_seen_at",type:"TIMESTAMPTZ",nullable:true,businessLabel:"Last Active",description:"Last login"},
        ]},
    ],
  },
];

const HEALTH_STATS = [
  { label:"Overall Health",    value:"92%", key:"overall" },
  { label:"Critical Tables",   value:"2",   key:"critical", alert:true },
  { label:"Broken Rels.",      value:"1",   key:"broken" },
  { label:"Freshness Alerts",  value:"0",   key:"fresh",   dim:true },
];

type SidebarMode = "entities" | "lineage";
type ChatMsg = { role:"user"|"ai"; text:string; chips?:string[] };
const mono: React.CSSProperties = { fontFamily:"'JetBrains Mono', monospace" };
const muted: React.CSSProperties = { color:"#737373" };
const b1 = "1px solid #1e1e1e";
const lbl: React.CSSProperties = { ...mono, fontSize:10, color:"#555", textTransform:"uppercase", letterSpacing:"0.08em", display:"block", marginBottom:10 };

// ── Column table ──────────────────────────────────────────
function ColTable({ columns }: { columns: ColMeta[] }) {
  return (
    <div style={{ overflowX:"auto" }}>
      <table style={{ width:"100%", borderCollapse:"collapse", fontSize:11 }}>
        <thead>
          <tr style={{ borderBottom:b1 }}>
            {["Column","Type","Business Label","Null?","PII","Sample Values","Usage Note"].map(h => (
              <th key={h} style={{ ...muted, ...mono, textAlign:"left", padding:"6px 10px", fontWeight:500, whiteSpace:"nowrap" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {columns.map((col,i) => (
            <tr key={col.name} style={{ borderBottom:i<columns.length-1?"1px solid #171717":undefined, background:i%2===1?"#0d0d0d":undefined }}>
              <td style={{ padding:"7px 10px", ...mono, fontSize:11, color:"#ededed", whiteSpace:"nowrap" }}>{col.name}{col.nullable&&<span style={{ color:"#555" }}>?</span>}</td>
              <td style={{ padding:"7px 10px", ...mono, fontSize:11, color:"#6366f1", whiteSpace:"nowrap" }}>{col.type}</td>
              <td style={{ padding:"7px 10px", fontSize:11, color:"#c4c4c4" }}>{col.businessLabel}</td>
              <td style={{ padding:"7px 10px", fontSize:11, ...muted }}>{col.nullable?"nullable":<span style={{ color:"#ededed", fontWeight:500 }}>required</span>}</td>
              <td style={{ padding:"7px 10px", fontSize:11, textAlign:"center" }}>{col.pii&&<span style={{ ...mono, fontSize:10, color:"#ef4444", border:"1px solid rgba(239,68,68,0.3)", padding:"1px 5px", borderRadius:4 }}>PII</span>}</td>
              <td style={{ padding:"7px 10px", fontSize:11, ...muted, maxWidth:180, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{col.sampleValues??"—"}</td>
              <td style={{ padding:"7px 10px", fontSize:11, color:"#595959", maxWidth:200 }}>{col.usageNote??"—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Multi-table tech section ──────────────────────────────
function TechSection({ entity }: { entity: Entity }) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);
  function toggle(n:string) { setOpen(p => { const s=new Set(p); s.has(n)?s.delete(n):s.add(n); return s; }); }
  function copySQL() { navigator.clipboard.writeText(entity.sql); setCopied(true); setTimeout(()=>setCopied(false),1500); }
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
      {entity.relatedTables.map(tbl => (
        <div key={tbl.name} style={{ border:b1, borderRadius:6, overflow:"hidden" }}>
          <button onClick={() => toggle(tbl.name)} style={{ width:"100%", display:"flex", alignItems:"center", justifyContent:"space-between", padding:"9px 14px", background:"#111", border:"none", cursor:"pointer" }}>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <span style={{ ...mono, fontSize:12, color:"#ededed" }}>{tbl.name}</span>
              <span style={{ ...mono, fontSize:10, color:"#555", border:b1, padding:"1px 6px", borderRadius:4 }}>{tbl.role}</span>
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:6 }}>
              <span style={{ fontSize:10, ...muted }}>{tbl.columns.length} cols</span>
              <ChevronDown size={12} style={{ color:"#555", transform:open.has(tbl.name)?"rotate(180deg)":undefined, transition:"transform 0.2s" }}/>
            </div>
          </button>
          {open.has(tbl.name) && <ColTable columns={tbl.columns}/>}
        </div>
      ))}
      <div style={{ border:b1, borderRadius:6, overflow:"hidden", marginTop:4 }}>
        <div style={{ padding:"8px 14px", borderBottom:b1, background:"#111", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <span style={{ ...mono, fontSize:11, color:"#555" }}>SQL Preview</span>
          <button onClick={copySQL} style={{ display:"flex", alignItems:"center", gap:5, background:"none", border:"none", cursor:"pointer", color:"#737373", fontSize:11, fontFamily:"inherit" }} className="hover:text-[#ededed] transition-colors">
            {copied?<Check size={12}/>:<Copy size={12}/>} {copied?"Copied":"Copy"}
          </button>
        </div>
        <pre style={{ ...mono, fontSize:12, color:"#a8c7ff", padding:14, margin:0, background:"#0d0d0d", overflowX:"auto", lineHeight:1.7 }}>{entity.sql}</pre>
      </div>
    </div>
  );
}

// ── Related Table Card ────────────────────────────────────
function qualityDot(score: number): string {
  if (score > 80) return "#22c55e";
  if (score >= 50) return "#f59e0b";
  return "#ef4444";
}

function RelatedTableCard({ tbl, onClick }: { tbl: RelatedTable; onClick?: () => void }) {
  const q = tbl.quality;
  const rows = [
    { label:"Columns",      value: String(tbl.columns.length) },
    { label:"Completeness", value: q.completeness },
    { label:"Key Health",   value: q.keyHealth },
    { label:"Freshness",    value: q.freshness },
    { label:"Uniqueness",   value: q.uniqueness },
  ];
  return (
    <div onClick={onClick}
      style={{ background:"#111", border:b1, borderRadius:6, padding:12, minWidth:180, maxWidth:210, cursor: onClick?"pointer":"default", flexShrink:0, transition:"border-color 0.15s" }}
      className="hover:border-[#2a2a2a]">
      {/* Name + dot */}
      <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:2 }}>
        <span style={{ width:6, height:6, borderRadius:"50%", background:qualityDot(q.score), flexShrink:0 }}/>
        <span style={{ ...mono, fontSize:13, color:"#ededed", fontWeight:400 }}>{tbl.name}</span>
      </div>
      <p style={{ fontSize:11, color:"#555", margin:"0 0 8px" }}>{tbl.role}</p>
      <div style={{ borderTop:b1, margin:"8px 0" }}/>
      {/* Stats */}
      {rows.map(r => (
        <div key={r.label} style={{ display:"flex", justifyContent:"space-between", padding:"2px 0" }}>
          <span style={{ fontSize:11, color:"#555" }}>{r.label}</span>
          <span style={{ ...mono, fontSize:11, color:"#ededed" }}>{r.value}</span>
        </div>
      ))}
      <div style={{ borderTop:b1, margin:"8px 0" }}/>
      {/* Description */}
      <p style={{ fontSize:11, color:"#555", margin:0, display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical", overflow:"hidden" }}>
        {tbl.description}
      </p>
    </div>
  );
}

// ── Data Quality section ──────────────────────────────────
function DataQualitySection({ q }: { q: DataQuality }) {
  const rows = [
    { label:"Completeness", value:q.completeness, status:"—" },
    { label:"Key Health",   value:q.keyHealth,    status:"—" },
    { label:"Freshness",    value:q.freshness,    status:"Fresh" },
    { label:"Uniqueness",   value:q.uniqueness,   status:"—" },
  ];
  return (
    <div>
      <span style={lbl}>Data Quality</span>
      <div style={{ display:"flex", alignItems:"baseline", gap:4, marginBottom:8 }}>
        <span style={{ ...mono, fontSize:28, fontWeight:700, color:"#ededed" }}>{q.score}</span>
        <span style={{ fontSize:14, ...muted }}>/100</span>
      </div>
      <div style={{ height:2, background:"#1e1e1e", borderRadius:1, marginBottom:16 }}>
        <div style={{ height:"100%", width:`${q.score}%`, background:"#6366f1", borderRadius:1 }}/>
      </div>
      {rows.map((r,i) => (
        <div key={r.label} style={{ display:"flex", alignItems:"center", padding:"7px 0", borderBottom:i<rows.length-1?b1:undefined }}>
          <span style={{ flex:1, fontSize:12, ...muted }}>{r.label}</span>
          <span style={{ ...mono, fontSize:12, color:"#ededed", minWidth:80, textAlign:"right" }}>{r.value}</span>
          <span style={{ marginLeft:12, minWidth:48, textAlign:"right" }}>
            {r.status!=="—" ? <span style={{ ...mono, fontSize:10, padding:"1px 6px", border:b1, borderRadius:4, color:"#737373" }}>{r.status}</span> : <span style={{ fontSize:11, ...muted }}>—</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Metric pill with tooltip ──────────────────────────────
function MetricPill({ metric }: { metric: string }) {
  const [show, setShow] = useState(false);
  const tip = METRIC_TOOLTIPS[metric];
  return (
    <div style={{ position:"relative", display:"inline-block" }}>
      <span
        onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}
        style={{ ...mono, fontSize:11, padding:"2px 8px", borderRadius:4, border:b1, color:"#737373", display:"inline-block", cursor:"default" }}
      >
        {metric}
      </span>
      {show && tip && (
        <div style={{ position:"absolute", bottom:"calc(100% + 6px)", left:"50%", transform:"translateX(-50%)", background:"#1a1a1a", border:"1px solid #2a2a2a", borderRadius:4, padding:"8px 10px", fontSize:12, color:"#c4c4c4", whiteSpace:"pre-wrap", zIndex:50, minWidth:180, maxWidth:240, pointerEvents:"none" }}>
          {tip}
          <div style={{ position:"absolute", bottom:-5, left:"50%", width:8, height:8, background:"#1a1a1a", border:"1px solid #2a2a2a", borderBottom:"none", borderRight:"none", marginLeft:-4, transform:"rotate(225deg)" }}/>
        </div>
      )}
    </div>
  );
}

// ── Sync Banner ───────────────────────────────────────────
function SyncBanner({ onDismiss }: { onDismiss: () => void }) {
  const [done, setDone] = useState(false);
  const [progress, setProgress] = useState(3);
  const total = 12;
  useEffect(() => {
    const iv = setInterval(() => {
      setProgress(p => {
        if (p >= total) { clearInterval(iv); setDone(true); setTimeout(onDismiss, 4000); return total; }
        return p + 1;
      });
    }, 600);
    return () => clearInterval(iv);
  }, []);
  const pct = Math.round((progress / total) * 100);
  return (
    <div style={{ background:"rgba(99,102,241,0.08)", border:"1px solid rgba(99,102,241,0.2)", borderRadius:6, padding:"10px 16px", marginBottom:16 }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom: done ? 0 : 6 }}>
        {done ? (
          <span style={{ fontSize:12, color:"#22c55e" }}>✓&nbsp; Sync complete — {total} tables enriched, 2 quality alerts found.</span>
        ) : (
          <span style={{ fontSize:12, color:"#818cf8" }}>
            <span className="pulse-dot" style={{ display:"inline-block", width:8, height:8, borderRadius:"50%", border:"1px solid #6366f1", marginRight:8, verticalAlign:"middle" }}/>
            Extracting schema and generating AI context... ({progress} of {total} tables done)
          </span>
        )}
        <button onClick={onDismiss} style={{ background:"none", border:"none", cursor:"pointer", fontSize:11, ...muted, fontFamily:"inherit", flexShrink:0 }} className="hover:text-[#ededed] transition-colors">dismiss</button>
      </div>
      {!done && (
        <div style={{ height:2, background:"rgba(99,102,241,0.2)", borderRadius:1 }}>
          <div style={{ height:"100%", width:`${pct}%`, background:"#6366f1", borderRadius:1, transition:"width 0.5s" }}/>
        </div>
      )}
    </div>
  );
}

// ── Entity Detail ─────────────────────────────────────────
function EntityDetail({ entity }: { entity: Entity }) {
  const [techOpen, setTechOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [showBanner, setShowBanner] = useState(true);

  function exportJSON() { const b=new Blob([JSON.stringify(entity,null,2)],{type:"application/json"}); const a=document.createElement("a"); a.href=URL.createObjectURL(b); a.download=`${entity.id}.json`; a.click(); }
  function exportMD() {
    const tables=entity.relatedTables.map(t=>`### ${t.name}\n| Column | Type |\n|---|---|\n${t.columns.map(c=>`| ${c.name} | ${c.type} |`).join("\n")}`).join("\n\n");
    const md=`# ${entity.name}\n\n${entity.definition}\n\n## Schema\n\n${tables}\n\n## SQL\n\`\`\`sql\n${entity.sql}\n\`\`\``;
    const b=new Blob([md],{type:"text/markdown"}); const a=document.createElement("a"); a.href=URL.createObjectURL(b); a.download=`${entity.id}.md`; a.click();
  }

  return (
    <div style={{ flex:1, overflowY:"auto" }}>
      <div style={{ padding:"24px 32px", display:"flex", flexDirection:"column", gap:22 }}>
        {/* Sync banner */}
        {showBanner && <SyncBanner onDismiss={() => setShowBanner(false)}/>}

        {/* Header */}
        <div>
          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:4, flexWrap:"wrap" }}>
            <h1 style={{ fontSize:20, fontWeight:700, color:"#ededed", letterSpacing:"-0.02em", margin:0 }}>{entity.name}</h1>
            <span className="archiv-badge" style={{ color:"#737373" }}>{entity.sensitivity}</span>
          </div>
          <p style={{ fontSize:12, ...muted, margin:"0 0 10px" }}>Owner: {entity.owner} · {entity.team} · Updated {entity.updated}</p>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <span style={{ fontSize:11, ...muted }}>Export:</span>
            <button onClick={exportJSON} style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"4px 10px", border:b1, borderRadius:4, background:"none", cursor:"pointer", fontSize:11, color:"#ededed", fontFamily:"inherit" }} className="hover:border-[#333] transition-colors"><FileJson size={12}/> JSON</button>
            <button onClick={exportMD}  style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"4px 10px", border:b1, borderRadius:4, background:"none", cursor:"pointer", fontSize:11, color:"#ededed", fontFamily:"inherit" }} className="hover:border-[#333] transition-colors"><FileTextIcon size={12}/> Markdown</button>
          </div>
        </div>

        {/* Definition */}
        <div>
          <span style={lbl}>Business Definition</span>
          <p style={{ fontSize:13, color:"#c4c4c4", lineHeight:1.7, margin:0 }}>{entity.definition}</p>
        </div>

        {/* Formula */}
        {entity.formula && (
          <div>
            <span style={lbl}>Formula</span>
            <div style={{ background:"#111", border:b1, borderRadius:6, padding:"10px 14px" }}>
              <code style={{ ...mono, fontSize:12, color:"#6366f1" }}>{entity.formula}</code>
            </div>
          </div>
        )}

        {/* AI Explanation */}
        <div>
          <div style={{ background:"rgba(99,102,241,0.04)", borderLeft:"2px solid #6366f1", borderRadius:"0 4px 4px 0", padding:"12px 16px" }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:8 }}>
              <span style={{ ...mono, fontSize:10, color:"#555", textTransform:"uppercase", letterSpacing:"0.08em" }}>AI Explanation</span>
              <button onClick={() => setRefreshing(p=>!p)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:11, color:refreshing?"#6366f1":"#737373", fontFamily:"inherit", padding:"0 0 0 8px", display:"flex", alignItems:"center", gap:4 }} className="hover:text-indigo-400 transition-colors">
                <span style={{ display:"inline-block", transform:refreshing?"rotate(360deg)":undefined, transition:refreshing?"transform 0.6s":undefined }}>↺</span> Refresh
              </button>
            </div>
            {entity.aiExplanation
              ? <p style={{ fontSize:12, color:"#a0a0a0", lineHeight:1.7, margin:0 }}>{entity.aiExplanation}</p>
              : <p style={{ fontSize:12, color:"#555", fontStyle:"italic", margin:0 }}>No AI context available. Run a sync to generate.</p>}
          </div>
        </div>

        {/* Data Quality */}
        <DataQualitySection q={entity.quality}/>

        {/* Related Tables — static cards */}
        <div>
          <span style={lbl}>Related Tables</span>
          <div style={{ display:"flex", gap:8, overflowX:"auto", paddingBottom:4 }}>
            {entity.relatedTables.map(t => (
              <RelatedTableCard key={t.name} tbl={t}/>
            ))}
          </div>
        </div>

        {/* Downstream Metrics */}
        <div>
          <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:8 }}>
            <span style={{ ...mono, fontSize:10, color:"#555", textTransform:"uppercase", letterSpacing:"0.08em" }}>Downstream Metrics</span>
            <button onClick={() => setShowInfo(p=>!p)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:12, color:"#555", lineHeight:1, padding:0 }} className="hover:text-[#737373]">ⓘ</button>
          </div>
          {showInfo && <p style={{ fontSize:11, ...muted, marginBottom:8 }}>These are business metrics that depend on data from this entity.</p>}
          <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
            {entity.impactedMetrics.map(m => <MetricPill key={m} metric={m}/>)}
          </div>
        </div>

        {/* Technical Details */}
        <div>
          <button onClick={() => setTechOpen(p=>!p)}
            style={{ display:"flex", alignItems:"center", gap:6, background:"none", border:"none", padding:"8px 0", cursor:"pointer", color:"#737373", fontSize:12, fontFamily:"inherit" }}
            className="hover:text-[#ededed] transition-colors">
            <ChevronDown size={13} style={{ transform:techOpen?"rotate(180deg)":undefined, transition:"transform 0.2s" }}/>
            Technical Details ({entity.relatedTables.length} tables)
          </button>
          {techOpen && <TechSection entity={entity}/>}
        </div>
      </div>
    </div>
  );
}

// ── Global AI Chat ────────────────────────────────────────
const AI_TILES = [
  { icon:"🔍", title:"Find PII columns",   q:"Which tables contain PII data?" },
  { icon:"📊", title:"Revenue definition",  q:"How is revenue defined?" },
  { icon:"🔗", title:"Table joins",          q:"What joins to orders?" },
  { icon:"💾", title:"Generate SQL",         q:"SQL for monthly revenue" },
];
function GlobalChat({ entities, onClose }: { entities:Entity[]; onClose:()=>void }) {
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const btm = useRef<HTMLDivElement>(null);
  const hasMessages = msgs.length > 0;
  const MAX = 3000;

  function reply(q:string):ChatMsg {
    const l=q.toLowerCase();
    if(l.includes("pii")){const c=entities.flatMap(e=>e.relatedTables.flatMap(t=>t.columns.filter(x=>x.pii).map(x=>`${t.name}.${x.name}`))); return {role:"ai",text:`Found ${c.length} PII columns:\n\n${c.join("\n")}`,chips:c.slice(0,3)};}
    if(l.includes("revenue")){const r=entities.find(e=>e.id==="revenue"); return {role:"ai",text:`Revenue: ${r?.definition}\n\nFormula: ${r?.formula}`,chips:r?.relatedTables.map(t=>t.name)};}
    if(l.includes("orders")){const o=entities.find(e=>e.id==="orders"); const t=o?.relatedTables.map(x=>x.name)??[]; return {role:"ai",text:`orders has ${t.length} related tables: ${t.join(", ")}`,chips:t};}
    return {role:"ai",text:`Analysed schema for "${q}" across ${entities.length} entities.`};
  }
  function send(t?:string){const q=(t??input).trim();if(!q)return;setInput("");setMsgs(p=>[...p,{role:"user",text:q},reply(q)]);}
  useEffect(()=>{btm.current?.scrollIntoView({behavior:"smooth"});},[msgs]);

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden", background:"#0a0a0a" }}>

      {/* Header */}
      <div style={{ padding:"14px 24px", borderBottom:b1, display:"flex", alignItems:"center", gap:8, flexShrink:0 }}>
        <Sparkles size={14} style={{ color:"#6366f1" }}/>
        <span style={{ fontSize:13, fontWeight:500, color:"#ededed" }}>AI Chat</span>
        <span style={{ fontSize:12, ...muted, flex:1 }}>· {entities.length} entities in context</span>
        <button onClick={onClose} style={{ background:"none", border:"none", cursor:"pointer", fontSize:12, ...muted, fontFamily:"inherit" }} className="hover:text-[#ededed] transition-colors">✕</button>
      </div>

      {/* Message area */}
      <div style={{ flex:1, overflowY:"auto", display:"flex", flexDirection:"column" }}>
        {!hasMessages ? (
          /* Welcome / empty state */
          <div style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:"40px 32px", gap:24 }}>
            <div style={{ textAlign:"center" }}>
              <div style={{ fontSize:28, marginBottom:12, color:"#6366f1" }}>✦</div>
              <h2 style={{ fontSize:20, fontWeight:600, color:"#ededed", margin:"0 0 8px", letterSpacing:"-0.02em" }}>Ask about your data</h2>
              <p style={{ fontSize:13, ...muted, margin:0, maxWidth:360, lineHeight:1.6 }}>
                Full schema context loaded — {entities.length} entities, all relationships. Not sure where to start?
              </p>
            </div>
            {/* 2×2 tile grid */}
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, width:"100%", maxWidth:520 }}>
              {AI_TILES.map(tile => (
                <button key={tile.q} onClick={() => send(tile.q)}
                  style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"12px 14px", background:"#111", border:b1, borderRadius:8, cursor:"pointer", textAlign:"left", gap:10, transition:"border-color 0.15s" }}
                  className="hover:border-[#2a2a2a]"
                >
                  <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                    <span style={{ fontSize:16 }}>{tile.icon}</span>
                    <span style={{ fontSize:13, color:"#c4c4c4" }}>{tile.title}</span>
                  </div>
                  <span style={{ fontSize:18, color:"#444", flexShrink:0, lineHeight:1 }}>+</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* Thread */
          <div style={{ padding:"20px 24px", display:"flex", flexDirection:"column", gap:16 }}>
            {msgs.map((m,i)=>(
              <div key={i} style={{ display:"flex", flexDirection:"column", alignItems:m.role==="user"?"flex-end":"flex-start", gap:6 }}>
                {m.role==="ai" && <span style={{ fontSize:10, ...muted, ...mono, textTransform:"uppercase", letterSpacing:"0.06em" }}>AI</span>}
                <div style={{ maxWidth:"78%", padding:"10px 14px", borderRadius:8, background:m.role==="user"?"#1a1a1a":"rgba(99,102,241,0.06)", border:m.role==="user"?b1:"1px solid rgba(99,102,241,0.18)", fontSize:13, color:"#ededed", lineHeight:1.7, whiteSpace:"pre-wrap" }}>
                  {m.text}
                </div>
                {m.chips && (
                  <div style={{ display:"flex", gap:6, flexWrap:"wrap", maxWidth:"78%" }}>
                    {m.chips.map(c=>(
                      <button key={c} onClick={()=>send(c)} style={{ ...mono, fontSize:10, padding:"2px 8px", border:b1, borderRadius:4, color:"#6366f1", background:"none", cursor:"pointer", fontFamily:"inherit" }} className="hover:border-[#6366f1] transition-colors">{c}</button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div ref={btm}/>
          </div>
        )}
      </div>

      {/* Input bar */}
      <div style={{ flexShrink:0, borderTop:b1, padding:"12px 20px" }}>
        <div style={{ border:b1, borderRadius:10, background:"#111", padding:"10px 14px", display:"flex", flexDirection:"column", gap:8 }}>
          <input
            value={input}
            onChange={e=>setInput(e.target.value)}
            onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}}}
            placeholder="Ask about schema, PII, SQL…"
            style={{ background:"transparent", border:"none", outline:"none", fontSize:13, color:"#ededed", fontFamily:"inherit", width:"100%" }}
          />
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <button style={{ display:"flex", alignItems:"center", gap:4, background:"none", border:"none", cursor:"pointer", color:"#444", fontSize:11, fontFamily:"inherit", padding:0 }} className="hover:text-[#737373] transition-colors">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
              Attach
            </button>
            <button style={{ display:"flex", alignItems:"center", gap:4, background:"none", border:"none", cursor:"pointer", color:"#444", fontSize:11, fontFamily:"inherit", padding:0 }} className="hover:text-[#737373] transition-colors">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
              Browse Prompts
            </button>
            <span style={{ flex:1 }}/>
            <span style={{ fontSize:11, color:"#333", ...mono }}>{input.length} / {MAX.toLocaleString()}</span>
            <button onClick={()=>send()}
              style={{ background:input.trim()?"#6366f1":"transparent", border:input.trim()?"none":b1, borderRadius:6, cursor:input.trim()?"pointer":"default", padding:"5px 8px", display:"flex", alignItems:"center", justifyContent:"center", transition:"background 0.15s, border 0.15s" }}
            >
              <Send size={12} style={{ color:input.trim()?"#fff":"#444" }}/>
            </button>
          </div>
        </div>
        <p style={{ fontSize:11, color:"#2a2a2a", textAlign:"center", margin:"8px 0 0" }}>AI may generate inaccurate output — always verify against source schema.</p>
      </div>
    </div>
  );
}

// ── Lineage Graph ─────────────────────────────────────────
const NW=110, NH=32;
function LineageGraph({ onNodeClick }: { onNodeClick:(id:string)=>void }) {
  function ctr(n:LNode){return {x:n.x+NW/2,y:n.y+NH/2};}
  return (
    <div style={{ flex:1, overflowY:"auto", padding:"28px 32px" }}>
      <h2 style={{ fontSize:16, fontWeight:600, color:"#ededed", margin:"0 0 4px", letterSpacing:"-0.02em" }}>Data Lineage</h2>
      <p style={{ fontSize:12, ...muted, margin:"0 0 20px" }}>Foreign key relationships. Click a node to open the entity.</p>
      <div style={{ border:b1, borderRadius:6, background:"#111", overflow:"auto" }}>
        <svg width={820} height={440} style={{ display:"block" }}>
          <defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L8,3 z" fill="#333"/></marker></defs>
          {LEDGES.map((e,i)=>{
            const fr=LNODES.find(n=>n.id===e.from),to=LNODES.find(n=>n.id===e.to);if(!fr||!to)return null;
            const fc=ctr(fr),tc=ctr(to),dx=tc.x-fc.x,dy=tc.y-fc.y,len=Math.sqrt(dx*dx+dy*dy);
            const ex=tc.x-(dx/len)*(NW/2+14),ey=tc.y-(dy/len)*(NH/2+10);
            return(<g key={i}><line x1={fc.x} y1={fc.y} x2={ex} y2={ey} stroke="#2a2a2a" strokeWidth={1.5} markerEnd="url(#arrow)"/>{e.label&&<text x={(fc.x+ex)/2} y={(fc.y+ey)/2-4} textAnchor="middle" style={{ fontFamily:"'JetBrains Mono',monospace",fontSize:9,fill:"#555" }}>{e.label}</text>}</g>);
          })}
          {LNODES.map(n=>{
            const has=ENTITIES.some(e=>e.id===n.id||e.relatedTables.some(t=>t.name===n.id));
            return(<g key={n.id} style={{ cursor:"pointer" }} onClick={()=>{const e=ENTITIES.find(x=>x.id===n.id||x.relatedTables.some(t=>t.name===n.id));if(e)onNodeClick(e.id);}}>
              <rect x={n.x} y={n.y} width={NW} height={NH} rx={4} fill="#1a1a1a" stroke="#2e2e2e" strokeWidth={1}/>
              <rect x={n.x} y={n.y} width={3} height={NH} rx={2} fill={has?"#6366f1":"#333"}/>
              <text x={n.x+12} y={n.y+NH/2+4} style={{ fontFamily:"'JetBrains Mono',monospace",fontSize:11,fill:has?"#ededed":"#737373" }}>{n.label}</text>
            </g>);
          })}
        </svg>
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────
export default function WorkspacePage() {
  const params = useParams();
  const dbId = (params.db as string) ?? "";
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>("entities");
  const [chatOpen, setChatOpen] = useState(false);
  const [selected, setSelected] = useState<Entity|null>(null);
  const [search, setSearch] = useState("");
  const filtered = ENTITIES.filter(e => e.name.toLowerCase().includes(search.toLowerCase()));

  function selectEntity(id:string){const e=ENTITIES.find(x=>x.id===id);if(e){setSelected(e);setSidebarMode("entities");setChatOpen(false);}}

  let rightPanel: React.ReactNode;
  if (chatOpen)               rightPanel = <GlobalChat entities={ENTITIES} onClose={()=>setChatOpen(false)}/>;
  else if (sidebarMode==="lineage") rightPanel = <LineageGraph onNodeClick={selectEntity}/>;
  else if (selected)          rightPanel = <EntityDetail entity={selected}/>;
  else rightPanel = (
    <div style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:6 }}>
      <p style={{ fontSize:13, color:"#ededed", margin:0 }}>Select a business entity</p>
      <p style={{ fontSize:12, ...muted, margin:0 }}>or use Ask AI to query the full schema</p>
    </div>
  );

  return (
    <div style={{ display:"flex", height:"calc(100vh - 3.5rem)", background:"#0a0a0a", overflow:"hidden" }}>
      {/* ── SIDEBAR ── */}
      <div style={{ width:260, borderRight:b1, display:"flex", flexDirection:"column", flexShrink:0, overflow:"hidden" }}>
        {/* TOP */}
        <div style={{ flexShrink:0 }}>
          <div style={{ padding:"12px 16px", borderBottom:b1, display:"flex", alignItems:"center", gap:6 }}>
            <Link href="/dashboard" style={{ fontSize:12, ...muted, textDecoration:"none" }} className="hover:text-[#ededed] transition-colors">Databases</Link>
            <ChevronRight size={12} style={{ color:"#333" }}/>
            <span style={{ ...mono, fontSize:12, color:"#ededed", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{dbId.replace(/-/g,"_")}</span>
          </div>
          <div style={{ padding:"10px 12px", borderBottom:b1 }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, padding:"6px 10px", border:b1, borderRadius:6 }}>
              <Search size={12} style={{ color:"#555", flexShrink:0 }}/>
              <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search tables..." style={{ ...mono, background:"transparent", border:"none", outline:"none", fontSize:12, color:"#ededed", width:"100%" }}/>
            </div>
          </div>
          <div style={{ display:"flex", borderBottom:b1 }}>
            {([{mode:"entities" as SidebarMode,label:"Entities"},{mode:"lineage" as SidebarMode,label:"Lineage",icon:<GitBranch size={11}/>}]).map(tab=>(
              <button key={tab.mode} onClick={()=>{setSidebarMode(tab.mode);setChatOpen(false);}}
                style={{ flex:1, padding:"7px 0", border:"none", cursor:"pointer", background:"none", ...mono, fontSize:11, color:sidebarMode===tab.mode&&!chatOpen?"#ededed":"#555", borderBottom:sidebarMode===tab.mode&&!chatOpen?"1px solid #6366f1":"1px solid transparent", display:"flex", alignItems:"center", justifyContent:"center", gap:5, transition:"color 0.15s" }}>
                {tab.icon}{tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* MIDDLE */}
        <div style={{ flex:1, overflowY:"auto" }}>
          <p style={{ ...mono, fontSize:10, color:"#555", textTransform:"uppercase", letterSpacing:"0.08em", padding:"10px 16px 6px" }}>Business Entities</p>
          {filtered.map(e=>{
            const active=selected?.id===e.id&&!chatOpen&&sidebarMode==="entities";
            return(
              <button key={e.id} onClick={()=>{setSelected(e);setSidebarMode("entities");setChatOpen(false);}}
                style={{ width:"100%", padding:"8px 16px", border:"none", cursor:"pointer", textAlign:"left", display:"flex", flexDirection:"column", gap:2, borderLeft:active?"2px solid #6366f1":"2px solid transparent", background:active?"rgba(99,102,241,0.06)":"transparent", transition:"background 0.1s" }}
                className={!active?"hover:bg-[rgba(255,255,255,0.04)]":""}
              >
                <span style={{ fontSize:13, fontWeight:400, color:active?"#ededed":"#c4c4c4" }}>{e.name}</span>
                <span style={{ fontSize:11, color:"#666" }}>{e.team}</span>
              </button>
            );
          })}
        </div>

        {/* BOTTOM */}
        <div style={{ flexShrink:0 }}>
          {/* DATA HEALTH — rebuilt as 4-row list */}
          <div style={{ borderTop:b1 }}>
            <p style={{ ...mono, fontSize:10, color:"#444", textTransform:"uppercase", letterSpacing:"0.08em", padding:"12px 16px 8px", margin:0 }}>Data Health</p>
            {HEALTH_STATS.map(s=>(
              <div key={s.key} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"4px 16px" }}>
                <span style={{ fontSize:11, color:"#555", fontWeight:400 }}>{s.label}</span>
                <span style={{ ...mono, fontSize:12, color:s.dim&&s.value==="0"?"#444":"#fff", fontWeight:400, display:"flex", alignItems:"center", gap:4 }}>
                  {s.value}
                  {s.alert && parseInt(s.value)>0 && <span style={{ width:5, height:5, borderRadius:"50%", background:"#ef4444", display:"inline-block" }}/>}
                </span>
              </div>
            ))}
          </div>
          {/* Action row */}
          <div style={{ padding:"8px 16px", borderTop:b1, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <button onClick={()=>{setChatOpen(true);setSidebarMode("entities");}} style={{ background:"none", border:"none", cursor:"pointer", fontSize:12, color:chatOpen?"#818cf8":"#6366f1", fontFamily:"inherit", padding:0, display:"flex", alignItems:"center", gap:5 }}>
              ✦ Ask AI
            </button>
            <button style={{ background:"none", border:"none", cursor:"pointer", color:"#555", padding:0, display:"flex" }} className="hover:text-[#ededed] transition-colors">
              <Settings size={14}/>
            </button>
          </div>
        </div>
      </div>

      {/* ── RIGHT ── */}
      <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden" }}>
        {rightPanel}
      </div>
    </div>
  );
}
