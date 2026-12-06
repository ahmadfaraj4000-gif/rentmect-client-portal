import React, { useEffect, useRef, useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import './booking-card-payment.css';

let sdk;
function loadStripe() {
  if (!sdk) {
    const script = document.createElement('script');
    script.src = 'https://js.stripe.com/clover/stripe.js';
    sdk = new Promise((resolve, reject) => {
      const fail = () => { script.remove(); reject(new Error('Card fields could not load. Check your connection and retry.')); };
      const timer = setTimeout(fail, 20000);
      script.onload = () => { clearTimeout(timer); window.Stripe ? resolve(window.Stripe) : fail(); };
      script.onerror = () => { clearTimeout(timer); fail(); };
      document.head.append(script);
    }).catch(error => { sdk = null; throw error; });
  }
  return sdk;
}

const appearance = {
  theme:'stripe',
  variables:{ colorPrimary:'#123d2a', colorText:'#202b26', colorBackground:'#ffffff', fontSizeBase:'16px',
    fontFamily:'system-ui, -apple-system, sans-serif', borderRadius:'8px', spacingUnit:'4px' },
  rules:{ '.Input':{ border:'1px solid #bdc9c2',boxShadow:'none' }, '.Input:focus':{borderColor:'#123d2a',boxShadow:'0 0 0 2px #17624026'} }
};
const dollars = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});

export function BookingCardPayment({ start, disabled }) {
  const [session,setSession] = useState(null);
  const [phase,setPhase] = useState('idle');
  const [error,setError] = useState('');
  const host = useRef(null);
  const actions = useRef(null);
  const locked = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current=true; return () => { alive.current=false; }; }, []);

  async function prepare() {
    if (locked.current || disabled) return;
    locked.current=true; setError(''); setPhase('loading');
    try {
      const next = await start('inline');
      if (alive.current) {
        if (next) setSession(next);
        else setPhase('idle');
      }
    } catch (err) {
      if (alive.current) { setError(err.message || 'Card checkout could not start.'); setPhase('idle'); }
    } finally { locked.current=false; }
  }

  useEffect(() => {
    if (!session) return;
    let active=true, element;
    const fail = message => {
      if (!active) return;
      setError(message); setPhase('idle'); setSession(null);
    };
    const timer=setTimeout(()=>fail('Card fields took too long to load. Please retry.'),30000);
    (async () => {
      const Stripe=await loadStripe();
      if (!active) return;
      const checkout=Stripe(session.publishableKey).initCheckout({clientSecret:session.clientSecret,elementsOptions:{appearance}});
      const result=await checkout.loadActions();
      if (!active) return;
      if (result.type==='error') throw Error(result.error.message);
      actions.current=result.actions;
      element=checkout.createPaymentElement({wallets:{applePay:'never',googlePay:'never',link:'never'}});
      element.on('loaderror',()=>fail('Card fields could not load. Please retry.'));
      element.on('ready',()=>{clearTimeout(timer); if(active) setPhase('ready');});
      element.mount(host.current);
    })().catch(err=>fail(err.message || 'Card fields could not load.'));
    return ()=>{active=false; clearTimeout(timer); actions.current=null; element?.destroy();};
  },[session]);

  async function pay() {
    if (locked.current || !actions.current || phase!=='ready' || disabled) return;
    locked.current=true; setPhase('confirming'); setError('');
    try {
      const result=await actions.current.confirm({redirect:'if_required'});
      if (result.type==='error') throw Error(result.error.message);
      window.location.assign(session.confirmationUrl);
    } catch (err) {
      if (alive.current) {setError(err.message || 'Payment could not be confirmed.'); setPhase('ready');}
    } finally { locked.current=false; }
  }

  return <div className="booking-card-payment">
    {phase==='loading' && <div className="booking-card-loading" role="status">
      <span className="booking-loading-announcement">Loading secure card fields…</span>
      <div className="booking-card-placeholder" aria-hidden="true">
        <i className="booking-placeholder-heading"/>
        {['number','expiry','security','country','postal'].map(field =>
          <div key={field} className={'booking-placeholder-field '+field}><i/><b/></div>)}
        <i className="booking-placeholder-pay"/>
      </div>
    </div>}
    {session && phase!=='loading' && <h3 className="booking-card-heading">Card details</h3>}
    <div ref={host} className="booking-card-host" data-ready={phase==='ready'||phase==='confirming'} />
    {error && <p role="alert">{error}</p>}
    {phase!=='loading' && <button type="button" className="preview-primary-button preview-pay-button"
      disabled={disabled || phase==='confirming'} onClick={session ? pay : prepare}>
      <LockKeyhole size={17} aria-hidden="true"/>{phase==='confirming' ? 'Confirming payment…' : session ? 'Pay '+dollars.format(session.amountCents/100)+' & book trip' : 'Continue to card details'}
    </button>}
  </div>;
}
