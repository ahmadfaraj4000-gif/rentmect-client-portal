import React, { useEffect, useRef, useState } from 'react';
import { CreditCard, LockKeyhole, Minus, Plus } from 'lucide-react';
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
  const [walletAvailable, setWalletAvailable] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const [cardReady, setCardReady] = useState(false);
  const walletHost = useRef(null);
  const checkoutRef = useRef(null);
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
    let active = true, wallet, timer;
    setWalletAvailable(false);
    setCardOpen(false);
    setCardReady(false);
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
      checkoutRef.current = checkout;
      timer = setTimeout(() => fail('Payment options took too long to load. Please retry.'), 30000);
      const loaded = await checkout.loadActions();
      if (!active) return;
      if (loaded.type === 'error') throw Error(loaded.error.message);
      clearTimeout(timer);
      actions.current = loaded.actions;
      wallet = checkout.createExpressCheckoutElement({
        buttonHeight: 48,
        layout: { maxColumns: 1, maxRows: 2 },
        paymentMethods: { applePay: 'auto', googlePay: 'auto', link: 'never' },
      });
      wallet.on('ready', ({availablePaymentMethods}) => {
        if (active) setWalletAvailable(Boolean(availablePaymentMethods?.applePay || availablePaymentMethods?.googlePay));
      });
      wallet.on('loaderror', () => { if (active) setWalletAvailable(false); });
      wallet.on('confirm', event => { if (active) pay(next, event); });
      wallet.mount(walletHost.current);
      setPhase('ready');
    }
    mount().catch(err => fail(err.message || 'Secure payment could not load.'));
    return () => { active = false; clearTimeout(timer); actions.current = null; checkoutRef.current = null; wallet?.destroy(); };
  }, [request]);

  useEffect(() => {
    if (!cardOpen || !checkoutRef.current) return;
    let active = true;
    const element = checkoutRef.current.createPaymentElement({
      wallets: { applePay: 'never', googlePay: 'never', link: 'never' },
    });
    function failCard() {
      if (!active) return;
      setError('Card details could not load. Select Card to try again.');
      setCardOpen(false);
    }
    const timer = setTimeout(failCard, 30000);
    element.on('ready', () => {
      clearTimeout(timer);
      if (active) setCardReady(true);
    });
    element.on('loaderror', failCard);
    element.mount(host.current);
    return () => { active = false; clearTimeout(timer); element.destroy(); };
  }, [cardOpen, request]);

  async function pay(currentSession, walletEvent) {
    if (locked.current || !actions.current || !currentSession) return;
    locked.current=true; setPhase('confirming'); setError('');
    try {
      const result=await actions.current.confirm({ redirect: 'if_required', ...(walletEvent && {expressCheckoutConfirmEvent: walletEvent}) });
      if (result.type==='error') throw Error(result.error.message);
      window.location.assign(currentSession.confirmationUrl);
    } catch (err) {
      if (alive.current) {setError(err.message || 'Payment could not be confirmed.'); setPhase('ready');}
    } finally { locked.current=false; }
  }

  return <section className="booking-card-payment secure-payment-screen" data-checkout-section="secure-payment">
    <button type="button" className="preview-text-button payment-back" disabled={phase==='confirming'} onClick={onBack}>Back to booking review</button>
    <h1 tabIndex={-1} ref={heading}>Secure payment</h1>
    {phase==='loading' && <p role="status">Loading payment options…</p>}
    {session && ['ready', 'confirming'].includes(phase) && <p className="payment-method-total">Due today <strong>{dollars.format(session.amountCents/100)}</strong></p>}
    <div ref={walletHost} className="wallet-methods" data-visible={walletAvailable && phase === 'ready'} />
    {session && ['ready','confirming'].includes(phase) && <button type="button" className="card-method-choice"
      aria-expanded={cardOpen} aria-controls="secure-card-fields" disabled={phase==='confirming'}
      onClick={() => { setError(''); setCardReady(false); setCardOpen(!cardOpen); }}>
      <CreditCard size={20} aria-hidden="true"/> Card {cardOpen ? <Minus size={16}/> : <Plus size={16}/>}
    </button>}
    <div id="secure-card-fields" hidden={!cardOpen}>
      {cardOpen && !cardReady && <p role="status">Loading card details…</p>}
      <div ref={host} className="booking-card-host" />
    </div>
    {error && <p role="alert">{error}</p>}
    {phase==='failed' && <button type="button" className="preview-secondary-button" onClick={onRetry}>Retry secure payment</button>}
    {cardOpen && cardReady && session && <button type="button" className="preview-primary-button preview-pay-button"
      disabled={phase==='confirming'} onClick={() => pay(session)}>
      <LockKeyhole size={17} aria-hidden="true"/>{phase==='confirming' ? 'Confirming payment…' : 'Pay '+dollars.format(session.amountCents/100)+' & book trip'}
    </button>}
  </section>;
}
