import { useState, useEffect, useCallback, useRef } from "react";

// ─── SUPABASE CONFIG ──────────────────────────────────────────────────────────
// These values come from environment variables set in Vercel
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const TABLE = "crm_data";
const ROW_ID = 1;

const headers = {
  "Content-Type": "application/json",
  "apikey": SUPABASE_KEY,
  "Authorization": `Bearer ${SUPABASE_KEY}`,
  "Prefer": "return=minimal",
};

async function dbLoad() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE}?id=eq.${ROW_ID}&select=data`, { headers });
    const rows = await res.json();
    if (rows && rows[0]?.data) return rows[0].data;
  } catch (e) { console.error("Load error:", e); }
  // fallback to localStorage if offline
  try { const s = localStorage.getItem("ts_crm"); if (s) return JSON.parse(s); } catch {}
  return null;
}

async function dbSave(data) {
  // Always save to localStorage as backup
  try { localStorage.setItem("ts_crm", JSON.stringify(data)); } catch {}
  // Save to Supabase
  if (!SUPABASE_URL || !SUPABASE_KEY) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/${TABLE}`, {
      method: "POST",
      headers: { ...headers, "Prefer": "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ id: ROW_ID, data }),
    });
  } catch (e) { console.error("Save error:", e); }
}

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const STAGES = ["线索","已联系","样品阶段","谈判中","已下单","复购客户"];
const REGIONS = ["East Africa","West Africa","Middle East","South Asia","Southeast Asia","South America","Europe","Other"];
const SOURCES = ["LinkedIn","Facebook","Canton Fair","WhatsApp","Referral","Alibaba","Cold Outreach","Other"];
const PRODUCTS = ["Aluminum Profiles","Curtain Wall Hardware","Glass Hardware","Shower Hardware","Railing Hardware","Door/Window Hardware","ACP Panels"];
const ITYPES = ["WhatsApp","Email","Phone Call","Video Call","Meeting","LinkedIn","WeChat"];
const PAY_STATUS = ["未付款","定金已付","尾款已付","全款已付"];
const SHIP_STATUS = ["待生产","生产中","已发货","已到港","已完成"];
const CURRENCIES = ["USD","EUR","GBP","RMB"];

const STAGE_C = {"线索":"#64748b","已联系":"#3b82f6","样品阶段":"#f59e0b","谈判中":"#f97316","已下单":"#22c55e","复购客户":"#a855f7"};
const PAY_C = {"未付款":"#64748b","定金已付":"#f59e0b","尾款已付":"#f97316","全款已付":"#22c55e"};
const SHIP_C = {"待生产":"#64748b","生产中":"#3b82f6","已发货":"#f97316","已到港":"#a855f7","已完成":"#22c55e"};
const FLAG = {"Uganda":"🇺🇬","Kenya":"🇰🇪","Tanzania":"🇹🇿","Nigeria":"🇳🇬","Ghana":"🇬🇭","Saudi Arabia":"🇸🇦","UAE":"🇦🇪","India":"🇮🇳","South Africa":"🇿🇦","Ethiopia":"🇪🇹","French Polynesia":"🇵🇫","Cameroon":"🇨🇲","Senegal":"🇸🇳","Ivory Coast":"🇨🇮"};

const DEFAULT_DATA = {
  customers: [{
    id:"demo1", company:"ITAL Aluminium Uganda", contact:"James Okello", country:"Uganda",
    region:"East Africa", whatsapp:"+256 700 000000", email:"james@ital.ug", linkedin:"",
    stage:"已下单", products:["Aluminum Profiles","Curtain Wall Hardware"],
    source:"Canton Fair", created:"2025-04-18", last_contact:"2025-05-01",
    notes:"Met at 139th Canton Fair. Interested in 6063-T5 profiles.",
    interactions:[{id:"i1",type:"WhatsApp",date:"2025-05-01",content:"Sent product catalog and price list",next:"Follow up on samples",next_date:"2025-05-15"}],
    orders:[{id:"o1",order_no:"TS2025001",product:"Aluminum Profiles 6063-T5",qty:5000,unit:"kg",unit_price:3.2,currency:"USD",amount_usd:16000,date:"2025-04-28",payment_status:"定金已付",shipping_status:"已发货",notes:"20% deposit received"}]
  }]
};

const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2,5);
const fmtFull = n => "$" + Number(n).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const fmt = n => n >= 10000 ? `$${(n/1000).toFixed(1)}k` : `$${n.toLocaleString()}`;

// ─── ICONS ────────────────────────────────────────────────────────────────────
const Icon = ({n, s=16}) => {
  const paths = {
    plus:"M12 5v14M5 12h14", search:"M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.35-4.35",
    user:"M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z",
    phone:"M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 8.81 19.79 19.79 0 012 2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.07 7.91a16 16 0 006.02 6.02l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16z",
    mail:"M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zM22 6l-10 7L2 6",
    chart:"M18 20V10M12 20V4M6 20v-6",
    edit:"M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z",
    trash:"M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6",
    arrow:"M19 12H5M12 5l-7 7 7 7",
    chat:"M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z",
    globe:"M2 12a10 10 0 1020 0 10 10 0 00-20 0zM2 12h20M12 2a15.3 15.3 0 010 20M12 2a15.3 15.3 0 000 20",
    calendar:"M3 4h18v18H3zM16 2v4M8 2v4M3 10h18",
    flag:"M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7",
    x:"M18 6L6 18M6 6l12 12", check:"M20 6L9 17l-5-5",
    bolt:"M13 2L3 14h9l-1 8 10-12h-9l1-8z",
    download:"M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3",
    upload:"M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12",
    dollar:"M12 1v22M17 5H9.5a3.5 3.5 0 100 7h5a3.5 3.5 0 110 7H6",
    ship:"M2 21c.6.5 1.2 1 2.5 1C7 22 7 21 9.5 21s2.5 1 5 1 2.5-1 5-1c1.3 0 1.9.5 2.5 1M3 11h18M5 11l1-6h12l1 6",
    trophy:"M6 9H4.5a2.5 2.5 0 010-5H6M18 9h1.5a2.5 2.5 0 000-5H18M4 22h16M10 14.66V17c0 1.1.9 2 2 2s2-.9 2-2v-2.34M12 14a7 7 0 007-7H5a7 7 0 007 7z",
    sync:"M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15",
    lock:"M19 11H5a2 2 0 00-2 2v7a2 2 0 002 2h14a2 2 0 002-2v-7a2 2 0 00-2-2zM7 11V7a5 5 0 0110 0v4",
  };
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d={paths[n]}/></svg>;
};

