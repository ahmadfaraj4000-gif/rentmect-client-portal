import React, {useEffect, useState} from 'react'
import './toll-balance.css'

export function TollBalance({client, charges, money}) {
  const item = charges.find(c => c.charge_type === 'toll_package' && c.status !== 'waived')
  if (!item) return null
  const count = charges.filter(c => c.charge_type === 'toll').length
  return <PackageBalance key={item.id} item={item} client={client} money={money} count={count}/>
}

function PackageBalance({item, client, money, count}) {
  const [plan,setPlan] = useState(null)
  const [error,setError] = useState(false)
  const [revision,refresh] = useState(0)
  const rid = item.rental_id
  useEffect(() => {
    let active = true
    const reload = () => refresh(n => n+1)
    setError(false)
    setPlan(null)
    async function load() {
      try {
        const {data,error} = await client.rpc('rental_toll_plan',{rid})
        if (error || !data?.balance) throw Error()
        if (active) setPlan(data)
      } catch {
        if (active) setError(true)
      }
    }
    load()
    window.addEventListener('focus', reload)
    return () => { active = false; window.removeEventListener('focus',reload) }
  }, [client,rid,item.status,item.external_refunded_amount,count,revision])
  const b = plan?.balance
  return <section className="toll-credit-panel" aria-label="Toll credit" aria-live="polite">
    <header><strong>{plan?.name || item.name} · {money(plan?.amount ?? item.total_amount)}</strong>
      <button type="button" disabled={!plan && !error} onClick={()=>refresh(n=>n+1)}>Refresh credit</button>
    </header>
    {error ? <small>Credit unavailable. Refresh to check the balance.</small> :
      !b ? <small>Checking toll credit…</small> :
      b.refunded ? <small>Refund recorded · Credit under review</small> :
      b.remaining == null ? <small>Awaiting payment · Credit starts when the package is paid.</small> :
      <>
        <strong>{money(b.remaining)} remaining</strong>
        <meter aria-label="Remaining toll credit" min="0" max={plan.amount} value={b.remaining}/>
        <small>{money(b.used)} used of {money(plan.amount)} paid · {b.crossings} posted {b.crossings===1?'toll':'tolls'}</small>
        {b.excess>0 && <small>Overage · {money(b.excess)} in tolls + {money(b.fees)} one-time fee</small>}
      </>}
  </section>
}
