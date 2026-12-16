// Resolve only new drafts. Historical copies always use the original signing snapshot.
export function fillAddendum(terms, details, rental = {}, profile = {}, extra = {}) {
  const clean = x => String(x ?? '').replace(/[\r\n]+/g,' ').trim()
  const fields = new Map(details.split('\n').map(line => {
    const i=line.indexOf(':')
    return [line.slice(0,i),line.slice(i+1).trim()]
  }))
  const get = key => clean(fields.get(key)) || 'Not recorded'
  const date = get('Signed Snapshot Generated')
  const name = get('Typed Signature')
  const fee = n => n == null ? 'Not recorded' : '$'+Number(n).toFixed(2)
  const license = [profile.drivers_license_number,profile.drivers_license_state,profile.license_expiration].map(clean).filter(Boolean)
  const drivers = (extra.drivers || []).filter(d=>d.status==='Approved')
  const i=terms.indexOf('\nSIGNATURES\n')
  if(i<0 || !terms.includes('\nRENTAL ADDENDUM\n'))return terms
  const acknowledgement = name==='Pending' ? 'Awaiting renter signature' : name+' · '+date
  return terms.slice(0,i)+`
SIGNATURES
Renter’s Signature: ${acknowledgement}
Company Representative: ${clean(extra.representative)||'Awaiting countersignature'}

RENTMECT
RENTAL ADDENDUM
This Addendum is incorporated into and governed by the Master Vehicle Rental Agreement.

RENTER INFORMATION
Full Legal Name: ${get('Renter Name')}
Address: ${clean(profile.address)||get('Address')}
Phone: ${get('Phone')}
Email: ${get('Email')}
Driver’s License: ${license.join(' · ')||'See license record'}
Insurance: ${clean(profile.insurance_provider)||'See insurance record'}
Policy number: ${clean(profile.insurance_policy_number)||'See insurance record'}

VEHICLE INFORMATION
Make: ${get('Make')}
Model: ${get('Model')}
Year: ${get('Year')}
VIN: ${get('VIN')}
License Plate: ${get('License Plate')}
Odometer Out: ${rental?.starting_mileage ?? 'See pickup condition report'}

RENTAL TERM
Rental Start: ${get('Pickup Date/Time')}
Rental End: ${get('Return Date/Time')}
Return Location: ${get('Return Location')}

PRICING & FEES
${get('Daily Rate')!=='Not recorded' ? 'Daily Rate: '+get('Daily Rate') : clean(extra.rate)||'See agreed pricing periods above'}
Young Driver Fee: ${get('Under-25 Rental Markup')}
Mileage: ${get('Mileage Policy')}
Service fees: ${fee(rental?.service_fee_total)}
Promotion: ${get('Promotion Discount')}
Reservation discount: ${get('Manual Reservation Discount')}
Rental Total: ${get('Rental Total')}
Tax: ${fee(rental?.tax_amount)}
Security Deposit: ${get('Security Deposit')}
Toll package: ${clean(extra.toll)||'See applicable toll terms'}

OUT-OF-STATE TRAVEL
${clean(extra.travel)||'Subject to the signed travel terms and written permissions.'}

ADDITIONAL AUTHORIZED DRIVERS
${drivers.map(d=>clean(d.name)+' · License '+clean(d.license)).join('\n')||'See separately approved driver authorizations, if any.'}

ACKNOWLEDGMENT
Renter acknowledges and agrees to all terms of the Master Agreement.
Renter Signature: ${acknowledgement}
Company Representative: ${clean(extra.representative)||'Awaiting countersignature'}`
}
