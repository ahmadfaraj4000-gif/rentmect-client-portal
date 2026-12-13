import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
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

function PaymentSkeleton() {
  return <div role="status" className="booking-card-placeholder final-method-skeleton">
    <span className="booking-loading-announcement">Loading payment methods…</span>
    {[0,1,2].map(row => <i key={row} aria-hidden="true"/>)}
  </div>;
}

export function bookingBillingEmail(rentalId) {
  try { return sessionStorage.getItem('booking-billing-email:' + rentalId) || ''; } catch { return ''; }
}

export function BookingCardPayment({combined=false, balanceDetails, rentalId, request, onRetry, onBack, logo, email, amount, discountCode, discountAmount, discountInput, setDiscountInput, discountSaving, applyDiscount, accountPayment=false, title="Payment"}) {
  const [phase,setPhase] = useState('loading');
  const [error,setError] = useState('');
  const [billingEmail,setBillingEmail] = useState(() => bookingBillingEmail(rentalId));
  const emailField = useRef(null);
  const [discountError,setDiscountError] = useState('');
  const [session,setSession] = useState(null);
  const [complete,setComplete] = useState(false);
  const host = useRef(null);
  const actions = useRef(null);
  const heading = useRef(null);
  const locked = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    window.scrollTo(0,0);
    heading.current.focus({preventScroll:true});
    return () => { alive.current=false; };
  }, []);
  useEffect(() => {
    let active=true, element, timer;
    setPhase('loading'); setError(''); setComplete(false); setSession(null);
    function fail(message) {
      if (!active) return;
      active=false;
      clearTimeout(timer);
      actions.current=null;
      setPhase('failed'); setError(message);
    }
    async function mount() {
      const [Stripe,result] = await Promise.all([loadStripe(),request]);
      if (!active) return;
      if (!result.session) throw result.error || Error('Return to booking review to check your reservation.');
      const next=result.session;
      setSession(next);
      const checkout=Stripe(next.publishableKey).initCheckout({clientSecret:next.clientSecret,elementsOptions:{appearance}});
      element=checkout.createPaymentElement({
        layout:{type:'accordion',defaultCollapsed:true,radios:'always',spacedAccordionItems:true},
        paymentMethodOrder:['card','apple_pay','google_pay','link','klarna'],
        wallets:{applePay:'auto',googlePay:'auto'},
      });
      element.on('change', event => {if (active) setComplete(event.complete);});
      element.on('loaderror', () => fail('Payment methods could not load. Please retry.'));
      const ready=new Promise(resolve => element.on('ready',resolve));
      element.mount(host.current);
      const loaded=await checkout.loadActions();
      if (loaded.type==='error') throw Error(loaded.error.message);
      await ready;
      if (active) {clearTimeout(timer); actions.current=loaded.actions; setPhase('ready');}
    }
    timer=setTimeout(() => fail('Payment methods took too long to load. Please retry.'),30000);
    mount().catch(err => fail(err.message || 'Payment methods could not load.'));
    return () => {active=false; clearTimeout(timer); actions.current=null; element?.destroy();};
  },[request]);
  async function pay() {
    if (locked.current || !actions.current || phase!=='ready') return;
    if (!email && !emailField.current?.reportValidity()) return;
    locked.current=true; setPhase('confirming'); setError('');
    try {
      const address = billingEmail.trim();
      if (!email && rentalId) {
        try { sessionStorage.setItem('booking-billing-email:' + rentalId, address); } catch { /* Receipt can still be entered after payment. */ }
      }
      const result=await actions.current.confirm({redirect:'if_required', ...(!email ? {email:address} : {})});
      if (result.type==='error') throw Error(result.error.message);
      window.location.assign(session.confirmationUrl);
    } catch (err) {
      if (alive.current) { setError(err.message || 'Payment could not be confirmed.'); setPhase('ready'); }
    } finally {locked.current=false;}
  }
  const total=session || amount!=null ? dollars.format(session ? session.amountCents/100 : amount) : '…';
  return <div className="final-payment-inner" data-checkout-section="secure-payment">
    <header className="final-payment-header"><img src={logo} alt="Rent Me CT"/>
      <button type="button" disabled={phase==='confirming'} onClick={onBack}><ArrowLeft size={16}/> {accountPayment ? 'Back to my account' : 'Back to review'}</button>
    </header>
    <h1 ref={heading} tabIndex={-1}>{title}</h1>
    <section className="booking-card-payment secure-payment-screen">
      {balanceDetails?.(session ? session.amountCents/100 : amount)}
      <p className="payment-method-total">Payment amount <strong>{total}</strong></p>
      {email ? <p className="receipt-destination"><span>Billing email</span><strong>{email}</strong></p> :
        <label className="receipt-destination"><span>Billing email</span>
          <input ref={emailField} value={billingEmail} onChange={event => setBillingEmail(event.target.value)}
            type="email" autoComplete="email" maxLength={254} required readOnly={phase==='confirming'}/>
        </label>}
      {!accountPayment && !combined && (discountCode ? <p className="payment-discount-result"><span>{discountCode} applied</span><strong>−{dollars.format(discountAmount)}</strong></p> :
        <form className="final-discount" onSubmit={async event => {
          event.preventDefault();
          if (phase !== 'ready' || discountSaving || !discountInput.trim()) return;
          setDiscountError('');
          const result = await applyDiscount();
          if (result?.error) { setDiscountError(result.error); onRetry(); }
        }}>
          <label htmlFor="payment-discount-code">Discount code</label>
          <div><input id="payment-discount-code" autoCapitalize="characters" autoComplete="off" maxLength={24}
            value={discountInput || ''} disabled={discountSaving || phase==='confirming'}
            onChange={event => {setDiscountError(''); setDiscountInput(event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g,''));}}/>
            <button disabled={!discountInput?.trim() || discountSaving || phase!=='ready'}>{discountSaving ? 'Applying…' : 'Apply'}</button></div>
          {discountError && <p role="alert">{discountError}</p>}
        </form>)}
      {phase==='loading' && <PaymentSkeleton/>}
      <div ref={host} className="booking-card-host" data-ready={phase==='ready' || phase==='confirming'}/>
      {error && <p role="alert">{error}</p>}
      {phase==='failed' ? <button type="button" className="preview-secondary-button" onClick={onRetry}>Retry payment methods</button> :
        <button type="button" className="preview-primary-button preview-pay-button" disabled={phase!=='ready' || !complete || discountSaving || Boolean(!combined && discountInput?.trim() && !discountCode)} onClick={pay}>
          <LockKeyhole size={17}/>{phase==='confirming' ? 'Confirming payment…' : 'Pay '+total+(accountPayment?'':' & book trip')}
        </button>}
    </section>
  </div>;
}
