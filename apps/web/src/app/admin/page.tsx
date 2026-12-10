'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import './admin.css';

type Donor = { id:string; full_name:string; phone:string; blood_group:string; district:string; availability:string; review_status:string; created_at:string };
type BloodRequest = { id:string; contact_name:string; phone:string; blood_group:string; units:number; location:string; urgency:string; status:string; created_at:string };
type Overview = { totalDonors:number; totalRequests:number; pendingDonors:number; urgentRequests:number };
const api = `/api/rkwo/community/admin`;
let supabase: SupabaseClient | null = null;
function authClient() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) throw new Error('Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to apps/web/.env.local, then restart.');
  if (!supabase) supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return supabase;
}

export default function AdminPage() {
  const [session,setSession]=useState<any>(null);
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [tab,setTab]=useState<'overview'|'requests'|'donors'|'fundraising'>('overview');
  const [overview,setOverview]=useState<Overview|null>(null);
  const [donors,setDonors]=useState<Donor[]>([]);
  const [requests,setRequests]=useState<BloodRequest[]>([]);
  const [loading,setLoading]=useState(false);
  const [notice,setNotice]=useState('');
  const [search,setSearch]=useState('');

  useEffect(()=>{ try { const client=authClient(); client.auth.getSession().then(({data})=>setSession(data.session)); const {data}=client.auth.onAuthStateChange((_event,next)=>setSession(next)); return ()=>data.subscription.unsubscribe(); } catch(e) { setNotice(e instanceof Error?e.message:'Supabase Auth configuration is missing.'); } },[]);

  const apiCall=useCallback(async(path:string, options:RequestInit={})=>{
    if(!session?.access_token) throw new Error('Please sign in again.');
    const response=await fetch(`${api}/${path}`,{...options,headers:{'Content-Type':'application/json','apikey':process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||'','Authorization':`Bearer ${session.access_token}`,...options.headers}});
    const result=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(typeof result.message==='string'?result.message:'Admin request failed.');
    return result;
  },[session]);

  const refresh=useCallback(async()=>{
    if(!session) return;
    setLoading(true);setNotice('');
    try {
      const [stats,donorRows,requestRows]=await Promise.all([apiCall('overview'),apiCall('donors'),apiCall('blood-requests')]);
      setOverview(stats);setDonors(donorRows);setRequests(requestRows);
    } catch(e) { setNotice(e instanceof Error?e.message:'Could not load dashboard.'); }
    finally {setLoading(false);}
  },[session,apiCall]);

  useEffect(()=>{if(session) refresh();},[session,refresh]);

  async function signIn(e:FormEvent<HTMLFormElement>){e.preventDefault();setLoading(true);setNotice('');try{const {data,error}=await authClient().auth.signInWithPassword({email,password});if(error)throw error;setSession(data.session);setPassword('');}catch(e){setNotice(e instanceof Error?e.message:'Sign-in failed.');}finally{setLoading(false);}}
  async function signOut(){await authClient().auth.signOut();setSession(null);setOverview(null);setDonors([]);setRequests([]);}
  async function updateDonor(id:string,body:object){try{await apiCall(`donors/${id}`,{method:'PATCH',body:JSON.stringify(body)});await refresh();}catch(e){setNotice(e instanceof Error?e.message:'Could not update donor.');}}
  async function updateRequest(id:string,status:string){try{await apiCall(`blood-requests/${id}`,{method:'PATCH',body:JSON.stringify({status})});await refresh();}catch(e){setNotice(e instanceof Error?e.message:'Could not update request.');}}

  const filteredDonors=useMemo(()=>donors.filter(x=>`${x.full_name} ${x.phone} ${x.blood_group} ${x.district} ${x.review_status}`.toLowerCase().includes(search.toLowerCase())),[donors,search]);
  const filteredRequests=useMemo(()=>requests.filter(x=>`${x.contact_name} ${x.phone} ${x.blood_group} ${x.location} ${x.status}`.toLowerCase().includes(search.toLowerCase())),[requests,search]);

  if(!session) return <main className="admin-login"><div className="login-brand"><span>R</span><div><b>RKWO</b><small>ADMINISTRATION PORTAL</small></div></div><section className="login-card"><div className="admin-kicker">SECURE STAFF ACCESS</div><h1>Welcome back</h1><p>Sign in with your approved RKWO administrator account.</p><form onSubmit={signIn}><label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="username"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/></label><button disabled={loading}>{loading?'Signing in…':'Sign in to dashboard'}</button></form>{notice&&<div className="admin-alert">{notice}</div>}<small className="login-foot">Access is restricted to verified emails configured by the RKWO system administrator.</small></section><a className="back-home" href="/">← Back to public website</a></main>;

  return <main className="admin-shell"><aside className="admin-sidebar"><a className="admin-logo" href="/"><span>R</span><div><b>RKWO</b><small>ADMIN PORTAL</small></div></a><div className="side-label">WORKSPACE</div>{(['overview','requests','donors','fundraising'] as const).map(x=><button key={x} className={`side-link ${tab===x?'active':''}`} onClick={()=>{setTab(x);setSearch('');}}><span>{x==='overview'?'▦':x==='requests'?'♡':x==='donors'?'♙':'＄'}</span>{x==='overview'?'Overview':x==='requests'?'Blood requests':x==='donors'?'Donor registrations':'Fundraising'}</button>)}<div className="sidebar-bottom"><span className="online-dot"/> Secure connection<div className="signed-user">{session.user.email}</div><button className="signout" onClick={signOut}>Sign out ↗</button></div></aside>
    <section className="admin-main"><header className="admin-topbar"><div><div className="admin-kicker">RKWO / MANAGEMENT</div><h1>{tab==='overview'?'Dashboard overview':tab==='requests'?'Blood requests':tab==='donors'?'Donor registrations':'Fundraising management'}</h1></div><div className="top-actions"><span className="admin-avatar">{(session.user.email||'A')[0].toUpperCase()}</span><button className="refresh-btn" onClick={refresh}>↻ Refresh</button></div></header>
      {notice&&<div className="admin-alert">{notice}</div>}
      {tab==='overview'&&<><div className="welcome-strip"><div><b>Community support at a glance</b><span>Review incoming blood support and donor registrations.</span></div><span className="welcome-mark">✦</span></div><div className="stat-grid">{[{label:'Registered donors',value:overview?.totalDonors??'—',icon:'♙',tone:'red'},{label:'Blood requests',value:overview?.totalRequests??'—',icon:'♡',tone:'green'},{label:'Pending donor reviews',value:overview?.pendingDonors??'—',icon:'◷',tone:'gold'},{label:'Urgent new requests',value:overview?.urgentRequests??'—',icon:'!',tone:'rose'}].map(x=><article className="stat-card" key={x.label}><span className={`stat-icon ${x.tone}`}>{x.icon}</span><small>{x.label}</small><strong>{x.value}</strong></article>)}</div><div className="panel"><div className="panel-head"><div><h2>Latest blood requests</h2><p>Most recent submissions requiring attention</p></div><button className="view-all" onClick={()=>setTab('requests')}>View all →</button></div><RequestTable rows={requests.slice(0,5)} onUpdate={updateRequest}/></div><div className="panel"><div className="panel-head"><div><h2>Latest donor registrations</h2><p>Review and verify new donor details</p></div><button className="view-all" onClick={()=>setTab('donors')}>View all →</button></div><DonorTable rows={donors.slice(0,5)} onUpdate={updateDonor}/></div></>}
      {(tab==='requests'||tab==='donors')&&<div className="panel"><div className="panel-head"><div><h2>{tab==='requests'?'All blood requests':'All donor registrations'}</h2><p>Private records — visible only to authorized administrators</p></div><input className="table-search" placeholder="Search records…" value={search} onChange={e=>setSearch(e.target.value)}/></div>{tab==='requests'?<RequestTable rows={filteredRequests} onUpdate={updateRequest}/>:<DonorTable rows={filteredDonors} onUpdate={updateDonor}/>}</div>}
      {tab==='fundraising'&&<FundraisingPanel apiCall={apiCall}/>}
      <footer className="admin-footer">RKWO · Gilgit-Baltistan, Pakistan <span>Private administrative workspace</span></footer>
    </section>
  </main>;
}

