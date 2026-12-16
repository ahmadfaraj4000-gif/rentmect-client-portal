import test from 'node:test';
import assert from 'node:assert/strict';
import { additionalChargeBalance } from './additionalChargeBalance.js';
test('customer balances use unpaid remainders and keep deposits and waivers separate', () => {
 const charge = {status:'pending',total_amount:26,allocation_managed:true,allocated_payment_cents:1000};
 assert.equal(additionalChargeBalance(charge),16);
 assert.equal(additionalChargeBalance({...charge,allocated_deposit_cents:600}),10);
 assert.equal(additionalChargeBalance({...charge,allocated_waiver_cents:1600,status:'waived'}),0);
 assert.equal(additionalChargeBalance({...charge,status:'paid'}),0);
 assert.equal(additionalChargeBalance({status:'pending',total_amount:26}),26);
 assert.equal(additionalChargeBalance({status:'pending',total_amount:117.26,allocated_payment_cents:1726}),100);
 assert.equal(additionalChargeBalance({...charge,included_in_initial_payment:true}),0);
 assert.equal(charge.total_amount,26);
});

import { bookingBalance } from './additionalChargeBalance.js';
test('booking total includes separate extras exactly once, independent of Stripe request size',()=>{
 const charge={rental_id:'r',name:'Transportation',status:'pending',total_amount:'32.81'};
 const rows=[{...charge,id:'a'},{...charge,id:'b',total_amount:'31.91'},
   ...['paid','waived','cancelled'].map(status=>({...charge,status})),
   ...['rental_amendment','rental_installment'].map(charge_type=>({...charge,charge_type})),
   {...charge,included_in_initial_payment:true},{...charge,rental_id:'other'}];
 for(const [requested,payment] of [[null,448.34],[51306,513.06],[15000,150]]) {
   const balance=bookingBalance('r',448.34,rows,requested);
   assert.equal(balance.outstanding,513.06);
   assert.equal(balance.extras,64.72);
   assert.deepEqual(balance.items.map(i=>i.id),['a','b']);
   assert.equal(balance.payment,payment);
 }
 assert.equal(bookingBalance('r',0,[{...charge,allocated_payment_cents:1000}]).outstanding,22.81);
});

test('full booking collects every open remainder once and respects staff-selected amounts',()=>{
 const charges=[31.91,32.81].map((total_amount,id)=>({id,rental_id:'r',status:'pending',total_amount}));
 const full=bookingBalance('r',448.34,charges,null,true);
 assert.equal(full.combinedBookingCents,51306);
 assert.equal(full.payment,513.06);
 assert.equal(bookingBalance('r',448.34,charges,18000,true).payment,180);
 assert.equal(bookingBalance('r',448.34,charges,18000,true).combinedBookingCents,undefined);
 assert.equal(bookingBalance('r',448.34,[],null,true).combinedBookingCents,undefined);
});

test('a prepaid toll package is a separate charge and counted once in combined checkout',()=>{
 const item={id:'toll',rental_id:'r',charge_type:'toll_package',name:'Whole rental toll package',total_amount:99.99,included_in_initial_payment:false,status:'pending'}
 const bill=bookingBalance('r',400,[item],null,true)
 assert.deepEqual(bill.items,[{id:'toll',name:item.name,amount:99.99}])
 assert.equal(bill.combinedBookingCents,49999)
 assert.equal(bookingBalance('r',400,[{...item,status:'paid'}],null,true).extras,0)
})
