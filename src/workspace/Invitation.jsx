import React,{useState} from 'react'
import './services.css'
export default function Invitation({token}){
 const [busy,set]=useState(false),[error,warn]=useState(''),[done,finish]=useState(false)
 async function submit(e){
  e.preventDefault()
  const body=new FormData(e.currentTarget)
  set(true);warn('')
  try{
   for(const file of body.values())if(!file.size||file.size>10485760)throw Error('Choose two files, up to 10 MB each.')
   const response=await fetch(import.meta.env.VITE_SUPABASE_URL+'/functions/v1/send-rental-due-reminders',{
    method:'POST',headers:{apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,'x-document-token':token},body
   })
   const data=await response.json()
   if(!data.submitted)throw Error(data.error||'Please request another link.')
   finish(true)
  }catch(e){warn(e.message)}finally{set(false)}
 }
 return <main style={{maxWidth:510,margin:'5vh auto',padding:16}}><strong>Rent Me CT</strong>
  <div className="rental-service"><h2>Driver documents</h2>
   {done?<p role="status">Both documents are in review. You can close this page.</p>:!/^[a-f0-9]{64}$/.test(token)?<p>Open the full link in your text message or request a new one.</p>:
   <form onSubmit={submit}><p>Upload a clear license and one document showing both liability and collision coverage. Use JPEG, PNG, WebP or PDF up to 10 MB each.</p>
    <label>Driver license<input required name="license" type="file" accept="image/jpeg,image/png,image/webp,application/pdf"/></label>
    <label>Insurance policy<input required name="insurance" type="file" accept="image/jpeg,image/png,image/webp,application/pdf"/></label>
    <p>This private link works once and expires after 24 hours.</p>
    {error&&<p role="alert">{error}</p>}<button disabled={busy}>{busy?'Uploading…':'Send for review'}</button>
   </form>}
  </div></main>
}
