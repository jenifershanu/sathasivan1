'use client';
import {useEffect,useState} from 'react';
import {MODULES,ACCESS,money,same,COMPUTED} from '../lib/data';
import Portal from '../components/Portal';
import Module from '../components/Module';

const EXTRA={profile:['My Profile','🪪'],dashboard:['Dashboard','▦'],reports:['Reports & Analytics','📊'],notifications:['Notifications','🔔'],settings:['Settings','⚙️']};
const meta=k=>MODULES[k]?[MODULES[k].title,MODULES[k].icon]:EXTRA[k];
const sum=(list,key,val)=>list.reduce((a,r)=>({...a,[r[key]]:(a[r[key]]||0)+val(r)}),{});
const Chart=({title,data})=><div className="card"><h3>{title}</h3>{Object.entries(data).map(([k,v])=><div className="row" key={k}><span>{k}</span><i><b style={{width:v/Math.max(...Object.values(data),1)*100+'%'}}/></i><em>{v.toLocaleString('en-IN')}</em></div>)}</div>;

export default function App(){
const[db,setDb]=useState(null),[need,setNeed]=useState(false),[ready,setReady]=useState(false),[user,setUser]=useState(null),[page,setPage]=useState('dashboard'),[small,setSmall]=useState(false),[toast,setToast]=useState(''),[show,setShow]=useState(false),[now,setNow]=useState(new Date()),[search,setSearch]=useState('');
const notify=t=>{setToast(t);setTimeout(()=>setToast(''),3000)};
const api=async body=>{try{const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j=await r.json();
 if(j.error){notify(j.error);return false}setUser(j.user||null);setDb(j.db||null);setNeed(!!j.setup);setReady(true);return j}catch{notify('Cannot reach the server');return false}};
useEffect(()=>{api({action:'me'});const t=setInterval(()=>{setNow(new Date());api({action:'me'})},30000);return()=>clearInterval(t)},[]);
const send=async body=>{const ok=await api(body);if(ok)notify('Saved');return ok};
const save=p=>{const ops={};for(const[k,rows]of Object.entries(p))ops[k]={put:rows.filter(r=>JSON.stringify(db[k].find(x=>x.id===r.id))!==JSON.stringify(r)),del:db[k].filter(x=>!rows.some(r=>r.id===x.id)).map(x=>x.id)};api({action:'patch',ops})};
if(!ready)return <p className="note">Loading…</p>;
const form=e=>{e.preventDefault();return Object.fromEntries(new FormData(e.target))};
async function login(e){if(await api({action:'login',...form(e)}))setPage('dashboard')}
async function setup(e){const f=form(e);if(f.Password!==f.c)return notify('Passwords do not match');let data;try{data=JSON.parse(localStorage.sp)}catch{}
 if(await api({action:'setup',...f,data})){localStorage.removeItem('sp');setPage('dashboard')}}
const logout=()=>api({action:'logout'});
const msg=toast&&<div className="toast" role="status">{toast}</div>;
if(!user)return <main className="login"><form className="card" onSubmit={need?setup:login} key={need?'s':'l'}><img src="/logo.png" alt="Sathasivan Pillai" className="logo"/><h1>{need?'Create your admin account':'Welcome back'}</h1>
{need&&<label>Your name<input name="Name" required/></label>}<label>Username<input name="Username" required/></label><label>Password<input name="Password" type={show?'text':'password'} minLength={need?8:undefined} required/></label>
{need&&<label>Confirm password<input name="c" type={show?'text':'password'} required/></label>}<label className="check"><input type="checkbox" onChange={e=>setShow(e.target.checked)}/>Show password</label><button>{need?'Create account':'Log in'}</button>
{!need&&<button type="button" className="alt" onClick={()=>notify('Ask your administrator to reset your password')}>Forgot password</button>}</form>{msg}</main>;
const allowed=ACCESS[user.Role],self=user.Role==='Employee';
const today=now.toLocaleDateString('en-CA');
const att=db.attendance.filter(a=>a.Date===today);
const low=db.inventory.filter(p=>p.Quantity<10);
const alerts=self?db.leave.filter(l=>true).map(l=>`Your ${l.Type} leave from ${l.From}: ${l.Status}`).concat(db.payroll.map(p=>`Payslip for ${p.Month}: ${p.Status}`),db.shifts.map(x=>`${x.Shift} shift on ${x.Date}`),db.requests.map(r=>`${r.Type}: ${r.Status}`),db.attendance.slice(-3).map(a=>`Attendance ${a.Date}: ${a.Status}`))
 :[...db.leave.filter(l=>l.Status==='Pending').map(l=>`${l.Employee} requested ${l.Type} leave`),...(allowed.includes('inventory')?low.map(p=>`Low stock: ${p.Name} (${p.Quantity} left)`):[])];
const stats=[['Total employees',db.employees.length,'👥','On the staff register'],['Present today',att.filter(a=>['Present','Late','Half Day'].includes(a.Status)).length,'✅','Including late and half day'],['Absent today',att.filter(a=>a.Status==='Absent').length,'❌','Marked absent'],['On leave',att.filter(a=>a.Status==='On Leave').length,'🌴','Today'],['Departments',db.departments.length,'🏬','Across the shop'],['Monthly payroll',money(db.employees.filter(e=>e.Status==='Active').reduce((s,e)=>s+ +e['Basic salary']+ +e.Allowances,0)),'₹','Basic plus allowances'],['Products',db.inventory.length,'🧵','In catalogue'],['Low stock',low.length,'⚠️','Fewer than 10 units']];
const recent=(t,list,f)=><div className="card"><h3>{t}</h3>{list.slice(-4).reverse().map(r=><p key={r.id}>{f(r)}</p>)}</div>;

return <div className={'shell'+(small?' small':'')}>
<aside><img src="/logo.png" alt="Sathasivan Pillai" className="logo"/>
<button onClick={()=>setSmall(!small)} aria-label="Collapse menu">☰</button>
{allowed.map(k=><button key={k} title={meta(k)[0]} className={page===k?'on':''} onClick={()=>setPage(k)}><span>{meta(k)[1]}</span><em>{meta(k)[0]}</em></button>)}</aside>
<div className="content"><header>
<input placeholder="Find a module" list="mods" value={search} onChange={e=>{const v=e.target.value,k=allowed.find(k=>meta(k)[0]===v);if(k){setPage(k);setSearch('')}else setSearch(v)}}/>
<datalist id="mods">{allowed.map(k=><option key={k} value={meta(k)[0]}/>)}</datalist>
<span>{now.toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}</span>
<button className="alt" onClick={()=>setPage('notifications')}>🔔 {alerts.length}</button>
<details><summary><i className="avatar">{user.Name[0]}</i>{user.Name}<small>{user.Role}</small></summary>
<button className="alt" onClick={()=>setPage(self?'profile':'settings')}>Profile</button><button onClick={logout}>Log out</button></details></header>
<main>
{self&&page!=='settings'&&<Portal page={page} db={db} user={user} send={send} alerts={alerts}/>}
{!self&&MODULES[page]&&<Module key={page} k={page} db={db} save={save} user={user} notify={notify}/>}
{!self&&page==='dashboard'&&(['Admin','HR Manager'].includes(user.Role)?<>
<div className="stats">{stats.map(([t,v,i,d])=><div className="card stat" key={t}><span>{i}</span><div><p>{t}</p><strong>{v}</strong><small>{d}</small></div></div>)}</div>
<div className="two"><Chart title="Attendance by month (days present)" data={sum(db.attendance.filter(a=>['Present','Late'].includes(a.Status)).map(a=>({Month:a.Date.slice(0,7)})),'Month',()=>1)}/>
<Chart title="Employees by department" data={sum(db.employees,'Department',()=>1)}/>
<Chart title="Salary paid by month (basic)" data={sum(db.payroll,'Month',r=>+r.Basic)}/>
{user.Role==='Admin'&&<><Chart title="Sales by date (₹)" data={sum(db.sales,'Date',r=>r.Quantity*r['Unit price']-r.Discount)}/>
<Chart title="Stock by category" data={sum(db.inventory,'Category',r=>+r.Quantity)}/>
{recent('Recent sales',db.sales,r=>`${r.Product} × ${r.Quantity}`)}{recent('Stock updates',db.stock,r=>`${r.Product}: ${r.Type} ${r.Quantity}`)}</>}
{recent('New employees',db.employees,r=>`${r.Name}, ${r.Department}`)}{recent('Leave requests',db.leave,r=>`${r.Employee}: ${r.Status}`)}{recent('Attendance updates',db.attendance,r=>`${r.Employee}: ${r.Status}`)}</div></>
:<div className="card"><h2>Welcome, {user.Name}</h2><p>Use the menu to view your department’s records.</p></div>)}
{page==='reports'&&<div className="stats">{['employees','attendance','leave','payroll','departments','inventory','sales','suppliers'].filter(k=>allowed.includes(k)).map(k=><button className="card stat" key={k} onClick={()=>setPage(k)}><span>{meta(k)[1]}</span>{meta(k)[0]} report</button>)}<p className="note">Open a report, filter by date, then export to Excel or print to PDF.</p></div>}
{!self&&page==='notifications'&&<div className="card"><h2>Notifications</h2>{alerts.length?alerts.map((a,i)=><p className="note" key={i}>{a}</p>):<p>You’re all caught up.</p>}</div>}
{page==='settings'&&<form className="card grid" onSubmit={async e=>{const f=form(e),el=e.target;if(await send({action:'password',...f}))el.reset()}}><label>Current password<input type="password" name="current" required/></label><label>New password<input type="password" name="Password" minLength={8} required/></label><button>Change password</button></form>}
</main></div>{msg}</div>}
