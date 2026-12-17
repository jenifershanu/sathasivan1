import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createHash} from 'node:crypto';
import bcrypt from 'bcryptjs';
import {cookies} from 'next/headers';
export const dynamic='force-dynamic';

let sql;
function store(){if(!sql){sql=new DatabaseSync('hrms.db');sql.exec('CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT);CREATE TABLE IF NOT EXISTS sessions(t TEXT PRIMARY KEY,uid TEXT,exp INTEGER)')}return sql}
const KEYS=['employees','attendance','leave','payroll','departments','shifts','inventory','stock','sales','suppliers','users','requests'];
const read=()=>{const r=store().prepare("SELECT v FROM kv WHERE k='db'").get();return {...Object.fromEntries(KEYS.map(k=>[k,[]])),...(r?JSON.parse(r.v):{})}};
const write=d=>store().prepare("INSERT OR REPLACE INTO kv VALUES('db',?)").run(JSON.stringify(d));
const hash=t=>createHash('sha256').update(t).digest('hex');
const fail=(m,s=400)=>{throw Object.assign(new Error(m),{status:s})};
const fails={};
const strip=({Password,...u})=>u;
const newId=p=>p+Date.now().toString(36)+randomBytes(2).toString('hex');
const strong=p=>(typeof p==='string'&&p.length>=8)||fail('Password needs at least 8 characters');

async function start(uid){const t=randomBytes(32).toString('hex');store().prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(t),uid,Date.now()+8*36e5);
 (await cookies()).set('sid',t,{httpOnly:true,sameSite:'strict',secure:process.env.COOKIE_SECURE==='true',path:'/'})}
const profile=(d,u)=>{const e=d.employees.find(e=>e.id===u['Employee ID']);return {...strip(u),Name:e?.Name||u.Name}};
function view(d,u){const me=d.employees.find(e=>e.id===u['Employee ID']);
 if(u.Role==='Admin')return {...d,users:d.users.map(strip)};
 const out=Object.fromEntries(KEYS.map(k=>[k,[]]));
 if(u.Role==='HR Manager'){for(const k of ['employees','attendance','leave','payroll','departments','shifts','requests'])out[k]=d[k];return out}
 if(!me)return out;
 const team=u.Role==='Department Manager'?d.employees.filter(e=>e.Department===me.Department):[me];
 const names=team.map(e=>e.Name);
 out.employees=u.Role==='Employee'?team:team.map(e=>({id:e.id,Name:e.Name,Department:e.Department,Designation:e.Designation,Mobile:e.Mobile,Status:e.Status}));
 for(const k of ['attendance','leave','shifts','requests',...(u.Role==='Employee'?['payroll']:[])])out[k]=d[k].filter(r=>names.includes(r.Employee));
 return out}

// Staff edits: only changed rows are sent, and each is checked against the role
function patch(d,u,ops){const me=d.employees.find(e=>e.id===u['Employee ID']),seen=view(d,u);
 for(const [k,{put=[],del=[]}] of Object.entries(ops)){
  if(!KEYS.includes(k))fail('Unknown data');
  const hr=u.Role==='HR Manager'&&['employees','attendance','leave','payroll','departments','shifts','requests'].includes(k);
  const mgr=u.Role==='Department Manager'&&['leave','requests'].includes(k);
  if(u.Role!=='Admin'&&!hr&&!mgr)fail('Not allowed',403);
  for(const row of put){const old=d[k].find(x=>x.id===row.id);let r=row;
   if(me&&['leave','requests'].includes(k)&&old?.Employee===me.Name&&r.Status!==old.Status)fail('You cannot approve your own request',403);
   if(mgr){if(!seen[k].some(x=>x.id===r.id)||!['Approved','Rejected'].includes(r.Status))fail('Not allowed',403);r={...old,Status:r.Status}}
   if(k==='employees'){if(d.employees.some(e=>e.id!==r.id&&e.Name.toLowerCase()===r.Name.trim().toLowerCase()))fail('Employee names must be unique');
    if(old&&old.Name!==r.Name)for(const t of ['attendance','leave','payroll','shifts','requests'])d[t]=d[t].map(x=>x.Employee===old.Name?{...x,Employee:r.Name}:x)}
   if(k==='users'){if(d.users.some(x=>x.id!==r.id&&x.Username.toLowerCase()===r.Username.toLowerCase()))fail('Username is taken');
    if(['Employee','Department Manager'].includes(r.Role)&&!d.employees.some(e=>e.id===r['Employee ID']))fail('Choose a valid Employee ID');
    if(r['Employee ID']&&d.users.some(x=>x.id!==r.id&&x['Employee ID']===r['Employee ID']))fail('That employee already has an account');
    if(r.Password){strong(r.Password);r={...r,Password:bcrypt.hashSync(r.Password,12)};store().prepare('DELETE FROM sessions WHERE uid=?').run(r.id)}else r={...r,Password:old?.Password||fail('Password required')}}
   d[k]=old?d[k].map(x=>x.id===r.id?r:x):[...d[k],r]}
  d[k]=d[k].filter(x=>!del.includes(x.id))}
 if(!d.users.some(x=>x.Role==='Admin'))fail('Keep at least one Admin account')}

