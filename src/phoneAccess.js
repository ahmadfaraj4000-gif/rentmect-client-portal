export function usLoginPhone(value) {
  if (!/^[+\d\s().-]+$/.test(value || '')) return '';
  const digits = value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  return /^\d{10}$/.test(digits) ? '+1' + digits : '';
}

export async function requestPhoneCode(auth, mode, phone, accountId, booking) {
  if (mode === 'enroll') {
    const {data, error} = await auth.getUser();
    if (error || !accountId || data.user?.id !== accountId || !data.user.email_confirmed_at || data.user.phone_confirmed_at) {
      throw new Error('Sign in with your email again to add a login number.');
    }
    return auth.updateUser({ phone });
  }
  const options = { shouldCreateUser: mode === 'signup' };
  if (mode === 'signup' && booking) options.data = booking;
  return auth.signInWithOtp({ phone, options });
}

export async function verifyPhoneLogin(auth, mode, phone, token, accountId) {
  const result = await auth.verifyOtp({ phone, token, type: mode === 'enroll' ? 'phone_change' : 'sms' });
  if (result.error) throw result.error;
  const user = result.data.user;
  if (!user?.phone_confirmed_at || usLoginPhone(user.phone) !== phone ||
      (mode === 'enroll' && user.id !== accountId)) {
    throw new Error('Phone confirmation could not be verified. Sign in again.');
  }
  return user;
}

export function needsAccountEmail(user) {
  return Boolean(user?.phone_confirmed_at && (!user.email?.trim() || !user.email_confirmed_at));
}

// Attach the address to the signed-in phone account. Email sign-in could
// instead start a different session and lose the renter's booking.
export async function accountEmailStep(auth, accountId, address, token = '') {
  const email = address.trim().toLowerCase();
  const {data, error} = await auth.getUser();
  if (error || !accountId || data.user?.id !== accountId || !needsAccountEmail(data.user)) {
    throw new Error('Your session changed. Refresh this page and sign in again.');
  }
  if (!token) {
    const sent = await auth.updateUser({email});
    if (sent.error?.status === 429) throw new Error('Please wait a minute before requesting another code.');
    if (sent.error) throw new Error('We couldn’t send a code. Check the address. If you already have an account with this email, sign out and use email sign-in.');
    return;
  }
  if (data.user.new_email && data.user.new_email.toLowerCase() !== email) {
    throw new Error('The requested address changed. Refresh to use the latest email.');
  }
  const result = await auth.verifyOtp({email, token, type: 'email_change'});
  if (result.error) throw new Error('Check the 8 digits in your latest email or request another code.');
  const verified = result.data.user;
  if (verified?.id !== accountId || !verified.email_confirmed_at || verified.email?.toLowerCase() !== email) {
    throw new Error('We couldn’t confirm this email on your account. Please contact the office.');
  }
}
