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
