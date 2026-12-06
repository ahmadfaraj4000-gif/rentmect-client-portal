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

export function preloadStripe() {
  loadStripe().catch(() => {});
}

const appearance = {
  theme:'stripe',
  variables:{ colorPrimary:'#123d2a', colorText:'#202b26', colorBackground:'#ffffff', fontSizeBase:'16px',
    fontFamily:'system-ui, -apple-system, sans-serif', borderRadius:'8px', spacingUnit:'4px' },
  rules:{ '.Input':{ border:'1px solid #bdc9c2',boxShadow:'none' }, '.Input:focus':{borderColor:'#123d2a',boxShadow:'0 0 0 2px #17624026'} }
};
const dollars = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});

export function BookingCardPayment({ request, onRetry, onBack }) {
  const [session,setSession] = useState(null);
  const [phase,setPhase] = useState('loading');
  const [error,setError] = useState('');
  const host = useRef(null);
  const actions = useRef(null);
  const heading = useRef(null);
  const locked = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    heading.current.focus();
    return () => { alive.current = false; };
  }, []);
  useEffect(() => {
    let active = true, element, timer;
    setError('');
    setPhase('loading');
    setSession(null);
    function fail(message) {
      if (!active) return;
      active = false;
      clearTimeout(timer);
      actions.current = null;
      setError(message);
      setPhase('failed');
    }
    async function mount() {
      const [Stripe, result] = await Promise.all([loadStripe(), request]);
      if (!active) return;
      if (!result.session) throw result.error || Error('Return to the booking review to check your reservation.');
      const next = result.session;
      setSession(next);
      const checkout = Stripe(next.publishableKey).initCheckout({clientSecret:next.clientSecret,elementsOptions:{appearance}});
      element = checkout.createPaymentElement({wallets:{applePay:'auto',googlePay:'never',link:'never'}});
      timer = setTimeout(() => fail('Payment details took too long to load. Please retry.'), 30000);
      element.on('loaderror', () => fail('Payment details could not load. Please retry.'));
      const ready = new Promise(resolve => element.on('ready', resolve));
      element.mount(host.current);
      const [loaded] = await Promise.all([checkout.loadActions(), ready]);
      if (!active) return;
      if (loaded.type === 'error') throw Error(loaded.error.message);
      clearTimeout(timer);
      actions.current = loaded.actions;
      setPhase('ready');
    }
    mount().catch(err => fail(err.message || 'Secure payment could not load.'));
    return () => { active = false; clearTimeout(timer); actions.current = null; element?.destroy(); };
  }, [request]);

  async function pay() {
    if (locked.current || !actions.current || phase!=='ready') return;
    locked.current=true; setPhase('confirming'); setError('');
    try {
      const result=await actions.current.confirm({redirect:'if_required'});
      if (result.type==='error') throw Error(result.error.message);
      window.location.assign(session.confirmationUrl);
    } catch (err) {
      if (alive.current) {setError(err.message || 'Payment could not be confirmed.'); setPhase('ready');}
    } finally { locked.current=false; }
  }

  return <section className="booking-card-payment secure-payment-screen" data-checkout-section="secure-payment">
    <button type="button" className="preview-text-button payment-back" disabled={phase==='confirming'} onClick={onBack}>Back to booking review</button>
    <h1 tabIndex={-1} ref={heading}>Secure payment</h1>
    {phase==='loading' && <div className="booking-card-loading" role="status">
      <span className="booking-loading-announcement">Loading secure card fields…</span>
      <div className="booking-card-placeholder" aria-hidden="true">
        <i className="booking-placeholder-heading"/>
        {['number','expiry','security','country','postal'].map(field =>
          <div key={field} className={'booking-placeholder-field '+field}><i/><b/></div>)}
        <i className="booking-placeholder-pay"/>
      </div>
    </div>}
    <div ref={host} className="booking-card-host" data-ready={phase==='ready'||phase==='confirming'} />
    {error && <p role="alert">{error}</p>}
    {phase==='failed' && <button type="button" className="preview-secondary-button" onClick={onRetry}>Retry secure payment</button>}
    {session && ['ready','confirming'].includes(phase) && <button type="button" className="preview-primary-button preview-pay-button"
      disabled={phase==='confirming'} onClick={pay}>
      <LockKeyhole size={17} aria-hidden="true"/>{phase==='confirming' ? 'Confirming payment…' : 'Pay '+dollars.format(session.amountCents/100)+' & book trip'}
    </button>}
  </section>;
}
