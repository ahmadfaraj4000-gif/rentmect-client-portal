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
