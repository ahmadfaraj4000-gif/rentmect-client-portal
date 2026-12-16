import React,{useState,useEffect} from 'react'
import { Camera, Check, RotateCcw, Plus, ChevronDown } from 'lucide-react'
import {views,complete,reportDefault,reportKey} from './rental.js'
const parts={Exterior:['Front bumper','Hood','Windshield','Roof','Rear glass','Trunk','Rear bumper','Left front door','Left rear door','Right front door','Right rear door','Wheel','Mirror'],Interior:['Dashboard','Steering wheel','Driver seat','Passenger seat','Console','Rear bench','Floor','Headliner','Door panel']}
export function Diagram({side,marks,place}){
 const outside=side==='Exterior'
 return <svg className="diagram" viewBox="0 0 640 308" role="img" aria-label={side+' condition diagram. Front on left.'} onClick={e=>{
 if(!place)return
 const el=e.currentTarget,p=new DOMPoint(e.clientX,e.clientY).matrixTransform(el.getScreenCTM().inverse())
 const x=Math.max(0,Math.min(100,p.x/6.4)),y=Math.max(0,Math.min(100,p.y/3.08))
 const wheel=(x>=17&&x<=30||x>=71&&x<=83)&&(y<=20||y>=79)
 const area=outside?(wheel?11:x>=29&&x<=34&&(y<23||y>77)?12:(x<15?0:x<30?1:x>85?6:x>73?5:y<29?(x<50?9:10):y>71?(x<50?7:8):x<41?2:x<62?3:4)):(Math.hypot(p.x-169,p.y-205)<=31?1:
   (y<20.5||y>79.5)?(x>=24&&x<=80?8:7):
   x<28?0:x<=52.5&&y>=45&&y<=55?4:x<32?6:x<52.5?(y<50?3:2):x<60.4?6:x<83?5:7)
 place({side,x,y,area:parts[side][area]})}}>
 <g fill="#ffffff" stroke="#256046" strokeWidth="2.5" strokeLinejoin="round">
 <path d="M58 81Q71 52 137 51L467 48Q544 48 578 79Q602 106 597 184Q593 249 528 252L122 254Q61 253 50 208Q37 140 58 81Z"/>
 {outside?<><g fill="#123f2f">{[113,455].flatMap(x=>[37,244].map(y=><rect key={x+y} x={x} y={y} width="76" height="22" rx="8"/>))}</g>
 <path d="M75 97Q86 74 178 81L213 94L213 213L168 222Q100 226 75 207Z"/>
 <path fill="#b4dfc8" d="M185 79L269 92Q249 151 269 214L185 227Q152 151 185 79Z M414 89L483 80Q512 151 483 226L414 214Q434 150 414 89Z"/>
 <path d="M270 94H411Q428 154 411 211H270Q253 155 270 94Z M489 80L548 90L559 202L489 226"/>
 <path fill="#b4dfc8" d="M202 69L448 64L409 83L268 84Z M203 236L449 238L410 221L264 221Z"/>
 <path d="M326 51V84M326 221V253M210 68L205 28Q183 23 192 59Z M210 237L205 277Q183 282 192 245Z"/>
 <path fill="#fff" d="M55 99Q65 68 107 65L85 91Z M56 204L85 213L107 240Q66 234 56 204Z"/>
 <path fill="#238257" d="M563 76Q591 88 587 122L567 110Z M565 231Q591 214 587 184L567 195Z"/></>:<>
 <g strokeLinejoin="round" strokeLinecap="round">
  <path fill="#edf7f0" d="M114 62H498Q551 62 560 100V207Q552 244 498 244H114Z"/>
  <g fill="#a8d8be">{[45,246].map(y=><g key={y} transform={'translate(0 '+y+')'}>
    {[161,338].map(x=><g key={x}><rect x={x} y="0" width="169" height="16" rx="8"/><rect x={x+50} y="5" width="51" height="6" rx="3" fill="white"/></g>)}
  </g>)}</g>
  <path fill="#70b990" d="M113 63Q81 153 113 243L149 240Q161 202 146 177L178 165V139L146 127Q159 95 146 66Z"/>
  <g fill="#174e37">
   {[87,94,101,188,195,202].map(y=><rect key={y} x="119" y={y} width="18" height="2" rx="1"/>)}
   <rect x="125" y="133" width="42" height="37" rx="5" fill="#194936"/>
   <rect x="132" y="139" width="29" height="24" rx="3" fill="#def5e6"/>
  </g>
  <g stroke="#123d2e"><circle cx="169" cy="205" r="27" strokeWidth="7" fill="#f1fcf6"/><path d="M143 197L169 205L195 197M169 205V231" strokeWidth="6"/><circle cx="169" cy="205" r="10" fill="#498c69"/></g>
  <rect x="183" y="139" width="151" height="30" rx="10" fill="#aad6bb"/>
  <rect x="190" y="144" width="32" height="20" rx="5" fill="#18513a"/>
  <circle cx="235" cy="154" r="8"/><circle cx="255" cy="154" r="8"/>
  <rect x="271" y="143" width="56" height="21" rx="6" fill="#fcfffd"/>
  {[65,172].map(y=><g key={y} transform={'translate(206 '+y+')'}>
   <path fill="#91ceaa" d="M20 0H96Q116 0 116 20V51Q116 71 96 71H20Q0 70 0 52V19Q0 0 20 0Z"/>
   <rect x="5" y="11" width="84" height="49" rx="13" fill="white" stroke="#539673"/>
   <path fill="#459268" d="M83 8Q116 -5 116 15V56Q116 76 83 63Q94 35 83 8Z"/>
   <rect x="98" y="15" width="24" height="41" rx="9" fill="#154f38"/>
  </g>)}
  <rect x="387" y="63" width="140" height="182" rx="19" fill="#73b991" strokeWidth="3"/>
  {[66,125,184].map(y=><g key={y} transform={'translate(391 '+y+')'}>
   <rect width="118" height="58" rx="11" fill="#d7f1e0"/>
   <rect x="7" y="8" width="81" height="42" rx="9" fill="#fff" stroke="#5b9a77"/>
   <path d="M95 2V56" strokeWidth="4"/>
   <rect x="107" y="9" width="24" height="39" rx="8" fill="#16563c"/>
  </g>)}
  <g stroke="none" fill="#113f2b" textAnchor="middle" fontSize="17" fontWeight="700">
   <text x="253" y="107" fontSize="15">Passenger</text><text x="253" y="214">Driver</text>
   <text x="438" y="160" fontSize="16">Rear seat</text>
   <text transform="translate(86 153) rotate(-90)">Dash</text>
   <text transform="translate(365 153) rotate(-90)">Floor</text>
  </g>
 </g>
 </>}
 </g><g fontSize="19" fontWeight="600" textAnchor="middle" fill="#164632"><text x="320" y="30">{outside?'Passenger side':'Passenger side doors'}</text><text x="320" y="291">{outside?'Driver side':'Driver side doors'}</text><text transform="translate(30,154) rotate(-90)">Front</text></g>
 {marks.map((m,i)=>m.side===side&&<g key={m.id||'draft'} transform={'translate('+m.x*6.4+' '+m.y*3.08+')'}><circle r="15" fill={m.id?'#073e27':'#087544'} stroke="white" strokeWidth="3"/><text textAnchor="middle" fontSize="15" y="5" fill="white">{m.id?i+1:'+'}</text></g>)}</svg>
}
export function Report({report,admin,urls}){
 return <><div className="photos">{views.map(v=>report.photos[v]&&<figure key={v}><img src={urls?urls[report.photos[v]]:report.photos[v]==='sample'?'/car.webp':'/file?role='+(admin?'admin':'customer')+'&id='+report.photos[v]}/><figcaption>{v}{report.photos[v]==='sample'?' · sample':''}</figcaption></figure>)}</div>
 {['Exterior','Interior'].map(side=><div className="printBlock" key={side}><h3>{side}</h3><Diagram side={side} marks={report.marks}/></div>)}
 {report.marks.map((m,i)=><p key={m.id}>{i+1}. {m.area} · {m.severity} · {m.note}</p>)}{report.clear&&<p>No visible damage reported</p>}
 <p>{report.mileage} miles · {report.fuel} fuel · {report.signature?.name}</p></>
}
export default function Inspection({s,admin,run,FileInput,fields,live=false,urls}){
 const [side,flip]=useState(!admin&&location.hash==='#interior'?'Interior':'Exterior'),[point,place]=useState(null)
 const phase=s.stage==='On rent'||s.stage==='Returned'?'Return':'Pickup',role=admin?'admin':'customer'
 const report=s.reports[reportKey(phase,role)]||reportDefault()
 const customer=s.reports[reportKey(phase,'customer')]
 useEffect(()=>{
  if(admin||!['#pickup','#damage','#interior','#sign'].includes(location.hash))return
  const target=document.getElementById(location.hash.slice(1)==='interior'?'damage':location.hash.slice(1))
  if(target){const frame=requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));return()=>cancelAnimationFrame(frame)}
 },[admin,s.stage])
 useEffect(()=>{
  if(!admin && report.signature)document.getElementById('pickup')?.scrollIntoView({block:'start'})
 },[admin,report.signature?.at])
 const count=views.filter(v=>report.photos[v]).length
 if(!s.paid)return <section className="box"><h2>Before pickup</h2><p>Complete the agreement and payment before staff starts your inspection.</p></section>
 if(s.stage==='Paid')return <section className="box"><h2>Vehicle ready for inspection</h2><p>Take eight photos while parked. Mark damage and sign the condition report before leaving.</p>{admin?<button className="primary" onClick={()=>run('Pickup opened')}>Start pickup inspection</button>:<p>Ask staff to open your inspection.</p>}</section>
 return <>
 {phase==='Return'&&<section className="box"><h2>Pickup evidence</h2>{Object.entries(s.reports).filter(([k])=>k.startsWith('Pickup')).map(([k,r])=><details key={k}><summary>{k}</summary><Report report={r} admin={admin}/></details>)}</section>}
 {admin&&<section className="box"><h2>Customer {phase.toLowerCase()} report</h2>
 {customer?.signature?<Report report={customer} admin/>:<p>Waiting for customer submission.</p>}
 {s.dropoff&&<p>Physical drop-off reported · {s.dropoff.note}</p>}
 {phase==='Pickup'&&customer?.signature&&<form onSubmit={e=>{e.preventDefault();run('Vehicle released',{...fields(e),accepted:true})}}><label>Company representative<input required name="signature" placeholder="Full name"/></label><button className="primary">Countersign report & release vehicle</button></form>}
 {phase==='Return'&&report.signature&&s.stage!=='Returned'&&<button onClick={()=>run('Return completed')}>Complete simulated return</button>}</section>}
 <section className="box inspection-report" id="pickup"><div className="inspection-heading">
 <h2>{phase} inspection</h2><span role="status">{count}/8 photos</span></div>
 <div className="shot-progress" aria-hidden="true">{views.map(view=><i key={view} className={report.photos[view]?'done':''}/>)}</div>
 {report.signature?<><p role="status">Signed by {report.signature.name} · {new Date(report.signature.at).toLocaleString()}. {phase==='Pickup'&&!admin&&!s.released?'Wait for staff to release the vehicle before leaving.':''}</p><Report report={report} admin={admin} urls={urls}/></>:s.stage==='Returned'?<p>Return closed.</p>:<>
 <p>Park safely. Tap each view to take or upload a photo.</p>
 <div className="photos shot-list">{views.map(v=>{
  const photo=report.photos[v]
  
  return <figure key={v}>
    <FileInput photo label={<>
      {photo?<img alt="" src={urls?urls[photo]:photo==='sample'?'/car.webp':'/file?role='+role+'&id='+photo}/>:<Camera size={23} strokeWidth={1.8}/>}
      <strong>{v}</strong>
      <span>{photo&&<RotateCcw size={13}/>}{photo?'Retake':'Add photo'}</span>
      {photo&&<b><Check size={13}/></b>}
    </>} onFile={file=>run('Photo saved',{phase,view:v,file})}/>
  </figure>
 })}</div>
 <a className="diagram-link" href="#damage">View vehicle diagram <ChevronDown size={18}/></a>
 {!live&&count<8&&<button className="sample-photos" onClick={()=>run('Sample photos added',{phase})}>Use sample photos for missing views</button>}
 <h2 id="damage">Vehicle condition</h2>
 <p>{point?'Confirm the part and describe the damage.':'Tap the car to mark damage, then add a note.'}</p>
 <div className="condition-switch">{Object.keys(parts).map(v=><button key={v} aria-pressed={side===v} disabled={!!point} onClick={()=>{flip(v);place(null)}}>{v}</button>)}</div>
 <Diagram side={side} place={point?undefined:place} marks={point?[...report.marks,point]:report.marks}/>
 {!point&&<button className="manual-marker" onClick={()=>place({side,x:50,y:50,area:parts[side][0]})}><Plus size={17}/>Add by component</button>}
 {point&&<form key={point.x+'-'+point.y} onSubmit={async e=>{e.preventDefault();if(await run('Damage noted',{...point,phase,...fields(e)}))place(null)}}>
 <div className="two"><label>Component<select name="area" defaultValue={point.area}>{parts[side].map(p=><option key={p}>{p}</option>)}</select></label><label>Severity<select name="severity"><option>Minor</option><option>Moderate</option><option>Major</option></select></label></div>
 <label>Damage description<input name="note" placeholder="Example · scratch near handle" required/></label><button className="primary">Save marker</button> <button type="button" onClick={()=>place(null)}>Cancel</button></form>}
 {report.marks.map((m,i)=><div key={m.id} className="row">{i+1}. {m.area} · {m.severity} · {m.note}<button onClick={()=>run('Mark removed',{phase,id:m.id})}>Remove</button></div>)}
 {!point&&!report.marks.length&&<button className="clear-damage" aria-pressed={report.clear} onClick={()=>run('No damage reported',{phase})}>{report.clear&&<Check size={17}/>}No visible damage</button>}
 <form id="sign" onSubmit={e=>{e.preventDefault();const v=fields(e);run('Inspection signed',{phase,...v,mileage:Number(v.mileage),accepted:true})}}>
 <h2>Review &amp; sign</h2>
 {count<8&&<p><a href="#pickup">Add {8-count} remaining {count===7?'photo':'photos'}</a> before signing.</p>}
 {!report.clear&&!report.marks.length&&!point&&<p>Mark damage or confirm there is no visible damage.</p>}
 {point&&<p>Save or cancel the current marker before signing.</p>}
 <div className="two"><label>Odometer (mi)<input type="number" inputMode="numeric" min="1" name="mileage" required/></label><label>Fuel<select name="fuel"><option>Full</option><option>¾</option><option>½</option><option>¼</option><option>Empty</option></select></label></div>
 <label>Electronic signature<input name="signature" autoComplete="name" placeholder="Type your full name" required/></label><label className="inline"><input required type="checkbox"/>I reviewed these photos and the vehicle condition. This is not an admission of fault.</label>
 <button className="primary" disabled={!complete(report)||!!point}>Sign {phase.toLowerCase()} condition report</button></form></>}</section>
 {!admin&&s.stage==='On rent'&&!s.dropoff&&<details className="box"><summary>Report physical drop-off without photos</summary><form onSubmit={e=>{e.preventDefault();run('Drop-off reported',fields(e))}}><label>Location, keys and reason<textarea required name="note"/></label><button>Notify staff in demo</button></form></details>}</>
}
