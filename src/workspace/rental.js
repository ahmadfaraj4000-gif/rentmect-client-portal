export const views=['Front','Rear','Driver side','Passenger side','Front seats','Rear seats','Mileage & fuel','Wheels & tires']
export const plans={none:'Pay as you go',daily:'Daily',weekly:'Weekly',rental:'Entire rental'}
export const dollars=c=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100)
export function allowance(code,days){
 if(!Number.isSafeInteger(days)||days<1||(code==='weekly'&&days!==7)||!Object.hasOwn(plans,code))throw Error('Invalid toll package')
 return {none:0,daily:999*days,weekly:3999,rental:9999}[code]
}
export function reconcile(crossings,cap){
 const ids=new Map()
 for(const {reference,cents} of crossings){
  if(!reference||!Number.isSafeInteger(cents)||cents<1)throw Error('Check the crossing reference and amount.')
  if(ids.has(reference)&&ids.get(reference)!==cents)throw Error('Conflicting toll. Review before billing.')
  ids.set(reference,cents)
 }
 const actual=[...ids.values()].reduce((a,b)=>a+b,0)
 const excess=Math.max(0,actual-cap),fee=cap>0&&excess?999:0
 return {actual,remaining:Math.max(0,cap-actual),excess,fee,due:excess+fee}
}
export const person={name:'Jordan Rivera',phone:'(860) 555-0142',email:'jordan@example.invalid',address:'12 Example Lane, Farmington, CT 06032',license:'DEMO-1042',state:'CT',expiry:'2029-08-12',carrier:'Sample Mutual',policy:'DEMO-45120',coverage:'2027-03-12'}
export const trip={rentalId:'33333333-3333-4333-8333-333333333333',customerId:'22222222-2222-4222-8222-222222222222',id:'RM-1042',vin:'TEST-VEHICLE-00157',pickupLocal:'2026-12-16T09:00',lastMinuteLocal:'2026-12-23T08:59',vehicle:'BMW 330i',plate:'DEMO157',start:'Dec 16, 2026 · 9:00 AM',end:'Dec 23, 2026 · 9:00 AM',days:7,base:48300,tax:3067,deposit:30000}
export function fresh(){
 return {revision:0,primary:{...person,id:'primary',files:{license:'sample',insurance:'sample'},status:'Approved'},
 drivers:[],plan:'none',crossings:[],reports:{},documents:[],activity:[],cases:[],requests:[],stage:'Booking',checks:{}}
}
export const reportKey=(phase,role)=>phase+'-'+role
export const reportDefault=()=>({photos:{},marks:[],clear:false})
export function complete(report){
 return views.every(v=>report.photos[v]) && (report.clear||report.marks.length>0)
}
export function progress(s){
 const p=s.reports['Pickup-customer']
 return [['Identity',true],['Driver documents',s.primary.status==='Approved'],['Agreement',!!s.agreement],['Payment',!!s.paid],['Inspection',!!p?.signature],['Release',!!s.released]]
}
