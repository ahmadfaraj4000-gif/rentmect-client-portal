import test from 'node:test';
import assert from 'node:assert/strict';
import {bookingRecovery} from './bookingRecovery.js';
const ready={contact:true,identity:true,documents:true,signed:true};
test('posted payment never hides missing steps or permits another payment',()=>{
  for(const [field,step] of [['contact','contact'],['identity','identity'],['documents','documents'],['signed','agreement']]){
    const state=bookingRecovery({...ready,paid:true,[field]:false});
    assert.equal(state.next,step);
    assert.equal(state.canPay,false);
  }
  assert.equal(bookingRecovery({...ready,paid:true}).next,'complete');
});
test('allow signing during processing and resume only the current request',()=>{
  const status={pending:true,requestId:'a',amount:53114};
  assert.equal(bookingRecovery({...ready,signed:false,status}).next,'agreement');
  assert.equal(bookingRecovery({...ready,status}).canPay,false);
  assert.equal(bookingRecovery({...ready,linkId:'a'}).canPay,false);
  status.resumable=true;
  assert.equal(bookingRecovery({...ready,status,linkId:'b'}).canPay,false);
  const state=bookingRecovery({...ready,status,linkId:'a'});
  assert.equal(state.canPay,true);
  assert.equal(state.requestedAmount,531.14);
});

test('request instructions change once the agreement has been signed',()=>{
  const link={...ready,linkId:'a'};
  assert.match(bookingRecovery(link).message,/Checking/);
  link.status={requestId:'a',amount:53114};
  assert.match(bookingRecovery({...link,signed:false}).message,/Finish/);
  assert.match(bookingRecovery(link).message,/Review the requested amount/);
});

import { independentPayment, hostedStripeUrl } from './bookingRecovery.js';
test('verified clients can pay existing reservations while documents remain due',()=>{
 const rental={id:'r',status:'documents_needed',payment_status:'pending',rental_total:150};
 const independent=independentPayment(rental);
 const state={...ready,independent,documents:false,signed:false};
 assert.equal(bookingRecovery(state).canPay,true);
 assert.equal(bookingRecovery(state).next,'documents');
 for(const key of ['identity','contact'])assert.equal(bookingRecovery({...state,[key]:false}).canPay,false);
 assert.equal(bookingRecovery({...state,paid:true}).canPay,false);
 assert.equal(bookingRecovery({...state,status:{pending:true}}).canPay,false);
 assert.equal(bookingRecovery({...state,status:{pending:true,resumable:true,amount:1234}}).canPay,true);
 for(const patch of [{id:null},{status:'cancelled'},{payment_status:'paid'},{merchant_id:'m'}])
   assert.equal(independentPayment({...rental,...patch}),false);
});
test('resume the hosted staff checkout without replacing it or redirecting to a booking page',()=>{
 const url='https://checkout.stripe.com/c/pay/cs_test';
 assert.equal(hostedStripeUrl({hostedCheckout:true,url}),url);
 assert.equal(hostedStripeUrl({clientSecret:'test'}),null);
 assert.throws(()=>hostedStripeUrl({hostedCheckout:true,url:'https://login.rentmect.com/'}));
});
