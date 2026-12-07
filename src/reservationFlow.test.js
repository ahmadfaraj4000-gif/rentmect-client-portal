import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('./main.jsx', import.meta.url), 'utf8');

test('the portal exposes one clear create-or-resume reservation action', () => {
  assert.match(source, /currentRental \? 'Resume Reservation' : 'Create Reservation'/);
  assert.doesNotMatch(source, /Resume Guided Steps|Continue Guided Steps|Choose a vehicle first/);
  assert.doesNotMatch(source, /onClick=\{createReservationIfNeeded\}/);
});

test('vehicle inventory loads explicitly and communicates its state', () => {
  // Loading/error/ready transitions are exercised in recovery.test.js.
  assert.match(source, /inventoryStatus === 'loading'/);
  assert.match(source, /setInventoryStatus\(errors\.length \? 'error' : 'ready'\)/);
  assert.match(source, /Loading available vehicles…/);
  assert.match(source, /Retry Vehicles/);
  assert.match(source, /preloadVehicleImages\(vehiclesResult\.data\)/);
  assert.match(source, /loading="eager"/);
});

test('the pre-booking picker lists available cars and opens a separate confirmation', () => {
  assert.match(source, /availableVehicles\.map\(\(vehicle\)/);
  assert.match(source, /bookingAvailabilityDecision\(bookingAvailability, reservationForm, vehicle\.id\)\.available/);
  assert.match(source, /<ConfirmReservation vehicle=\{vehicleReminder\}/);
  assert.match(source, /!choosingTrip && <div className="wizard-progress"/);
  assert.match(source, /!choosingTrip && <div className="wizard-actions"/);
});
