export function independentPayment(rental, status) {
  return Boolean(rental?.id && !rental.merchant_id &&
    !['paid','partial','partially_paid'].includes(rental.payment_status) &&
    ['pending','documents_needed','document_review','approved','ready_for_pickup'].includes(rental.status) &&
    (Number(rental.rental_total) > 0 || status?.amount > 0));
}

export function hostedStripeUrl(result) {
  if (!result?.hostedCheckout) return null;
  if (!/^https:\/\/checkout\.stripe\.com\/[^\s]+$/i.test(result.url)) throw Error('Stripe checkout is unavailable. Refresh your payment status.');
  return result.url;
}

export function bookingRecovery({independent=false, paid, contact, identity, documents, signed, status, linkId}) {
  const next = !contact ? 'contact' : !identity ? 'identity' : !documents ? 'documents' : !signed ? 'agreement' : paid ? 'complete' : 'payment';
  const changed = Boolean(linkId && status && status.requestId !== linkId);
  const waiting = Boolean(status?.pending && !status.resumable);
  const canPay = !paid && (next === 'payment' || (independent && contact && identity)) && !waiting && !changed && (!linkId || Boolean(status));
  const message = paid ? 'Payment received. Finish the remaining steps below. You won’t need to pay again.'
    : linkId && !status ? 'Checking the payment request. If this takes longer than expected, check payment status again.'
    : changed ? 'This payment link has changed or expired. Check your payment status or contact Rent Me CT for a new link.'
    : waiting ? 'We’re confirming your payment. You can still sign the agreement. Please don’t pay again.'
    : status?.pending ? 'A payment is open. If you already paid, check the status before continuing.'
    : status?.requestId && canPay ? 'Review the requested amount before paying.'
    : status?.requestId ? 'Finish the remaining steps to review the payment requested by Rent Me CT.'
    : canPay && next !== 'payment' ? 'You can pay now. Complete your documents and agreement before pickup.' : '';
  return {next,canPay,message,requestedAmount:!paid && status?.amount > 0 ? status.amount / 100 : null};
}
