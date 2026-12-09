import React, { useEffect, useRef, useState } from 'react';
import { supabase } from './supabaseClient';
import { requestPhoneCode, usLoginPhone, verifyPhoneLogin } from './phoneAccess.js';

const codeLength = Number(import.meta.env.VITE_LOGIN_SMS_CODE_LENGTH || 6);
const resendSeconds = Number(import.meta.env.VITE_LOGIN_SMS_RESEND_SECONDS || 60);
const retryTimes = new Map();

export function PhoneChoices({ onChoose, disabled }) {
  return <div className="phone-access-actions">
    <button type="button" className="secondary-btn" disabled={disabled} onClick={() => onChoose('signin')}>Sign in with phone</button>
    <button type="button" className="primary-btn phone-signup-button" disabled={disabled} onClick={() => onChoose('signup')}>Create account with phone</button>
  </div>;
}

export function PhoneAccess({ mode, accountId, initialPhone = '', onBack, onCreateAccount, booking, expired = false }) {
  const [number, setNumber] = useState(initialPhone);
  const [destination, setDestination] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now);
  const working = useRef(false);
  const codeInput = useRef(null);
  const phone = usLoginPhone(number);
  const key = (accountId || 'guest') + (destination || phone);
  const deadline = retryTimes.get(key) || 0;
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  useEffect(() => {
    if (deadline <= Date.now()) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [deadline]);
  useEffect(() => { if (destination) codeInput.current?.focus(); }, [destination]);

  async function send() {
    if (working.current || expired) return;
    if (!phone) { setMessage('Enter a 10-digit US mobile number.'); return; }
    if (Date.now() < deadline) { setDestination(phone); return; }
    working.current = true;
    setBusy(true);
    try {
      const {error} = await requestPhoneCode(supabase.auth, mode, phone, accountId, booking);
      if (error && error.status !== 429) throw error;
      const seconds = Number(error?.message?.match(/(\d+)\s*seconds?/i)?.[1]) || resendSeconds;
      retryTimes.set(key, Date.now() + seconds * 1000);
      setNow(Date.now());
      setDestination(phone);
      setCode('');
      setMessage(error ? 'Please wait before requesting another text.' : 'Enter the code from your latest text.');
    } catch {
      setMessage(mode === 'enroll' ? 'Could not add this number. Check the number or contact the office.' :
        mode === 'signin' ? 'Could not send a sign-in code. New renter? Create an account below. Previously rented with email? Use email instead.' :
        'Could not send a signup code. Check the number. If you previously rented with email, use email instead.');
    } finally { working.current = false; setBusy(false); }
  }
  async function verify(token) {
    if (working.current || expired) return;
    working.current = true;
    setBusy(true);
    try {
      await verifyPhoneLogin(supabase.auth, mode, destination, token, accountId);
      if (mode === 'enroll') onBack();
    } catch {
      setCode('');
      setMessage('That code could not be verified. Try the latest code or request another text.');
    } finally { working.current = false; setBusy(false); }
  }

  return <form className="phone-access" onSubmit={event => {
    event.preventDefault();
    if (!destination) void send();
    else if (code.length === codeLength) void verify(code);
  }}>
    <h2>{mode === 'enroll' ? 'Add phone sign-in' : mode === 'signup' ? 'Create account with phone' : 'Sign in with phone'}</h2>
    {mode === 'signup' && <p>Previously rented with email? Use email to open your existing account and add a phone.</p>}
    <label>US mobile number<input type="tel" autoComplete="tel" value={number} readOnly={busy || Boolean(destination)} onChange={e => setNumber(e.target.value)} required /></label>
    {destination ? <>
      <label>Text message code<input ref={codeInput} inputMode="numeric" autoComplete="one-time-code" value={code} readOnly={busy} maxLength={codeLength} onChange={e => {
        const next = e.target.value.replace(/\D/g, '');
        setCode(next);
        if (next.length === codeLength) void verify(next);
      }} /></label>
      <button type="button" className="secondary-btn" disabled={busy || expired || remaining > 0} onClick={send}>{remaining ? 'Resend code in ' + remaining + 's' : 'Resend code'}</button>
      <button type="button" className="text-action" disabled={busy} onClick={() => { setDestination(''); setCode(''); setMessage(''); }}>Change number</button>
    </> : <button className="primary-btn" disabled={busy || expired}>Text me a code</button>}
    {message && <p role="status">{message}</p>}
    {mode === 'signin' && !destination && <button type="button" className="secondary-btn" disabled={busy || expired} onClick={() => onCreateAccount(number)}>Create account with phone</button>}
    <button type="button" className="text-action" disabled={busy} onClick={onBack}>{mode === 'enroll' ? 'Cancel' : 'Use email instead'}</button>
  </form>;
}

export function PhoneEnrollment({ user, contactPhone }) {
  const [open, setOpen] = useState(false);
  const key = 'rentmect_phone_prompt_later_' + user?.id;
  const [later, setLater] = useState(() => {
    try { return sessionStorage.getItem(key) === 'yes'; } catch { return false; }
  });
  if (!user?.email_confirmed_at || user.phone_confirmed_at) return null;
  if (open) return <PhoneAccess mode="enroll" accountId={user.id} initialPhone={contactPhone} onBack={() => setOpen(false)} />;
  if (later) return <button type="button" className="text-action" onClick={() => setOpen(true)}>Add phone sign-in</button>;
  return <aside className="phone-access">
    <strong>Use your phone to sign in next time?</strong>
    <span>Add a mobile number to this account. We’ll text you a code to confirm it.</span>
    <div className="phone-access-actions">
      <button type="button" className="secondary-btn" onClick={() => setOpen(true)}>Add phone sign-in</button>
      <button type="button" className="text-action" onClick={() => {
        try { sessionStorage.setItem(key, 'yes'); } catch { /* optional preference */ }
        setLater(true);
      }}>Maybe later</button>
    </div>
  </aside>;
}

// Checkout already uses the authenticated email for agreements and Stripe receipts.
export function BookingEmail({ rentalId, onBack }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const redirect = new URL(window.location.pathname, window.location.origin);
      redirect.searchParams.set('preview','1');
      redirect.searchParams.set('resumeRental',rentalId);
      redirect.searchParams.set('agreement','1');
      redirect.searchParams.set('rental',rentalId);
      const address = email.trim().toLowerCase();
      const {error} = sent
        ? await supabase.auth.verifyOtp({email:address, token:code.trim(), type:'email_change'})
        : await supabase.auth.updateUser({email:address}, {emailRedirectTo:redirect.toString()});
      if (error) throw error;
      setSent(true);
      setMessage('Check your email and follow the confirmation link or enter the code provided.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  return <form className="phone-access" onSubmit={submit}>
    <h2>Where should we send your booking documents?</h2>
    <p>We’ll send your signed rental agreement, payment receipt, and pickup directions here.</p>
    <label>Receipt email<input type="email" autoComplete="email" value={email} readOnly={sent} onChange={e => setEmail(e.target.value)} required /></label>
    {sent && <label>Email confirmation code<input value={code} onChange={e=>setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" required /></label>}
    <button className="primary-btn" disabled={busy}>{sent ? 'Confirm email' : 'Send confirmation'}</button>
    {sent && <button className="text-action" type="button" onClick={()=>{setSent(false);setCode('');setMessage('');}}>Edit email or resend confirmation</button>}
    {message && <p role="status">{message}</p>}
    {onBack && <button className="text-action" type="button" onClick={onBack}>Back to booking</button>}
  </form>;
}
