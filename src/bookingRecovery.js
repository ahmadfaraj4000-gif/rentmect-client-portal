export function bookingRecovery({paid, contact, identity, documents, signed, status, linkId}) {
  const next = !contact ? 'contact' : !identity ? 'identity' : !documents ? 'documents' : !signed ? 'agreement' : paid ? 'complete' : 'payment';
  const changed = Boolean(linkId && status && status.requestId !== linkId);
  const waiting = Boolean(status?.pending && !status.resumable);
  const canPay = next === 'payment' && !waiting && !changed && (!linkId || Boolean(status));
  const message = paid ? 'Payment received. Finish the remaining steps below. You won’t need to pay again.'
    : linkId && !status ? 'Checking the payment request. If this takes longer than expected, check payment status again.'
    : changed ? 'This payment link has changed or expired. Check your payment status or contact Rent Me CT for a new link.'
    : waiting ? 'We’re confirming your payment. You can still sign the agreement. Please don’t pay again.'
    : status?.pending ? 'A payment is open. If you already paid, check the status before continuing.'
    : status?.requestId && canPay ? 'Your booking steps are complete. Review the requested amount before paying.'
    : status?.requestId ? 'Finish the remaining steps to review the payment requested by Rent Me CT.'
    : '';
  return {next,canPay,message,requestedAmount:!paid && status?.amount > 0 ? status.amount / 100 : null};
}
