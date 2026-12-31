import React, {useEffect, useRef, useState} from 'react';
import {CheckCircle2, Mail} from 'lucide-react';
import {supabase} from './supabaseClient';
import {accountEmailStep} from './phoneAccess.js';
import './accountEmail.css';

export default function AccountEmail({user, logo, signOut}) {
  const [email, setEmail] = useState(user.new_email || user.email || '');
  const [sent, setSent] = useState(Boolean(user.new_email));
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const working = useRef(false);
  const input = useRef(null);
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  useEffect(() => { if (sent) input.current?.focus(); }, [sent]);

  async function submit(token = '') {
    if (working.current || (!token && seconds)) return;
    working.current = true;
    setBusy(true);
    setMessage('');
    try {
      await accountEmailStep(supabase.auth, user.id, email, token);
      // The auth listener resumes the existing route after confirmation.
      if (!token) {
        setEmail(email.trim().toLowerCase());
        setSent(true);
        setCode('');
        setSeconds(60);
      }
    } catch (error) {
      setMessage(error instanceof TypeError ? 'Check your connection and try again.' : error.message);
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  return <main className="account-email">
    <section aria-labelledby="account-email-title">
      <img src={logo} alt="Rent Me CT" />
      <div className="account-email-progress"><CheckCircle2 size={17}/> Phone verified <span/> <Mail size={17}/> Email</div>
      <h1 id="account-email-title">{sent ? 'Check your email' : 'Add your email'}</h1>
      {sent ? <p>Enter the 8-digit code we sent to <strong>{email}</strong>. Check your spam folder if you don’t see it.</p>
        : <p>We’ll send your booking confirmations, receipts and rental agreements here. You can still sign in by phone.</p>}
      <form onSubmit={event => { event.preventDefault(); void submit(sent ? code : ''); }}>
        {sent ? <label>Email verification code
          <input ref={input} autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{8}" required
            placeholder="00000000" value={code} readOnly={busy}
            onChange={e => setCode(e.target.value.replace(/\D/g,'').slice(0,8))}/>
        </label> : <label>Email address
          <input type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com"
            value={email} readOnly={busy} onChange={e => setEmail(e.target.value)}/>
        </label>}
        {message && <p role="alert">{message}</p>}
        <button className="primary-btn" disabled={busy || (sent ? code.length !== 8 : seconds > 0)}>
          {busy ? 'Please wait…' : sent ? 'Verify and continue' : seconds ? 'Send code in ' + seconds + 's' : 'Send verification code'}
        </button>
        {sent && <div className="account-email-options">
          <button type="button" disabled={busy || seconds > 0} onClick={() => submit()}>{seconds ? 'Resend in ' + seconds + 's' : 'Resend code'}</button>
          <button type="button" disabled={busy} onClick={() => {setSent(false); setCode(''); setMessage('');}}>Change email</button>
        </div>}
      </form>
      <button type="button" disabled={busy} onClick={signOut}>Sign out</button>
    </section>
  </main>;
}
