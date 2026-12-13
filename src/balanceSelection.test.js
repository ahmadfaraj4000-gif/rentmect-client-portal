import test from 'node:test';
import assert from 'node:assert/strict';
import {eligible,itemKey,reviewSelection,selectionTotal,validateBalance} from './balanceSelection.js';
const items=[{id:'t',kind:'charge',cents:2500},{id:'c',kind:'charge',cents:5000},
  {id:'x',kind:'extension',cents:15000,signed:true,insured:true}];
const bill={items,dueCents:22500};
test('a customer can choose the full balance, a subset or the extension alone',()=>{
  for(const [selection,cents] of [[items,22500],[items.slice(1),20000],[items.slice(2),15000],[items.slice(0,2),7500]]){
    assert.equal(selectionTotal(reviewSelection(bill,bill,selection.map(itemKey))),cents);
  }
});
test('unapproved or expired trip changes leave other items payable',()=>{
  for(const patch of [{signed:false},{insured:false},{deadline:'2020-01-01T12:00:00Z'}]){
    const changed={...bill,items:[...items.slice(0,2),{...items[2],...patch}]};
    assert.equal(changed.items.filter(eligible).length,2);
    assert.throws(()=>reviewSelection(bill,changed,items.map(itemKey)));
    assert.equal(selectionTotal(reviewSelection(bill,changed,['charge:t'])),2500);
  }
});
test('stale, duplicate and in-progress balances cannot be resubmitted',()=>{
  assert.throws(()=>validateBalance({...bill,dueCents:22499}));
  assert.throws(()=>validateBalance({items:[items[0],items[0]],dueCents:5000}));
  assert.throws(()=>reviewSelection(bill,{...bill,locked:true},['charge:c']));
  assert.throws(()=>reviewSelection(bill,bill,[]));
  assert.throws(()=>reviewSelection(bill,{...bill,items:[{...items[0],id:'other'},...items.slice(1)]},['charge:t']));
});
