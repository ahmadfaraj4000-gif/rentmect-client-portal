import React, {useCallback, useEffect, useRef, useState} from 'react';
import {CreditCard, RefreshCw} from 'lucide-react';
import {eligible, itemKey, reviewSelection, selectionTotal, validateBalance} from './balanceSelection.js';
import './balance-picker.css';

const money=cents=>(cents/100).toLocaleString('en-US',{style:'currency',currency:'USD'});
export function PaymentItems({items}) {
  return <section className="booking-extras" aria-label="Selected items">
    {items.map(i=><div key={itemKey(i)}><span>{i.label}</span><b>{money(i.cents)}</b></div>)}
  </section>;
}

export default function BalancePicker({client,rental,revision,checkout,confirming,compact=false,onReview,onExtension}) {
  const [bill,setBill]=useState(null), [selected,setSelected]=useState(null);
  const [error,setError]=useState(''), [busy,setBusy]=useState(false);
  const guard=useRef(false);
  const read=useCallback(async()=>{
    const {data,error}=await client.rpc('customer_balance_options',{p_rental_id:rental.id});
    if(error)throw Error('Unable to check your balance. Try refreshing.');
    return validateBalance(data);
  },[client,rental.id]);
  useEffect(()=>{
    let active=true,reading=false;
    async function load(){
      if(reading || document.hidden || guard.current)return;
      reading=true;
      try {
        const data=await read();
        if(active && !guard.current){setBill(data); setError('');}
      } catch(e){if(active)setError(e.message);}
      finally{reading=false;}
    }
    load();
    window.addEventListener('focus',load);
    const timer=compact ? setInterval(load,30000) : null;
    return ()=>{active=false; clearInterval(timer);window.removeEventListener('focus',load);};
  },[read,revision,confirming,compact,rental.updated_at]);
  const items=bill?.items||[];
  const all=items.filter(eligible).map(itemKey);
  const keys=selected || (bill?.selection?.map(itemKey) ?? all);
  const chosen=items.filter(i=>keys.includes(itemKey(i)) && eligible(i));
  const amount=selectionTotal(chosen);
  async function review(pay){
    if(guard.current || confirming)return;
    guard.current=true;setBusy(true);setError('');
    try {
      const fresh=await read();
      setBill(fresh);
      if(pay && bill.staffRequest) {
        if(fresh.staffRequest?.id!==bill.staffRequest.id || fresh.staffRequest.cents!==bill.staffRequest.cents)
          throw Error('The payment request changed. Review your balance.');
        checkout({type:'balance',id:rental.id,staffRequest:bill.staffRequest.id,
          items:[{...bill.staffRequest,kind:'request',label:'Requested payment'}]},rental.id);
      } else if(pay)checkout({type:'balance',id:rental.id,items:reviewSelection(bill,fresh,keys)},rental.id);
      else setSelected(null);
    } catch(e){setError(e.message);setSelected(null);}
    finally{guard.current=false;setBusy(false);}
  }
  if(compact && !bill?.dueCents)return null;
  const locked=busy || confirming || bill?.locked;
  return <section className={'panel unified-balance'+(compact?' short-balance':'')} aria-label="Rental payments">
    <header><div><span>{compact?'Outstanding balance · '+(rental.vehicles?.name || rental.pickup_date):rental.vehicles?.name || 'Rental balance'}</span>
      <strong>{bill ? bill.dueCents ? money(bill.dueCents) : 'Paid in full' : 'Checking balance…'}</strong>
      {!compact && <small>{rental.pickup_date} – {rental.return_date}</small>}</div>
      {compact ? <button className="primary-btn" onClick={onReview}>Pay now</button> :
      <button className="secondary-btn" disabled={busy || confirming} onClick={()=>review(false)} aria-label="Refresh balance"><RefreshCw size={16}/> Refresh</button>}
    </header>
    {error && <p role="alert">{error}</p>}
    {!compact && bill && <>
      {confirming && <p role="status">Checking payment status…</p>}
      {bill.staffRequest && <button className="primary-btn balance-pay" disabled={busy || confirming} onClick={()=>review(true)}>
        Resume requested payment · {money(bill.staffRequest.cents)}</button>}
      {bill.locked && !bill.staffRequest && <p role="status">A payment is already in progress. Check its status before starting another payment.</p>}
      {!!items.length && !bill.locked && <>
        <div className="balance-choice"><strong>Choose what to pay</strong>
          <button type="button" disabled={locked} onClick={()=>setSelected(chosen.length===all.length?[]:all)}>{chosen.length===all.length?'Clear selection':'Select all'}</button>
        </div>
        {items.map(i=><React.Fragment key={itemKey(i)}>
          <label className="balance-line">
            <input type="checkbox" checked={chosen.includes(i)} disabled={locked || !eligible(i)}
              onChange={e=>setSelected(e.target.checked ? [...keys,itemKey(i)] : keys.filter(k=>k!==itemKey(i)))}/>
            <span>{i.label}{i.deadline && <small>Due by {new Date(i.deadline).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})} ET</small>}</span>
            <b>{money(i.cents)}</b>
          </label>
          {!eligible(i) && <button type="button" className="secondary-btn" onClick={onExtension}>Review extension requirements</button>}
        </React.Fragment>)}
        {items.some(i=>i.kind==='extension') && <small>Your return date changes only after the extension payment is confirmed.</small>}
        {bill.selection && <small>A checkout is open. Continuing with a new selection replaces its unpaid payment link.</small>}
        <button type="button" className="primary-btn balance-pay" disabled={locked || amount<50 || keys.length!==chosen.length} onClick={()=>review(true)}>
          <CreditCard size={18}/>{busy?'Checking balance…':amount===bill.dueCents?'Pay full balance':'Pay selected'} · {money(amount)}
        </button>
        {amount>0 && amount<50 && <small>Select at least $0.50 or contact Rent Me CT.</small>}
        {amount<bill.dueCents && <small>Remaining after payment · {money(bill.dueCents-amount)}</small>}
      </>}
      <details open={bill.locked}><summary>Rental statement</summary><p>{bill.statement}</p></details>
    </>}
  </section>;
}