// Self-service: the employee name always comes from the session, never the request
function act(d,u,b){const me=d.employees.find(e=>e.id===u['Employee ID'])||fail('No employee record is linked to this account',403);
 const tz={timeZone:'Asia/Kolkata'},now=new Date(),date=now.toLocaleDateString('en-CA',tz),time=now.toLocaleTimeString('en-GB',tz).slice(0,5);
 const row=d.attendance.find(a=>a.Employee===me.Name&&a.Date===date);
 if(b.action==='checkin'){if(row)fail('Attendance is already recorded for today');d.attendance.push({id:newId('ATT'),Employee:me.Name,Date:date,'Check in':time,'Check out':'',Status:time>'09:30'?'Late':'Present'})}
 else if(b.action==='checkout'){if(!row?.['Check in']||row['Check out'])fail('Check in first; you can check out once');row['Check out']=time}
 else if(b.action==='leave'){const {Type,From,To,Reason}=b;
  if(!['Casual','Sick','Annual','Emergency','Unpaid'].includes(Type)||!/^\d{4}-\d\d-\d\d$/.test(From)||!/^\d{4}-\d\d-\d\d$/.test(To)||To<From||!String(Reason||'').trim())fail('Check the leave type, dates and reason');
  const mine=d.leave.filter(l=>l.Employee===me.Name&&l.Status!=='Rejected'),days=l=>(new Date(l.To)-new Date(l.From))/864e5+1;
  if(mine.some(l=>From<=l.To&&To>=l.From))fail('These dates overlap another request');
  if(Type!=='Unpaid'&&mine.filter(l=>l.Type!=='Unpaid').reduce((s,l)=>s+days(l),0)+days({From,To})>12)fail('Not enough leave balance');
  d.leave.push({id:newId('LEA'),Employee:me.Name,Type,From,To,Reason:String(Reason).slice(0,300),Status:'Pending'})}
 else if(b.action==='contact'){if(!/^\d{10}$/.test(b.Mobile))fail('Enter a 10-digit mobile number');for(const f of ['Mobile','Address','Emergency contact'])me[f]=String(b[f]||'').slice(0,200)}
 else if(b.action==='request'){if(!['Profile change','Shift change'].includes(b.Type)||!b.Details?.trim())fail('Describe the change you need');d.requests.push({id:newId('REQ'),Employee:me.Name,Type:b.Type,Details:b.Details.slice(0,300),Status:'Pending'})}
 else fail('Unknown action')}

export async function POST(req){try{
 const b=await req.json(),d=read(),jar=await cookies(),token=jar.get('sid')?.value;
 if(b.action==='setup'){if(d.users.length)fail('Setup is already done',403);strong(b.Password);if(!b.Username?.trim()||!b.Name?.trim())fail('Enter a name and username');
  for(const k of KEYS)if(k!=='users'&&Array.isArray(b.data?.[k]))d[k]=b.data[k];
  const u={id:newId('USE'),Username:b.Username.trim(),Name:b.Name.trim(),Password:bcrypt.hashSync(b.Password,12),Role:'Admin'};d.users=[u];write(d);await start(u.id);return Response.json({user:strip(u),db:view(d,u)})}
 if(b.action==='login'){const name=String(b.Username||'').trim().toLowerCase(),f=fails[name]||{n:0,t:0};
  if(f.n>=5&&Date.now()-f.t<9e5)fail('Too many attempts. Try again in 15 minutes',429);
  const u=d.users.find(u=>u.Username.toLowerCase()===name);
  if(!u||!bcrypt.compareSync(String(b.Password||''),u.Password)){fails[name]={n:f.n+1,t:Date.now()};fail('Wrong username or password',401)}
  delete fails[name];await start(u.id);return Response.json({user:profile(d,u),db:view(d,u)})}
 const s=token&&store().prepare('SELECT uid FROM sessions WHERE t=? AND exp>?').get(hash(token),Date.now());
 const u=s&&d.users.find(u=>u.id===s.uid);
 if(!u)return Response.json({setup:!d.users.length});
 if(b.action==='logout'){store().prepare('DELETE FROM sessions WHERE t=?').run(hash(token));jar.delete('sid');return Response.json({})}
 if(b.action==='password'){if(!bcrypt.compareSync(String(b.current||''),u.Password))fail('Current password is wrong');strong(b.Password);u.Password=bcrypt.hashSync(b.Password,12);
  store().prepare('DELETE FROM sessions WHERE uid=?').run(u.id);await start(u.id)}
 else if(b.action==='patch'){if(u.Role==='Employee')fail('Not allowed',403);patch(d,u,b.ops)}
 else if(b.action!=='me')act(d,u,b);
 if(b.action!=='me')write(d);
 return Response.json({user:profile(d,u),db:view(d,u)})
}catch(e){return Response.json({error:e.status||e.message?e.message:'Request failed'},{status:e.status||400})}}
