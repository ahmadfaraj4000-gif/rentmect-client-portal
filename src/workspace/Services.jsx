import React,{useState} from 'react'
import './services.css'

export async function result(request){
 const {data,error}=await request
 if(error)throw Error(error.message)
 return data
}
export async function upload(client,id,kind,file){
 if(!file||file.size>15*1024*1024||!file.size)throw Error('Choose a file up to 15 MB.')
 const user=(await result(client.auth.getUser())).user
 const path=[id,user.id,kind,crypto.randomUUID()+'.'+file.type.split('/')[1]].join('/')
 await result(client.storage.from('rental-services').upload(path,file))
 return path
}
const fields={name:'Full legal name',phone:'Phone',birth:'Date of birth',license:'License number',state:'Issuing state',expiry:'License expiration',policy:'Insurance policy number',licenseFile:'Driver license',insuranceFile:'Proof of insurance'}
const money=n=>'$'+Number(n).toFixed(2)
export default function Services({client,rental,admin=false,mode,onDrivers,count=0,pending=0}){
 const rid=rental.id, toll=mode==='tolls'
 const [rows,set]=useState(null),[busy,lock]=useState(false),[error,warn]=useState(''),[draft,edit]=useState({}),[plan,pick]=useState(''),[accepted,accept]=useState(false)
 const [expanded,expand]=useState(false)
 React.useEffect(()=>{
  if(toll||!expanded)return
  const refresh=e=>{if(e.detail===rid)run(load)}
  window.addEventListener('driver-review',refresh)
  return ()=>window.removeEventListener('driver-review',refresh)
 },[expanded,toll,admin,rid,busy])
 if(rental.merchant_id||['completed','cancelled'].includes(rental.status))return null
 async function run(fn){
  if(busy)return
  lock(true);warn('')
  try{await fn()}catch(e){warn(e.message||'Refresh and try again.')}finally{lock(false)}
 }
 const load=async()=>{const data=await result(toll?client.rpc('rental_toll_plan',{rid}):client.from('rental_services').select('*').eq('rental_id',rid).eq('kind','driver').order('created_at'))
  set(data)
  if(!toll)onDrivers?.(data.filter(d=>d.status!=='rejected').map(d=>({name:d.details.name,status:d.status})))
 }
 async function add(){
  if(Object.keys(fields).some(k=>!String(draft[k]||'').trim()))throw Error('Complete all fields and attach both documents.')
  const d={...draft}
  for(const k of ['licenseFile','insuranceFile'])d[k]=await upload(client,rid,'driver',draft[k])
  await result(client.rpc('save_rental_service',{rid,item:'driver',d}))
  edit({});await load()
 }
 async function buy(){
  set(await result(client.rpc('rental_toll_plan',{rid,choice:plan,expected:rows.prices[plan]})))
  window.dispatchEvent(new Event('rental-charge-added'))
 }
 return <details className="rental-service" onToggle={e=>{if(e.target===e.currentTarget){expand(e.currentTarget.open);if(e.currentTarget.open)run(load)}}}>
  <summary>{toll?'Toll packages':'Additional drivers'} · {toll&&rows?.name?rows.name:pending?pending+' pending review':count?count+' on file':'Optional'}</summary>
  {error&&<div role="alert">{error} <button type="button" onClick={()=>run(load)}>Refresh</button></div>}
  {busy&&<p role="status">Working…</p>}
  {rows&&(toll?rows.name?<p>{rows.name} · {money(rows.amount)} · {rows.status}. See rental charges for payment.</p>:!rows.eligible?<p>Packages are available before pickup and checkout.</p>:<>
   <p>Pay as you go by default. Each package gives you its price in prepaid toll credit once paid. Excess tolls incur one $9.99 administration fee per rental.</p>
   <label>Package for {rows.days} booked days<select value={plan} onChange={e=>{pick(e.target.value);accept(false)}}>
    <option value="">Pay as you go</option>{Object.entries(rows.prices).map(([k,v])=><option key={k} value={k}>{k} {k==='Daily'?'($9.99/day)':k==='Weekly'?'($24.99/started week)':''} · {money(v)}</option>)}
   </select></label>
   {plan&&<><label className="rs-consent"><input type="checkbox" checked={accepted} onChange={e=>accept(e.target.checked)}/>{admin?'Customer authorized':'I accept'} this charge and excess terms.</label>
   <button type="button" disabled={!accepted||busy} onClick={()=>run(buy)}>Add {money(rows.prices[plan])} to balance</button></>}
  </>:<>
   <p>{admin?'Review both documents and verify coverage before approving a driver. Approval applies to this rental only.':'Only approved drivers may drive. Upload a license and proof of coverage for each person.'}</p>
   {rows.map(({id,details:d,status})=><article key={id}><strong>{d.name} · {status}</strong>
    {admin&&<><p>{d.phone} · Born {d.birth}<br/>{d.state} {d.license} · Expires {d.expiry}<br/>Policy {d.policy}</p>
    {['licenseFile','insuranceFile'].map(k=><button type="button" key={k} className="secondary" onClick={()=>run(async()=>{
      const blob=await result(client.storage.from('rental-services').download(d[k]))
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=k+'.'+d[k].split('.').pop();a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
    })}>Download {fields[k].toLowerCase()}</button>)}
    <div className="rs-actions">{status==='pending'&&[true,false].map(approve=><button className={approve?'':'rs-reject'} type="button"  disabled={busy} key={String(approve)} onClick={()=>run(async()=>{
      if(!confirm(approve?'License, eligibility and coverage verified? Approve this driver?':'Reject this driver?'))return
      await result(client.rpc('review_rental_driver',{driver:id,approve}));await load()
    })}>{approve?'Approve driver':'Reject driver'}</button>)}</div></>}
   </article>)}
   {rows.filter(d=>d.status!=='rejected').length<2&&<details key={rows.length}><summary>Add a driver</summary>
    <div className="rs-grid">{Object.entries(fields).map(([k,label])=><label key={k}>{label}
     <input type={k.endsWith('File')?'file':['birth','expiry'].includes(k)?'date':k==='phone'?'tel':'text'} maxLength={120} accept="image/png,image/jpeg,image/webp,application/pdf" onChange={e=>edit({...draft,[k]:k.endsWith('File')?e.target.files[0]:e.target.value})}/>
    </label>)}</div><button disabled={busy} type="button" onClick={()=>run(add)}>Submit driver for review</button></details>}
  </>)}
 </details>
}