// ─── SHARED UI ────────────────────────────────────────────────────────────────
const StageBadge = ({stage}) => <span style={{background:STAGE_C[stage]+"22",color:STAGE_C[stage],border:`1px solid ${STAGE_C[stage]}44`,borderRadius:5,padding:"2px 8px",fontSize:11,fontWeight:600,whiteSpace:"nowrap"}}>{stage}</span>;
const StatusBadge = ({status,cm}) => <span style={{background:(cm[status]||"#64748b")+"22",color:cm[status]||"#64748b",border:`1px solid ${(cm[status]||"#64748b")}44`,borderRadius:4,padding:"1px 7px",fontSize:10,fontWeight:600,whiteSpace:"nowrap"}}>{status}</span>;
const IS = {width:"100%",background:"#080c18",border:"1px solid #1a2540",borderRadius:6,padding:"7px 10px",color:"#e2e8f0",fontSize:13};
const Field = ({label,children}) => <div style={{marginBottom:13}}><label style={{fontSize:10,color:"#64748b",fontWeight:600,letterSpacing:.5,display:"block",marginBottom:5,textTransform:"uppercase"}}>{label}</label>{children}</div>;
const InfoRow = ({icon,label,value}) => <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:7}}><span style={{color:"#475569",flexShrink:0}}><Icon n={icon} s={11}/></span><span style={{fontSize:10,color:"#475569",minWidth:50}}>{label}</span><span style={{fontSize:11,color:"#94a3b8"}}>{value}</span></div>;
const FilterSel = ({value,onChange,options,label}) => <select value={value} onChange={e=>onChange(e.target.value)} style={{background:"#0d1120",border:"1px solid #1a2540",borderRadius:7,padding:"7px 10px",color:value==="All"?"#475569":"#e2e8f0",fontSize:12,cursor:"pointer"}}><option value="All">全部{label}</option>{options.filter(o=>o!=="All").map(o=><option key={o}>{o}</option>)}</select>;

