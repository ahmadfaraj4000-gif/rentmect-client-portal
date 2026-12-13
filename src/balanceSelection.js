export const itemKey = item => item.kind + ':' + item.id;
export const selectionTotal = items => items.reduce((sum,item)=>sum+item.cents,0);
export function validateBalance(data) {
  if (!Array.isArray(data?.items) || data.items.some(i=>!i.id || !['rental','charge','extension'].includes(i.kind)
    || !Number.isSafeInteger(i.cents) || i.cents<=0) || selectionTotal(data.items)!==data.dueCents
    || new Set(data.items.map(itemKey)).size!==data.items.length) throw Error('Refresh to check the latest balance.');
  return data;
}
export function eligible(item) {
  return item.kind!=='extension' || Boolean(item.signed && item.insured && (!item.deadline || Date.parse(item.deadline)>Date.now()));
}
export function reviewSelection(previous, fresh, keys) {
  validateBalance(fresh);
  const matches = fresh.items.filter(i=>keys.includes(itemKey(i)));
  if (fresh.locked || matches.length!==keys.length || previous.dueCents!==fresh.dueCents ||
      matches.some(i=> !eligible(i) || !previous.items.some(p=>itemKey(i)===itemKey(p) && p.cents===i.cents && p.label===i.label)))
    throw Error('Your balance changed. Review the updated items before paying.');
  if(selectionTotal(matches)<50)throw Error('Select at least $0.50 to pay by card.');
  return matches;
}