type FundraisingApi = (path: string, options?: RequestInit) => Promise<any>;
type Campaign = { id:string; slug:string; title:string; description:string; category:string; goal_amount:number|null; raised_amount?:number; donation_count?:number; currency:string; status:string; restricted_use:boolean; created_at:string };
type Donation = { id:string; network:string; tx_hash:string; donor_wallet_address:string; amount:number; status:string; created_at:string; fundraising_campaigns?:{title:string}|null };
type Treasury = { id:string; network:string; wallet_address:string; signature_threshold:number; owner_addresses:string[]; verification_status:string; is_active:boolean };
type FundDonor = { id:string; display_name:string|null; email:string|null; is_anonymous:boolean; consent_to_contact:boolean; created_at:string };
type Expense = { id:string; campaign_id:string|null; amount:number; currency:string; category:string; purpose:string; payment_method:string; status:string; created_at:string; requested_by:string|null; payment_tx_hash?:string|null; payment_reference?:string|null; fundraising_campaigns?:{title:string}|null };

function FundraisingPanel({apiCall}:{apiCall:FundraisingApi}) {
  const [overview,setOverview]=useState<any>(null);
  const [campaigns,setCampaigns]=useState<Campaign[]>([]);
  const [donations,setDonations]=useState<Donation[]>([]);
  const [fundDonors,setFundDonors]=useState<FundDonor[]>([]);
  const [treasury,setTreasury]=useState<Treasury[]>([]);
  const [expenses,setExpenses]=useState<Expense[]>([]);
  const [auditRows,setAuditRows]=useState<any[]>([]);
  const [role,setRole]=useState('ADMIN');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [showCampaign,setShowCampaign]=useState(false);
  const [showTreasury,setShowTreasury]=useState(false);
  const [showExpense,setShowExpense]=useState(false);

  const load=useCallback(async()=>{
    setBusy(true);setNotice('');
    try {
      const [stats,campaignRows,donorRows,donationRows,treasuryRows,expenseRows,permissions,auditRowsResult]=await Promise.all([
        apiCall('fundraising/overview'),apiCall('fundraising/campaigns'),apiCall('fundraising/donors'),apiCall('fundraising/donations'),apiCall('fundraising/treasury'),apiCall('fundraising/expenses'),apiCall('fundraising/permissions'),apiCall('fundraising/audit'),
      ]);
      setOverview(stats);setCampaigns(campaignRows);setFundDonors(donorRows);setDonations(donationRows);setTreasury(treasuryRows);setExpenses(expenseRows);setRole(permissions.role||'ADMIN');setAuditRows(auditRowsResult);
    } catch(e) { setNotice(e instanceof Error?e.message:'Could not load fundraising records. Apply all three RKWO Supabase SQL migrations in order.'); }
    finally {setBusy(false);}
  },[apiCall]);
  useEffect(()=>{void load();},[load]);

  async function submitCampaign(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();const f=new FormData(e.currentTarget);
    try { await apiCall('fundraising/campaigns',{method:'POST',body:JSON.stringify({slug:f.get('slug'),title:f.get('title'),description:f.get('description'),category:f.get('category'),goalAmount:f.get('goalAmount')?Number(f.get('goalAmount')):null,status:f.get('status'),restrictedUse:f.get('restrictedUse')==='on'})});setShowCampaign(false);await load(); }
    catch(err){setNotice(err instanceof Error?err.message:'Could not create campaign.');}
  }
  async function submitTreasury(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();const f=new FormData(e.currentTarget);
    const walletAddress=String(f.get('walletAddress')||'').trim();
    const ownersRaw=String(f.get('owners')||'').split(/[\s,]+/).map(x=>x.trim()).filter(Boolean);
    const owners=ownersRaw.length?ownersRaw:[walletAddress];
    try { await apiCall('fundraising/treasury',{method:'POST',body:JSON.stringify({network:'ethereum-sepolia',walletAddress,ownerAddresses:owners,isActive:false})});setShowTreasury(false);await load(); }
    catch(err){setNotice(err instanceof Error?err.message:'Could not save treasury configuration.');}
  }
  async function verifyTreasury(id:string) {
    try { await apiCall('fundraising/treasury/verify',{method:'POST',body:JSON.stringify({treasuryId:id})});setNotice('Sepolia Safe verified on-chain and activated.');await load(); }
    catch(err){setNotice(err instanceof Error?err.message:'Safe verification failed.');}
  }
  async function markExpensePaid(id:string,paymentMethod:string) {
    const body:any={};
    if(paymentMethod==='onchain_usdc'){body.paymentTxHash=window.prompt('Paste the Sepolia USDC outgoing transaction hash from the RKWO Safe:')||'';body.recipientAddress=window.prompt('Paste the recipient wallet address:')||'';}
    else {body.paymentReference=window.prompt('Enter bank transfer reference, voucher number or payment proof reference:')||'';}
    try { await apiCall(`fundraising/expenses/${id}/paid`,{method:'POST',body:JSON.stringify(body)});setNotice('Expense marked paid after reconciliation.');await load(); }
    catch(err){setNotice(err instanceof Error?err.message:'Could not mark expense paid.');}
  }
  async function decideExpense(id:string,decision:'approved'|'rejected') {
    const note=window.prompt('Optional approval note:')||'';
    try { const result=await apiCall(`fundraising/expenses/${id}/approval`,{method:'POST',body:JSON.stringify({decision,note})});setNotice(`Your ${decision} decision was saved. Expense status: ${result.status}.`);await load(); }
    catch(err){setNotice(err instanceof Error?err.message:'Expense decision failed.');}
  }
  async function submitExpense(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();const f=new FormData(e.currentTarget);
    try { await apiCall('fundraising/expenses',{method:'POST',body:JSON.stringify({campaignId:f.get('campaignId')||null,amount:Number(f.get('amount')),currency:f.get('currency'),category:f.get('category'),purpose:f.get('purpose'),paymentMethod:f.get('paymentMethod')})});setShowExpense(false);await load(); }
    catch(err){setNotice(err instanceof Error?err.message:'Could not create expense record.');}
  }

  return <div className="fundraising-workspace">
    <div className="fundraising-banner"><div><span className="fundraising-kicker">RKWO / FUNDS & TRANSPARENCY</span><h2>Fundraising foundation</h2><p>Campaigns, donor records, treasury configuration and fund utilization.</p></div><span className="fundraising-chip">SEPOLIA TESTNET · END-TO-END TEST</span></div>
    {notice&&<div className="admin-alert">{notice}</div>}
    <div className="fund-stat-grid">
      {[['Campaigns',overview?.totalCampaigns??'—'],['Active campaigns',overview?.activeCampaigns??'—'],['Donation records',overview?.totalDonations??'—'],['Confirmed USDC',overview?.confirmedUsdc??'—'],['Utilized USDC',overview?.utilizedUsdc??'—'],['Available USDC',overview?.availableUsdc??'—'],['Pending expenses',overview?.pendingExpenses??'—']].map(([label,value])=><article className="fund-stat" key={label}><small>{label}</small><strong>{value}</strong></article>)}
    </div>
    <div className="fund-phase-note"><b>Testnet only.</b> Public donations use Sepolia USDC and are verified against the official token contract. Test tokens have no monetary value. Current admin role: {role.replaceAll('_',' ')}.</div><p className="fund-help">Public donation page: <a href="/donate" target="_blank">Open RKWO Donate ↗</a></p>
    <section className="panel"><div className="panel-head"><div><h2>Fundraising campaigns</h2><p>Create and manage RKWO campaign records.</p></div><div className="fund-actions"><button className="view-all" onClick={()=>void load()}>{busy?'Loading…':'↻ Refresh'}</button><button className="fund-primary" onClick={()=>setShowCampaign(v=>!v)}>+ New campaign</button></div></div>
      {showCampaign&&<form className="fund-form" onSubmit={submitCampaign}><div className="fund-form-grid"><label>Campaign title<input name="title" required minLength={3} maxLength={120} placeholder="Medical support fund"/></label><label>URL slug<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="medical-support"/></label><label>Category<select name="category"><option value="general">General</option><option value="education">Education</option><option value="medical">Medical</option><option value="food">Food & ration</option><option value="emergency">Emergency relief</option><option value="blood_support">Blood support</option><option value="other">Other</option></select></label><label>Goal (USDC, optional)<input name="goalAmount" type="number" min="0.000001" step="0.000001" placeholder="1000"/></label><label>Status<select name="status"><option value="draft">Draft</option><option value="active">Active</option><option value="paused">Paused</option></select></label><label className="fund-check"><input name="restrictedUse" type="checkbox"/> Restricted to this campaign purpose</label></div><label>Description<textarea name="description" rows={3} maxLength={5000} placeholder="Explain the purpose and intended impact."/></label><div className="fund-form-actions"><button type="button" className="view-all" onClick={()=>setShowCampaign(false)}>Cancel</button><button className="fund-primary">Save campaign</button></div></form>}
      {campaigns.length===0?<div className="empty-state">No campaigns yet. Create your first fundraising campaign.</div>:<div className="table-scroll"><table><thead><tr><th>CAMPAIGN</th><th>CATEGORY</th><th>RAISED / GOAL</th><th>STATUS</th><th>FUND USE</th><th>UPDATE</th></tr></thead><tbody>{campaigns.map(c=><tr key={c.id}><td><b>{c.title}</b><small>/{c.slug}</small></td><td>{c.category.replace('_',' ')}</td><td>{Number(c.raised_amount||0).toFixed(2)} / {c.goal_amount??'—'} USDC</td><td><span className={`pill ${c.status==='active'?'success':'neutral'}`}>{c.status}</span></td><td>{c.restricted_use?'Restricted':'General'}</td><td><select value={c.status} onChange={async e=>{try{await apiCall(`fundraising/campaigns/${c.id}`,{method:'PATCH',body:JSON.stringify({status:e.target.value})});await load();}catch(err){setNotice(err instanceof Error?err.message:'Update failed.');}}}>{['draft','active','paused','completed','archived'].map(s=><option key={s}>{s}</option>)}</select></td></tr>)}</tbody></table></div>}
    </section>
    <div className="fund-two-col">
      <section className="panel"><div className="panel-head"><div><h2>Treasury wallet</h2><p>RKWO Sepolia treasury wallet. Public address only.</p></div><button className="fund-primary" onClick={()=>setShowTreasury(v=>!v)}>+ Configure</button></div>
        {showTreasury&&<form className="fund-form" onSubmit={submitTreasury}><label>Treasury wallet address<input name="walletAddress" required pattern="0x[a-fA-F0-9]{40}" placeholder="0x…"/></label><label>Owner address (optional)<textarea name="owners" rows={2} placeholder="Leave blank to use the same wallet address"/></label><p className="fund-help">One wallet is enough. If owner is blank, the treasury wallet itself is used (1-of-1). Never enter private keys or seed phrases. Mainnet is blocked.</p><div className="fund-form-actions"><button type="button" className="view-all" onClick={()=>setShowTreasury(false)}>Cancel</button><button className="fund-primary">Save wallet</button></div></form>}
        {treasury.length===0?<div className="empty-state">No treasury address configured. Add the RKWO Sepolia wallet when ready.</div>:<div className="table-scroll"><table><thead><tr><th>NETWORK</th><th>WALLET ADDRESS</th><th>THRESHOLD</th><th>VERIFICATION</th></tr></thead><tbody>{treasury.map(t=><tr key={t.id}><td>{t.network}</td><td className="fund-address">{t.wallet_address}</td><td>{t.signature_threshold}-of-{(t.owner_addresses||[]).length||1}</td><td><span className={`pill ${t.verification_status==='verified'?'success':'neutral'}`}>{t.verification_status}</span>{t.verification_status!=='verified'&&<button className="view-all" onClick={()=>verifyTreasury(t.id)}>Verify</button>}</td></tr>)}</tbody></table></div>}
      </section>
      <section className="panel"><div className="panel-head"><div><h2>Fund utilization</h2><p>Expense requests require separate Super Admin and Finance Manager approvals.</p></div><button className="fund-primary" onClick={()=>setShowExpense(v=>!v)}>+ Record expense</button></div>
        {showExpense&&<form className="fund-form" onSubmit={submitExpense}><div className="fund-form-grid"><label>Campaign<select name="campaignId"><option value="">General / unrestricted</option>{campaigns.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label><label>Amount<input name="amount" required type="number" min="0.000001" step="0.000001"/></label><label>Currency<select name="currency"><option>USDC</option><option>PKR</option></select></label><label>Category<input name="category" required placeholder="Medical supplies"/></label><label>Payment method<select name="paymentMethod"><option value="bank_transfer">Bank transfer</option><option value="onchain_usdc">On-chain USDC (USDC currency only)</option><option value="cash">Cash</option><option value="other">Other</option></select></label></div><label>Purpose<textarea name="purpose" required minLength={3} maxLength={1000} rows={3}/></label><div className="fund-form-actions"><button type="button" className="view-all" onClick={()=>setShowExpense(false)}>Cancel</button><button className="fund-primary">Save pending expense</button></div></form>}
        {expenses.length===0?<div className="empty-state">No expense records yet.</div>:<div className="table-scroll"><table><thead><tr><th>EXPENSE / CAMPAIGN</th><th>AMOUNT</th><th>METHOD</th><th>STATUS</th><th>PAYMENT PROOF</th><th>APPROVAL ACTIONS</th></tr></thead><tbody>{expenses.map(x=><tr key={x.id}><td><b>{x.category}</b><small>{x.fundraising_campaigns?.title||'General fund'} · {x.purpose}</small></td><td>{x.amount} {x.currency}</td><td>{x.payment_method.replace('_',' ')}</td><td><span className={`pill ${x.status==='paid'?'success':x.status==='rejected'?'danger':x.status==='approved'?'success':'neutral'}`}>{x.status}</span></td><td>{x.payment_tx_hash?<a href={`https://sepolia.etherscan.io/tx/${x.payment_tx_hash}`} target="_blank" rel="noreferrer">View TX ↗</a>:x.payment_reference||'—'}</td><td>{x.status==='pending'&&(role==='SUPER_ADMIN'||role==='FINANCE_MANAGER')?<><button className="view-all" onClick={()=>decideExpense(x.id,'approved')}>Approve</button> <button className="view-all" onClick={()=>decideExpense(x.id,'rejected')}>Reject</button></>:x.status==='approved'&&(role==='SUPER_ADMIN'||role==='FINANCE_MANAGER')?<button className="view-all" onClick={()=>markExpensePaid(x.id,x.payment_method)}>Mark paid / reconcile</button>:'—'}</td></tr>)}</tbody></table></div>}
      </section>
    </div>
    <section className="panel"><div className="panel-head"><div><h2>Donor records</h2><p>Optional contact details; anonymous donors remain anonymous.</p></div></div>
      {fundDonors.length===0?<div className="empty-state">Donor records appear after a Sepolia donation has been verified.</div>:<div className="table-scroll"><table><thead><tr><th>DONOR</th><th>EMAIL</th><th>PRIVACY</th><th>CONTACT CONSENT</th></tr></thead><tbody>{fundDonors.map(d=><tr key={d.id}><td>{d.is_anonymous?'Anonymous':(d.display_name||'Name not provided')}</td><td>{d.email||'—'}</td><td>{d.is_anonymous?'Anonymous':'Identified'}</td><td>{d.consent_to_contact?'Yes':'No'}</td></tr>)}</tbody></table></div>}
    </section>
    <section className="panel"><div className="panel-head"><div><h2>Blockchain donation records</h2><p>Verified Sepolia USDC Transfer events, matched to the active RKWO Safe treasury.</p></div></div>
      {donations.length===0?<div className="empty-state">No verified donations yet. Publish an active campaign, activate a verified Safe, then test at /donate.</div>:<div className="table-scroll"><table><thead><tr><th>CAMPAIGN</th><th>AMOUNT</th><th>DONOR WALLET</th><th>TRANSACTION</th><th>NETWORK</th><th>STATUS</th></tr></thead><tbody>{donations.map(d=><tr key={d.id}><td>{d.fundraising_campaigns?.title||'Campaign'}</td><td>{d.amount} USDC</td><td className="fund-address">{d.donor_wallet_address}</td><td className="fund-address"><a href={`https://sepolia.etherscan.io/tx/${d.tx_hash}`} target="_blank" rel="noreferrer">View TX ↗</a></td><td>{d.network}</td><td>{d.status}</td></tr>)}</tbody></table></div>}
    </section>
    <section className="panel"><div className="panel-head"><div><h2>Fundraising audit history</h2><p>Recent administrative actions. Audit entries are append-only.</p></div></div>{auditRows.length===0?<div className="empty-state">No fundraising audit events yet.</div>:<div className="table-scroll"><table><thead><tr><th>TIME</th><th>ACTION</th><th>RECORD</th><th>DETAILS</th></tr></thead><tbody>{auditRows.map(a=><tr key={a.id}><td>{new Date(a.created_at).toLocaleString()}</td><td>{a.action}</td><td>{a.entity_type} · {a.entity_id||'—'}</td><td><code>{JSON.stringify(a.details)}</code></td></tr>)}</tbody></table></div>}</section>
    <div className="fund-privacy-note">Donor names and email addresses are optional. Anonymous giving is supported by the database design. Wallet addresses and transaction hashes are public blockchain data; private contact information stays in Supabase and is never written on-chain.</div>
  </div>;
}

function RequestTable({rows,onUpdate}:{rows:BloodRequest[];onUpdate:(id:string,status:string)=>void}) {
  if(!rows.length)return <div className="empty-state">No blood requests found yet.</div>;
  return <div className="table-scroll"><table><thead><tr><th>CONTACT / PATIENT</th><th>BLOOD</th><th>UNITS</th><th>LOCATION</th><th>URGENCY</th><th>STATUS</th><th>UPDATE</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td><b>{r.contact_name}</b><small>{r.phone}</small></td><td><span className="blood-tag">{r.blood_group}</span></td><td>{r.units}</td><td>{r.location}</td><td><span className={`pill ${r.urgency==='urgent'?'danger':'neutral'}`}>{r.urgency}</span></td><td><span className={`pill ${r.status==='fulfilled'?'success':'neutral'}`}>{r.status.replace('_',' ')}</span></td><td><select value={r.status} onChange={e=>onUpdate(r.id,e.target.value)} aria-label={`Update ${r.contact_name} request status`}>{['new','in_progress','fulfilled','closed'].map(s=><option key={s} value={s}>{s.replace('_',' ')}</option>)}</select></td></tr>)}</tbody></table></div>;
}
function DonorTable({rows,onUpdate}:{rows:Donor[];onUpdate:(id:string,body:object)=>void}) {
  if(!rows.length)return <div className="empty-state">No donor registrations found yet.</div>;
  return <div className="table-scroll"><table><thead><tr><th>DONOR</th><th>BLOOD</th><th>DISTRICT</th><th>AVAILABILITY</th><th>REVIEW</th><th>UPDATE REVIEW</th></tr></thead><tbody>{rows.map(d=><tr key={d.id}><td><b>{d.full_name}</b><small>{d.phone}</small></td><td><span className="blood-tag">{d.blood_group}</span></td><td>{d.district}</td><td><span className="pill neutral">{d.availability}</span></td><td><span className={`pill ${d.review_status==='verified'?'success':d.review_status==='declined'?'danger':'neutral'}`}>{d.review_status}</span></td><td><select value={d.review_status} onChange={e=>onUpdate(d.id,{reviewStatus:e.target.value})} aria-label={`Review ${d.full_name}`}>{['pending','verified','declined'].map(s=><option key={s}>{s}</option>)}</select><select value={d.availability} onChange={e=>onUpdate(d.id,{availability:e.target.value})} aria-label={`Availability ${d.full_name}`}>{['available','limited','unavailable'].map(s=><option key={s}>{s}</option>)}</select></td></tr>)}</tbody></table></div>;
}