function ModalShell({title, onClose, children}) {
  return (
    <div style={{position:"fixed",inset:0,background:"#00000099",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center",padding:16,overflowY:"auto"}} onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div style={{background:"#0d1120",border:"1px solid #1a2540",borderRadius:12,width:"100%",maxWidth:520,maxHeight:"92vh",overflow:"auto"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 18px",borderBottom:"1px solid #1a2540",position:"sticky",top:0,background:"#0d1120",zIndex:1}}>
          <h3 style={{fontSize:14,fontWeight:600,color:"#f1f5f9"}}>{title}</h3>
          <button onClick={onClose} style={{background:"none",border:"none",color:"#475569",cursor:"pointer"}}><Icon n="x" s={16}/></button>
        </div>
        <div style={{padding:"18px"}}>{children}</div>
      </div>
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [data, setData] = useState(null);
  const [syncStatus, setSyncStatus] = useState("loading"); // loading | ok | error | saving
  const [view, setView] = useState("dashboard");
  const [selected, setSelected] = useState(null);
  const [detailTab, setDetailTab] = useState("orders");
  const [search, setSearch] = useState("");
  const [fRegion, setFRegion] = useState("All");
  const [fStage, setFStage] = useState("All");
  const [modal, setModal] = useState(null);
  const [modalData, setModalData] = useState(null);
  const saveTimer = useRef(null);

  useEffect(() => {
    dbLoad().then(d => {
      setData(d || DEFAULT_DATA);
      setSyncStatus(d ? "ok" : "ok");
    }).catch(() => {
      setData(DEFAULT_DATA);
      setSyncStatus("error");
    });
  }, []);

  const persist = useCallback((nd) => {
    setData(nd);
    setSyncStatus("saving");
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await dbSave(nd);
        setSyncStatus("ok");
      } catch {
        setSyncStatus("error");
      }
    }, 800);
  }, []);

  if (!data) return (
    <div style={{background:"#080c18",height:"100vh",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:12}}>
      <div style={{width:32,height:32,border:"2px solid #e8b84b",borderTopColor:"transparent",borderRadius:"50%",animation:"spin 0.8s linear infinite"}}/>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <p style={{color:"#475569",fontSize:13,fontFamily:"monospace"}}>正在加载数据...</p>
    </div>
  );

  const customers = data.customers || [];

  const filtered = customers.filter(c => {
    const q = search.toLowerCase();
    return (!q || c.company.toLowerCase().includes(q) || c.contact.toLowerCase().includes(q) || (c.country||"").toLowerCase().includes(q))
      && (fRegion==="All" || c.region===fRegion)
      && (fStage==="All" || c.stage===fStage);
  });

  const totalRev = customers.reduce((s,c) => s+(c.orders||[]).reduce((a,o) => a+(Number(o.amount_usd)||0),0),0);
  const paidRev = customers.reduce((s,c) => s+(c.orders||[]).filter(o=>o.payment_status==="全款已付").reduce((a,o) => a+(Number(o.amount_usd)||0),0),0);
  const thisMonth = new Date().toISOString().slice(0,7);
  const monthRev = customers.reduce((s,c) => s+(c.orders||[]).filter(o=>o.date?.slice(0,7)===thisMonth).reduce((a,o) => a+(Number(o.amount_usd)||0),0),0);
  const totalOrders = customers.reduce((s,c) => s+(c.orders||[]).length, 0);
  const custRev = [...customers].map(c => ({...c, revenue:(c.orders||[]).reduce((s,o)=>s+(Number(o.amount_usd)||0),0), orderCount:(c.orders||[]).length, paid:(c.orders||[]).filter(o=>o.payment_status==="全款已付").reduce((s,o)=>s+(Number(o.amount_usd)||0),0)})).sort((a,b)=>b.revenue-a.revenue);

  const months = Array.from({length:6},(_,i)=>{const d=new Date();d.setMonth(d.getMonth()-(5-i));return d.toISOString().slice(0,7);});
  const monthlyData = months.map(m => ({label:m.slice(5)+"月", rev:customers.reduce((s,c)=>s+(c.orders||[]).filter(o=>o.date?.slice(0,7)===m).reduce((a,o)=>a+(Number(o.amount_usd)||0),0),0)}));
  const maxM = Math.max(...monthlyData.map(m=>m.rev), 1);
  const stageCount = STAGES.reduce((a,s)=>{a[s]=customers.filter(c=>c.stage===s).length;return a;},{});

  const nav = v => { setView(v); setSelected(null); setFStage("All"); setFRegion("All"); };

  const syncDot = {
    loading: { color:"#64748b", label:"加载中" },
    saving:  { color:"#f59e0b", label:"保存中..." },
    ok:      { color:"#22c55e", label:"已同步" },
    error:   { color:"#f43f5e", label:"离线模式" },
  }[syncStatus];

  return (
    <div style={{background:"#080c18",minHeight:"100vh",fontFamily:"'DM Sans','PingFang SC','Microsoft YaHei',sans-serif",color:"#e2e8f0"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: #0d1120; }
        ::-webkit-scrollbar-thumb { background: #2a3550; border-radius: 2px; }
        input, select, textarea { outline: none; font-family: inherit; }
        input::placeholder, textarea::placeholder { color: #4a5568; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        .fade-in { animation: fadeIn 0.2s ease; }
      `}</style>

      {/* ── NAV ── */}
      <div style={{background:"#0d1120",borderBottom:"1px solid #1a2540",padding:"0 20px",display:"flex",alignItems:"center",justifyContent:"space-between",height:52,position:"sticky",top:0,zIndex:100}}>
        <div style={{display:"flex",alignItems:"center",gap:9}}>
          <div style={{width:26,height:26,background:"linear-gradient(135deg,#e8b84b,#f97316)",borderRadius:6,display:"flex",alignItems:"center",justifyContent:"center"}}>
            <Icon n="globe" s={13}/>
          </div>
          <span style={{fontFamily:"'DM Mono',monospace",fontWeight:500,fontSize:12,color:"#e8b84b",letterSpacing:2}}>TIANSHENG · CRM</span>
          <div style={{display:"flex",alignItems:"center",gap:4,marginLeft:8}}>
            <div style={{width:6,height:6,borderRadius:"50%",background:syncDot.color}}/>
            <span style={{fontSize:10,color:syncDot.color}}>{syncDot.label}</span>
          </div>
        </div>
        <nav style={{display:"flex",gap:3}}>
          {[["dashboard","总览","chart"],["revenue","业绩","trophy"],["customers","客户","user"],["followups","跟进","calendar"]].map(([v,label,icon])=>(
            <button key={v} onClick={()=>nav(v)} style={{background:view===v?"#e8b84b11":"transparent",border:view===v?"1px solid #e8b84b33":"1px solid transparent",color:view===v?"#e8b84b":"#64748b",padding:"5px 10px",borderRadius:6,cursor:"pointer",fontSize:12,fontWeight:500,display:"flex",alignItems:"center",gap:4}}>
              <Icon n={icon} s={12}/>{label}
            </button>
          ))}
        </nav>
        <button onClick={()=>{setModal("addCustomer");setModalData(null);}} style={{background:"linear-gradient(135deg,#e8b84b,#f97316)",border:"none",color:"#0a0e1a",padding:"6px 12px",borderRadius:6,cursor:"pointer",fontSize:11,fontWeight:700,display:"flex",alignItems:"center",gap:4}}>
          <Icon n="plus" s={12}/> 新增客户
        </button>
      </div>

      <div style={{padding:"20px",maxWidth:1200,margin:"0 auto"}} className="fade-in">

        {/* ── DASHBOARD ── */}
        {view==="dashboard" && (
          <div>
            <h1 style={{fontSize:19,fontWeight:600,color:"#f1f5f9",marginBottom:3}}>业务总览</h1>
            <p style={{fontSize:11,color:"#475569",marginBottom:18}}>天盛建材 · 外贸客户管理</p>
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:18}}>
              {[
                {label:"累计业绩",value:fmtFull(totalRev),sub:"合同总额",icon:"dollar",color:"#e8b84b"},
                {label:"本月业绩",value:fmtFull(monthRev),sub:thisMonth,icon:"chart",color:"#3b82f6"},
                {label:"已收款",value:fmtFull(paidRev),sub:"全款已付",icon:"check",color:"#22c55e"},
                {label:"订单总数",value:totalOrders,sub:`${customers.length} 个客户`,icon:"ship",color:"#a855f7"},
              ].map(s=>(
                <div key={s.label} style={{background:"#0d1120",border:"1px solid #1a2540",borderRadius:10,padding:"15px 16px"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                    <div>
                      <p style={{fontSize:11,color:"#475569",marginBottom:5,fontWeight:500}}>{s.label}</p>
                      <p style={{fontSize:20,fontWeight:700,color:s.color,fontFamily:"'DM Mono',monospace",lineHeight:1}}>{s.value}</p>
                      <p style={{fontSize:10,color:"#334155",marginTop:3}}>{s.sub}</p>
                    </div>
                    <div style={{width:30,height:30,background:s.color+"18",borderRadius:7,display:"flex",alignItems:"center",justifyContent:"center",color:s.color}}><Icon n={s.icon} s={14}/></div>
                  </div>
                </div>
              ))}
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,marginBottom:18}}>
              <div style={{background:"#0d1120",border:"1px solid #1a2540",borderRadius:10,padding:"16px 18px"}}>
                <h3 style={{fontSize:10,color:"#64748b",marginBottom:14,letterSpacing:1,textTransform:"uppercase",fontWeight:600}}>月度业绩趋势 (USD)</h3>
                <div style={{display:"flex",gap:5,alignItems:"flex-end",height:86}}>
                  {monthlyData.map(m=>(
                    <div key={m.label} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
                      <span style={{fontSize:9,color:"#475569",fontFamily:"monospace"}}>{m.rev>0?fmt(m.rev):""}</span>
                      <div style={{width:"100%",background:m.rev>0?"#e8b84b33":"#1a2540",borderRadius:"3px 3px 0 0",height:`${Math.max(m.rev/maxM*58,4)}px`,border:m.rev>0?"1px solid #e8b84b55":"none",position:"relative",overflow:"hidden"}}>
                        {m.rev>0&&<div style={{position:"absolute",bottom:0,left:0,right:0,height:"40%",background:"#e8b84b66"}}/>}
                      </div>
                      <span style={{fontSize:10,color:"#334155"}}>{m.label}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div style={{background:"#0d1120",border:"1px solid #1a2540",borderRadius:10,padding:"16px 18px"}}>
                <h3 style={{fontSize:10,color:"#64748b",marginBottom:12,letterSpacing:1,textTransform:"uppercase",fontWeight:600}}>业绩排行 Top 5</h3>
                {custRev.filter(c=>c.revenue>0).slice(0,5).map((c,i)=>(
                  <div key={c.id} onClick={()=>{setSelected(c.id);setDetailTab("orders");setView("customers");}} style={{display:"flex",alignItems:"center",gap:8,marginBottom:9,cursor:"pointer"}}>
                    <span style={{width:16,fontSize:11,color:i<3?"#e8b84b":"#334155",fontWeight:700,fontFamily:"monospace",textAlign:"center"}}>{i+1}</span>
                    <span style={{fontSize:12,color:"#94a3b8",flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{FLAG[c.country]||"🌍"} {c.company}</span>
                    <div style={{textAlign:"right"}}>
                      <div style={{fontSize:12,color:"#e8b84b",fontFamily:"'DM Mono',monospace",fontWeight:600}}>{fmtFull(c.revenue)}</div>
                      <div style={{fontSize:10,color:"#334155"}}>{c.orderCount}单</div>
                    </div>
                  </div>
                ))}
                {custRev.every(c=>c.revenue===0)&&<p style={{fontSize:12,color:"#334155",textAlign:"center",padding:"12px 0"}}>暂无订单数据</p>}
              </div>
            </div>
            <div style={{background:"#0d1120",border:"1px solid #1a2540",borderRadius:10,padding:"16px 18px"}}>
              <h3 style={{fontSize:10,color:"#64748b",marginBottom:12,letterSpacing:1,textTransform:"uppercase",fontWeight:600}}>销售漏斗</h3>
              <div style={{display:"flex",gap:8,alignItems:"flex-end"}}>
                {STAGES.map(stage=>{
                  const count=stageCount[stage]||0;
                  const mx=Math.max(...STAGES.map(s=>stageCount[s]||0),1);
                  return (
                    <div key={stage} onClick={()=>{setView("customers");setFStage(stage);}} style={{flex:1,textAlign:"center",cursor:"pointer"}}>
                      <div style={{fontSize:16,fontWeight:700,color:STAGE_C[stage],fontFamily:"'DM Mono',monospace",marginBottom:5}}>{count}</div>
                      <div style={{height:`${Math.max(count/mx*64,5)}px`,background:STAGE_C[stage]+"44",borderRadius:"3px 3px 0 0",border:`1px solid ${STAGE_C[stage]}66`}}/>
                      <div style={{fontSize:10,color:"#475569",marginTop:5,fontWeight:500}}>{stage}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ── REVENUE ── */}
        {view==="revenue" && (
          <div>
            <h1 style={{fontSize:19,fontWeight:600,color:"#f1f5f9",marginBottom:3}}>业绩管理</h1>
            <p style={{fontSize:11,color:"#475569",marginBottom:18}}>所有客户订单汇总</p>
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12,marginBottom:18}}>
              {[{label:"合同总额",v:totalRev,c:"#e8b84b"},{label:"已收款",v:paidRev,c:"#22c55e"},{label:"待收款",v:totalRev-paidRev,c:"#f97316"}].map(s=>(
                <div key={s.label} style={{background:"#0d1120",border:"1px solid #1a2540",borderRadius:10,padding:"15px 18px"}}>
                  <p style={{fontSize:11,color:"#475569",marginBottom:5,fontWeight:500}}>{s.label}</p>
                  <p style={{fontSize:24,fontWeight:700,color:s.c,fontFamily:"'DM Mono',monospace"}}>{fmtFull(s.v)}</p>
                </div>
              ))}
            </div>
            <div style={{background:"#0d1120",border:"1px solid #1a2540",borderRadius:10,overflow:"hidden"}}>
              <div style={{padding:"14px 18px",borderBottom:"1px solid #1a2540"}}><h3 style={{fontSize:12,fontWeight:600,color:"#94a3b8"}}>客户业绩明细</h3></div>
              {custRev.filter(c=>c.orderCount>0).length===0&&<p style={{color:"#334155",textAlign:"center",padding:"28px",fontSize:13}}>暂无订单，在客户详情页添加订单</p>}
              {custRev.filter(c=>c.orderCount>0).map(c=>(
                <div key={c.id}>
                  <div onClick={()=>{setSelected(c.id);setDetailTab("orders");setView("customers");}}
                    style={{padding:"11px 16px",background:"#0a0e18",borderBottom:"1px solid #1a2540",display:"flex",alignItems:"center",justifyContent:"space-between",cursor:"pointer"}}
                    onMouseEnter={e=>e.currentTarget.style.background="#0f1829"}
                    onMouseLeave={e=>e.currentTarget.style.background="#0a0e18"}>
                    <div style={{display:"flex",alignItems:"center",gap:8}}>
                      <span style={{fontSize:16}}>{FLAG[c.country]||"🌍"}</span>
                      <div>
                        <span style={{fontSize:13,fontWeight:600,color:"#f1f5f9"}}>{c.company}</span>
                        <span style={{fontSize:11,color:"#475569",marginLeft:8}}>{c.orderCount}笔订单</span>
                      </div>
                    </div>
                    <div style={{display:"flex",alignItems:"center",gap:14}}>
                      <div style={{textAlign:"right"}}>
                        <div style={{fontSize:14,color:"#e8b84b",fontFamily:"'DM Mono',monospace",fontWeight:600}}>{fmtFull(c.revenue)}</div>
                        <div style={{fontSize:10,color:"#22c55e"}}>已收 {fmtFull(c.paid)}</div>
                      </div>
                      <StageBadge stage={c.stage}/>
                    </div>
                  </div>
                  {(c.orders||[]).map(o=>(
                    <div key={o.id} style={{padding:"9px 16px 9px 44px",borderBottom:"1px solid #0f1829",display:"flex",alignItems:"center",gap:10,background:"#080c18"}}>
                      <span style={{fontSize:11,color:"#475569",fontFamily:"monospace",minWidth:90}}>{o.order_no}</span>
                      <span style={{fontSize:12,color:"#94a3b8",flex:1}}>{o.product}</span>
                      <span style={{fontSize:11,color:"#475569",minWidth:80}}>{o.date}</span>
                      <StatusBadge status={o.payment_status} cm={PAY_C}/>
                      <StatusBadge status={o.shipping_status} cm={SHIP_C}/>
                      <span style={{fontSize:13,color:"#e8b84b",fontFamily:"'DM Mono',monospace",fontWeight:600,minWidth:90,textAlign:"right"}}>{fmtFull(o.amount_usd)}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── CUSTOMERS LIST ── */}
        {view==="customers" && !selected && (
          <div>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
              <div>
                <h1 style={{fontSize:19,fontWeight:600,color:"#f1f5f9"}}>客户列表</h1>
                <p style={{fontSize:11,color:"#475569",marginTop:2}}>{filtered.length}/{customers.length} 客户</p>
              </div>
              <div style={{display:"flex",gap:8}}>
                <button onClick={()=>{const b=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const u=URL.createObjectURL(b);const a=document.createElement("a");a.href=u;a.download=`tiansheng_crm_${new Date().toISOString().split("T")[0]}.json`;a.click();URL.revokeObjectURL(u);}} style={{background:"#1a2540",border:"1px solid #2a3550",color:"#94a3b8",padding:"6px 10px",borderRadius:6,cursor:"pointer",fontSize:11,display:"flex",alignItems:"center",gap:4}}><Icon n="download" s={11}/> 导出</button>
                <button onClick={()=>{const i=document.createElement("input");i.type="file";i.accept=".json";i.onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=ev=>{try{const d=JSON.parse(ev.target.result);if(d.customers){persist(d);alert("导入成功！");}else alert("格式不正确");}catch{alert("导入失败");}};r.readAsText(f);};i.click();}} style={{background:"#1a2540",border:"1px solid #2a3550",color:"#94a3b8",padding:"6px 10px",borderRadius:6,cursor:"pointer",fontSize:11,display:"flex",alignItems:"center",gap:4}}><Icon n="upload" s={11}/> 导入</button>
              </div>
            </div>
            <div style={{display:"flex",gap:8,marginBottom:12,flexWrap:"wrap"}}>
              <div style={{flex:1,minWidth:180,position:"relative"}}>
                <div style={{position:"absolute",left:9,top:"50%",transform:"translateY(-50%)",color:"#475569"}}><Icon n="search" s={13}/></div>
                <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="搜索公司、联系人、国家..." style={{width:"100%",background:"#0d1120",border:"1px solid #1a2540",borderRadius:7,padding:"7px 9px 7px 28px",color:"#e2e8f0",fontSize:12}}/>
              </div>
              <FilterSel value={fRegion} onChange={setFRegion} options={["All",...REGIONS]} label="地区"/>
              <FilterSel value={fStage} onChange={setFStage} options={["All",...STAGES]} label="阶段"/>
            </div>
            <div style={{background:"#0d1120",border:"1px solid #1a2540",borderRadius:10,overflow:"auto"}}>
              <table style={{width:"100%",borderCollapse:"collapse",minWidth:640}}>
                <thead><tr style={{background:"#080c18"}}>
                  {["公司","联系人","国家","阶段","业绩","订单","最近联系",""].map(h=>(
                    <th key={h} style={{padding:"9px 11px",textAlign:"left",fontSize:10,color:"#475569",fontWeight:600,letterSpacing:1,textTransform:"uppercase",borderBottom:"1px solid #1a2540",whiteSpace:"nowrap"}}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {filtered.map(c=>{
                    const rev=(c.orders||[]).reduce((s,o)=>s+(Number(o.amount_usd)||0),0);
                    return(
                      <tr key={c.id} onClick={()=>setSelected(c.id)} style={{borderBottom:"1px solid #0f1829",cursor:"pointer"}}
                        onMouseEnter={e=>e.currentTarget.style.background="#0f1829"}
                        onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                        <td style={{padding:"10px 11px"}}><div style={{fontWeight:600,fontSize:13,color:"#f1f5f9"}}>{c.company}</div><div style={{fontSize:10,color:"#475569"}}>{c.source}</div></td>
                        <td style={{padding:"10px 11px",fontSize:12,color:"#94a3b8",whiteSpace:"nowrap"}}>{c.contact}</td>
                        <td style={{padding:"10px 11px",fontSize:12,color:"#94a3b8",whiteSpace:"nowrap"}}>{FLAG[c.country]||"🌍"} {c.country}</td>
                        <td style={{padding:"10px 11px",whiteSpace:"nowrap"}}><StageBadge stage={c.stage}/></td>
                        <td style={{padding:"10px 11px",fontFamily:"'DM Mono',monospace",fontSize:12,color:rev>0?"#e8b84b":"#334155",fontWeight:600,whiteSpace:"nowrap"}}>{rev>0?fmtFull(rev):"—"}</td>
                        <td style={{padding:"10px 11px",fontSize:12,color:"#64748b",textAlign:"center"}}>{(c.orders||[]).length||"—"}</td>
                        <td style={{padding:"10px 11px",fontSize:11,color:"#475569",whiteSpace:"nowrap"}}>{c.last_contact||"—"}</td>
                        <td style={{padding:"10px 11px",whiteSpace:"nowrap"}}>
                          <button onClick={e=>{e.stopPropagation();setModal("editCustomer");setModalData(c);}} style={{background:"none",border:"none",color:"#3b82f6",cursor:"pointer",padding:3}}><Icon n="edit" s={13}/></button>
                          <button onClick={e=>{e.stopPropagation();if(window.confirm("确认删除？")){persist({...data,customers:data.customers.filter(x=>x.id!==c.id)});}}} style={{background:"none",border:"none",color:"#475569",cursor:"pointer",padding:3}}><Icon n="trash" s={13}/></button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filtered.length===0&&<p style={{color:"#334155",textAlign:"center",padding:"28px",fontSize:13}}>暂无客户</p>}
            </div>
          </div>
        )}

        {/* ── CUSTOMER DETAIL ── */}
        {view==="customers" && selected && (()=>{
          const c = customers.find(x=>x.id===selected);
          if(!c) return null;
          const cRev=(c.orders||[]).reduce((s,o)=>s+(Number(o.amount_usd)||0),0);
          const cPaid=(c.orders||[]).filter(o=>o.payment_status==="全款已付").reduce((s,o)=>s+(Number(o.amount_usd)||0),0);
          const cPending=cRev-cPaid;
          return(
            <div>
              <button onClick={()=>setSelected(null)} style={{background:"none",border:"none",color:"#64748b",cursor:"pointer",fontSize:12,display:"flex",alignItems:"center",gap:5,marginBottom:16}}>
                <Icon n="arrow" s={13}/> 返回列表
              </button>
              <div style={{display:"grid",gridTemplateColumns:"280px 1fr",gap:16}}>
                <div>
                  <div style={{background:"#0d1120",border:"1px solid #1a2540",borderRadius:10,padding:"16px",marginBottom:12}}>
                    <h2 style={{fontSize:15,fontWeight:700,color:"#f1f5f9",marginBottom:2}}>{c.company}</h2>
                    <p style={{fontSize:12,color:"#64748b",marginBottom:12}}>{FLAG[c.country]||"🌍"} {c.country} · {c.region}</p>
                    <div style={{background:"#080c18",borderRadius:8,padding:"10px 12px",marginBottom:12,border:"1px solid #1a2540"}}>
                      <p style={{fontSize:10,color:"#475569",fontWeight:600,letterSpacing:1,textTransform:"uppercase",marginBottom:8}}>业绩概览</p>
                      <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}><span style={{fontSize:11,color:"#64748b"}}>合同总额</span><span style={{fontSize:15,color:"#e8b84b",fontFamily:"'DM Mono',monospace",fontWeight:700}}>{fmtFull(cRev)}</span></div>
                      <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}><span style={{fontSize:11,color:"#64748b"}}>已收款</span><span style={{fontSize:13,color:"#22c55e",fontFamily:"'DM Mono',monospace"}}>{fmtFull(cPaid)}</span></div>
                      <div style={{display:"flex",justifyContent:"space-between"}}><span style={{fontSize:11,color:"#64748b"}}>待收款</span><span style={{fontSize:13,color:cPending>0?"#f97316":"#64748b",fontFamily:"'DM Mono',monospace"}}>{fmtFull(cPending)}</span></div>
                      {cRev>0&&<div style={{marginTop:8,height:4,background:"#1a2540",borderRadius:2}}><div style={{height:"100%",width:`${Math.min(cPaid/cRev*100,100).toFixed(0)}%`,background:"linear-gradient(90deg,#22c55e,#16a34a)",borderRadius:2}}/></div>}
                    </div>
                    <div style={{marginBottom:10}}><StageBadge stage={c.stage}/></div>
                    {c.contact&&<InfoRow icon="user" label="联系人" value={c.contact}/>}
                    {c.whatsapp&&<InfoRow icon="phone" label="WhatsApp" value={c.whatsapp}/>}
                    {c.email&&<InfoRow icon="mail" label="Email" value={c.email}/>}
                    <InfoRow icon="flag" label="来源" value={c.source}/>
                    {c.notes&&<div style={{marginTop:10,background:"#080c18",borderRadius:6,padding:"8px 10px",border:"1px solid #1a2540"}}><p style={{fontSize:11,color:"#94a3b8",lineHeight:1.6}}>{c.notes}</p></div>}
                    <button onClick={()=>{setModal("editCustomer");setModalData(c);}} style={{marginTop:10,width:"100%",background:"#1a2540",border:"1px solid #2a3550",color:"#94a3b8",padding:"6px",borderRadius:6,cursor:"pointer",fontSize:11,display:"flex",alignItems:"center",justifyContent:"center",gap:5}}>
                      <Icon n="edit" s={11}/> 编辑客户
                    </button>
                  </div>
                  <div style={{background:"#0d1120",border:"1px solid #1a2540",borderRadius:10,padding:"13px"}}>
                    <p style={{fontSize:10,color:"#475569",marginBottom:7,fontWeight:600,letterSpacing:1,textTransform:"uppercase"}}>更新阶段</p>
                    {STAGES.map(s=>(
                      <button key={s} onClick={()=>persist({...data,customers:data.customers.map(x=>x.id===c.id?{...x,stage:s}:x)})} style={{width:"100%",marginBottom:3,background:c.stage===s?STAGE_C[s]+"22":"transparent",border:`1px solid ${c.stage===s?STAGE_C[s]+"66":"#1a2540"}`,color:c.stage===s?STAGE_C[s]:"#475569",padding:"5px 9px",borderRadius:5,cursor:"pointer",fontSize:11,textAlign:"left",display:"flex",alignItems:"center",gap:5}}>
                        {c.stage===s&&<Icon n="check" s={10}/>}{s}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div style={{display:"flex",gap:4,marginBottom:12}}>
                    {[["orders","订单 / 业绩","dollar"],["interactions","跟进记录","chat"]].map(([tab,label,icon])=>(
                      <button key={tab} onClick={()=>setDetailTab(tab)} style={{padding:"6px 14px",borderRadius:6,cursor:"pointer",fontSize:12,fontWeight:500,display:"flex",alignItems:"center",gap:4,background:detailTab===tab?"#e8b84b11":"transparent",border:detailTab===tab?"1px solid #e8b84b33":"1px solid #1a2540",color:detailTab===tab?"#e8b84b":"#64748b"}}>
                        <Icon n={icon} s={12}/>{label}
                      </button>
                    ))}
                  </div>
                  {detailTab==="orders"&&(
                    <div style={{background:"#0d1120",border:"1px solid #1a2540",borderRadius:10,padding:"16px"}}>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
                        <h3 style={{fontSize:11,fontWeight:600,color:"#94a3b8",letterSpacing:1,textTransform:"uppercase"}}>订单记录 ({(c.orders||[]).length})</h3>
                        <button onClick={()=>{setModal("addOrder");setModalData(null);}} style={{background:"#e8b84b11",border:"1px solid #e8b84b33",color:"#e8b84b",padding:"5px 10px",borderRadius:6,cursor:"pointer",fontSize:11,display:"flex",alignItems:"center",gap:4}}>
                          <Icon n="plus" s={11}/> 添加订单
                        </button>
                      </div>
                      {(c.orders||[]).length===0&&<p style={{color:"#334155",textAlign:"center",padding:"28px",fontSize:13}}>暂无订单</p>}
                      <div style={{display:"flex",flexDirection:"column",gap:10}}>
                        {[...(c.orders||[])].reverse().map(o=>(
                          <div key={o.id} style={{background:"#080c18",border:"1px solid #1a2540",borderRadius:8,padding:"13px 14px"}}>
                            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:9}}>
                              <div>
                                <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:3}}>
                                  <span style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:"#e8b84b",fontWeight:600}}>{o.order_no}</span>
                                  <span style={{fontSize:11,color:"#475569"}}>{o.date}</span>
                                </div>
                                <p style={{fontSize:13,color:"#f1f5f9",fontWeight:500,marginBottom:2}}>{o.product}</p>
                                {o.qty&&<p style={{fontSize:11,color:"#64748b"}}>{o.qty} {o.unit} × {o.currency} {o.unit_price}</p>}
                              </div>
                              <div style={{textAlign:"right"}}>
                                <div style={{fontSize:22,fontWeight:700,color:"#e8b84b",fontFamily:"'DM Mono',monospace",lineHeight:1}}>{fmtFull(o.amount_usd)}</div>
                                <div style={{fontSize:10,color:"#475569",marginTop:2}}>{o.currency}</div>
                              </div>
                            </div>
                            <div style={{display:"flex",gap:5,alignItems:"center",flexWrap:"wrap"}}>
                              <StatusBadge status={o.payment_status} cm={PAY_C}/>
                              <StatusBadge status={o.shipping_status} cm={SHIP_C}/>
                              <div style={{marginLeft:"auto",display:"flex",gap:5,alignItems:"center"}}>
                                <select value={o.payment_status} onChange={e=>{const nd={...data,customers:data.customers.map(x=>x.id===c.id?{...x,orders:x.orders.map(oo=>oo.id===o.id?{...oo,payment_status:e.target.value}:oo)}:x)};persist(nd);}} style={{background:"#1a2540",border:"1px solid #2a3550",color:"#94a3b8",borderRadius:4,padding:"2px 5px",fontSize:10,cursor:"pointer"}}>
                                  {PAY_STATUS.map(p=><option key={p}>{p}</option>)}
                                </select>
                                <select value={o.shipping_status} onChange={e=>{const nd={...data,customers:data.customers.map(x=>x.id===c.id?{...x,orders:x.orders.map(oo=>oo.id===o.id?{...oo,shipping_status:e.target.value}:oo)}:x)};persist(nd);}} style={{background:"#1a2540",border:"1px solid #2a3550",color:"#94a3b8",borderRadius:4,padding:"2px 5px",fontSize:10,cursor:"pointer"}}>
                                  {SHIP_STATUS.map(s=><option key={s}>{s}</option>)}
                                </select>
                                <button onClick={()=>{setModal("editOrder");setModalData(o);}} style={{background:"none",border:"none",color:"#3b82f6",cursor:"pointer",padding:"0 2px"}}><Icon n="edit" s={12}/></button>
                                <button onClick={()=>{if(window.confirm("删除此订单？")){const nd={...data,customers:data.customers.map(x=>x.id===c.id?{...x,orders:(x.orders||[]).filter(oo=>oo.id!==o.id)}:x)};persist(nd);}}} style={{background:"none",border:"none",color:"#475569",cursor:"pointer",padding:"0 2px"}}><Icon n="trash" s={12}/></button>
                              </div>
                            </div>
                            {o.notes&&<p style={{fontSize:11,color:"#475569",marginTop:7,padding:"4px 8px",background:"#0d1120",borderRadius:4,border:"1px solid #1a2540"}}>{o.notes}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {detailTab==="interactions"&&(
                    <div style={{background:"#0d1120",border:"1px solid #1a2540",borderRadius:10,padding:"16px"}}>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
                        <h3 style={{fontSize:11,fontWeight:600,color:"#94a3b8",letterSpacing:1,textTransform:"uppercase"}}>跟进记录</h3>
                        <button onClick={()=>{setModal("addInteraction");setModalData(null);}} style={{background:"#3b82f611",border:"1px solid #3b82f633",color:"#3b82f6",padding:"5px 10px",borderRadius:6,cursor:"pointer",fontSize:11,display:"flex",alignItems:"center",gap:4}}>
                          <Icon n="plus" s={11}/> 添加记录
                        </button>
                      </div>
                      {(c.interactions||[]).length===0&&<p style={{color:"#334155",textAlign:"center",padding:"28px",fontSize:13}}>暂无跟进记录</p>}
                      <div style={{display:"flex",flexDirection:"column",gap:9}}>
                        {[...(c.interactions||[])].reverse().map(inter=>(
                          <div key={inter.id} style={{background:"#080c18",border:"1px solid #1a2540",borderRadius:8,padding:"11px 13px"}}>
                            <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                              <div style={{display:"flex",gap:5,alignItems:"center"}}>
                                <span style={{background:"#3b82f611",color:"#3b82f6",border:"1px solid #3b82f633",borderRadius:4,padding:"1px 6px",fontSize:10,fontWeight:600}}>{inter.type}</span>
                                <span style={{fontSize:11,color:"#475569"}}>{inter.date}</span>
                              </div>
                              <button onClick={()=>{const nd={...data,customers:data.customers.map(x=>x.id===c.id?{...x,interactions:(x.interactions||[]).filter(ii=>ii.id!==inter.id)}:x)};persist(nd);}} style={{background:"none",border:"none",color:"#334155",cursor:"pointer"}}><Icon n="x" s={11}/></button>
                            </div>
                            <p style={{fontSize:12,color:"#94a3b8",lineHeight:1.6}}>{inter.content}</p>
                            {inter.next&&<div style={{display:"flex",gap:4,marginTop:6,padding:"4px 8px",background:"#f59e0b08",borderRadius:4,border:"1px solid #f59e0b22",alignItems:"center"}}><Icon n="bolt" s={10}/><span style={{fontSize:10,color:"#f59e0b"}}>下步: {inter.next}</span>{inter.next_date&&<span style={{fontSize:10,color:"#64748b",marginLeft:"auto"}}>{inter.next_date}</span>}</div>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* ── FOLLOWUPS ── */}
        {view==="followups"&&(
          <div>
            <h1 style={{fontSize:19,fontWeight:600,color:"#f1f5f9",marginBottom:16}}>待跟进任务</h1>
            {(()=>{
              const tasks=[];
              const today=new Date().toISOString().split("T")[0];
              customers.forEach(c=>(c.interactions||[]).forEach(i=>{if(i.next&&i.next_date)tasks.push({c,i});}));
              tasks.sort((a,b)=>a.i.next_date.localeCompare(b.i.next_date));
              if(!tasks.length)return<p style={{color:"#334155",textAlign:"center",padding:"28px",fontSize:13}}>暂无待跟进任务</p>;
              return tasks.map(({c,i})=>{
                const overdue=i.next_date<today;
                return(
                  <div key={i.id} onClick={()=>{setSelected(c.id);setDetailTab("interactions");setView("customers");}} style={{background:"#0d1120",border:`1px solid ${overdue?"#f43f5e33":"#1a2540"}`,borderRadius:10,padding:"13px 16px",marginBottom:7,cursor:"pointer",display:"flex",alignItems:"center",gap:12}}>
                    <div style={{width:36,height:36,borderRadius:8,background:overdue?"#f43f5e18":"#3b82f618",display:"flex",alignItems:"center",justifyContent:"center",color:overdue?"#f43f5e":"#3b82f6",flexShrink:0}}><Icon n="calendar" s={14}/></div>
                    <div style={{flex:1}}>
                      <div style={{display:"flex",gap:6,alignItems:"center",marginBottom:2}}>
                        <span style={{fontWeight:600,fontSize:13,color:"#f1f5f9"}}>{c.company}</span>
                        <StageBadge stage={c.stage}/>
                        {overdue&&<span style={{background:"#f43f5e18",color:"#f43f5e",border:"1px solid #f43f5e33",borderRadius:3,padding:"1px 5px",fontSize:9,fontWeight:600}}>逾期</span>}
                      </div>
                      <p style={{fontSize:11,color:"#64748b"}}>{i.next}</p>
                    </div>
                    <div style={{textAlign:"right"}}>
                      <p style={{fontSize:11,color:overdue?"#f43f5e":"#64748b",fontFamily:"monospace"}}>{i.next_date}</p>
                      <p style={{fontSize:10,color:"#334155"}}>{c.contact}</p>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        )}
      </div>

      {/* ── MODALS ── */}
      {(modal==="addCustomer"||modal==="editCustomer")&&(
        <CustomerModal customer={modal==="editCustomer"?modalData:null} onClose={()=>setModal(null)}
          onSave={f=>{
            const nd=modal==="editCustomer"?{...data,customers:data.customers.map(x=>x.id===f.id?f:x)}:{...data,customers:[...data.customers,{...f,id:genId(),created:new Date().toISOString().split("T")[0],interactions:[],orders:[]}]};
            persist(nd);setModal(null);
          }}/>
      )}
      {modal==="addInteraction"&&selected&&(
        <InteractionModal onClose={()=>setModal(null)}
          onSave={inter=>{
            const nd={...data,customers:data.customers.map(c=>c.id===selected?{...c,last_contact:inter.date,interactions:[...(c.interactions||[]),{...inter,id:genId()}]}:c)};
            persist(nd);setModal(null);
          }}/>
      )}
      {(modal==="addOrder"||modal==="editOrder")&&selected&&(
        <OrderModal order={modal==="editOrder"?modalData:null} onClose={()=>setModal(null)}
          onSave={o=>{
            const nd=modal==="editOrder"
              ?{...data,customers:data.customers.map(c=>c.id===selected?{...c,orders:(c.orders||[]).map(oo=>oo.id===o.id?o:oo)}:c)}
              :{...data,customers:data.customers.map(c=>c.id===selected?{...c,stage:"已下单",orders:[...(c.orders||[]),{...o,id:genId()}]}:c)};
            persist(nd);setModal(null);
          }}/>
      )}
    </div>
  );
}

// ─── MODAL COMPONENTS ─────────────────────────────────────────────────────────
function CustomerModal({customer,onClose,onSave}){
  const [f,setF]=useState(customer||{company:"",contact:"",country:"",region:"East Africa",whatsapp:"",email:"",linkedin:"",stage:"线索",products:[],source:"LinkedIn",notes:""});
  const s=(k,v)=>setF(p=>({...p,[k]:v}));
  return(
    <ModalShell title={customer?"编辑客户":"新增客户"} onClose={onClose}>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 13px"}}>
        <div style={{gridColumn:"1/-1"}}><Field label="公司名称 *"><input value={f.company} onChange={e=>s("company",e.target.value)} style={IS} placeholder="Company Name"/></Field></div>
        <Field label="联系人"><input value={f.contact} onChange={e=>s("contact",e.target.value)} style={IS} placeholder="John Smith"/></Field>
        <Field label="国家"><input value={f.country} onChange={e=>s("country",e.target.value)} style={IS} placeholder="Uganda"/></Field>
        <Field label="地区"><select value={f.region} onChange={e=>s("region",e.target.value)} style={IS}>{REGIONS.map(r=><option key={r}>{r}</option>)}</select></Field>
        <Field label="阶段"><select value={f.stage} onChange={e=>s("stage",e.target.value)} style={IS}>{STAGES.map(st=><option key={st}>{st}</option>)}</select></Field>
        <Field label="WhatsApp"><input value={f.whatsapp} onChange={e=>s("whatsapp",e.target.value)} style={IS} placeholder="+256 700 000000"/></Field>
        <Field label="Email"><input value={f.email} onChange={e=>s("email",e.target.value)} style={IS}/></Field>
        <div style={{gridColumn:"1/-1"}}><Field label="LinkedIn"><input value={f.linkedin} onChange={e=>s("linkedin",e.target.value)} style={IS}/></Field></div>
        <Field label="来源"><select value={f.source} onChange={e=>s("source",e.target.value)} style={IS}>{SOURCES.map(src=><option key={src}>{src}</option>)}</select></Field>
        <div style={{gridColumn:"1/-1"}}>
          <Field label="感兴趣产品">
            <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
              {PRODUCTS.map(p=><button key={p} type="button" onClick={()=>s("products",f.products.includes(p)?f.products.filter(x=>x!==p):[...f.products,p])} style={{background:f.products.includes(p)?"#e8b84b18":"#080c18",border:`1px solid ${f.products.includes(p)?"#e8b84b55":"#1a2540"}`,color:f.products.includes(p)?"#e8b84b":"#475569",borderRadius:4,padding:"3px 8px",cursor:"pointer",fontSize:11}}>{p}</button>)}
            </div>
          </Field>
        </div>
        <div style={{gridColumn:"1/-1"}}><Field label="备注"><textarea value={f.notes} onChange={e=>s("notes",e.target.value)} style={{...IS,height:60,resize:"vertical"}}/></Field></div>
      </div>
      <div style={{display:"flex",gap:8}}>
        <button onClick={onClose} style={{flex:1,background:"#080c18",border:"1px solid #1a2540",color:"#64748b",padding:"8px",borderRadius:6,cursor:"pointer",fontSize:12}}>取消</button>
        <button onClick={()=>{if(!f.company.trim())return;onSave(f);}} style={{flex:2,background:"linear-gradient(135deg,#e8b84b,#f97316)",border:"none",color:"#0a0e1a",padding:"8px",borderRadius:6,cursor:"pointer",fontSize:12,fontWeight:700}}>{customer?"保存修改":"创建客户"}</button>
      </div>
    </ModalShell>
  );
}

function OrderModal({order,onClose,onSave}){
  const today=new Date().toISOString().split("T")[0];
  const [f,setF]=useState(order||{order_no:`TS${Date.now().toString().slice(-6)}`,product:"",qty:"",unit:"kg",unit_price:"",currency:"USD",amount_usd:"",date:today,payment_status:"未付款",shipping_status:"待生产",notes:""});
  const s=(k,v)=>setF(p=>({...p,[k]:v}));
  return(
    <ModalShell title={order?"编辑订单":"新增订单"} onClose={onClose}>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 13px"}}>
        <Field label="订单编号"><input value={f.order_no} onChange={e=>s("order_no",e.target.value)} style={IS}/></Field>
        <Field label="日期"><input type="date" value={f.date} onChange={e=>s("date",e.target.value)} style={IS}/></Field>
        <div style={{gridColumn:"1/-1"}}><Field label="产品名称 *"><input value={f.product} onChange={e=>s("product",e.target.value)} style={IS} placeholder="Aluminum Profiles 6063-T5"/></Field></div>
        <Field label="数量"><input type="number" value={f.qty} onChange={e=>s("qty",e.target.value)} style={IS} placeholder="5000"/></Field>
        <Field label="单位"><input value={f.unit} onChange={e=>s("unit",e.target.value)} style={IS} placeholder="kg / pcs / m²"/></Field>
        <Field label="单价"><input type="number" value={f.unit_price} onChange={e=>s("unit_price",e.target.value)} style={IS} placeholder="3.20"/></Field>
        <Field label="货币"><select value={f.currency} onChange={e=>s("currency",e.target.value)} style={IS}>{CURRENCIES.map(c=><option key={c}>{c}</option>)}</select></Field>
        <div style={{gridColumn:"1/-1"}}>
          <Field label="合同金额 (USD) *">
            <div style={{display:"flex",gap:7}}>
              <input type="number" value={f.amount_usd} onChange={e=>s("amount_usd",e.target.value)} style={{...IS,flex:1}} placeholder="16000"/>
              <button type="button" onClick={()=>{const v=Number(f.qty)*Number(f.unit_price);if(v>0)s("amount_usd",v.toFixed(2));}} style={{background:"#1a2540",border:"1px solid #2a3550",color:"#64748b",borderRadius:6,padding:"0 10px",cursor:"pointer",fontSize:11,whiteSpace:"nowrap"}}>自动计算</button>
            </div>
          </Field>
        </div>
        <Field label="付款状态"><select value={f.payment_status} onChange={e=>s("payment_status",e.target.value)} style={IS}>{PAY_STATUS.map(p=><option key={p}>{p}</option>)}</select></Field>
        <Field label="货运状态"><select value={f.shipping_status} onChange={e=>s("shipping_status",e.target.value)} style={IS}>{SHIP_STATUS.map(s=><option key={s}>{s}</option>)}</select></Field>
        <div style={{gridColumn:"1/-1"}}><Field label="备注"><textarea value={f.notes} onChange={e=>s("notes",e.target.value)} style={{...IS,height:52,resize:"vertical"}} placeholder="20% deposit received..."/></Field></div>
      </div>
      <div style={{display:"flex",gap:8}}>
        <button onClick={onClose} style={{flex:1,background:"#080c18",border:"1px solid #1a2540",color:"#64748b",padding:"8px",borderRadius:6,cursor:"pointer",fontSize:12}}>取消</button>
        <button onClick={()=>{if(!f.product.trim()||!f.amount_usd)return;onSave(f);}} style={{flex:2,background:"linear-gradient(135deg,#22c55e,#16a34a)",border:"none",color:"#fff",padding:"8px",borderRadius:6,cursor:"pointer",fontSize:12,fontWeight:700}}>{order?"保存修改":"确认添加"}</button>
      </div>
    </ModalShell>
  );
}

function InteractionModal({onClose,onSave}){
  const today=new Date().toISOString().split("T")[0];
  const [f,setF]=useState({type:"WhatsApp",date:today,content:"",next:"",next_date:""});
  const s=(k,v)=>setF(p=>({...p,[k]:v}));
  return(
    <ModalShell title="添加跟进记录" onClose={onClose}>
      <Field label="沟通方式">
        <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
          {ITYPES.map(t=><button key={t} type="button" onClick={()=>s("type",t)} style={{background:f.type===t?"#3b82f618":"#080c18",border:`1px solid ${f.type===t?"#3b82f655":"#1a2540"}`,color:f.type===t?"#3b82f6":"#475569",borderRadius:4,padding:"3px 9px",cursor:"pointer",fontSize:11}}>{t}</button>)}
        </div>
      </Field>
      <Field label="日期"><input type="date" value={f.date} onChange={e=>s("date",e.target.value)} style={IS}/></Field>
      <Field label="沟通内容 *"><textarea value={f.content} onChange={e=>s("content",e.target.value)} style={{...IS,height:72,resize:"vertical"}} placeholder="发了产品目录，客户表示有兴趣..."/></Field>
      <Field label="下一步行动"><input value={f.next} onChange={e=>s("next",e.target.value)} style={IS} placeholder="发送样品报价"/></Field>
      <Field label="计划日期"><input type="date" value={f.next_date} onChange={e=>s("next_date",e.target.value)} style={IS}/></Field>
      <div style={{display:"flex",gap:8}}>
        <button onClick={onClose} style={{flex:1,background:"#080c18",border:"1px solid #1a2540",color:"#64748b",padding:"8px",borderRadius:6,cursor:"pointer",fontSize:12}}>取消</button>
        <button onClick={()=>{if(!f.content.trim())return;onSave(f);}} style={{flex:2,background:"linear-gradient(135deg,#3b82f6,#2563eb)",border:"none",color:"#fff",padding:"8px",borderRadius:6,cursor:"pointer",fontSize:12,fontWeight:700}}>保存记录</button>
      </div>
    </ModalShell>
  );
}
