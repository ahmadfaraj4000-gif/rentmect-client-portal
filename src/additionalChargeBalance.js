// Match the server's remaining balance without rewriting the original charge.
export function additionalChargeBalance(charge) {
  if (charge.included_in_initial_payment || ['paid', 'waived', 'cancelled'].includes(charge.status)) return 0;
  const original = Math.round(Number(charge.total_amount || 0) * 100);
  return Math.max(0, original - Number(charge.allocated_payment_cents || 0)
    - Number(charge.allocated_deposit_cents || 0) - Number(charge.allocated_waiver_cents || 0)) / 100;
}

// A payment request can cover all or only part of the outstanding balance.
// Its amount is never another invoice line.
export function bookingBalance(rentalId, rentalDue, charges, requestedCents, combine = false) {
  const rent = Math.round(Number(rentalDue) * 100);
  const items = charges.filter(c => rentalId && c.rental_id === rentalId &&
    !['rental_amendment','rental_installment'].includes(c.charge_type) &&
    ['pending','failed','checkout_open'].includes(c.status))
    .map(c => ({id:c.id, name:c.name, amount:additionalChargeBalance(c)}))
    .filter(item => item.amount > 0);
  const extras = items.reduce((sum,item) => sum + Math.round(item.amount * 100), 0);
  const combinedBookingCents = combine && extras > 0 && rent > 0 && !requestedCents ? rent + extras : undefined;
  return {items, combinedBookingCents, extras:extras/100, rental:rent/100, outstanding:(rent+extras)/100,
    payment:requestedCents > 0 ? requestedCents/100 : (combinedBookingCents ?? rent)/100};
}
