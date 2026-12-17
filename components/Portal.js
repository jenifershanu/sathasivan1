'use client';
import {money,COMPUTED} from '../lib/data';
const SHIFT={Morning:'08:00 to 16:00',General:'09:30 to 18:30',Evening:'13:00 to 21:00'};

export default function Portal({page,db,user,send,alerts}){
const me=db.employees[0];
if(!me)return <div className="card">No employee record is linked to your account. Ask your administrator.</div>;
const today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}),month=today.slice(0,7);
const att=db.attendance.slice().sort((a,b)=>b.Date.localeCompare(a.Date)),now=att.find(a=>a.Date===today);
const slips=db.payroll.slice().sort((a,b)=>b.Month.localeCompare(a.Month));
const used=db.leave.filter(l=>l.Status==='Approved'&&l.Type!=='Unpaid').reduce((s,l)=>s+COMPUTED.leave.Days(l),0);
const worked=list=>list.filter(a=>['Present','Late','Half Day'].includes(a.Status));
const table=(cols,list)=>list.length?<div className="scroll"><table><thead><tr>{cols.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{list.map(r=><tr key={r.id}>{cols.map(c=><td key={c}>{r[c]}</td>)}</tr>)}</tbody></table></div>:<p className="note">No records yet.</p>;
const submit=action=>async e=>{e.preventDefault();const f=e.target;if(await send({action,...Object.fromEntries(new FormData(f))}))f.reset()};
const request=type=><form onSubmit={submit('request')} className="grid"><input type="hidden" name="Type" value={type}/><label>{type} request<input name="Details" required/></label><button>Send request</button></form>;
const mine=type=>table(['Details','Status'],db.requests.filter(r=>r.Type===type));
const card=(t,c)=><div className="card"><h2>{t}</h2>{c}</div>;

if(page==='dashboard')return <><h2>Welcome, {me.Name}!</h2><div className="stats">{[['Employee ID',me.id],['Department',me.Department],['Designation',me.Designation],['Today’s attendance',now?.Status||'Not checked in'],['Working days this month',worked(att.filter(a=>a.Date.startsWith(month))).length],['Leave balance',12-used+' days'],['Pending leave requests',db.leave.filter(l=>l.Status==='Pending').length],['Latest payslip',slips[0]?slips[0].Month+', '+COMPUTED.payroll['Net salary'](slips[0]):'None yet']].map(([t,v])=><div className="card stat" key={t}><div><p>{t}</p><strong>{v}</strong></div></div>)}</div></>;
if(page==='profile')return card('My profile',<><dl>{['id','Name','Date of birth','Gender','Mobile','Email','Address','Emergency contact','Department','Designation','Joining date','Employment type','Manager'].map(k=><div key={k}><dt>{k==='id'?'Employee ID':k}</dt><dd>{me[k]||'—'}</dd></div>)}</dl><h3>Update contact details</h3><form onSubmit={submit('contact')} className="grid">{['Mobile','Address','Emergency contact'].map(k=><label key={k}>{k}<input name={k} defaultValue={me[k]}/></label>)}<button>Save contact details</button></form>{request('Profile change')}{mine('Profile change')}</>);
if(page==='attendance'){const week=new Date(Date.now()-6*864e5).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}),w=worked(att.filter(a=>a.Date>=week));
 return card('My attendance',<><p>Today: {now?`${now.Status}, in ${now['Check in']||'—'}, out ${now['Check out']||'—'}`:'Not checked in'}</p><p><button disabled={!!now} onClick={()=>send({action:'checkin'})}>Check in</button> <button disabled={!now?.['Check in']||!!now['Check out']} onClick={()=>send({action:'checkout'})}>Check out</button></p>
 <p className="note">Last 7 days: {w.length} days worked, {w.reduce((s,a)=>s+ +COMPUTED.attendance.Hours(a),0).toFixed(1)} hours, {w.filter(a=>a.Status==='Late').length} late</p>{table(['Date','Status','Check in','Check out','Hours'],att.map(a=>({...a,Hours:COMPUTED.attendance.Hours(a)})))}</>)}
if(page==='leave')return card('My leave',<><p className="note">Balance: {12-used} of 12 days</p><form onSubmit={submit('leave')} className="grid"><label>Type<select name="Type">{['Casual','Sick','Annual','Emergency','Unpaid'].map(t=><option key={t}>{t}</option>)}</select></label><label>From<input type="date" name="From" required/></label><label>To<input type="date" name="To" required/></label><label>Reason<input name="Reason" required/></label><button>Apply for leave</button></form>{table(['From','To','Type','Reason','Status'],db.leave)}</>);
if(page==='payroll')return <>{!slips.length&&card('My salary','No payslips yet.')}{slips.map(s=><div className="card" key={s.id}><img src="/logo.png" alt="Sathasivan Pillai" className="logo"/><h3>Payslip {s.Month}, {me.Name} ({me.id})</h3><dl>{['Basic','HRA','Allowances','Overtime','Bonus','Deductions','Advance'].map(k=><div key={k}><dt>{k}</dt><dd>{money(s[k])}</dd></div>)}<div><dt>Net salary</dt><dd><b>{COMPUTED.payroll['Net salary'](s)}</b></dd></div><div><dt>Status</dt><dd>{s.Status}</dd></div></dl></div>)}{slips.length>0&&<button onClick={()=>print()}>Print / Save as PDF</button>}</>;
if(page==='shifts')return card('My schedule',<>{table(['Date','Shift','Timing'],db.shifts.slice().sort((a,b)=>a.Date.localeCompare(b.Date)).filter(s=>s.Date>=today).map(s=>({...s,Timing:SHIFT[s.Shift]||'Day off'})))}{request('Shift change')}{mine('Shift change')}</>);
return card('Notifications',alerts.length?alerts.map((a,i)=><p className="note" key={i}>{a}</p>):'You’re all caught up.');
}
