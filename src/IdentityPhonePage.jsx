import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { identityPhoneRequest } from './identityPhone.js';
import logo from './assets/logo-sidebar.png';

export default function IdentityPhonePage({ returned }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function openStripe() {
    setBusy(true);
    setError('');
    try {
      const { url } = await identityPhoneRequest({ action: 'open', token: window.location.hash.slice(1) });
      sessionStorage.setItem('rentmect_identity_phone_started', String(Date.now()));
      window.history.replaceState({}, '', '?identityPhone=1');
      window.location.replace(url);
    } catch (e) { setError(e.message); setBusy(false); }
  }
  return <main className="identity-phone-page"><section aria-labelledby="phone-id-heading">
    <img src={logo} alt="Rent Me CT" />
    <ShieldCheck size={30} aria-hidden="true" />
    <h1 id="phone-id-heading">{returned ? 'Continue on your computer' : 'Verify your identity'}</h1>
    <p>{returned ? 'Your booking page will show the result from Stripe and your next step.' : 'Have your photo ID ready. Stripe will guide you through photographing it and taking a selfie.'}</p>
    {error && <p role="alert">{error}</p>}
    {!returned && <button type="button" className="primary-btn" onClick={openStripe} disabled={busy}>{busy ? 'Opening Stripe…' : 'Continue to Stripe'}</button>}
  </section></main>;
}
