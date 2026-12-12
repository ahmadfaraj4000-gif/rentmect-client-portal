export function isDesktopIdentityDevice(browser, media) {
  if (browser.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(browser.userAgent)) return false;
  if (/Mac/.test(browser.platform) && browser.maxTouchPoints > 1) return false;
  return media('(min-width: 768px) and (any-pointer: fine)').matches;
}

export async function identityPhoneRequest(payload, accessToken) {
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const response = await fetch(import.meta.env.VITE_SUPABASE_URL + '/functions/v1/identity-phone-link', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: key, Authorization: 'Bearer ' + (accessToken || key) },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Please try again.');
  return data;
}
