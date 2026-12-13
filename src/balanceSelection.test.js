import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewFullBalance,selectionTotal,validateBalance} from './balanceSelection.js';
const items=[{id:'t',kind:'charge',cents:2500},{id:'c',kind:'charge',cents:5000},
  {id:'x',kind:'extension',cents:15000,signed:true,insured:true}];
const bill={items,dueCents:22500};
test('checkout includes every charge and the approved extension',()=>{
  assert.equal(selectionTotal(reviewFullBalance(bill,bill)),22500);
  for(const subset of [items.slice(0,2),items.slice(1),items.slice(2)]){
    assert.throws(()=>reviewFullBalance(bill,{items:subset,dueCents:selectionTotal(subset)}));
  }
});
test('extension requirements must be met before checkout',()=>{
  for(const patch of [{signed:false},{insured:false},{deadline:'2020-01-01T12:00:00Z'}]){
    const changed={...bill,items:[...items.slice(0,2),{...items[2],...patch}]};
    assert.throws(()=>reviewFullBalance(bill,changed));
  }
});
test('stale, duplicate and in-progress balances cannot be resubmitted',()=>{
  assert.throws(()=>validateBalance({...bill,dueCents:22499}));
  assert.throws(()=>validateBalance({items:[items[0],items[0]],dueCents:5000}));
  assert.throws(()=>reviewFullBalance(bill,{...bill,locked:true}));
  assert.throws(()=>reviewFullBalance(bill,{...bill,items:[{...items[0],id:'other'},...items.slice(1)]}));
});
