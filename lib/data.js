const F=(s)=>s.split(';').map(x=>{const[,label,req,type,opts]=x.match(/^([^*:=]+)(\*?)(?::(\w+))?(?:=(.+))?$/);return{label,req:!!req,type:opts?'select':type||'text',opts:opts?.split('|')}});
const DEPTS='Sales|Billing|Inventory|Warehouse|Accounts|Customer Service|Administration|Security & Maintenance';
export const MODULES={
employees:{title:'Employees',icon:'👥',fields:F(`Name*;Photo URL;Gender=Female|Male|Other;Date of birth:date;Mobile*:tel;Email*:email;Address;Emergency contact:tel;Department*=${DEPTS};Designation*;Joining date*:date;Employment type=Full time|Part time|Contract;Status=Active|Inactive;Manager;Work location;Basic salary*:number;Allowances:number;Bank account;Payment method=Bank|Cash|UPI;Qualification;Experience;Skills;Documents`),cols:['Name','Department','Designation','Mobile','Status']},
attendance:{title:'Attendance',icon:'🕘',fields:F('Employee*:emp;Date*:date;Check in:time;Check out:time;Status=Present|Absent|Late|Half Day|On Leave|Holiday')},
leave:{title:'Leave',icon:'🌴',fields:F('Employee*:emp;Type=Casual|Sick|Annual|Emergency|Unpaid;From*:date;To*:date;Reason*;Document:file;Status=Pending|Approved|Rejected')},
payroll:{title:'Payroll',icon:'₹',fields:F('Employee*:emp;Month*:month;Basic*:number;HRA:number;Allowances:number;Overtime:number;Bonus:number;Deductions:number;Advance:number;Status=Unpaid|Paid')},
departments:{title:'Departments',icon:'🏬',fields:F('Name*;Head;Designations')},
shifts:{title:'Shifts & Schedule',icon:'📅',fields:F('Employee*:emp;Date*:date;Shift=Morning|General|Evening|Weekly Off|Holiday;Change request')},
inventory:{title:'Inventory',icon:'🧵',fields:F('Name*;Category=Sarees|Shirts|Trousers|Dress Materials|Chudithars|Fabrics|Kidswear|Men’s Wear|Women’s Wear|Accessories;Brand;Fabric;Colour;Size;Quantity*:number;Purchase price*:number;Selling price*:number;Supplier;Entry date:date')},
stock:{title:'Stock In/Out',icon:'📦',fields:F('Product*:prod;Type=In|Out;Quantity*:number;Date*:date')},
sales:{title:'Sales',icon:'🧾',fields:F('Date*:date;Product*:prod;Quantity*:number;Unit price*:number;Discount:number;Payment=Cash|Card|UPI;Salesperson*:emp;Customer;Customer mobile:tel')},
suppliers:{title:'Suppliers',icon:'🚚',fields:F('Name*;Company*;Contact*:tel;Email:email;Address;Supplied products;Purchase history;Outstanding:number')},
requests:{title:'Change requests',icon:'📝',fields:F('Employee*:emp;Type=Profile change|Shift change;Details;Status=Pending|Approved|Rejected')},
users:{title:'User accounts',icon:'🔑',fields:F('Username*;Name*;Password*:password;Role=Admin|HR Manager|Department Manager|Employee;Employee ID')},
};
export const ACCESS={Admin:['dashboard',...Object.keys(MODULES),'reports','notifications','settings'],'HR Manager':['dashboard','employees','attendance','leave','payroll','departments','shifts','requests','reports','notifications','settings'],'Department Manager':['dashboard','employees','attendance','leave','shifts','requests','notifications','settings'],Employee:['dashboard','profile','attendance','leave','payroll','shifts','notifications','settings']};
export const money=n=>'₹'+Number(n||0).toLocaleString('en-IN');
const n=v=>Number(v||0);
const hours=r=>r['Check in']&&r['Check out']?(new Date('2000-01-01T'+r['Check out'])-new Date('2000-01-01T'+r['Check in']))/36e5:0;
export const COMPUTED={
attendance:{Hours:r=>hours(r).toFixed(1),Overtime:r=>Math.max(0,hours(r)-9).toFixed(1),'Early exit':r=>r['Check out']&&r['Check out']<'18:30'?'Yes':'No'},
leave:{Days:r=>(new Date(r.To)-new Date(r.From))/864e5+1},
payroll:{'Net salary':r=>money(n(r.Basic)+n(r.HRA)+n(r.Allowances)+n(r.Overtime)+n(r.Bonus)-n(r.Deductions)-n(r.Advance))},
sales:{Total:r=>money(n(r.Quantity)*n(r['Unit price'])-n(r.Discount))},
};
export const same=(a,b)=>String(a||'').trim().toLowerCase()===String(b||'').trim().toLowerCase();
