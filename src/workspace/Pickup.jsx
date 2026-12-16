import React, {useEffect, useRef, useState} from 'react'
import {supabase} from '../supabaseClient'
import Inspection from './Inspection.jsx'
import {reportDefault} from './rental.js'
import './review.css'

const bucket = supabase.storage.from('customer-pickup')
const extensions = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}
function Photo({label,onFile}) {
  return <label className="upload">{label}<input type="file" accept="image/jpeg,image/webp,image/png" onChange={event=>{
    const file=event.target.files[0]
    event.target.value=''
    if(file)onFile(file)
  }}/></label>
}

export default function Pickup({rentalId}) {
  const [record,setRecord]=useState(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [urls,setUrls]=useState({})
  const [reload,retry]=useState(0)
  const lock=useRef(false)
  useEffect(()=>{
    let active=true
    setError('')
    supabase.rpc('read_pickup_report',{p_rental:rentalId}).then(({data,error})=>{
      if(!active)return
      if(error||!data){setRecord(null);setError('Pickup is unavailable. Check your rental or contact the office.');return}
      setRecord(data)
    })
    return ()=>{active=false}
  },[rentalId,reload])
  const paths=JSON.stringify(Object.values(record?.report?.photos||{}))
  useEffect(()=>{
    let active=true
    async function refresh(){
      if(paths==='[]')return
      const {data,error}=await bucket.createSignedUrls(JSON.parse(paths),900)
      if(!active)return
      if(error||!data||data.some(item=>!item.signedUrl)){setError('A photo could not load. Refresh the report before signing.');return}
      setUrls(Object.fromEntries(data.map(item=>[item.path,item.signedUrl])))
    }
    refresh()
    const timer=setInterval(refresh,720000)
    return ()=>{active=false;clearInterval(timer)}
  },[paths,reload])
  async function run(action,data){
    if(lock.current)return false
    lock.current=true
    setBusy(true)
    setError('')
    try{
      const draft=structuredClone(record.report||reportDefault())
      const signing=action==='Inspection signed'
      if(action==='Photo saved'){
        const file=data.file
        if(!extensions[file.type]||!file.size||file.size>10485760)throw Error('Choose a JPEG, PNG or WebP image up to 10 MB.')
        const path=rentalId+'/'+record.assignment+'/'+crypto.randomUUID()+'.'+extensions[file.type]
        const {error}=await bucket.upload(path,file,{upsert:false})
        if(error)throw Error('Upload failed. Please try that photo again.')
        draft.photos[data.view]=path
      }else if(action==='Damage noted'){
        draft.clear=false
        draft.marks.push({...data,id:crypto.randomUUID()})
      }else if(action==='Mark removed')draft.marks=draft.marks.filter(m=>m.id!==data.id)
      else if(action==='No damage reported')draft.clear=true
      else if(signing){
        if(!data.accepted||Object.values(draft.photos).some(path=>!urls[path]))throw Error('Review all eight photos before signing.')
        Object.assign(draft,{signer:data.signature,mileage:data.mileage,fuel:data.fuel})
      }else throw Error('Unsupported pickup action.')
      const {data:next,error}=await supabase.rpc('save_pickup_report',{p_rental:rentalId,p_assignment:record.assignment,p_revision:record.revision,p_report:draft,p_sign:signing})
      if(error||!next)throw Error('Could not save. Refresh to check the latest report before trying again.')
      setRecord(next)
      return true
    }catch(e){setError(e.message);return false}
    finally{lock.current=false;setBusy(false)}
  }
  const report=record?.report||reportDefault()
  return <div className="rental-tools" data-viewer="customer">
    {error&&<p role="alert">{error} <button onClick={()=>retry(n=>n+1)}>Refresh</button></p>}
    {!record&&!error&&<p role="status">Loading pickup…</p>}
    {busy&&<p role="status" className="notice">Saving…</p>}
    {record&&<fieldset disabled={busy} style={{border:0,padding:0,margin:0,minWidth:0}}>
      <Inspection live urls={urls} s={{paid:true,stage:'Pickup',reports:{'Pickup-customer':report}}} admin={false} run={run} FileInput={Photo}
        fields={e=>Object.fromEntries(new FormData(e.currentTarget))}/>
    </fieldset>}
  </div>
}
