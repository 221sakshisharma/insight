"use client";
import { useState } from "react";
import Link from "next/link";
import { Plus, ChevronRight, Copy, Check, X } from "lucide-react";

type DbStatus = "online" | "syncing" | "error" | "pending";
type DbType = "PostgreSQL" | "MySQL" | "BigQuery" | "Snowflake" | "Redshift";
type ConnMethod = "gui" | "cli";
interface Db { id: string; name: string; type: DbType; status: DbStatus; lastSync: string; health: number; tables: number; schemas: number; host: string; connMethod: ConnMethod; }

const DBS: Db[] = [
  { id:"archiv-prod",  name:"insight_production",  type:"PostgreSQL", status:"online",  lastSync:"2 min ago",  health:96, tables:48,  schemas:3,  host:"db.insight.io:5432",        connMethod:"gui" },
  { id:"analytics-dw", name:"analytics_warehouse", type:"BigQuery",   status:"online",  lastSync:"14 min ago", health:88, tables:312, schemas:12, host:"bigquery://acme-project",    connMethod:"cli" },
  { id:"legacy-mysql", name:"legacy_customers",    type:"MySQL",      status:"error",   lastSync:"3 hr ago",   health:41, tables:87,  schemas:2,  host:"mysql.legacy.internal:3306", connMethod:"gui" },
  { id:"snowflake-ml", name:"ml_feature_store",    type:"Snowflake",  status:"syncing", lastSync:"just now",   health:79, tables:134, schemas:6,  host:"ml.snowflakecomputing.com",  connMethod:"cli" },
];

const STATUS_COLOR: Record<DbStatus,string> = { online:"#22c55e", syncing:"#6366f1", error:"#ef4444", pending:"#444" };
const STATUS_LABEL: Record<DbStatus,string> = { online:"Online", syncing:"Syncing...", error:"Error", pending:"Awaiting first sync" };
const mono: React.CSSProperties = { fontFamily:"'JetBrains Mono', monospace" };
const muted: React.CSSProperties = { color:"#737373" };
const b1 = "1px solid #1e1e1e";

function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); }}
      style={{ background:"none", border:"none", cursor:"pointer", color: ok ? "#ededed" : "#555", fontSize:11, fontFamily:"inherit", display:"flex", alignItems:"center", gap:4 }}>
      {ok ? <Check size={11}/> : <Copy size={11}/>} {ok ? "Copied" : "Copy"}
    </button>
  );
}

function CodeBlock({ code }: { code: string }) {
  return (
    <div style={{ position:"relative", background:"#0d0d0d", border:b1, borderRadius:4, padding:"10px 14px", marginBottom:14 }}>
      <pre style={{ ...mono, fontSize:12, color:"#a8c7ff", margin:0, lineHeight:1.7 }}>{code}</pre>
      <div style={{ position:"absolute", top:8, right:10 }}><CopyBtn text={code}/></div>
    </div>
  );
}

function ConnectModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<"gui"|"cli">("gui");
  const [connected, setConnected] = useState(false);
  const [tokCopied, setTokCopied] = useState(false);
  const TOKEN = "a3f8b2c1-91d2-4e7a-b55f";
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.75)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:100 }}>
      <div style={{ background:"#111", border:b1, borderRadius:8, width:480, maxHeight:"85vh", overflowY:"auto" }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"16px 20px", borderBottom:b1 }}>
          <span style={{ fontSize:14, fontWeight:600, color:"#ededed" }}>Connect a Database</span>
          <button onClick={onClose} style={{ background:"none", border:"none", cursor:"pointer", color:"#555" }} className="hover:text-[#ededed]"><X size={16}/></button>
        </div>
        <div style={{ display:"flex", borderBottom:b1 }}>
          {(["gui","cli"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ flex:1, padding:"9px 0", border:"none", cursor:"pointer", background:"none", ...mono, fontSize:12, color:tab===t?"#ededed":"#555", borderBottom:tab===t?"1px solid #6366f1":"1px solid transparent" }}>
              {t.toUpperCase()}
            </button>
          ))}
        </div>
        <div style={{ padding:20 }}>
          {tab === "gui" ? (
            <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
              {[{l:"Database Type",p:"PostgreSQL"},{l:"Host",p:"db.example.com:5432"},{l:"Database Name",p:"my_database"},{l:"Username",p:"db_user"},{l:"Password",p:"••••••••",t:"password"}].map(f => (
                <div key={f.l}>
                  <p style={{ fontSize:11, color:"#555", marginBottom:6 }}>{f.l}</p>
                  <input placeholder={f.p} type={f.t ?? "text"} style={{ width:"100%", padding:"8px 12px", background:"#0a0a0a", border:b1, borderRadius:4, fontSize:13, color:"#ededed", outline:"none", fontFamily:"inherit", boxSizing:"border-box" }}/>
                </div>
              ))}
              <button style={{ marginTop:4, padding:9, background:"#ededed", color:"#0a0a0a", border:"none", borderRadius:6, fontSize:13, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}>Connect</button>
            </div>
          ) : (
            <div>
              <p style={{ fontSize:12, ...muted, marginBottom:10 }}>Install the insight CLI</p>
              <CodeBlock code="pip install insight-cli"/>
              <p style={{ fontSize:12, ...muted, marginBottom:10 }}>Then connect your database:</p>
              <CodeBlock code={`insight connect --type postgres \\\n  --host localhost \\\n  --db your_database \\\n  --token YOUR_TOKEN`}/>
              <div style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 12px", background:"#0d0d0d", border:b1, borderRadius:4, marginBottom:16 }}>
                <span style={{ fontSize:12, ...muted, flexShrink:0 }}>Your token:</span>
                <span style={{ ...mono, fontSize:12, color:"#ededed", flex:1 }}>{TOKEN}</span>
                <button onClick={() => { navigator.clipboard.writeText(TOKEN); setTokCopied(true); setTimeout(()=>setTokCopied(false),1500); }} style={{ background:"none", border:"none", cursor:"pointer", color:tokCopied?"#ededed":"#555", display:"flex" }}>
                  {tokCopied ? <Check size={13}/> : <Copy size={13}/>}
                </button>
              </div>
              <div style={{ padding:"10px 14px", background:"rgba(99,102,241,0.06)", border:"1px solid rgba(99,102,241,0.2)", borderRadius:6 }}>
                {connected ? (
                  <div>
                    <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                      <span style={{ color:"#22c55e" }}>✓</span>
                      <span style={{ fontSize:13, color:"#ededed", fontWeight:500 }}>Connected — analytics_dw</span>
                    </div>
                    <p style={{ fontSize:12, ...muted, margin:"0 0 8px" }}>PostgreSQL · 48 tables detected</p>
                    <Link href="/workspace/analytics-dw" style={{ fontSize:12, color:"#6366f1", textDecoration:"none" }}>View Database →</Link>
                  </div>
                ) : (
                  <div>
                    <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                      <span className="pulse-dot" style={{ width:8, height:8, borderRadius:"50%", border:"1px solid #6366f1", display:"inline-block" }}/>
                      <span style={{ fontSize:12, ...muted }}>Waiting for connection...</span>
                    </div>
                    <button onClick={() => setTimeout(()=>setConnected(true),2000)} style={{ marginTop:10, fontSize:11, color:"#6366f1", background:"none", border:"none", cursor:"pointer", fontFamily:"inherit", padding:0 }}>
                      Simulate connection →
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function EmptyState({ onConnect }: { onConnect: () => void }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minHeight:360, gap:12, textAlign:"center" }}>
      <p style={{ fontSize:16, color:"#ededed", fontWeight:500, margin:0 }}>No databases connected yet.</p>
      <p style={{ fontSize:13, ...muted, margin:0 }}>Use the GUI connector or install the CLI:</p>
      <div style={{ background:"#0d0d0d", border:b1, borderRadius:4, padding:"8px 16px", ...mono, fontSize:12, color:"#a8c7ff" }}>pip install insight-cli</div>
      <div style={{ display:"flex", gap:8, marginTop:4 }}>
        <button onClick={onConnect} style={{ padding:"7px 14px", border:b1, borderRadius:6, background:"none", color:"#ededed", fontSize:12, cursor:"pointer", fontFamily:"inherit" }} className="hover:border-[#333] transition-colors">Connect via GUI</button>
        <button style={{ padding:"7px 14px", border:b1, borderRadius:6, background:"none", color:"#ededed", fontSize:12, cursor:"pointer", fontFamily:"inherit" }} className="hover:border-[#333] transition-colors">View CLI Docs</button>
      </div>
    </div>
  );
}

function StatTile({ value, label }: { value: string|number; label: string }) {
  return (
    <div style={{ border:b1, borderRadius:6, padding:"16px 20px", background:"#111" }}>
      <p style={{ ...mono, fontSize:22, fontWeight:600, color:"#ededed", marginBottom:2 }}>{value}</p>
      <p style={{ fontSize:11, ...muted }}>{label}</p>
    </div>
  );
}

function DbCard({ db }: { db: Db }) {
  return (
    <Link href={`/workspace/${db.id}`} style={{ textDecoration:"none", display:"block" }}>
      <div style={{ background:"#111", border:b1, borderRadius:6, padding:"18px 20px", cursor:"pointer", display:"flex", flexDirection:"column", gap:12, transition:"border-color 0.15s" }} className="hover:border-[#2a2a2a]">
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
          <div>
            <p style={{ ...mono, fontSize:13, fontWeight:600, color:"#ededed", marginBottom:2 }}>{db.name}</p>
            <p style={{ ...mono, fontSize:11, color:"#444" }}>{db.host}</p>
          </div>
          <ChevronRight size={14} style={{ color:"#555", marginTop:2 }}/>
        </div>
        <span style={{ display:"inline-flex", alignItems:"center", gap:6 }}>
          <span style={{ width:6, height:6, borderRadius:"50%", background:STATUS_COLOR[db.status], flexShrink:0 }} className={db.status==="syncing"?"pulse-dot":""}/>
          <span style={{ fontSize:12, ...muted }}>{STATUS_LABEL[db.status]}</span>
        </span>
        <p style={{ fontSize:11, color:"#444", margin:0 }}>Last synced: {db.lastSync} · via {db.connMethod.toUpperCase()}</p>
        <div>
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
            <span style={{ ...mono, fontSize:10, color:"#555", textTransform:"uppercase", letterSpacing:"0.06em" }}>Health</span>
            <span style={{ ...mono, fontSize:11, ...muted }}>{db.health}%</span>
          </div>
          <div style={{ height:2, background:"#1e1e1e", borderRadius:1 }}>
            <div style={{ height:"100%", width:`${db.health}%`, background:"#6366f1", borderRadius:1 }}/>
          </div>
        </div>
        <div style={{ display:"flex", gap:20 }}>
          <div><p style={{ ...mono, fontSize:13, fontWeight:500, color:"#ededed" }}>{db.tables}</p><p style={{ fontSize:11, color:"#555" }}>Tables</p></div>
          <div><p style={{ ...mono, fontSize:13, fontWeight:500, color:"#ededed" }}>{db.schemas}</p><p style={{ fontSize:11, color:"#555" }}>Schemas</p></div>
        </div>
      </div>
    </Link>
  );
}

export default function DashboardPage() {
  const [showModal, setShowModal] = useState(false);
  const online = DBS.filter(d => d.status === "online").length;
  const totalTables = DBS.reduce((a,b) => a+b.tables, 0);
  const avgHealth = Math.round(DBS.reduce((a,b) => a+b.health, 0) / DBS.length);
  const activeSyncs = DBS.filter(d => d.status === "syncing").length;
  return (
    <div style={{ background:"#0a0a0a", minHeight:"100vh", padding:"40px 32px" }}>
      <div style={{ maxWidth:1100, margin:"0 auto" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:32 }}>
          <div>
            <h1 style={{ fontSize:18, fontWeight:600, color:"#ededed", marginBottom:4, letterSpacing:"-0.02em" }}>Databases</h1>
            <p style={{ fontSize:12, ...muted }}>{DBS.length} connected · {online} online</p>
          </div>
          <button onClick={() => setShowModal(true)} style={{ display:"inline-flex", alignItems:"center", gap:6, padding:"7px 14px", background:"#ededed", color:"#0a0a0a", border:"none", borderRadius:6, fontSize:12, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }} className="hover:bg-white transition-colors">
            <Plus size={13}/> Connect Database
          </button>
        </div>
        {DBS.length === 0 ? <EmptyState onConnect={() => setShowModal(true)}/> : (
          <>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(4, 1fr)", gap:12, marginBottom:32 }}>
              <StatTile value={DBS.length} label="Connected Databases"/>
              <StatTile value={totalTables.toLocaleString()} label="Total Tables"/>
              <StatTile value={`${avgHealth}%`} label="Avg Health Score"/>
              <StatTile value={activeSyncs} label="Active Syncs"/>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3, 1fr)", gap:12 }}>
              {DBS.map(db => <DbCard key={db.id} db={db}/>)}
            </div>
          </>
        )}
      </div>
      {showModal && <ConnectModal onClose={() => setShowModal(false)}/>}
    </div>
  );
}
