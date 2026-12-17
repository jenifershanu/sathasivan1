'use client';
import {useState} from 'react';
import {MODULES,COMPUTED,same} from '../lib/data';

export function exportCSV(name,rows){if(!rows.length)return;const k=Object.keys(rows[0]).filter(x=>x!=='Password');
const csv=[k,...rows.map(r=>k.map(x=>r[x]))].map(l=>l.map(v=>`"${String(v??'').replace(/^[=+\-@]/,"'$&").replaceAll('"','""')}"`).join(',')).join('\n');
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv]));a.download=name+'.csv';a.click()}

export default function Module({k,db,save,user,notify}){
const m=MODULES[k],comp=COMPUTED[k]||{};
const[q,setQ]=useState(''),[status,setStatus]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[form,setForm]=useState(null),[view,setView]=useState(null),[tab,setTab]=useState('Details');
const role=user.Role,self=role==='Employee',mgr=role==='Department Manager';
const full=role==='Admin'||role==='HR Manager';
const dept=db.employees.find(e=>same(e.Name,user.Name))?.Department;
let rows=db[k];
if(self)rows=rows.filter(r=>same(r.Employee||r.Name,user.Name));
if(mgr)rows=rows.filter(r=>db.employees.find(e=>e.Name===(r.Employee||r.Name))?.Department===dept);
const statusF=m.fields.find(f=>['Status','Category'].includes(f.label));
rows=rows.filter(r=>{const d=r.Date||r.From||r['Entry date']||'';return JSON.stringify(r).toLowerCase().includes(q.toLowerCase())&&(!status||r[statusF.label]===status)&&(!from||d>=from)&&(!to||d<=to)});
const cols=m.cols||[...m.fields.map(f=>f.label).filter(l=>!['Password','Document'].includes(l)).slice(0,10)];
const canAdd=full||(self&&k==='leave');

// Sales and stock movements adjust product quantity
const effect=r=>!r?0:k==='sales'?-r.Quantity:k==='stock'?(r.Type==='In'?1:-1)*r.Quantity:0;
function commit(next,old,row){
 if(k==='users'&&!next.some(u=>u.Role==='Admin'))return notify('Keep at least one Admin account'),false;
 const patch={[k]:next};
 if(k==='sales'||k==='stock'){
  const inv=db.inventory.map(p=>({...p,Quantity:Number(p.Quantity)-(old?.Product===p.Name?effect(old):0)+(row?.Product===p.Name?effect(row):0)}));
  if(inv.some(p=>p.Quantity<0))return notify('Not enough stock for this change'),false;
  patch.inventory=inv}
 save(patch);return true}
function submit(e){e.preventDefault();
 const r={...form};
 if(r.To&&r.To<r.From)return notify('“To” date must be on or after “From”');
 if(m.fields.some(f=>f.type==='number'&&Number(r[f.label])<0))return notify('Numbers cannot be negative');
 if(k==='users'&&db.users.some(u=>u.id!==r.id&&u.Username===r.Username))return notify('That username is taken');
 const old=db[k].find(x=>x.id===r.id);
 if(!r.id)r.id=k.slice(0,3).toUpperCase()+Date.now().toString().slice(-6);
 if(commit(old?db[k].map(x=>x.id===r.id?r:x):[...db[k],r],old,r)){setForm(null);notify('Saved')}}
function remove(r){if(confirm(`Delete ${r.Name||r.id}?`)&&commit(db[k].filter(x=>x.id!==r.id),r))notify('Deleted')}
function blank(){const o={};m.fields.forEach(f=>o[f.label]=f.opts?f.opts[0]:'');if(self){o.Employee=db.employees.find(e=>same(e.Name,user.Name))?.Name||'';o.Status='Pending'}setForm(o)}
const decide=(r,s)=>{save({[k]:db[k].map(x=>x.id===r.id?{...x,Status:s}:x)});notify('Request '+s.toLowerCase())};
const tabs={Details:null,Attendance:'attendance',Salary:'payroll',Leave:'leave'};
const balance=12-db.leave.filter(l=>same(l.Employee,user.Name)&&l.Status==='Approved').reduce((s,l)=>s+COMPUTED.leave.Days(l),0);

return <section className="card">
<div className="bar"><h2>{m.title}</h2>
<input placeholder="Search" value={q} onChange={e=>setQ(e.target.value)}/>
{statusF&&<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All</option>{statusF.opts.map(o=><option key={o}>{o}</option>)}</select>}
<input type="date" aria-label="From date" value={from} onChange={e=>setFrom(e.target.value)}/><input type="date" aria-label="To date" value={to} onChange={e=>setTo(e.target.value)}/>
<button className="alt" onClick={()=>exportCSV(k,rows.map(r=>({...r,...Object.fromEntries(Object.entries(comp).map(([c,f])=>[c,f(r)]))})))}>Excel (CSV)</button>
<button className="alt" onClick={()=>print()}>Print / PDF</button>
{canAdd&&<button onClick={blank}>Add</button>}</div>
{self&&k==='leave'&&<p className="note">Leave balance: {balance} days of 12</p>}
<div className="scroll"><table><thead><tr><th>ID</th>{[...cols,...Object.keys(comp)].map(c=><th key={c}>{c}</th>)}<th className="act">Actions</th></tr></thead>
<tbody>{rows.map(r=><tr key={r.id} className={k==='inventory'&&r.Quantity<10?'low':''}><td>{r.id}</td>
{cols.map(c=><td key={c}>{r[c]}</td>)}{Object.entries(comp).map(([c,f])=><td key={c}>{f(r)}</td>)}
<td className="act"><button className="alt" onClick={()=>{setView(r);setTab('Details')}}>{k==='payroll'?'Payslip':'View'}</button>
{['leave','requests'].includes(k)&&r.Status==='Pending'&&(full||mgr)&&<><button onClick={()=>decide(r,'Approved')}>Approve</button><button className="alt" onClick={()=>decide(r,'Rejected')}>Reject</button></>}
{full&&<><button className="alt" onClick={()=>setForm(r)}>Edit</button><button className="alt" onClick={()=>remove(r)}>Delete</button></>}</td></tr>)}</tbody></table>
{!rows.length&&<p className="note">No records match. Clear the filters or add one.</p>}</div>

{form&&<div className="modal"><form className="card" onSubmit={submit}><h2>{form.id?'Edit':'Add'} {m.title}</h2><div className="grid">
{m.fields.map(f=>{const list=f.type==='emp'?db.employees.map(e=>e.Name):f.type==='prod'?db.inventory.map(p=>p.Name):f.opts;
const p={required:f.req&&!(f.label==='Password'&&form.id),disabled:self&&['Employee','Status'].includes(f.label),value:form[f.label]||'',onChange:e=>setForm({...form,[f.label]:e.target.value})};
return <label key={f.label}>{f.label}{f.req&&' *'}{list?<select {...p}><option value="">Select</option>{list.map(o=><option key={o}>{o}</option>)}</select>
:f.type==='file'?<input type="file" onChange={e=>setForm({...form,[f.label]:e.target.files[0]?.name||''})}/>
:<input {...p} type={f.type} min={f.type==='number'?0:undefined} pattern={f.type==='tel'?'[0-9]{10}':undefined}/>}</label>})}</div>
<button>Save</button> <button type="button" className="alt" onClick={()=>setForm(null)}>Cancel</button></form></div>}

{view&&<div className="modal print"><div className="card"><img src="/logo.png" alt="Sathasivan Pillai" className="logo"/><h2>{k==='payroll'?'Payslip':view.Name||view.id}</h2>
{k==='employees'&&<div className="bar">{Object.keys(tabs).map(t=><button key={t} className={tab===t?'':'alt'} onClick={()=>setTab(t)}>{t}</button>)}</div>}
{tab==='Details'?<dl>{Object.entries({...view,...Object.fromEntries(Object.entries(comp).map(([c,f])=>[c,f(view)]))}).filter(([c])=>c!=='Password').map(([c,v])=><div key={c}><dt>{c}</dt><dd>{v||'—'}</dd></div>)}</dl>
:db[tabs[tab]].filter(x=>x.Employee===view.Name).map(x=><p key={x.id}>{Object.values(x).filter(Boolean).join(' | ')}</p>)}
<button onClick={()=>print()}>Print / PDF</button> <button className="alt" onClick={()=>setView(null)}>Close</button></div></div>}
</section>}
