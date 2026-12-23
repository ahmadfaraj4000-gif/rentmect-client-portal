import {TollBalance} from './TollBalance.jsx'
const Services = React.lazy(()=>import('./workspace/Services.jsx'));
import { RentalTools } from './workspace/entry.js';
import { fillAddendum } from './workspace/addendum.js';
import { bookingRecovery, hostedStripeUrl, independentPayment } from './bookingRecovery.js';
import { isDesktopIdentityDevice, identityPhoneRequest } from './identityPhone.js';
import { BookingEmail, PhoneAccess, PhoneChoices, PhoneEnrollment } from './PhoneAccess.jsx';
import { usLoginPhone } from './phoneAccess.js';
import { BookingCardPayment, bookingBillingEmail, preloadStripe } from './BookingCardPayment.jsx';
import { transferRentalDocument } from './documentTransfer.js';
import { agreementCopy, agreementMarkup, taxRateSuffix } from './agreementCopy.js';
import { additionalChargeBalance, bookingBalance } from './additionalChargeBalance.js';
import { bookingAvailabilityKey, bookingAvailabilityDecision, fetchBookingAvailability } from './bookingAvailability.js';
import { rentalCalendarMinutes, rentalDayShortcut } from './rentalBillingTime.js';
import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { customerMerchantIdentity } from './merchantWorkflow.js';
const MerchantDocumentUpload = lazy(() => import('./MerchantDocumentUpload.jsx'));
const IdentityPhonePage = lazy(() => import('./IdentityPhonePage.jsx'));
const MerchantPortal = lazy(() => import('./MerchantPortal.jsx'));
import { createRoot } from 'react-dom/client';
import { extensionAgreementDetails, rentalPricingDetails } from './extensionAgreement.js';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  CalendarDays,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  FileSignature,
  FileText,
  MapPin,
  Minus,
  Plus,
  Phone,
  MessageCircle,
  Shield,
  ShieldCheck,
  Tag,
  Upload,
  X,
} from 'lucide-react';
import { supabase, phoneProviderEnabled } from './supabaseClient';
import { withRequestDeadline, withReadRetry } from './requestDeadline';
import BookingPreviewFleet from './BookingPreviewFleet';
import BirthdayInput, { readableBirthday } from './BirthdayInput';
import FLEET_GALLERY_IMAGES from './fleetGalleryImages';
import { accountStatementIds, isTripInProgress } from './accountBilling.js';
import BalancePicker, { PaymentItems } from './BalancePicker.jsx';
import { selectionTotal } from './balanceSelection.js';
import BalanceStatement from './BalanceStatement.jsx';
import { AGREEMENT_TEXT, AGREEMENT_VERSION } from './rentalAgreement';
import {
  formatRentMeCtDateTime,
  getExtensionRequestWindow,
  getExtensionWorkflowStage,
  getReturnCountdown,
  validateExtensionReturn,
} from './extensionWorkflow';
import logoUrl from './assets/logo-sidebar.png';
import './styles.css';
import './final-overrides.css';

const DEFAULT_VEHICLE_IMAGE_NAMES = [
  'Audi-A4-002', 'Audi-A4-158', 'Audi-A6-385', 'Audi-A6-473', 'Audi-A8L-YPS',
  'Audi-Q3-100', 'Audi-Q5-148', 'Audi-Q5-149', 'Audi-Q5-203', 'Audi-Q5-210',
  'Audi-Q5-225', 'Audi-Q5-234', 'Audi-Q5-474', 'Audi-Q5-997', 'Audi-S3-001',
  'BMW-328I-004', 'BMW-330I-157', 'BMW-330XI-166', 'Benz-C300-418',
  'Benz-CLS-AMG-550-224', 'Buick-Encore-649', 'Cadillac-ATS-780',
  'Dodge-Van-451', 'Dodge-Van-452', 'Ford-Escape-650', 'Ford-F350-4X4-191',
  'Kia-Soul-656', 'Mercedes-Benz-C300-677', 'Mercedes-C300-321',
];
const PUBLIC_FLEET_ASSET_BASE_URL = (
  import.meta.env.VITE_PUBLIC_FLEET_ASSET_BASE_URL || 'https://rentmect.com/assets'
).replace(/\/$/, '');

const RENTMECT_ADDRESS =
  import.meta.env.VITE_RENTMECT_ADDRESS || '12 Holmes Circle, Farmington, CT';
const TEST_VEHICLE_PREVIEW_IMAGES = [
  `${PUBLIC_FLEET_ASSET_BASE_URL}/Benz-CLS-AMG-550-224.webp`,
  `${PUBLIC_FLEET_ASSET_BASE_URL}/fleet-2/224-1.webp`,
  `${PUBLIC_FLEET_ASSET_BASE_URL}/fleet-2/224-2.webp`,
  `${PUBLIC_FLEET_ASSET_BASE_URL}/fleet-2/224-3.webp`,
  `${PUBLIC_FLEET_ASSET_BASE_URL}/fleet-2/224-4.webp`,
];
const VEHICLE_GALLERY_JPG_IMAGES = new Set([
  '001-2', '002-1', '002-2', '100-3', '148-1', '157-2',
  '191-1', '191-2', '210-1', '210-2', '225-2', '321-1',
  '451-2', '474-1', '649-2', '656-1', '656-2', '656-3',
]);
const VEHICLE_FEATURE_GROUPS = {
  suv: new Set(['100', '148', '149', '203', '210', '225', '234', '474', '997']),
  compactSuv: new Set(['649', '650']),
  hatchback: new Set(['656']),
  truck: new Set(['191']),
  van: new Set(['451', '452']),
};
const TEST_VEHICLE_FEATURES = [
  'Backup camera', 'Bluetooth', 'Apple CarPlay', 'AUX input',
  'USB charger', 'GPS', 'Keyless entry', 'Automatic transmission',
];

const CT_SHORT_RENTAL_TAX_RATE = 0.0935;
const DEFAULT_UNDER_25_PRICING = {
  deposit_adjustment_enabled: true,
  deposit_adjustment_type: 'fixed',
  deposit_adjustment_value: 200,
  rental_markup_percentage: 10,
};
const DEFAULT_BOOKING_POLICY = {
  minimum_rental_days: 1,
  minimum_rental_hours: 24,
  advance_notice_minutes: 0,
  server_now: null,
};
const BOOKING_FLOW_TEST_VEHICLE_ID = '00000000-0000-4000-8000-000000000015';
const BOOKING_FLOW_TEST_ENABLED = import.meta.env.DEV || import.meta.env.VITE_ENABLE_BOOKING_FLOW_TEST === 'true';
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const ACCEPTED_DOCUMENT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const MILEAGE_POLICY = '250 miles/day included; excess mileage $0.35/mile';
const CANCELLATION_TERMS = 'Contact Rent Me CT before pickup for cancellation or schedule changes.';
const SMS_CONSENT_VERSION = '2026-07-26';
const SMS_CONSENT_SOURCE = 'client_portal';
const SMS_CONSENT_TEXT = 'I agree to receive automated transactional SMS messages from Rent Me CT about bookings, payments, documents, pickup, returns, extensions, and customer support. Message frequency varies. Message and data rates may apply. Reply STOP to unsubscribe or HELP for help. Consent is not a condition of purchase.';
const SMS_TERMS_URL = 'https://rentmect.com/terms.html#sms-terms';
const SMS_PRIVACY_URL = 'https://rentmect.com/privacy-policy.html#sms-privacy';
const CustomerPickup = lazy(() => import('./workspace/Pickup.jsx'));
const BLOCKING_RENTAL_STATUSES = ['pending', 'documents_needed', 'document_review', 'ready_for_pickup', 'approved', 'active', 'overdue', 'return_initiated', 'checkout_hold', 'calendar_block'];
const ACTIVE_POSSESSION_RENTAL_STATUSES = ['active', 'rented', 'overdue', 'return_initiated'];
const SINGLE_RENTAL_BOOKING_MESSAGE = 'You already have an active rental. Rent Me CT allows one rental at a time. To keep your current vehicle longer, open Manage Rental in the client portal and request an extension.';

function App() {
  const initialUrlParams = new URLSearchParams(window.location.search);
  const previewRoute = initialUrlParams.get('preview') || '';
  const adminBookingToken = initialUrlParams.get('adminBooking') || '';
  const bookingRequestId = initialUrlParams.get('bookingRequest') || '';
  const pickupRentalId = initialUrlParams.get('pickupRental');
  const resumeRentalId = initialUrlParams.get('resumeRental') || '';
  const guidedAdminRentalId = initialUrlParams.get('adminRental') || '';
  const merchantDocumentsRoute = initialUrlParams.get('merchantDocuments') === '1' && Boolean(guidedAdminRentalId);
  const guidedAdminCustomerPath = initialUrlParams.get('adminPath') === 'returning' ? 'returning' : 'new';
  const cars2BookingHandoff = initialUrlParams.get('source') === 'cars2';
  const [returningFromStripeIdentity] = useState(() => initialUrlParams.get('identity') === 'return');
  const [returningFromStripePayment] = useState(() => initialUrlParams.get('payment') || '');
  const [stripeCheckoutSessionId] = useState(() => initialUrlParams.get('session_id') || '');
  const bookingPreviewFleetMode = previewRoute === 'fleet';
  const bookingPreviewCheckoutMode = previewRoute === '1';
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startupError, setStartupError] = useState('');
  const [startupAttempt, setStartupAttempt] = useState(0);
  const [message, setMessage] = useState('');
  const [phoneEnabled, setPhoneEnabled] = useState(false);
  const [phoneMode, setPhoneMode] = useState('');
  useEffect(() => {
    let active = true;
    phoneProviderEnabled().then(enabled => { if (active) setPhoneEnabled(enabled); });
    return () => { active = false; };
  }, []);
  const publicPhoneAccess = phoneEnabled && !adminBookingToken && !merchantDocumentsRoute;
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const checkingEmailCode = useRef(false);
  const sendingEmailCode = useRef(false);
  const emailRetryTimes = useRef(new Map());
  const [emailRetryAt, setEmailRetryAt] = useState(0);
  const [emailOtp, setEmailOtp] = useState('');
  const [emailAuthBusy, setEmailAuthBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const noticeTimeoutRef = useRef(null);
  const [reservationSaving, setReservationSaving] = useState(false);
  const [agreementSaving, setAgreementSaving] = useState(false);
  const [paymentSaving, setPaymentSaving] = useState(false);
  const [discountSaving, setDiscountSaving] = useState(false);
  const [discountInput, setDiscountInput] = useState('');
  const [bookingCoupon, setBookingCoupon] = useState(() =>
    String(new URLSearchParams(window.location.search).get('appliedCoupon') || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 24)
  );
  const [bookingCouponResult, setBookingCouponResult] = useState(null);
  const [identitySaving, setIdentitySaving] = useState(false);
  const [desktopIdentity] = useState(() => isDesktopIdentityDevice(navigator, q => window.matchMedia(q)));
  const [identityByText, setIdentityByText] = useState(false);
  const [textingIdentity, setTextingIdentity] = useState(false);
  const [phoneWait, setPhoneWait] = useState(null);
  const [identityNameConfirmationOpen, setIdentityNameConfirmationOpen] = useState(false);
  const [returnSaving, setReturnSaving] = useState(false);
  const [extensionSaving, setExtensionSaving] = useState(false);
  const [tripCoupon, setTripCoupon] = useState('');
  const [extensionPreview, setExtensionPreview] = useState(null);
  const [extensionMode, setExtensionMode] = useState('extend');
  const [selectedExtensionVehicleId, setSelectedExtensionVehicleId] = useState('');
  const [tripChangeChoice, setTripChangeChoice] = useState('');
  const [returnConfirmationOpen, setReturnConfirmationOpen] = useState(false);
  const [portalDataReady, setPortalDataReady] = useState(false);
  const [portalHealth, setPortalHealth] = useState({ refreshing: false, errors: [], lastUpdated: null });
  const [inventoryStatus, setInventoryStatus] = useState('idle');
  const [documentUploadBusy, setDocumentUploadBusy] = useState({});
  const [supportSending, setSupportSending] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [checkoutNow, setCheckoutNow] = useState(() => Date.now());

  const [authForm, setAuthForm] = useState({
    fullName: '',
    dateOfBirth: '',
    email: '',
    phone: '',
    billingSame: true,
  });

  const [profile, setProfile] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [rentals, setRentals] = useState([]);
  const [merchantVerification, setMerchantVerification] = useState(null);
  const [bookingAvailability, setBookingAvailability] = useState({ key: '', status: 'idle', rows: [] });
  const [availabilityAttempt, setAvailabilityAttempt] = useState(0);
  const [documents, setDocuments] = useState([]);
  const currentDocuments = useRef(documents);
  currentDocuments.current = documents;
  const [uploadProgress, setUploadProgress] = useState({});
  const [messages, setMessages] = useState([]);
  const [reports, setReports] = useState([]);
  const [extensionRequests, setExtensionRequests] = useState([]);
  const [emergencyExceptions, setEmergencyExceptions] = useState([]);
  const [rentalCharges, setRentalCharges] = useState([]);
  const [serviceFees, setServiceFees] = useState([]);
  const [under25Pricing, setUnder25Pricing] = useState(DEFAULT_UNDER_25_PRICING);
  const [bookingPolicy, setBookingPolicy] = useState(DEFAULT_BOOKING_POLICY);
  const [supportText, setSupportText] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const statementParams = new URLSearchParams(window.location.search);
  const statementRentalId = statementParams.get('statement') || statementParams.get('amp;statement');
  const linkedChargeId = statementParams.get('charge');
  const billingLink = statementParams.get('billing') === '1' || Boolean(statementRentalId || linkedChargeId);
  const [statementRevision, setStatementRevision] = useState(0);
  const [balanceConfirmationFailed, setBalanceConfirmationFailed] = useState(false);
  const navigationRef = useRef(null);
  const [agreementModalOpen, setAgreementModalOpen] = useState(false);
  const [tripManagerOpen, setTripManagerOpen] = useState(null);

  const [reservationForm, setReservationForm] = useState({
    vehicleId: '',
    pickupDate: getTodayDateInputValue(),
    returnDate: getNextDateInputValue(getTodayDateInputValue()),
    pickupTime: '9:00 AM',
    returnTime: '9:00 AM',
  });
  const [extensionForm, setExtensionForm] = useState({
    returnDate: '',
    returnTime: '9:00 AM',
    note: '',
  });

  const [pendingVehicleName, setPendingVehicleName] = useState('');
  const [pendingVehicleId, setPendingVehicleId] = useState('');
  const [pendingBookingId, setPendingBookingId] = useState('');
  const [releasedCheckout, setReleasedCheckout] = useState(false);
  const [checkoutExpiresAt, setCheckoutExpiresAt] = useState('');
  const [checkoutIntent, setCheckoutIntent] = useState(!merchantDocumentsRoute && Boolean(resumeRentalId || adminBookingToken || guidedAdminRentalId ||
    (cars2BookingHandoff && bookingPreviewCheckoutMode && (returningFromStripeIdentity || returningFromStripePayment))));
  const [checkoutWizardStarted, setCheckoutWizardStarted] = useState(false);
  const [previewPage, setPreviewPage] = useState(() => cars2BookingHandoff ? 'checkout' : 'details');
  const [previewCheckoutSection, setPreviewCheckoutSection] = useState('contact');
  const [previewPortalOpen, setPreviewPortalOpen] = useState(false);
  const [adminBookingHandoff, setAdminBookingHandoff] = useState(() =>
    guidedAdminRentalId ? { rental_id: guidedAdminRentalId, customer_path: guidedAdminCustomerPath } : null
  );
  const [adminBookingRentalId, setAdminBookingRentalId] = useState(guidedAdminRentalId);
  const [adminBookingClaimed, setAdminBookingClaimed] = useState(Boolean(guidedAdminRentalId));
  const [adminBookingError, setAdminBookingError] = useState('');
  const checkoutExpiryHandledRef = useRef('');
  const identityReturnHandledRef = useRef(false);
  const paymentReturnPendingRef = useRef(null);
  const paymentReturnHandledRef = useRef(false);
  const stripeReturnHandledRef = useRef(false);
  const agreementLinkHandledRef = useRef(false);
  const extensionDateSourceRef = useRef('');
  const portalSectionLoadsRef = useRef(new Map());
  const loadedPortalSectionsRef = useRef(new Set());

  const [profileForm, setProfileForm] = useState({
    first_name: '',
    last_name: '',
    full_name: '',
    date_of_birth: '',
    phone: '',
    intended_vehicle_use: '',
    email_marketing_opt_in: false,
    sms_transactional_opt_in: false,
  });
  const [confirmedBirthDate, setConfirmedBirthDate] = useState('');
  const [identityCorrectionTarget, setIdentityCorrectionTarget] = useState('');
  const birthDateConfirmed = Boolean(profileForm.date_of_birth && confirmedBirthDate === profileForm.date_of_birth);
  const [balancePayment,setBalancePayment]=useState(null);
  const [billingFocus,setBillingFocus]=useState(null);
  const [accountPayRoute,setAccountPayRoute] = useState(() => window.location.hash);
  useEffect(() => {
    const update = () => setAccountPayRoute(window.location.hash);
    window.addEventListener('hashchange',update);
    return () => window.removeEventListener('hashchange',update);
  }, []);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(0);
  const [wizardReminder, setWizardReminder] = useState(null);
  const [savedPhoneVerified, setPhoneVerified] = useState(false);

  const [phoneCode, setPhoneCode] = useState('');
  const checkingPhoneCode = useRef(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [agreementChecked, setAgreementChecked] = useState(false);
  const [agreementError, setAgreementError] = useState('');
  const [signatureName, setSignatureName] = useState('');
  const [signatureImageData, setSignatureImageData] = useState('');
  const [insuranceCoverage, setInsuranceCoverage] = useState({ collision: false, liability: false });

  function notify(text, type = 'info') {
    const safeText = customerSafeMessage(text);
    const resolvedType = type === 'info' && /could not|failed|error|invalid|expired|cannot|must|required|choose|enter|complete|verify|unavailable/i.test(safeText)
      ? 'error'
      : type;
    setNotice({ text: safeText, type: resolvedType });
    window.clearTimeout(noticeTimeoutRef.current);
    if (resolvedType !== 'error') {
      noticeTimeoutRef.current = window.setTimeout(() => setNotice(null), 7000);
    }
  }

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setStartupError('');
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        setSession(nextSession);
        if (nextSession) setStartupError('');
      }
    });

    async function init() {
      const { data, error } = await withRequestDeadline(supabase.auth.getSession(), 'Session verification', 35_000);
      if (error) throw error;
      if (!mounted) return;

      let initialSession = data.session;
      if (adminBookingToken && initialSession) {
        await supabase.auth.signOut();
        initialSession = null;
      }
      setSession(initialSession);
      const metaBooking = initialSession?.user?.user_metadata?.pending_booking;

      // Local checkout edits are newer than signup metadata. Storage may be blocked.
      try {
        const savedBooking = JSON.parse(localStorage.getItem('rentmect_pending_booking') || 'null');
        if (!isPendingBookingStillUsable(savedBooking) && isPendingBookingStillUsable(metaBooking)) {
          localStorage.setItem('rentmect_pending_booking', JSON.stringify(metaBooking));
        }
      } catch { /* Continue loading the authoritative server booking. */ }

      if (adminBookingToken) {
        await loadAdminBookingHandoff(adminBookingToken);
      } else if (getBookingIdFromUrl()) {
        const bookingId = getBookingIdFromUrl();
        setPendingBookingId(bookingId);
        await loadPendingBookingFromDatabase(bookingId, initialSession);
      } else {
        loadSavedBookingFromWebsite();
      }

      if (mounted) setLoading(false);
    }

    void init().catch(error => {
      if (mounted) { setStartupError(error.message || 'Your session could not load.'); setLoading(false); }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [adminBookingToken, startupAttempt]);

  useEffect(() => {
    if (session?.user?.id) {
      // Auth emits USER_UPDATED when it sends an enrollment code. Keep that
      // form mounted while refreshing an account the portal has already loaded.
      const sameAccount = portalDataReady && profile?.id === session.user.id;
      if (!sameAccount) setPortalDataReady(false);
      loadPortalData(session.user.id, { silent: sameAccount });
    }
  }, [session?.user?.id, session?.user?.email, session?.user?.phone_confirmed_at, session?.access_token,
    returningFromStripeIdentity, returningFromStripePayment]);

  useEffect(() => {
    if (!portalDataReady || !session?.access_token || identityReturnHandledRef.current) return;
    const url = new URL(window.location.href);
    const returningFromStripe = url.searchParams.get('identity') === 'return'
      || window.sessionStorage.getItem('rentmect_identity_return_pending') === '1';
    if (!returningFromStripe) return;

    identityReturnHandledRef.current = true;
    window.sessionStorage.removeItem('rentmect_identity_return_pending');
    url.searchParams.delete('identity');
    url.searchParams.delete('guided');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);

    setActiveTab('overview');
    setPreviewCheckoutSection('identity');
    if (!bookingPreviewCheckoutMode) {
      setWizardStep(2);
      setWizardOpen(true);
    }

    refreshIdentityVerification(false).then((data) => {
      if (!data) return;
      if (data.verified) {
        setPreviewCheckoutSection('documents');
        if (!bookingPreviewCheckoutMode) {
          setWizardStep(3);
          setWizardOpen(true);
        }
        notify('Identity verified successfully. Continue with your driver documents.', 'success');
        return;
      }
      if (data.status === 'processing') {
        notify('Stripe received your identity check and is still reviewing it. This page will show VERIFIED when it is approved.');
        return;
      }
      // The open Identity section shows the provider's reason and the relevant next action.
    });
  }, [portalDataReady, session?.access_token, bookingPreviewCheckoutMode]);

  useEffect(() => {
    if (!portalDataReady || !session?.user?.id || !session?.access_token || !returningFromStripePayment) return;
    if (stripeReturnHandledRef.current) return;
    stripeReturnHandledRef.current = true;

    const clearStripeReturnParams = () => {
      const url = new URL(window.location.href);
      url.searchParams.delete('payment');
      url.searchParams.delete('session_id');
      if (!billingLink) url.searchParams.delete('extension');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    };

    if (returningFromStripePayment === 'stripe_cancelled') {
      clearStripeReturnParams();
      notify('Stripe Checkout was cancelled. No payment was recorded.');
      return;
    }

    if (returningFromStripePayment !== 'stripe_success') return;

    async function reconcileStripeReturn() {
      if (!stripeCheckoutSessionId) {
        const returnUrl = new URL(window.location.href);
        const chargeId = returnUrl.searchParams.get('charge') || '';
        const extensionId = returnUrl.searchParams.get('extension') || (!billingLink && extensionRequests.find((request) =>
          request.status === 'approved_pending_payment' && request.payment_status === 'pending'
        )?.id) || '';
        await reconcilePaymentTarget(
          chargeId ? 'charge' : extensionId ? 'extension' : 'rental',
          chargeId || extensionId || statementRentalId || '',
          session.user.id,
        );
        setStatementRevision(value => value + 1);
        clearStripeReturnParams();
        notify('Stripe returned successfully. Payment confirmation is refreshing; do not submit another payment.');
        return;
      }

      setPaymentSaving(true);
      try {
        const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/stripe-web-hook`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ action: 'confirm_checkout', sessionId: stripeCheckoutSessionId }),
        });
        const data = await response.json().catch(() => null);

        if (!response.ok || data?.error) {
          stripeReturnHandledRef.current = false;
          setBalanceConfirmationFailed(true);
          notify(data?.error || 'Stripe received the payment, but the booking could not be confirmed yet. Do not pay again; contact Rent Me CT.', 'error');
          return;
        }

        await reconcilePaymentTarget(data?.targetType, data?.targetId, session.user.id);
        setCheckoutExpiresAt(null);
        const showBookingConfirmation = bookingPreviewCheckoutMode && !billingLink && data?.targetType === 'rental';
        setCheckoutIntent(showBookingConfirmation);
        const extensionPaymentConfirmed = data?.targetType === 'extension';
        setStatementRevision(value => value + 1);
        setActiveTab(extensionPaymentConfirmed ? 'overview' : 'payment');
        if (extensionPaymentConfirmed) setTripManagerOpen(true);
        clearStripeReturnParams();
        notify(extensionPaymentConfirmed
          ? 'Extension payment confirmed. Stripe and the admin portal are updating the active return date now.'
          : billingLink ? 'Payment confirmed. Your balance has been updated.' : 'Payment confirmed. Your rental is recorded and ready for Rent Me CT review.', 'success');
      } catch (error) {
        stripeReturnHandledRef.current = false;
        setBalanceConfirmationFailed(true);
        notify('Stripe received the payment, but the booking confirmation could not reconnect. Do not pay again; refresh or contact Rent Me CT.', 'error');
      } finally {
        setPaymentSaving(false);
      }
    }

    reconcileStripeReturn();
  }, [portalDataReady, returningFromStripePayment, session?.access_token, session?.user?.id, stripeCheckoutSessionId]);

  useEffect(() => {
    if (!session?.user?.id) return undefined;
    const refreshTimers = new Map();
    let recoveryPoll;
    let lastRecoveryAt = 0;
    const updateRefreshHealth = (label, error, fallback) => {
      setPortalHealth((current) => ({
        ...current,
        errors: error
          ? [...(current.errors || []).filter((item) => item.label !== label), { label, message: userFacingPortalError(error, fallback) }]
          : (current.errors || []).filter((item) => item.label !== label),
        lastUpdated: new Date().toISOString(),
      }));
    };
    const runRefresh = async (label, request, setter, fallback) => {
      if (document.visibilityState === 'hidden') return;
      const { data, error } = await withReadRetry(request, label);
      if (data) setter(data);
      updateRefreshHealth(label, error, fallback);
    };
    const refreshInventory = () => {
      if (document.visibilityState === 'hidden') return;
      return loadPortalSection('inventory', session.user.id, { force: true });
    };
    const refreshRentals = () => runRefresh(
      'Rentals',
      () => supabase.from('rentals').select('*, vehicles(*), rental_receipt_destinations(email)').eq('user_id', session.user.id).order('created_at', { ascending: false }),
      setRentals,
      'Your rental status could not refresh.',
    );
    const refreshDocuments = () => runRefresh(
      'Documents',
      () => supabase.from('rental_documents').select('*').eq('user_id', session.user.id).order('created_at', { ascending: false }),
      setDocuments,
      'Your document status could not refresh.',
    );
    const refreshMessages = () => runRefresh(
      'Messages',
      () => supabase.from('rental_messages').select('*').eq('user_id', session.user.id).order('created_at', { ascending: true }),
      setMessages,
      'Your messages could not refresh.',
    );
    const refreshExtensions = () => runRefresh(
      'Extensions',
      () => supabase.from('rental_extension_requests').select('*, replacement_vehicle:vehicles!replacement_vehicle_id(name)').eq('user_id', session.user.id).order('created_at', { ascending: false }),
      setExtensionRequests,
      'The extension status could not refresh.',
    );
    const scheduleRefresh = (key, refresh) => {
      window.clearTimeout(refreshTimers.get(key));
      refreshTimers.set(key, window.setTimeout(() => { void refresh(); }, 180));
    };
    const refreshRecoveryState = () => {
      if (document.visibilityState === 'hidden' || Date.now() - lastRecoveryAt < 30_000) return;
      lastRecoveryAt = Date.now();
      void Promise.all([
        refreshInventory(),
        refreshRentals(),
        refreshDocuments(),
        refreshMessages(),
        refreshExtensions(),
      ]);
    };
    const refreshOnVisibility = () => {
      if (document.visibilityState === 'visible') refreshRecoveryState();
    };
    const fleetChannel = supabase
      .channel('client-fleet-source-of-truth')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rentals' }, () => scheduleRefresh('inventory', refreshInventory))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pending_bookings' }, () => scheduleRefresh('inventory', refreshInventory))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vehicle_availability_blocks' }, () => scheduleRefresh('inventory', refreshInventory))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vehicles' }, () => {
        scheduleRefresh('inventory', refreshInventory);
      })
      .subscribe();
    const portalChannel = supabase
      .channel(`client-portal-state-${session.user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rentals', filter: `user_id=eq.${session.user.id}` }, () => scheduleRefresh('rentals', refreshRentals))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rental_extension_requests', filter: `user_id=eq.${session.user.id}` }, () => scheduleRefresh('extensions', refreshExtensions))
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'rental_services'},({new:row})=>{
        if(row?.kind==='driver')window.dispatchEvent(new CustomEvent('driver-review',{detail:row.rental_id}))
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rental_documents', filter: `user_id=eq.${session.user.id}` }, () => scheduleRefresh('documents', refreshDocuments))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rental_messages', filter: `user_id=eq.${session.user.id}` }, () => scheduleRefresh('messages', refreshMessages))
      .subscribe();
    // Realtime is the fast path. A five-minute visible-page recovery pass and
    // focus/visibility refresh heal dropped mobile connections without broad
    // 15-second polling.
    recoveryPoll = window.setInterval(refreshRecoveryState, 5 * 60 * 1000);
    window.addEventListener('focus', refreshRecoveryState);
    window.addEventListener('online', refreshRecoveryState);
    document.addEventListener('visibilitychange', refreshOnVisibility);
    return () => {
      refreshTimers.forEach((timer) => window.clearTimeout(timer));
      window.clearInterval(recoveryPoll);
      window.removeEventListener('focus', refreshRecoveryState);
      window.removeEventListener('online', refreshRecoveryState);
      document.removeEventListener('visibilitychange', refreshOnVisibility);
      supabase.removeChannel(fleetChannel);
      supabase.removeChannel(portalChannel);
    };
  }, [session?.user?.id]);

  useEffect(() => {
    if (!session?.user?.id || !pendingBookingId) return;

    async function attachPendingBookingToUser() {
      const { error } = await supabase.rpc('claim_customer_pending_booking', {
        p_booking_id: pendingBookingId,
        p_customer_phone: profileForm.phone || null,
        p_vehicle_id: reservationForm.vehicleId || pendingVehicleId || null,
      });

      if (error) {
        notify(userFacingPortalError(error, 'We could not connect this booking to your account yet. Please tap Continue again.'));
      }
    }

    attachPendingBookingToUser();
  }, [session, pendingBookingId, pendingVehicleId, reservationForm.vehicleId, profileForm.phone]);

  useEffect(() => {
    if (profile?.full_name) {
      setSignatureName(profile.full_name);
    }
  }, [profile?.full_name]);

  useEffect(() => {
    if (!session?.user?.id || !portalDataReady) return;
    if (activeTab === 'messages') void loadPortalSection('messages', session.user.id);
    if (activeTab === 'records' || activeTab === 'history') void loadPortalSection('reports', session.user.id);
    if (activeTab === 'overview') void loadPortalSection('charges',session.user.id);
    if (activeTab === 'payment') {
      void loadPortalSection('billing', session.user.id);
      void loadPortalSection('charges', session.user.id);
    }
    if (checkoutIntent) void loadPortalSection('billing', session.user.id);
    if (activeTab === 'guided' || tripManagerOpen || checkoutIntent) void loadPortalSection('inventory', session.user.id);
  }, [activeTab, checkoutIntent, tripManagerOpen, portalDataReady, session?.user?.id]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!session?.user?.id || !portalDataReady) return;
    if (billingLink) setActiveTab('payment');
  }, [session?.user?.id, portalDataReady]);

  useEffect(() => {
    if (!checkoutExpiresAt) return undefined;
    setCheckoutNow(Date.now());
    const timer = window.setInterval(() => setCheckoutNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [checkoutExpiresAt]);

  useEffect(() => {
    if (pendingVehicleId && vehicles.some((vehicle) => vehicle.id === pendingVehicleId) && reservationForm.vehicleId !== pendingVehicleId) {
      setReservationForm((prev) => ({
        ...prev,
        vehicleId: pendingVehicleId,
      }));
      return;
    }

    if (!pendingVehicleName || vehicles.length === 0 || reservationForm.vehicleId) return;

    const matchedVehicle = vehicles.find((vehicle) =>
      normalizeVehicleName(vehicle.name) === normalizeVehicleName(pendingVehicleName)
    );

    if (matchedVehicle) {
      setReservationForm((prev) => ({
        ...prev,
        vehicleId: matchedVehicle.id,
      }));
    }
  }, [pendingVehicleId, pendingVehicleName, vehicles, reservationForm]);

  const currentRental = useMemo(() => {
    const blockingRentals = rentals.filter((r) => BLOCKING_RENTAL_STATUSES.includes(r.status));
    const priority = (status) => {
      if (['active', 'overdue', 'return_initiated'].includes(status)) return 0;
      if (['ready_for_pickup', 'approved'].includes(status)) return 1;
      return 2;
    };
    const prioritizedRental = [...blockingRentals].sort((a, b) => priority(a.status) - priority(b.status))[0];

    if (pickupRentalId) return blockingRentals.find(rental => rental.id === pickupRentalId) || null;
    if (resumeRentalId) return blockingRentals.find(rental => rental.id === resumeRentalId) || null;
    if (adminBookingRentalId) {
      return blockingRentals.find((rental) => rental.id === adminBookingRentalId) || prioritizedRental;
    }

    // A live or pickup-ready rental is the customer's source of truth. A stale
    // browser booking must never hide it or reset the guided-step checklist.
    if (prioritizedRental && priority(prioritizedRental.status) < 2) {
      return prioritizedRental;
    }

    if (checkoutIntent && reservationForm.vehicleId) {
      const checkoutRental = blockingRentals.find((rental) => (
        rental.vehicle_id === reservationForm.vehicleId &&
        rental.pickup_date === reservationForm.pickupDate &&
        rental.return_date === reservationForm.returnDate &&
        String(rental.pickup_time || '9:00 AM') === String(reservationForm.pickupTime || '9:00 AM') &&
        String(rental.return_time || '9:00 AM') === String(reservationForm.returnTime || '9:00 AM')
      ));
      if (checkoutRental) return checkoutRental;
    }

    return prioritizedRental;
  }, [rentals, pickupRentalId, resumeRentalId, adminBookingRentalId, checkoutIntent, reservationForm.vehicleId, reservationForm.pickupDate, reservationForm.returnDate, reservationForm.pickupTime, reservationForm.returnTime]);

  const [authorized,setAuthorized]=useState(null)
  useEffect(()=>{
    const id=currentRental?.id
    if(!id||currentRental.agreement_signed||RentalTools)return
    let active=true
    const readDrivers=()=>supabase.from('rental_services').select('details').eq('rental_id',id).eq('kind','driver').eq('status','approved').then(({data})=>{
      if(active&&data)setAuthorized({id,drivers:data.map(d=>({...d.details,status:'Approved'}))})
    })
    readDrivers()
    window.addEventListener('focus',readDrivers)
    window.addEventListener('driver-review',readDrivers)
    return ()=>{active=false;window.removeEventListener('focus',readDrivers);window.removeEventListener('driver-review',readDrivers)}
  },[currentRental?.id,currentRental?.agreement_signed])
  const staffConfirmedApplies = currentRental?.booking_source === 'admin_manual';
  const phoneVerified = savedPhoneVerified && (profile?.phone_verification_method !== 'admin_in_person' || staffConfirmedApplies);
  const contactStepCompleted = Boolean(profile?.id && phoneVerified);

  useEffect(() => {
    if (!session?.user?.id || !portalDataReady || !currentRental?.id || agreementLinkHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('agreement') !== '1') return;
    const requestedRentalId = params.get('rental');
    if (requestedRentalId && requestedRentalId !== currentRental.id) return;
    agreementLinkHandledRef.current = true;
    setActiveTab('guided');
    setPreviewCheckoutSection('agreement');
    setAgreementModalOpen(true);
  }, [currentRental?.id, portalDataReady, session?.user?.id]);

  const activeRentalConflict = useMemo(() => {
    if (!cars2BookingHandoff || !checkoutIntent) return null;
    return rentals.find((rental) =>
      ACTIVE_POSSESSION_RENTAL_STATUSES.includes(String(rental.status || '').toLowerCase())
    ) || null;
  }, [cars2BookingHandoff, checkoutIntent, rentals]);

  useEffect(() => {
    if (checkoutIntent || pendingBookingId || currentRental) return;
    setReservationForm((current) => ensureCustomerMinimumReturn(current, bookingPolicy));
  }, [bookingPolicy.minimum_rental_days, checkoutIntent, pendingBookingId, currentRental]);

  useEffect(() => {
    if (!portalDataReady || !currentRental?.id || resumeRentalId || adminBookingRentalId || getBookingIdFromUrl()) return;
    if (!['active', 'overdue', 'return_initiated', 'ready_for_pickup', 'approved'].includes(currentRental.status)) return;
    if (!checkoutIntent && !pendingBookingId && !pendingVehicleId && !pendingVehicleName) return;

    setCheckoutIntent(false);
    setCheckoutWizardStarted(false);
    setPendingBookingId('');
    setPendingVehicleId('');
    setPendingVehicleName('');
    setCheckoutExpiresAt(null);
    clearSavedBookingStorage();
  }, [portalDataReady, currentRental?.id, currentRental?.status, adminBookingRentalId, checkoutIntent, pendingBookingId, pendingVehicleId, pendingVehicleName]);

  useEffect(() => {
    if (!currentRental?.id) return;

    if (currentRental.checkout_expires_at) {
      setCheckoutExpiresAt(currentRental.checkout_expires_at);
    }

    setReservationForm((prev) => ({
      ...prev,
      vehicleId: currentRental.vehicle_id || prev.vehicleId,
      pickupDate: currentRental.pickup_date || prev.pickupDate,
      returnDate: currentRental.return_date || prev.returnDate,
      pickupTime: currentRental.pickup_time || prev.pickupTime,
      returnTime: currentRental.return_time || prev.returnTime,
    }));
  }, [
    currentRental?.id,
    currentRental?.vehicle_id,
    currentRental?.pickup_date,
    currentRental?.return_date,
    currentRental?.pickup_time,
    currentRental?.return_time,
    reservationForm.pickupDate,
    reservationForm.returnDate,
    reservationForm.pickupTime,
    reservationForm.returnTime,
    currentRental?.checkout_expires_at,
  ]);

  useEffect(() => {
    if (!currentRental?.return_date) return;
    const dateSource = `${currentRental.id}:${currentRental.return_date}`;
    if (extensionDateSourceRef.current === dateSource) return;
    extensionDateSourceRef.current = dateSource;
    setExtensionForm((current) => {
      return {
        ...current,
        returnDate: getNextDateInputValue(currentRental.return_date),
        returnTime: currentRental.return_time || current.returnTime,
      };
    });
  }, [currentRental?.id, currentRental?.return_date, currentRental?.return_time]);

  const bookingFlowTestMode = BOOKING_FLOW_TEST_ENABLED && Boolean(
    pendingVehicleId === BOOKING_FLOW_TEST_VEHICLE_ID ||
    reservationForm.vehicleId === BOOKING_FLOW_TEST_VEHICLE_ID ||
    currentRental?.vehicle_id === BOOKING_FLOW_TEST_VEHICLE_ID
  );

  useEffect(() => {
    if (billingLink || !session?.user?.id || !portalDataReady || !checkoutIntent || checkoutWizardStarted || bookingFlowTestMode || bookingPreviewCheckoutMode) return;
    if (pendingVehicleName && vehicles.length === 0) return;
    if (currentRental) {
      setCheckoutWizardStarted(true);
      return;
    }
    // If the originally selected website vehicle is no longer available, still open the wizard so the customer can choose another car.

    setActiveTab('overview');
    setWizardStep(contactStepCompleted ? 1 : 0);
    setWizardOpen(true);
    setCheckoutWizardStarted(true);
  }, [session, portalDataReady, checkoutIntent, checkoutWizardStarted, pendingVehicleName, vehicles.length, reservationForm.vehicleId, currentRental, contactStepCompleted, bookingFlowTestMode, bookingPreviewCheckoutMode]);

  const previousRentals = useMemo(() => {
    return rentals.filter((r) => ['completed', 'cancelled'].includes(r.status));
  }, [rentals]);

  const selectedVehicle = useMemo(() => {
    return vehicles.find((v) => v.id === reservationForm.vehicleId);
  }, [vehicles, reservationForm.vehicleId]);

  const displayedVehicle = currentRental?.vehicles || selectedVehicle;
  const checkoutVehicleChoices = bookingFlowTestMode
    ? vehicles.filter((vehicle) => vehicle.id === BOOKING_FLOW_TEST_VEHICLE_ID)
    : vehicles.filter((vehicle) => vehicle.id !== BOOKING_FLOW_TEST_VEHICLE_ID);
  const overviewPickupDate = currentRental?.pickup_date || reservationForm.pickupDate;
  const overviewPickupTime = currentRental?.pickup_time || reservationForm.pickupTime;
  const overviewReturnDate = currentRental?.return_date || reservationForm.returnDate;
  const overviewReturnTime = currentRental?.return_time || reservationForm.returnTime;

  const [longQuote, setLongQuote] = useState(null);
  const longQuoteKey = JSON.stringify([selectedVehicle?.id, reservationForm.pickupDate, reservationForm.pickupTime, reservationForm.returnDate, reservationForm.returnTime]);
  useEffect(() => {
    const [id, pickup, pickupTime, end, endTime] = JSON.parse(longQuoteKey);
    if (!id || !pickup || !end || getCustomerBookingWindow(reservationForm, bookingPolicy).billableDays <= 30) return;
    let active = true;
    supabase.rpc('get_booking_quote', { p_vehicle_id: id, p_pickup_date: pickup, p_pickup_time: pickupTime, p_return_date: end, p_return_time: endTime })
      .then(({ data, error }) => {
        if (active) setLongQuote({ key: longQuoteKey, rate: data?.valid ? data.tax_rate : null, error: error?.message || data?.error });
      });
    return () => { active = false; };
  }, [longQuoteKey, bookingPolicy]);

  const availabilityKey = bookingAvailabilityKey(reservationForm);
  useEffect(() => {
    if (!session?.user?.id || !wizardOpen || inventoryStatus !== 'ready') return undefined;
    let active = true;
    const trip = { ...reservationForm };
    setBookingAvailability({ key: availabilityKey, status: 'loading', rows: [] });
    const timer = window.setTimeout(async () => {
      try {
        const rows = await fetchBookingAvailability(supabase, trip, withReadRetry);
        if (active) setBookingAvailability({ key: availabilityKey, status: 'ready', rows });
      } catch (error) {
        if (active) setBookingAvailability({ key: availabilityKey, status: 'error', rows: [], error: error.message });
      }
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [availabilityKey, availabilityAttempt, session?.user?.id, wizardOpen, inventoryStatus, vehicles]);

  const couponVehicleId = selectedVehicle?.id;
  const couponKey = JSON.stringify([bookingCoupon, couponVehicleId, reservationForm.pickupDate, reservationForm.returnDate, reservationForm.pickupTime, reservationForm.returnTime]);
  useEffect(() => {
    if (!bookingCoupon || !couponVehicleId || currentRental?.id) return;
    let active = true;
    const [code, vehicle, pickup, dropoff, pickupTime, dropoffTime] = JSON.parse(couponKey);
    supabase.rpc('get_booking_coupon_quote', { p_vehicle_id: vehicle, p_code: code, p_pickup_date: pickup, p_return_date: dropoff, p_pickup_time: pickupTime, p_return_time: dropoffTime })
      .then(({ data, error }) => {
        if (active) setBookingCouponResult({ key: couponKey, quote: data?.valid ? data : null, error: error?.message || data?.error });
      });
    return () => { active = false; };
  }, [bookingCoupon, couponVehicleId, currentRental?.id, couponKey]);
  const couponResult = bookingCouponResult?.key === couponKey ? bookingCouponResult : null;
  const standardEstimate = useMemo(() => {
    if (!selectedVehicle || !reservationForm.pickupDate || !reservationForm.returnDate) {
      return null;
    }

    const bookingWindow = getCustomerBookingWindow(reservationForm, bookingPolicy);
    const days = bookingWindow.billableDays;
    if (!bookingWindow.valid) return { invalid: true, days, error: bookingWindow.error, actualMinutes: bookingWindow.actualMinutes };

    const baseRentalTotal = Number(selectedVehicle.daily_rate || 0) * days;
    const under25 = isCustomerUnder25(profileForm.date_of_birth);
    const markupPercentage = under25 ? Number(under25Pricing.rental_markup_percentage || 0) : 0;
    const markupAmount = baseRentalTotal * markupPercentage / 100;
    const rentalTotal = baseRentalTotal + markupAmount;
    const taxRate = days <= 30 ? CT_SHORT_RENTAL_TAX_RATE : longQuote?.key === longQuoteKey ? longQuote.rate : null;
    if (!taxRate) return { invalid: true, days, error: longQuote?.key === longQuoteKey ? longQuote.error || 'Contact us for long-term pricing.' : 'Retrieving your long-term quote…' };
    const tourism = days <= 30 ? days : 0;
    const serviceFeeTotal = tourism + serviceFees.reduce((sum, fee) => sum + Number(fee.amount || 0), 0);
    const taxableServiceFeeTotal = serviceFees.filter((fee) => fee.taxable).reduce((sum, fee) => sum + Number(fee.amount || 0), 0);
    const serviceFeeTaxAmount = Math.round(taxableServiceFeeTotal * taxRate * 100) / 100;
    const taxAmount = Math.round((rentalTotal + taxableServiceFeeTotal) * taxRate * 100) / 100;
    const baseSecurityDeposit = Number(selectedVehicle.security_deposit || 0);
    const securityDeposit = under25
      ? calculateUnder25Deposit(baseSecurityDeposit, under25Pricing)
      : baseSecurityDeposit;

    return {
      days,
      actualMinutes: bookingWindow.actualMinutes,
      under25,
      baseRentalTotal,
      markupPercentage,
      markupAmount,
      rentalTotal,
      serviceFeeTotal,
      tourism,
      serviceFeeTaxAmount,
      taxRate,
      taxAmount,
      baseSecurityDeposit,
      securityDeposit,
      checkoutTotal: rentalTotal + serviceFeeTotal + taxAmount,
    };
  }, [selectedVehicle, reservationForm, profileForm.date_of_birth, under25Pricing, serviceFees, bookingPolicy, longQuote, longQuoteKey]);

  const couponQuote = couponResult?.quote;
  const tier = standardEstimate?.under25 ? 'under_25_' : '';
  const quotedRental = Number(couponQuote?.[tier ? 'under_25_rental_total' : 'base_rental_total']);
  const quotedTax = Number(couponQuote?.[tier + 'tax_amount']);
  const quotedDeposit = Number(couponQuote?.[tier + 'security_deposit']);
  const quotedTotal = Number(couponQuote?.[tier + 'total_due_today']);
  const estimate = couponQuote && standardEstimate ? {
    ...standardEstimate, rentalTotal: quotedRental, taxAmount: quotedTax, securityDeposit: quotedDeposit,
    serviceFeeTotal: quotedTotal - quotedDeposit - quotedTax - quotedRental,
    tourism: Number(couponQuote.tourism_surcharge), checkoutTotal: quotedTotal - quotedDeposit,
  } : standardEstimate;
  function changeBookingCoupon(code) {
    setBookingCoupon(code);
    setDiscountInput('');
    const target = new URL(window.location.href);
    if (code) target.searchParams.set('appliedCoupon', code);
    else target.searchParams.delete('appliedCoupon');
    window.history.replaceState(window.history.state, '', target);
  }
  const earlyCouponField = selectedVehicle && !bookingFlowTestMode && !currentRental && <div className="trip-coupon-entry">
    <label htmlFor="tripCouponCode">Coupon code (optional)</label><div><input id="tripCouponCode" value={discountInput} maxLength={24} onChange={event => setDiscountInput(event.target.value.toUpperCase().trim())}/>
    <button type="button" className="preview-secondary-button" disabled={!discountInput} onClick={() => changeBookingCoupon(discountInput)}>Apply</button>
    {bookingCoupon && <button type="button" className="preview-secondary-button" onClick={() => changeBookingCoupon('')}>Remove</button>}</div>
    {bookingCoupon && <small role="status">{couponQuote ? bookingCoupon + ' applied · Total due ' + money(couponQuote[tier + 'total_due_today']) : couponResult?.error || 'Checking coupon…'}</small>}
  </div>;

  const userEmail = session?.user?.email || '';
  const userName =
    profile?.full_name ||
    session?.user?.user_metadata?.full_name ||
    userEmail ||
    'Rent Me CT Customer';
  const clientGreetingName =
    profile?.full_name ||
    session?.user?.user_metadata?.full_name ||
    userEmail.split('@')[0] ||
    'there';
  const clientFirstName = clientGreetingName.trim().split(/\s+/)[0] || 'there';

  const currentRentalDocuments = useMemo(() => {
    if (!currentRental?.id) return [];
    return documents.filter((document) => document.rental_id === currentRental.id);
  }, [documents, currentRental?.id]);
  const reusableLicenseDocument = useMemo(() => latestDocument(documents, 'license'), [documents]);
  const currentInsurancePacket = useMemo(() => latestInsurancePacket(currentRentalDocuments), [currentRentalDocuments]);
  const currentInsuranceDocument = currentInsurancePacket?.representative
    ? { ...currentInsurancePacket.representative, status: currentInsurancePacket.status }
    : null;
  const currentRentalLicenseDocument = useMemo(() => latestDocument(currentRentalDocuments, 'license'), [currentRentalDocuments]);
  const documentsForActiveRental = useMemo(() => {
    const license = reusableLicenseDocument || currentRentalLicenseDocument;
    return [license, ...(currentInsurancePacket?.documents || [])].filter(Boolean);
  }, [currentInsurancePacket, currentRentalLicenseDocument, reusableLicenseDocument]);
  const currentRentalExtensions = useMemo(() => {
    if (!currentRental?.id) return [];
    return extensionRequests.filter((request) => request.rental_id === currentRental.id);
  }, [extensionRequests, currentRental?.id]);
  const currentEmergencyException = emergencyExceptions.find((item) =>
    item.rental_id === currentRental?.id && item.status === 'active'
  );
  const currentRentalReports = useMemo(() => {
    if (!currentRental?.id) return [];
    return reports.filter((report) => report.rental_id === currentRental.id);
  }, [reports, currentRental?.id]);
  const latestOpenReturnReport = useMemo(() => {
    const activeReport = currentRentalReports.find((report) =>
      !['resolved', 'closed', 'completed'].includes(String(report.status || 'open').toLowerCase())
    );
    if (activeReport) return activeReport;

    return reports.find((report) =>
      !['resolved', 'closed', 'completed'].includes(String(report.status || 'open').toLowerCase())
    );
  }, [currentRentalReports, reports]);
  const pendingExtension = currentRentalExtensions.find((request) => request.status === 'pending');
  const pendingSameVehicleExtension = pendingExtension?.request_kind !== 'switch_car_continuation' ? pendingExtension : null;
  const approvedUnpaidExtension = currentRentalExtensions.find((request) => request.status === 'approved_pending_payment');
  const openExtensionRequest = pendingExtension || approvedUnpaidExtension;
  const tripChangeLabel = openExtensionRequest?.request_kind === 'switch_car_continuation' ? 'Vehicle swap' : 'Extension';
  const extensionInsurancePacket = openExtensionRequest ? latestInsurancePacket(currentRentalDocuments, openExtensionRequest.id) : null;
  const extensionInsuranceDocument = extensionInsurancePacket?.representative
    ? { ...extensionInsurancePacket.representative, status: extensionInsurancePacket.status, coverageComplete: extensionInsurancePacket.coverageComplete }
    : null;
  const extensionInsuranceUploaded = isUsableInsurancePacket(extensionInsurancePacket);
  const extensionInsuranceRequired = Boolean(openExtensionRequest && !extensionInsuranceUploaded);
  const latestExtensionStatus = [...currentRentalExtensions]
    .sort((a, b) => new Date(b.updated_at || b.created_at || 0) - new Date(a.updated_at || a.created_at || 0))[0];
  const approvedOnRental = latestExtensionStatus?.status === 'approved';
  const paidSwitchContinuation = extensionRequests.find((request) =>
    request.status === 'activated' &&
    request.request_kind === 'switch_car_continuation' &&
    request.replacement_rental_id
  );
  const switchContinuationRental = rentals.find((rental) => rental.id === paidSwitchContinuation?.replacement_rental_id);

  const licenseRejected = reusableLicenseDocument?.status === 'rejected';
  const insuranceRejected = currentInsurancePacket?.status === 'rejected';
  const licenseUploaded = isUsableDocument(reusableLicenseDocument);
  const insuranceUploaded = isUsableInsurancePacket(currentInsurancePacket);
  const documentsRejected = licenseRejected || insuranceRejected;
  const missingRequiredDocuments = !licenseUploaded || !insuranceUploaded;
  const hasCompletedRental = previousRentals.some((rental) => rental.status === 'completed');
  function recordReceiptEmail(email) {
    setRentals(previous => previous.map(rental => rental.id === currentRental.id
      ? {...rental, rental_receipt_destinations: {email}} : rental));
    window.scrollTo(0,0);
  }
  const agreementSigned = Boolean(currentRental?.agreement_signed);
  useEffect(() => {
    setAgreementChecked(false);
    setSignatureImageData('');
    setAgreementError('');
  }, [currentRental?.id, currentRental?.agreement_signed, currentRental?.agreement_version, currentRental?.return_date, currentRental?.return_time]);

  const paymentPaid = currentRental?.payment_status === 'paid';
  const pickupAvailable = paymentPaid && agreementSigned && !currentRental?.merchant_id &&
    ['document_review','approved','ready_for_pickup'].includes(currentRental?.status);
  const [paymentCheck,setPaymentCheck] = useState(null);
  const livePayment = paymentCheck?.rentalId === currentRental?.id ? paymentCheck?.data : null;
  const checkingPayment = useRef(false);
  async function checkBookingPayment(manual=false) {
    const rentalId=currentRental?.id;
    if (!rentalId) return;
    if (checkingPayment.current) {
      if (manual) notify('Checking your payment status…');
      return;
    }
    checkingPayment.current=true;
    try {
      const {data,error}=await supabase.rpc('my_booking_payment_status',{p_rental_id:rentalId});
      if(error || !data) throw new Error();
      if(data.payment!==currentRental.payment_status || Boolean(data.signed)!==agreementSigned) {
        const result=await supabase.from('rentals').select('*, vehicles(*)').eq('id',rentalId).single();
        if(result.error || !result.data) throw new Error();
        setRentals(rows=>rows.map(row=>row.id===rentalId ? {...row,...result.data} : row));
      }
      setPaymentCheck({rentalId,data});
      if(manual) {
        setAgreementError('');
        notify(data.payment==='paid' ? 'Payment received. No further booking payment is needed.'
          : bookingRequestId && data.requestId!==bookingRequestId ? 'This payment link has changed or expired. Please request an updated link.'
          : data.pending ? 'Your payment is still open. If you just paid, wait for confirmation.'
          : data.requestId ? 'Your payment request is available in the Payment section.'
          : 'No payment is processing. You can continue your booking.');
      }
    } catch {
      if(manual) notify('Unable to confirm payment. Please check again before paying.','error');
    } finally { checkingPayment.current=false; }
  }
  useEffect(()=>{
    if(!currentRental?.id || !portalDataReady || paymentPaid || !(bookingPreviewCheckoutMode || agreementModalOpen || wizardOpen || activeTab === 'payment')) return;
    const refresh=()=>{ if(!document.hidden) void checkBookingPayment(); };
    refresh();
    const timer=window.setInterval(refresh,10000);
    window.addEventListener('focus',refresh);
    return ()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh);};
  },[currentRental?.id,portalDataReady,paymentPaid,agreementSigned,bookingPreviewCheckoutMode,agreementModalOpen,wizardOpen,activeTab]);

  const paymentPartiallyPaid = ['partially_paid', 'partial'].includes(String(currentRental?.payment_status || '').toLowerCase());
  const [accountSnapshot, setAccountSnapshot] = useState(null);
  useEffect(() => {
    let active = true;
    setAccountSnapshot(null);
    if (currentRental?.id) supabase.rpc('get_rental_account', { p_rental_id: currentRental.id }).then(({ data, error }) => {
      if (active && !error) setAccountSnapshot({ ...data, rental_id: currentRental.id });
    });
    return () => { active = false; };
  }, [currentRental?.id, currentRental?.updated_at, currentRental?.payment_status, rentalCharges, extensionRequests]);
  const currentAccount = accountSnapshot?.rental_id === currentRental?.id ? accountSnapshot : null;
  const currentRentalInvoiceTotal = currentAccount ? Number(currentAccount.invoice_total) : currentRental
    ? Number(currentRental.rental_total || 0)
      + Number(currentRental.service_fee_total || 0)
      + Number(currentRental.tax_amount || 0)
      + Number(currentRental.security_deposit || 0)
    : 0;
  const currentRentalBalanceCharges = rentalCharges.filter((charge) =>
    charge.rental_id === currentRental?.id && charge.charge_type === 'rental_amendment'
  );
  const currentOpenRentalBalance = [...currentRentalBalanceCharges]
    .filter((charge) => ['pending', 'checkout_open', 'failed'].includes(String(charge.status || '').toLowerCase()))
    .sort((left, right) => new Date(right.updated_at || right.created_at || 0) - new Date(left.updated_at || left.created_at || 0))[0];
  const initialRentalPayment = currentRental?.paid_at
    ? Number(currentRental.payment_amount_cents || 0) / 100
    : 0;
  const paidRentalBalancePayments = currentRentalBalanceCharges
    .filter((charge) => String(charge.status || '').toLowerCase() === 'paid')
    .reduce((sum, charge) => sum + Number(charge.payment_amount_cents || Math.round(Number(charge.total_amount || 0) * 100)) / 100, 0);
  const calculatedRentalPaidToDate = Math.min(
    currentRentalInvoiceTotal,
    Math.max(0, initialRentalPayment + paidRentalBalancePayments + currentRentalExtensions.filter((e) => e.request_kind === 'same_vehicle_extension' && e.status === 'activated' && e.payment_status === 'paid').reduce((sum, e) => sum + Number(e.payment_amount_cents != null ? e.payment_amount_cents / 100 : e.extension_total_amount || 0), 0)),
  );
  const currentRentalBalanceDue = currentAccount ? Number(currentAccount.balance_due)
    : Number(currentOpenRentalBalance?.total_amount ?? Math.max(0, currentRentalInvoiceTotal - calculatedRentalPaidToDate));
  const currentRentalPaidToDate = currentAccount ? Number(currentAccount.net_paid) : Math.max(0, currentRentalInvoiceTotal - currentRentalBalanceDue);
  const remainingRentalBalance = currentRentalBalanceDue;
  const netRentalPaid = currentRentalPaidToDate;
  const [chargeCheck, setChargeCheck] = useState(null);
  useEffect(() => {
    const id = currentRental?.id, owner = session?.user?.id;
    if (!id || !owner || !portalDataReady || !(bookingPreviewCheckoutMode || ['payment','overview'].includes(activeTab) || wizardOpen)) return;
    let active = true, running = false, queued = false;
    function chargeAdded(event) {
      if (event.detail && event.detail !== id) return;
      setStatementRevision(n=>n+1);
      setChargeCheck(null);
      if (running) queued = true;
      else refreshCharges();
    }
    async function refreshCharges() {
      if (running || document.hidden) return;
      running = true;
      try {
        const result = await withReadRetry(() => supabase.from('rental_charge_items')
          .select('*').eq('user_id',owner).eq('rental_id',id).order('created_at',{ascending:false}), 'Additional charges');
        if (!active) return;
        if (result.error || !result.data) throw Error();
        if (queued) return;
        setChargeCheck({id, rows:result.data});
      } catch {
        if (active) setChargeCheck({id, failed:true});
      } finally {
        running = false;
        if (active && queued) { queued = false; void refreshCharges(); }
      }
    }
    refreshCharges();
    const timer = window.setInterval(refreshCharges,15000);
    window.addEventListener('rental-charge-added',chargeAdded);window.addEventListener('focus',refreshCharges);
    return () => { active=false; window.clearInterval(timer); window.removeEventListener('rental-charge-added',chargeAdded);window.removeEventListener('focus',refreshCharges); };
  }, [currentRental?.id,session?.user?.id,portalDataReady,bookingPreviewCheckoutMode,activeTab,wizardOpen,paymentPaid]);
  const checkedCharges = chargeCheck?.id === currentRental?.id ? chargeCheck : null;
  const currentRentalAdditionalCharges = (checkedCharges?.rows || rentalCharges).filter((charge) =>
    charge.rental_id === currentRental?.id
      && !charge.included_in_initial_payment
      && !['rental_amendment', 'rental_installment'].includes(charge.charge_type)
  );
  const bill = bookingBalance(currentRental?.id, paymentPaid ? 0 : remainingRentalBalance,
    currentRentalAdditionalCharges, paymentPaid ? null : livePayment?.amount,
    !paymentPartiallyPaid && !currentRental?.merchant_id && !livePayment?.requestId &&
      ['pending','documents_needed','document_review','approved','ready_for_pickup'].includes(currentRental?.status));
  bill.checking = Boolean(currentRental?.id && !checkedCharges && !currentRental.merchant_id);
  bill.failed = checkedCharges?.failed;
  const checkoutDeadline = checkoutExpiresAt ? new Date(checkoutExpiresAt).getTime() : 0;
  const checkoutSecondsRemaining = checkoutDeadline
    ? Math.max(0, Math.ceil((checkoutDeadline - checkoutNow) / 1000))
    : null;
  const checkoutExpired = checkoutSecondsRemaining === 0 && !paymentPaid && !paymentPartiallyPaid;
  const checkoutHoldActive = Boolean(
    checkoutIntent && checkoutDeadline && !paymentPaid && !paymentPartiallyPaid
  );
  const watchedBookingId = pendingBookingId || getBookingIdFromUrl();
  const watchedRental = useRef(null);
  useEffect(() => {
    if (currentRental?.id && checkoutHoldActive) watchedRental.current = {booking:watchedBookingId, id:currentRental.id};
  }, [currentRental?.id, checkoutHoldActive, watchedBookingId]);
  useEffect(() => {
    if (!checkoutHoldActive || releasedCheckout) return;
    const rentalId = adminBookingRentalId || (watchedRental.current?.booking === watchedBookingId && watchedRental.current.id);
    if (!watchedBookingId && !rentalId) return;
    let active = true, reading = false;
    function release() {
      if (!active) return;
      setReleasedCheckout(true);
      setCheckoutExpiresAt(null);
      setWizardOpen(false);
      clearSavedBookingStorage();
    }
    async function refreshHold() {
      if (reading || document.hidden) return;
      reading = true;
      try {
        const result = watchedBookingId
          ? await supabase.rpc('get_website_pending_booking', {p_booking_id: watchedBookingId})
          : await supabase.from('rentals').select('status').eq('id',rentalId).eq('user_id',session.user.id).maybeSingle();
        if (!result.error && (watchedBookingId ? result.data?.[0]?.status === 'expired' : !result.data || result.data.status === 'cancelled')) release();
      } finally { reading = false; }
    }
    if (!watchedBookingId && !session?.user?.id) return;
    void refreshHold();
    const poll = window.setInterval(refreshHold, 5000);
    document.addEventListener('visibilitychange',refreshHold);
    return () => { active=false; window.clearInterval(poll); document.removeEventListener('visibilitychange',refreshHold); };
  }, [checkoutHoldActive, releasedCheckout, watchedBookingId, adminBookingRentalId, currentRental?.id, session?.user?.id]);
  const identityStatus = profile?.identity_verification_status || 'unverified';
  const identityErrorCode = profile?.identity_verification_error_code || '';
  const merchantIdentityVerified = customerMerchantIdentity(currentRental, merchantVerification);
  const identityVerified = currentRental?.merchant_id ? merchantIdentityVerified : identityStatus === 'verified';
  useEffect(() => {
    let active = true;
    setMerchantVerification(null);
    if (!currentRental?.id || !currentRental?.merchant_id) return;
    supabase.rpc('get_customer_merchant_verification', { p_rental_id: currentRental.id }).then(({ data, error }) => {
      if (active && !error) setMerchantVerification(data);
    });
    return () => { active = false; };
  }, [currentRental?.id, currentRental?.merchant_id, currentRental?.updated_at]);
  useEffect(() => {
    if (identityStatus !== 'processing' || identitySaving || checkoutExpired || !portalDataReady || (!checkoutIntent && !wizardOpen)) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void callStripeIdentity('get_identity_verification', false);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [identityStatus, identitySaving, checkoutExpired, portalDataReady, checkoutIntent, wizardOpen]);
  const identityPhoneKey = session?.user?.id && 'rentmect_identity_phone_wait:' + session.user.id;
  useEffect(() => {
    if (!desktopIdentity || !identityPhoneKey) { setPhoneWait(null); return; }
    try {
      const saved = JSON.parse(sessionStorage.getItem(identityPhoneKey));
      setPhoneWait(saved?.sentAt > Date.now() - 3600000 ? saved : null);
    } catch { setPhoneWait(null); }
  }, [desktopIdentity, identityPhoneKey]);

  useEffect(() => {
    if (!phoneWait || phoneWait.userId !== session?.user?.id || !identityPhoneKey || !desktopIdentity || !portalDataReady || checkoutExpired) return;
    let active = true;
    let checking = false;
    const userId = session.user.id;
    async function check() {
      if (checking || document.hidden) return;
      checking = true;
      try {
        const { data, error } = await supabase.from('profiles')
          .select('identity_verification_status,identity_verification_error_code')
          .eq('id', userId).single();
        if (!active || error || !data) return;
        setProfile(current => current?.id === userId ? { ...current, ...data } : current);
        if (data.identity_verification_status === 'verified') {
          sessionStorage.removeItem(identityPhoneKey);
          setPhoneWait(null);
          setPreviewCheckoutSection(current => current === 'identity' ? 'documents' : current);
          setWizardStep(current => current === 2 ? 3 : current);
          await loadPortalData(userId, { silent: true });
        } else if (Date.now() - phoneWait.sentAt > 3600000 || ['canceled','redacted'].includes(data.identity_verification_status)) {
          sessionStorage.removeItem(identityPhoneKey);
          setPhoneWait(null);
        }
      } catch {
        // Keep waiting through a transient connection failure.
      } finally { checking = false; }
    }
    void check();
    const timer = window.setInterval(check, 6000);
    document.addEventListener('visibilitychange', check);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, [phoneWait, identityPhoneKey, desktopIdentity, portalDataReady, checkoutExpired]);
  const returnCountdown = getReturnCountdown(currentRental?.return_date, currentRental?.return_time, now);
  const returnConfirmationSent = Boolean(
    currentRental?.status === 'return_initiated' ||
    messages.some((message) =>
      message.rental_id === currentRental?.id &&
      message.sender_role === 'client' &&
      String(message.message || '').includes('RETURN CONFIRMATION')
    )
  );
  const phoneLockedForRental = ['approved', 'ready_for_pickup', 'active', 'overdue', 'return_initiated']
    .includes(currentRental?.status);
  const canManageTrip = ['active', 'overdue', 'return_initiated'].includes(currentRental?.status);
  const effectiveTripChangeChoice = tripChangeChoice || currentRental?.trip_change_intent || '';
  const showTripManager = Boolean(canManageTrip && (tripManagerOpen ?? Boolean(returnConfirmationSent || openExtensionRequest)));
  const mobileStatusItems = [
    currentRental
      ? {
        key: 'rental',
        tone: currentRental.status === 'return_initiated' ? 'success' : 'info',
        title: currentRental.status === 'return_initiated' ? 'Return confirmation sent' : prettyStatus(currentRental.status),
        text: currentRental.status === 'return_initiated'
          ? 'Rent Me CT has been notified. We will inspect the vehicle and close this rental.'
          : `Current vehicle: ${currentRental.vehicles?.name || 'Selected vehicle'}. Return ${formatRentalDate(currentRental.return_date, currentRental.return_time)}.`,
      }
      : {
        key: 'setup',
        tone: hasCompletedRental ? 'success' : 'info',
        title: hasCompletedRental ? 'Ready for your next rental' : 'Finish your reservation',
        text: hasCompletedRental
          ? 'Your license and phone can stay on file. Choose new dates and upload insurance for the next rental.'
          : 'Complete the next guided step. We will keep each action clear as you go.',
      },
  ].filter(Boolean);
  const extensionWindow = getExtensionRequestWindow(currentRental, now);
  const extensionReturnValidation = validateExtensionReturn(currentRental, extensionForm, now);
  const extensionWorkflowStage = getExtensionWorkflowStage({
    choice: effectiveTripChangeChoice,
    pendingExtension,
    approvedExtension: approvedUnpaidExtension,
    latestExtension: latestExtensionStatus,
    insuranceDocument: extensionInsuranceDocument,
    preview: extensionPreview,
  });
  const [tripPanelChoice, setTripPanelChoice] = useState(null);
  const tripPanelKey = [currentRental?.id, effectiveTripChangeChoice, openExtensionRequest?.id, extensionWorkflowStage].join('/');
  const defaultTripPanel = approvedUnpaidExtension || extensionWorkflowStage === 'active' ? 'payment' :
    pendingExtension ? 'review' : 'request';
  const openTripPanel = tripPanelChoice?.key === tripPanelKey ? tripPanelChoice.panel : defaultTripPanel;
  function tripPanelProps(panel) {
    return { sectionKey: 'trip-' + panel, open: openTripPanel === panel,
      onOpen: () => setTripPanelChoice({ key: tripPanelKey, panel: openTripPanel === panel ? null : panel }) };
  }
  const selectedExtensionVehicle = extensionPreview?.recommended_vehicles?.find((vehicle) =>
    vehicle.id === selectedExtensionVehicleId
  ) || null;
  const displayedExtensionMode = openExtensionRequest?.request_kind === 'switch_car_continuation'
    ? 'switch'
    : extensionMode;
  const vehicleStepCompleted = Boolean(currentRental?.vehicle_id || currentRental?.vehicles);
  const allGuidedStepsComplete = Boolean(contactStepCompleted && vehicleStepCompleted && identityVerified && licenseUploaded && insuranceUploaded && agreementSigned && paymentPaid);

  useEffect(() => {
    if (!(resumeRentalId || adminBookingClaimed || (cars2BookingHandoff && bookingPreviewCheckoutMode)) || !portalDataReady || !currentRental?.id) return;
    if (initialUrlParams.get('section')==='payment' && !paymentPaid && contactStepCompleted && identityVerified) setPreviewCheckoutSection('payment');
    else if (!contactStepCompleted) setPreviewCheckoutSection('contact');
    else if (!identityVerified) setPreviewCheckoutSection('identity');
    else if (!licenseUploaded || !insuranceUploaded || (RentalTools && !agreementSigned && window.location.hash === '#drivers')) setPreviewCheckoutSection('documents');
    else if (!agreementSigned) setPreviewCheckoutSection('agreement');
    else setPreviewCheckoutSection('payment');
  }, [
    adminBookingClaimed,
    cars2BookingHandoff,
    bookingPreviewCheckoutMode,
    portalDataReady,
    currentRental?.id,
    contactStepCompleted,
    identityVerified,
    licenseUploaded,
    insuranceUploaded,
    agreementSigned,
  ]);

  useEffect(() => {
    if (!portalDataReady || !session?.user?.id || paymentReturnHandledRef.current) return undefined;
    const url = new URL(window.location.href);
    const paymentReturn = url.searchParams.get('payment');
    const extensionPaymentReturnId = url.searchParams.get('extension');
    // A Checkout Session return retains its URL until confirm_checkout succeeds so a retry can reconcile it.
    if (!paymentReturn || billingLink || stripeCheckoutSessionId) return undefined;

    paymentReturnHandledRef.current = true;
    url.searchParams.delete('payment');
    url.searchParams.delete('extension');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    if (!paymentPaid || agreementSigned) setPreviewCheckoutSection('payment');
    setActiveTab('overview');
    if (extensionPaymentReturnId) setTripManagerOpen(true);

    if (paymentReturn === 'stripe_cancelled') {
      if (extensionPaymentReturnId) {
        notify('Extension payment was not completed. Reopen Manage This Trip to pay the approved request before its deadline.', 'error');
        return undefined;
      }
      if (!bookingPreviewCheckoutMode) {
        setWizardStep(6);
        setWizardOpen(true);
      }
      notify('Stripe payment was not completed. Your progress is saved; press Pay With Stripe when you are ready.', 'error');
      return undefined;
    }

    if (extensionPaymentReturnId) {
      const returnedExtension = extensionRequests.find((request) => request.id === extensionPaymentReturnId);
      if (returnedExtension?.status === 'activated') {
        notify('Extension payment confirmed. Your new return date is active.', 'success');
        return undefined;
      }
      paymentReturnPendingRef.current = { type: 'extension', id: extensionPaymentReturnId };
      notify('Stripe returned successfully. Confirming your extension payment now…');
      const refreshExtension = () => reconcilePaymentTarget('extension', extensionPaymentReturnId, session.user.id);
      void refreshExtension();
      const refreshOne = window.setTimeout(refreshExtension, 1200);
      const refreshTwo = window.setTimeout(refreshExtension, 3500);
      const refreshThree = window.setTimeout(refreshExtension, 6500);
      return () => {
        window.clearTimeout(refreshOne);
        window.clearTimeout(refreshTwo);
        window.clearTimeout(refreshThree);
      };
    }

    if (paymentPaid) {
      notify(allGuidedStepsComplete ? 'Payment confirmed. Your booking is complete.' : 'Payment received. Please finish the remaining booking steps.', 'success');
      return undefined;
    }

    paymentReturnPendingRef.current = { type: 'rental' };
    if (!bookingPreviewCheckoutMode) {
      setWizardStep(6);
      setWizardOpen(true);
    }
    notify('Stripe returned successfully. Confirming your payment now…');

    const refreshRental = () => reconcilePaymentTarget('rental', currentRental?.id || '', session.user.id);
    void refreshRental();
    const refreshOne = window.setTimeout(refreshRental, 1200);
    const refreshTwo = window.setTimeout(refreshRental, 3500);
    return () => {
      window.clearTimeout(refreshOne);
      window.clearTimeout(refreshTwo);
    };
  }, [portalDataReady, session?.user?.id, bookingPreviewCheckoutMode, currentRental?.id]);

  useEffect(() => {
    const pendingReturn = paymentReturnPendingRef.current;
    if (!pendingReturn) return;
    if (pendingReturn.type === 'extension') {
      const paidExtension = extensionRequests.find((request) => request.id === pendingReturn.id);
      if (paidExtension?.status !== 'activated') return;
      paymentReturnPendingRef.current = null;
      setActiveTab('overview');
      notify('Extension payment confirmed. Your new return date is active.', 'success');
      return;
    }
    if (!paymentPaid) return;
    paymentReturnPendingRef.current = null;
    setWizardOpen(false);
    notify(allGuidedStepsComplete ? 'Payment confirmed. Your booking is complete.' : 'Payment received. Please finish the remaining booking steps.', 'success');
  }, [paymentPaid, extensionRequests]);

  useEffect(() => {
    if (!checkoutExpired || !session?.user?.id) return;
    const bookingId = pendingBookingId || getBookingIdFromUrl();
    if (!bookingId && !currentRental?.id) return;
    const expiryKey = `${bookingId || 'direct'}:${currentRental?.id || 'pending'}`;
    if (checkoutExpiryHandledRef.current === expiryKey) return;
    checkoutExpiryHandledRef.current = expiryKey;

    supabase.rpc('expire_customer_checkout_hold', {
      p_booking_id: bookingId || null,
      p_rental_id: currentRental?.id || null,
    }).then(({ error }) => {
      if (error) {
        console.warn('Could not release expired checkout hold', error.message);
        return;
      }
      if (currentRental?.id) {
        setRentals((current) => current.map((rental) =>
          rental.id === currentRental.id ? { ...rental, status: 'cancelled' } : rental
        ));
      }
      setCheckoutIntent(false);
      setCheckoutWizardStarted(false);
      setPendingBookingId('');
      setPendingVehicleId('');
      setPendingVehicleName('');
      setCheckoutExpiresAt(null);
      try {
        localStorage.removeItem('rentmect_pending_booking');
        localStorage.removeItem('rentMeCtBooking');
        localStorage.removeItem('pendingBooking');
        const url = new URL(window.location.href);
        url.searchParams.delete('booking');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      } catch {
        // The database release still succeeded even if local cleanup is blocked.
      }
      setWizardOpen(false);
      notify('Your vehicle hold expired. Return to the fleet page to start a new booking.');
    });
  }, [checkoutExpired, session?.user?.id, pendingBookingId, currentRental?.id]);
function getBookingIdFromUrl() {
    return new URLSearchParams(window.location.search).get('booking') || '';
  }

  async function loadAdminBookingHandoff(token) {
    setAdminBookingError('');
    const { data, error } = await supabase.rpc('get_manual_booking_handoff', { p_token: token });
    if (error || !data?.rental_id || !data?.vehicle) {
      setAdminBookingError(error?.message || 'This booking link is invalid or expired. Ask Rent Me CT to resend it.');
      setCheckoutIntent(false);
      return;
    }

    setAdminBookingHandoff(data);
    setAdminBookingRentalId(data.rental_id);
    setCheckoutIntent(true);
    setPreviewPage('checkout');
    setReservationForm((current) => ({
      ...current,
      vehicleId: data.vehicle_id,
      pickupDate: data.pickup_date,
      returnDate: data.return_date,
      pickupTime: data.pickup_time || '9:00 AM',
      returnTime: data.return_time || '9:00 AM',
    }));
    setVehicles((current) => current.some((vehicle) => vehicle.id === data.vehicle.id)
      ? current
      : [data.vehicle, ...current]);
  }

  function applyBookingDataToPortal(bookingData) {
    // Restoring an existing booking must never silently change the agreed dates.
    const pickupDate = bookingData.pickupDate || bookingData.pickup_date || '';
    const returnDate = bookingData.returnDate || bookingData.return_date || '';
    if (!pickupDate || !returnDate) return;

    const normalizedBooking = {
      pickupDate,
      returnDate,
      pickupTime: bookingData.pickupTime || bookingData.pickup_time || '9:00 AM',
      returnTime: bookingData.returnTime || bookingData.return_time || '9:00 AM',
      selectedVehicle:
        bookingData.selectedVehicle ||
        bookingData.selected_vehicle_name ||
        bookingData.vehicleName ||
        bookingData.vehicle_name ||
        '',
      selectedVehicleId:
        bookingData.selectedVehicleId ||
        bookingData.selected_vehicle_id ||
        bookingData.vehicleId ||
        bookingData.vehicle_id ||
        '',
      expiresAt: bookingData.expiresAt || bookingData.expires_at || '',
      status: bookingData.status || 'pending',
    };

    const hasBookingData =
      normalizedBooking.pickupDate ||
      normalizedBooking.returnDate ||
      normalizedBooking.selectedVehicle ||
      normalizedBooking.selectedVehicleId;

    if (!hasBookingData) return;

    setCheckoutIntent(true);
    if (normalizedBooking.expiresAt) setCheckoutExpiresAt(normalizedBooking.expiresAt);
    setReservationForm((prev) => ({
      ...prev,
      pickupDate: normalizedBooking.pickupDate || prev.pickupDate,
      returnDate: normalizedBooking.returnDate || prev.returnDate,
      pickupTime: normalizedBooking.pickupTime || prev.pickupTime,
      returnTime: normalizedBooking.returnTime || prev.returnTime,
    }));

    if (normalizedBooking.selectedVehicle) {
      setPendingVehicleName(normalizedBooking.selectedVehicle);
    }

    if (normalizedBooking.selectedVehicleId) {
      setPendingVehicleId(normalizedBooking.selectedVehicleId);
      setReservationForm((prev) => ({
        ...prev,
        vehicleId: normalizedBooking.selectedVehicleId,
      }));
    }

    try {
      localStorage.setItem('rentmect_pending_booking', JSON.stringify(normalizedBooking));
    } catch { /* Booking data remains available in memory and on the server. */ }
  }

  async function loadPendingBookingFromDatabase(bookingId, currentSession) {
    if (!bookingId) return;

    try {
      const { data, error } = await supabase.rpc('get_website_pending_booking', {
        p_booking_id: bookingId,
      });
      const pendingBooking = data?.[0];

      if (error) {
        notify(error.message || 'Could not load the saved booking.');
        loadSavedBookingFromWebsite();
        return;
      }

      if (!pendingBooking) return;

      const handoffExpiresAt = new URLSearchParams(window.location.search).get('holdExpires') || '';
      applyBookingDataToPortal({
        ...pendingBooking,
        expires_at: pendingBooking.expires_at || handoffExpiresAt,
      });

      if (pendingBooking.vehicle_id) {
        const { data: pendingVehicle } = await supabase
          .from('vehicles')
          .select('*')
          .eq('id', pendingBooking.vehicle_id)
          .maybeSingle();
        if (pendingVehicle) {
          setVehicles((current) => current.some((vehicle) => vehicle.id === pendingVehicle.id)
            ? current
            : [pendingVehicle, ...current]);
        }
      }

      if (currentSession?.user?.id) {
        await supabase.rpc('claim_customer_pending_booking', {
          p_booking_id: bookingId,
          p_vehicle_id: pendingBooking.vehicle_id || pendingVehicleId || reservationForm.vehicleId || null,
        });
      }
    } catch (error) {
      notify(error.message || 'Failed to load pending booking.');
      loadSavedBookingFromWebsite();
    }
  }

function loadSavedBookingFromWebsite() {
  if (resumeRentalId || merchantDocumentsRoute) return;
    try {
      const saved =
        localStorage.getItem('rentmect_pending_booking') ||
        localStorage.getItem('rentMeCtBooking') ||
        localStorage.getItem('pendingBooking');

      const params = new URLSearchParams(window.location.search);
      const parsed = saved ? JSON.parse(saved) : {};
      const explicitHandoff = Boolean(
        params.get('source') === 'cars2' ||
        params.get('preview') === '1' ||
        params.get('pickupDate') ||
        params.get('returnDate') ||
        params.get('selectedVehicleId') ||
        params.get('vehicleId')
      );

      if (!explicitHandoff && !isPendingBookingStillUsable(parsed)) {
        clearSavedBookingStorage();
        return;
      }

      applyBookingDataToPortal({
        pickupDate: params.get('pickupDate') || parsed.pickupDate || parsed.pickup_date || '',
        returnDate: params.get('returnDate') || parsed.returnDate || parsed.return_date || '',
        pickupTime: params.get('pickupTime') || parsed.pickupTime || parsed.pickup_time || '9:00 AM',
        returnTime: params.get('returnTime') || parsed.returnTime || parsed.return_time || '9:00 AM',
        selectedVehicle:
          params.get('selectedVehicle') ||
          parsed.selectedVehicle ||
          parsed.vehicleName ||
          parsed.vehicle_name ||
          '',
        selectedVehicleId:
          params.get('selectedVehicleId') ||
          params.get('vehicleId') ||
          parsed.selectedVehicleId ||
          parsed.selected_vehicle_id ||
          parsed.vehicleId ||
          parsed.vehicle_id ||
          '',
        expiresAt: params.get('holdExpires') || parsed.expiresAt || parsed.expires_at || '',
        status: parsed.status || 'pending',
      });
    } catch (error) {
      notify(error.message || 'Could not load saved booking.');
    }
  }

  function recordPortalResults(results) {
    const attemptedLabels = new Set(results.map(([label]) => label));
    const nextErrors = results
      .filter(([, result]) => Boolean(result?.error))
      .map(([label, result]) => ({
        label,
        message: userFacingPortalError(result.error, `${label} could not refresh.`),
      }));
    setPortalHealth((current) => ({
      refreshing: false,
      errors: [
        ...(current.errors || []).filter((item) => !attemptedLabels.has(item.label)),
        ...nextErrors,
      ],
      lastUpdated: new Date().toISOString(),
    }));
    return nextErrors;
  }

  function applyCustomerProfile(nextProfile) {
    if (!nextProfile) return;
    const legalName = splitLegalName(nextProfile.full_name);
    setProfile(nextProfile);
    setProfileForm({
      first_name: legalName.firstName,
      last_name: legalName.lastName,
      full_name: nextProfile.full_name || '',
      date_of_birth: nextProfile.date_of_birth || '',
      phone: nextProfile.phone || (session?.user?.phone_confirmed_at ? usLoginPhone(session.user.phone) : ''),
      intended_vehicle_use: nextProfile.intended_vehicle_use || '',
      email_marketing_opt_in: Boolean(nextProfile.email_marketing_opt_in && !nextProfile.email_marketing_unsubscribed_at),
      sms_transactional_opt_in: Boolean(nextProfile.sms_transactional_opt_in && !nextProfile.sms_transactional_opted_out_at),
    });
    setConfirmedBirthDate(nextProfile.date_of_birth || '');
    setPhoneVerified(Boolean(nextProfile.phone_verified));
  }

  useEffect(() => {
    if (inventoryStatus !== 'error' || !session?.user?.id) return;
    const timer = window.setTimeout(() => {
      if (document.visibilityState !== 'hidden' && navigator.onLine !== false) {
        void loadPortalSection('inventory', session.user.id, { force: true });
      }
    }, 15_000);
    return () => window.clearTimeout(timer);
  }, [inventoryStatus, session?.user?.id]);

  async function loadPortalSection(section, userId, { force = false } = {}) {
    if (!userId) return;
    if (!force && loadedPortalSectionsRef.current.has(section)) return;
    if (portalSectionLoadsRef.current.has(section)) return portalSectionLoadsRef.current.get(section);
    if (section === 'inventory') setInventoryStatus(current => current === 'ready' ? 'ready' : 'loading');
    setPortalHealth((current) => ({ ...current, refreshing: true }));

    const request = (async () => {
      let results = [];
      if (section === 'inventory') {
        let vehiclesQuery = supabase.from('vehicles').select('*');
        vehiclesQuery = BOOKING_FLOW_TEST_ENABLED
          ? vehiclesQuery.or(`published.eq.true,id.eq.${BOOKING_FLOW_TEST_VEHICLE_ID}`)
          : vehiclesQuery.eq('published', true);
        const vehiclesResult = await withReadRetry(() => vehiclesQuery.order('created_at', { ascending: false }), 'Fleet');
        if (vehiclesResult.data) {
          setVehicles(vehiclesResult.data);
          preloadVehicleImages(vehiclesResult.data);
        }
        results = [['Fleet', vehiclesResult]];
      } else if (section === 'billing') {
        const [serviceFeesResult, under25PricingResult, bookingPolicyResult] = await Promise.all([
          withReadRetry(() => supabase.from('service_fees').select('*').eq('active', true).order('created_at', { ascending: false }), 'Fees'),
          withReadRetry(() => supabase.from('under_25_pricing_settings').select('*').eq('id', true).maybeSingle(), 'Age-based pricing'),
          withReadRetry(() => supabase.rpc('get_public_booking_policy'), 'Booking rules'),
        ]);
        if (serviceFeesResult.data) setServiceFees(serviceFeesResult.data);
        if (under25PricingResult.data) setUnder25Pricing(under25PricingResult.data);
        if (bookingPolicyResult.data?.[0]) setBookingPolicy(bookingPolicyResult.data[0]);
        results = [['Fees', serviceFeesResult], ['Age-based pricing', under25PricingResult], ['Booking rules', bookingPolicyResult]];
      } else if (section === 'charges') {
        const result = await withReadRetry(() => supabase.from('rental_charge_items').select('*').eq('user_id', userId).order('created_at', { ascending: false }), 'Additional charges');
        if (result.data) setRentalCharges(result.data);
        results = [['Additional charges', result]];
      } else if (section === 'messages') {
        const result = await withReadRetry(() => supabase.from('rental_messages').select('*').eq('user_id', userId).order('created_at', { ascending: true }), 'Messages');
        if (result.data) setMessages(result.data);
        results = [['Messages', result]];
      } else if (section === 'documents') {
        const result = await withReadRetry(() => supabase.from('rental_documents').select('*').eq('user_id', userId).order('created_at', { ascending: false }), 'Documents');
        if (result.data) setDocuments(result.data);
        results = [['Documents', result]];
      } else if (section === 'extensions') {
        const result = await withReadRetry(() => supabase.from('rental_extension_requests').select('*, replacement_vehicle:vehicles!replacement_vehicle_id(name)').eq('user_id', userId).order('created_at', { ascending: false }), 'Extensions');
        if (result.data) setExtensionRequests(result.data);
        results = [['Extensions', result]];
      } else if (section === 'reports') {
        const result = await withReadRetry(() => supabase.from('vehicle_reports').select('*, rentals(*, vehicles(*))').eq('user_id', userId).order('created_at', { ascending: false }), 'Reports');
        if (result.data) setReports(result.data);
        results = [['Reports', result]];
      } else if (section === 'exceptions') {
        const result = await withReadRetry(() => supabase.rpc('get_my_rental_emergency_exceptions'), 'Rental exceptions');
        if (result.data) setEmergencyExceptions(result.data);
        results = [['Rental exceptions', result]];
      }
      const errors = recordPortalResults(results);
      if (section === 'inventory') setInventoryStatus(errors.length ? 'error' : 'ready');
      if (!errors.length) loadedPortalSectionsRef.current.add(section);
    })().catch((error) => {
      if (section === 'inventory') setInventoryStatus('error');
      setPortalHealth((current) => ({
        ...current,
        refreshing: false,
        errors: [
          ...(current.errors || []).filter((item) => item.label !== (section === 'inventory' ? 'Fleet' : section)),
          { label: section === 'inventory' ? 'Fleet' : section, message: userFacingPortalError(error, 'This section could not load.') },
        ],
      }));
    }).finally(() => portalSectionLoadsRef.current.delete(section));

    portalSectionLoadsRef.current.set(section, request);
    return request;
  }

  async function loadPortalData(userId, { silent = false } = {}) {
    if (!silent) setLoading(true);
    setPortalHealth((current) => ({ ...current, refreshing: true }));
    const [profileResult, rentalsResult, documentsResult, extensionsResult] = await Promise.all([
      withReadRetry(() => supabase.from('profiles').select('*').eq('id', userId).single(), 'Profile'),
      withReadRetry(() => supabase.from('rentals').select('*, vehicles(*), rental_receipt_destinations(email)').eq('user_id', userId).order('created_at', { ascending: false }), 'Rentals'),
      withReadRetry(() => supabase.from('rental_documents').select('*').eq('user_id', userId).order('created_at', { ascending: false }), 'Documents'),
      withReadRetry(() => supabase.from('rental_extension_requests').select('*, replacement_vehicle:vehicles!replacement_vehicle_id(name)').eq('user_id', userId).order('created_at', { ascending: false }), 'Extensions'),
    ]);

    applyCustomerProfile(profileResult.data);
    if (rentalsResult.data) setRentals(rentalsResult.data);
    if (documentsResult.data) setDocuments(documentsResult.data);
    if (extensionsResult.data) setExtensionRequests(extensionsResult.data);
    recordPortalResults([
      ['Profile', profileResult],
      ['Rentals', rentalsResult],
      ['Documents', documentsResult],
      ['Extensions', extensionsResult],
    ]);
    setPortalDataReady(true);
    if (!silent) setLoading(false);

    const hasOpenReservation = (rentalsResult.data || []).some((rental) =>
      BLOCKING_RENTAL_STATUSES.includes(String(rental.status || '').toLowerCase())
    );
    if (checkoutIntent || !hasOpenReservation) void loadPortalSection('inventory', userId);
    const secondarySections = ['billing', 'exceptions'];
    const loadSecondary = () => secondarySections.forEach((section) => {
      void loadPortalSection(section, userId);
    });
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(loadSecondary, { timeout: 700 });
    else window.setTimeout(loadSecondary, 0);
  }

  async function reconcilePaymentTarget(targetType, targetId, userId) {
    if (targetType === 'extension' && targetId) {
      const extensionResult = await withReadRetry(() =>
        supabase.from('rental_extension_requests').select('*, replacement_vehicle:vehicles!replacement_vehicle_id(name)').eq('id', targetId).eq('user_id', userId).single(),
        'Extensions',
      );
      if (extensionResult.data) {
        setExtensionRequests((current) => [extensionResult.data, ...current.filter((item) => item.id !== extensionResult.data.id)]);
      }
      const rentalResult = extensionResult.data?.rental_id
        ? await withReadRetry(() => supabase.from('rentals').select('*, vehicles(*), rental_receipt_destinations(email)').eq('id', extensionResult.data.rental_id).eq('user_id', userId).single(), 'Rentals')
        : { data: null, error: null };
      if (rentalResult.data) setRentals((current) => [rentalResult.data, ...current.filter((item) => item.id !== rentalResult.data.id)]);
      recordPortalResults([['Extensions', extensionResult], ['Rentals', rentalResult]]);
      return;
    }
    if (targetType === 'charge' && targetId) {
      const chargeResult = await withReadRetry(() =>
        supabase.from('rental_charge_items').select('*').eq('id', targetId).eq('user_id', userId).single(),
        'Additional charges',
      );
      if (chargeResult.data) setRentalCharges((current) => [chargeResult.data, ...current.filter((item) => item.id !== chargeResult.data.id)]);
      const rentalResult = chargeResult.data?.rental_id
        ? await withReadRetry(() =>
            supabase.from('rentals').select('*, vehicles(*), rental_receipt_destinations(email)').eq('id', chargeResult.data.rental_id).eq('user_id', userId).single(),
            'Rentals',
          )
        : { data: null, error: null };
      if (rentalResult.data) setRentals((current) => [rentalResult.data, ...current.filter((item) => item.id !== rentalResult.data.id)]);
      recordPortalResults([['Additional charges', chargeResult], ['Rentals', rentalResult]]);
      return;
    }
    const rentalResult = await withReadRetry(() =>
      targetId
        ? supabase.from('rentals').select('*, vehicles(*), rental_receipt_destinations(email)').eq('id', targetId).eq('user_id', userId).single()
        : supabase.from('rentals').select('*, vehicles(*), rental_receipt_destinations(email)').eq('user_id', userId).order('created_at', { ascending: false }),
      'Rentals',
    );
    if (rentalResult.data) {
      if (Array.isArray(rentalResult.data)) setRentals(rentalResult.data);
      else setRentals((current) => [rentalResult.data, ...current.filter((item) => item.id !== rentalResult.data.id)]);
    }
    recordPortalResults([['Rentals', rentalResult]]);
  }

  async function handleAuth(event) {
    event.preventDefault();
    setMessage('');
    const email = authForm.email.trim().toLowerCase();
    if (!email) {
      setMessage('Enter your email to continue.');
      return;
    }

    if (sendingEmailCode.current || checkingEmailCode.current || checkoutExpired) return;
    const retryAt = emailRetryTimes.current.get(email) || 0;
    if (Date.now() < retryAt) {
      setEmailRetryAt(retryAt);
      setEmailOtpSent(true);
      setMessage(`Check ${email} for your latest code. You can request another when the timer ends.`);
      return;
    }

    function startCooldown(seconds) {
      const deadline = Date.now() + seconds * 1000;
      emailRetryTimes.current.set(email, deadline);
      setEmailRetryAt(deadline);
    }

    sendingEmailCode.current = true;
    setEmailAuthBusy(true);
    setMessage(emailOtpSent ? 'Sending a new code…' : 'Sending your code…');
    try {
      const redirectUrl = new URL(window.location.href);
      redirectUrl.hash = '';
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: !adminBookingToken && !merchantDocumentsRoute && !phoneEnabled,
          emailRedirectTo: redirectUrl.toString(),
          data: {
            pending_booking: JSON.parse(localStorage.getItem('rentmect_pending_booking') || '{}'),
            pending_booking_id: pendingBookingId || getBookingIdFromUrl() || '',
          },
        },
      });
      if (error) {
        if (error.status === 429 || error.code === 'over_email_send_rate_limit') {
          const seconds = Number(error.message?.match(/(\d+)\s*seconds?/i)?.[1]);
          startCooldown(seconds || 30);
          setEmailOtpSent(true);
          setMessage(`Too many requests. Check ${email}, including spam, for your latest code or try again when the timer ends.`);
        } else {
          setMessage(`Couldn't send the email. ${error.message} Check the address and try again.`);
        }
        return;
      }
      startCooldown(30);
      setEmailOtp('');
      setEmailOtpSent(true);
      setMessage(`Code sent to ${email}. Enter the 8 digits from the newest email. If it hasn’t arrived, check spam.`);
    } catch {
      setMessage('Couldn’t send the code. Check your connection and try again.');
    } finally {
      sendingEmailCode.current = false;
      setEmailAuthBusy(false);
    }
  }

  async function updateEmailCode(value) {
    if (sendingEmailCode.current || checkingEmailCode.current || !emailOtpSent || checkoutExpired) return;
    const token = value.replace(/\D/g, '');
    if (token.length > 8) return;
    setEmailOtp(token);
    if (token.length !== 8) return;

    checkingEmailCode.current = true;
    setEmailAuthBusy(true);
    setMessage('Verifying email…');
    const email = authForm.email.trim().toLowerCase();
    try {
      const { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });

      if (error) {
        setEmailOtp('');
        const invalidCode = error.code === 'otp_expired' || /invalid|expired/i.test(error.message);
        setMessage(invalidCode
          ? 'That code is incorrect or expired. Enter all 8 digits from the newest email, or request a new code below.'
          : `Email verification failed. ${error.message} Try again or request a new code.`);
        return;
      }

      if (adminBookingToken) {
        const { data: claimed, error: claimError } = await supabase.rpc('claim_manual_booking_handoff', {
          p_token: adminBookingToken,
        });
        if (claimError || !claimed?.rental_id) {
          await supabase.auth.signOut();
          setSession(null);
          setAdminBookingClaimed(false);
          setEmailOtp('');
          setEmailOtpSent(false);
          setMessage(claimError?.message || 'That email is not attached to this booking. Use the email that received the link.');
          return;
        }
        setAdminBookingHandoff(claimed);
        setAdminBookingRentalId(claimed.rental_id);
        setAdminBookingClaimed(true);
        setPreviewPage('checkout');
        const guidedUrl = new URL(window.location.href);
        guidedUrl.searchParams.delete('adminBooking');
        guidedUrl.searchParams.set('adminRental', claimed.rental_id);
        guidedUrl.searchParams.set('adminPath', claimed.customer_path === 'returning' ? 'returning' : 'new');
        window.history.replaceState({}, '', `${guidedUrl.pathname}${guidedUrl.search}${guidedUrl.hash}`);
      }
      setEmailOtp('');
      setEmailOtpSent(false);
      if (data?.session) setSession(data.session);
      setMessage('Email verified. Opening your booking checklist…');
    } catch (error) {
      setEmailOtp('');
      setMessage(error?.message || 'Email verification failed. Please try again.');
    } finally {
      checkingEmailCode.current = false;
      setEmailAuthBusy(false);
    }
  }

  async function signOut() {
    setPhoneMode('');
    await supabase.auth.signOut();
    setSession(null);
    if (merchantDocumentsRoute) return;
    if (adminBookingRentalId && !adminBookingToken) {
      const url = new URL(window.location.href);
      url.searchParams.delete('adminRental');
      url.searchParams.delete('adminPath');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      setAdminBookingHandoff(null);
      setAdminBookingRentalId('');
      setAdminBookingClaimed(false);
      setCheckoutIntent(false);
    }
  }

  async function saveProfileDetails(showSuccess = true) {
    if (!session?.user?.id) return;

    if (!hasFirstAndLastName(profileForm.full_name) || !profileForm.intended_vehicle_use.trim()) {
      notify('Add your full legal first and last name exactly as shown on your government ID, plus the intended vehicle use.');
      return null;
    }

    if (!isValidBirthDate(profileForm.date_of_birth)) {
      notify('Enter a real date of birth. Renters must be at least 21.');
      return null;
    }
    if (!birthDateConfirmed) {
      notify('Confirm that the birthday exactly matches your government ID.');
      return null;
    }
    let { data, error } = await supabase.rpc('save_customer_profile_contact_details', {
      p_full_name: profileForm.full_name,
      p_phone: profileForm.phone,
      p_address: null,
      p_date_of_birth: profileForm.date_of_birth,
      p_intended_vehicle_use: profileForm.intended_vehicle_use.trim(),
    });

    if (error) {
      if (isVerifiedActiveRentalPhoneLock(error) && profile?.phone) {
        setProfileForm((current) => ({
          ...current,
          phone: profile.phone,
          sms_transactional_opt_in: Boolean(profile.sms_transactional_opt_in),
        }));
        setPhoneCode('');
        setPhoneVerified(Boolean(profile.phone_verified));
        notify('This verified phone number is locked while your rental is active. We restored the verified number already on your account. Contact Rent Me CT if it must be changed.');
        return null;
      }
      notify(userFacingPortalError(error, 'Your renter details could not be saved. Please try again.'));
      return null;
    }

    if (!data) {
      notify('Profile saved, but the updated profile was not returned.');
      return null;
    }

    if (session.user.phone_confirmed_at && usLoginPhone(data.phone) &&
        usLoginPhone(data.phone) === usLoginPhone(session.user.phone) &&
        (!data.phone_verified || data.phone_verification_method === 'admin_in_person')) {
      const confirmation = await supabase.rpc('confirm_my_login_phone_contact');
      if (confirmation.error || !confirmation.data?.phone_verified) {
        notify('Could not confirm your sign-in phone for this booking. Please retry.');
        return null;
      }
      data = confirmation.data;
    }
    const { data: preferenceData, error: preferenceError } = await supabase.rpc('set_email_marketing_preference', {
      p_opt_in: Boolean(profileForm.email_marketing_opt_in),
    });

    let savedProfile = preferenceError ? data : (preferenceData || data);
    if (preferenceError) {
      setProfileForm((current) => ({ ...current, email_marketing_opt_in: false }));
      notify(`Your contact details were saved, but the optional email preference was not: ${preferenceError.message}`);
    }

    const { data: smsPreferenceData, error: smsPreferenceError } = await supabase.rpc('set_sms_transactional_preference', {
      p_opt_in: Boolean(profileForm.sms_transactional_opt_in),
      p_source: SMS_CONSENT_SOURCE,
      p_consent_version: SMS_CONSENT_VERSION,
      p_consent_text: SMS_CONSENT_TEXT,
    });

    if (smsPreferenceData) savedProfile = smsPreferenceData;
    if (smsPreferenceError) {
      notify(`Your contact details were saved, but the SMS preference was not: ${smsPreferenceError.message}`);
    }

    setProfile(savedProfile);
    setConfirmedBirthDate(savedProfile.date_of_birth || profileForm.date_of_birth);
    setPhoneVerified(Boolean(savedProfile.phone_verified));
    if (showSuccess && !preferenceError && !smsPreferenceError) notify('Profile and communication preferences saved.');
    return savedProfile;
  }

  function updateProfilePhone(nextPhone) {
    const savedPhone = normalizeUSPhone(profile?.phone);
    const nextNormalizedPhone = normalizeUSPhone(nextPhone);
    setWizardReminder(null);
    setPhoneCode('');
    setPhoneVerified(Boolean(
      profile?.phone_verified &&
      savedPhone &&
      nextNormalizedPhone === savedPhone
    ));
    setProfileForm((current) => ({
      ...current,
      phone: nextPhone,
      sms_transactional_opt_in: false,
    }));
  }

  const savingPhoneDetails = useRef(false);
  async function sendPhoneCode() {
    if (savingPhoneDetails.current) return;
    if (!normalizeUSPhone(profileForm.phone)) {
      notify('Enter a valid 10-digit US phone number to receive the verification code.');
      return;
    }

    savingPhoneDetails.current = true;
    setPhoneCode('');
    setSendingCode(true);
    try {
      // Twilio Verify only sends to the phone stored on the authenticated profile.
      // Save the form first so a new or corrected number cannot dead-end behind the
      // removed Save Profile button.
      const savedProfile = await saveProfileDetails(false);
      if (!savedProfile) return;

      const savedPhone = normalizeUSPhone(savedProfile.phone);
      if (!savedPhone) {
        notify('Your phone number could not be saved. Check it and try again.');
        return;
      }
      if (savedProfile.phone_verified && (savedProfile.phone_verification_method !== 'admin_in_person' || staffConfirmedApplies)) {
        setPhoneVerified(true);
        return true;
      }

      const { data, error } = await supabase.functions.invoke('send-phone-code', {
        body: { phone: savedPhone },
      });
      if (error) {
        notify(await functionInvokeErrorMessage(error, 'Failed to send verification code.'));
        return;
      }
      if (data?.sent === false || data?.error) {
        notify(data.error || 'Failed to send verification code.');
        return;
      }
      notify('Verification code sent. Enter the code from the text message below.', 'success');
    } catch (error) {
      notify(error?.message || 'Failed to send verification code.');
    } finally {
      savingPhoneDetails.current = false;
      setSendingCode(false);
    }
  }

  async function verifyPhoneCode(code) {
    if (checkingPhoneCode.current || sendingCode || !session?.user?.id) return false;
    checkingPhoneCode.current = true;
    setVerifyingCode(true);
    try {
      const { data, error } = await supabase.functions.invoke('check-phone-code', {
        body: {
          phone: normalizeUSPhone(profileForm.phone),
          code,
        },
      });
      if (error) {
        notify(await functionInvokeErrorMessage(error, 'Phone verification failed.'));
        return false;
      }

      if (data?.verified === true || data?.status === 'approved') {
        setPhoneVerified(true);

        const { data: updatedProfile, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single();
        if (profileError) {
          notify('Phone verified. Continuing securely…', 'success');
          return true;
        }
        if (updatedProfile) setProfile(updatedProfile);
        notify('Phone verified. Continuing…', 'success');
        return true;
      }
      notify(data?.error || 'That code is invalid or expired. Request a new code and try again.');
      return false;
    } catch (error) {
      notify(error?.message || 'Phone verification failed. Please try again.');
      return false;
    } finally {
      checkingPhoneCode.current = false;
      setPhoneCode('');
      setVerifyingCode(false);
    }
  }

  async function continuePreviewContact(options = {}) {
    if (!phoneVerified && options.phoneJustVerified !== true) {
      notify('Verify your phone number to continue.');
      return;
    }
    if (identityCorrectionTarget) {
      const savedProfile = await saveProfileDetails(false);
      if (!savedProfile) return;
      setIdentityCorrectionTarget('');
      setPreviewCheckoutSection('identity');
      notify('Your corrected identity details are saved. Your email and phone remain verified.', 'success');
      return;
    }
    if (!options.phoneJustVerified) {
      const savedProfile = await saveProfileDetails(false);
      if (!savedProfile) return;
    }
    const rental = currentRental || (await createReservationIfNeeded());
    if (!rental?.id) return;
    setPreviewCheckoutSection('identity');
  }

  async function createReservationIfNeeded() {
    if (checkoutExpired) {
      notify('Your vehicle hold expired. Return to the fleet page to start a new booking.');
      return null;
    }

    if (!session?.user?.id) return null;

    if (currentRental) return currentRental;
    if (!bookingFlowTestMode && (discountInput.trim() || (bookingCoupon && !couponQuote))) {
      notify(couponResult?.error || 'Apply or clear the coupon before continuing.');
      return null;
    }

    if (!isValidBirthDate(profileForm.date_of_birth)) {
      setWizardReminder({
        title: 'Confirm your date of birth',
        text: 'Return to the renter-details step and enter a valid date of birth.',
      });
      setWizardStep(0);
      setWizardOpen(true);
      return null;
    }

    if (!selectedVehicle) {
      setWizardReminder({
        title: 'Select a vehicle to continue',
        text: 'Choose one of the available vehicles shown below, then create the reservation.',
      });
      setWizardStep(1);
      setWizardOpen(true);
      return null;
    }

    if (!reservationForm.pickupDate || !reservationForm.returnDate || !reservationForm.pickupTime || !reservationForm.returnTime) {
      notify('Choose pickup date, return date, pickup time, and return time before continuing.');
      setWizardStep(1);
      return null;
    }

    const bookingId = pendingBookingId || getBookingIdFromUrl();
    if (!bookingId && !bookingFlowTestMode) {
      try {
        const rows = await fetchBookingAvailability(supabase, reservationForm, withReadRetry);
        const fresh = { key: bookingAvailabilityKey(reservationForm), status: 'ready', rows };
        setBookingAvailability(fresh);
        const decision = bookingAvailabilityDecision(fresh, reservationForm, selectedVehicle.id);
        if (!decision.available) {
          notify(decision.reason);
          setWizardStep(1);
          return null;
        }
      } catch (error) {
        notify(error.message || 'Availability could not be checked. Please retry.');
        setAvailabilityAttempt(value => value + 1);
        return null;
      }
    }

    if (!estimate || estimate.invalid) {
      notify(estimate?.error || `Rentals require at least ${Number(bookingPolicy.minimum_rental_days || 1)} rental day(s), ending at the same Eastern time.`);
      return null;
    }

    const { data: policyQuote, error: policyQuoteError } = await supabase.rpc('get_booking_quote', {
      p_vehicle_id: selectedVehicle.id,
      p_pickup_date: reservationForm.pickupDate,
      p_pickup_time: reservationForm.pickupTime,
      p_return_date: reservationForm.returnDate,
      p_return_time: reservationForm.returnTime,
    });
    if (policyQuoteError) {
      notify(policyQuoteError.message);
      return null;
    }
    if (!policyQuote?.valid) {
      notify(policyQuote?.error || 'These pickup and return times are not allowed.');
      setWizardStep(1);
      return null;
    }

    setReservationSaving(true);
    const reservationParams = {
      p_pickup_date: reservationForm.pickupDate,
      p_return_date: reservationForm.returnDate,
      p_pickup_time: reservationForm.pickupTime,
      p_return_time: reservationForm.returnTime,
    };
    const { data: lockedRental, error } = bookingFlowTestMode
      ? await supabase.rpc('create_booking_flow_test_rental', reservationParams)
      : bookingCoupon
        ? await supabase.rpc('book_trip_with_coupon', {
          ...reservationParams, p_booking_id: bookingId || null, p_phone: profileForm.phone || null,
          p_vehicle_id: selectedVehicle?.id || null, p_code: bookingCoupon,
        })
      : bookingId
        ? await supabase.rpc('convert_website_hold_to_rental', {
          p_booking_id: bookingId,
          p_customer_phone: profileForm.phone || null,
        })
        : await supabase.rpc('create_rental_with_lock', {
          p_vehicle_id: selectedVehicle.id,
          ...reservationParams,
        });
    setReservationSaving(false);

    if (error) {
      notify(error.message);
      return null;
    }

    const { data: reloadedRental, error: reloadError } = await supabase
      .from('rentals')
      .select('*, vehicles(*)')
      .eq('id', lockedRental.id)
      .single();

    const data = reloadError
      ? { ...lockedRental, vehicles: selectedVehicle }
      : reloadedRental;

    const rentalData = data;
    if (rentalData.checkout_expires_at) setCheckoutExpiresAt(rentalData.checkout_expires_at);
    if (String(rentalData.status || '').toLowerCase() === 'cancelled') {
      notify('Your vehicle hold expired. Return to the fleet page to start a new booking.');
      return null;
    }

    setRentals([rentalData, ...rentals]);
    if (bookingCoupon) changeBookingCoupon('');


    try {
      localStorage.removeItem('rentmect_pending_booking');
      localStorage.removeItem('rentMeCtBooking');
      localStorage.removeItem('pendingBooking');
    } catch {
      // ignore localStorage cleanup issue
    }

    return rentalData;
  }

  async function changeCheckoutDatesOrVehicle() {
    const bookingId = pendingBookingId || getBookingIdFromUrl();
    const abandonToken = new URLSearchParams(window.location.search).get('abandonToken') || '';
    if (bookingId || currentRental?.id) {
      setReservationSaving(true);
      const { error } = await supabase.rpc('abandon_website_checkout', {
        p_booking_id: bookingId || null,
        p_abandon_token: abandonToken || null,
        p_rental_id: currentRental?.id || null,
      });
      setReservationSaving(false);
      if (error) {
        notify(error.message || 'Your current checkout could not be released. Please retry.');
        return;
      }
    }

    try {
      localStorage.removeItem('rentmect_pending_booking');
      localStorage.removeItem('rentMeCtBooking');
      localStorage.removeItem('pendingBooking');
    } catch {
      // The server-side hold is already released.
    }
    navigateToFleet(reservationForm);
  }

  function startNewReservation() {
    setReservationForm({
      vehicleId: '',
      pickupDate: getTodayDateInputValue(),
      returnDate: getNextDateInputValue(getTodayDateInputValue()),
      pickupTime: '9:00 AM',
      returnTime: '9:00 AM',
    });
    setPendingVehicleName('');
    setPendingVehicleId('');
    setCheckoutIntent(false);
    setCheckoutWizardStarted(false);
    setAgreementChecked(false);
    setSignatureName(profileForm.full_name || '');
    setActiveTab('overview');
    setWizardStep(1);
    setWizardOpen(true);
  }

  function recordDocumentRows(rows) {
    const ids = new Set(rows.map((row) => row.id));
    const next = [...rows, ...currentDocuments.current.filter((row) => !ids.has(row.id))];
    currentDocuments.current = next;
    setDocuments(next);
    return next;
  }

  function reportUpload(key, bytes, total) {
    const percent = Math.min(100, Math.floor(bytes * 100 / Math.max(1, total)));
    setUploadProgress((prev) => prev[key] === percent ? prev : { ...prev, [key]: percent });
  }
  async function uploadAccessToken() {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data?.session?.access_token) throw new Error('Please sign in again to upload your documents.');
    return data.session.access_token;
  }

  async function uploadDocument(event, documentType, { createNew = false, extensionRequestId = null } = {}) {
    const file = event.target.files?.[0];
    if (!file || !session?.user?.id) return;
    const uploadBusyKey = extensionRequestId ? 'extensionInsurance' : documentType;
    const validationError = validateDocumentFile(file);
    if (validationError) {
      notify(validationError, 'error');
      event.target.value = '';
      return;
    }

    event.target.value = '';
    reportUpload(uploadBusyKey, 0, file.size);
    setDocumentUploadBusy((current) => ({ ...current, [uploadBusyKey]: true }));
    try {
      const rental = currentRental || (await createReservationIfNeeded());
      if (!rental?.id) throw new Error('Create a reservation before uploading documents.');
      const existingDocument = createNew ? null : documentType === 'license'
        ? latestDocument(currentDocuments.current, 'license')
        : latestDocument(currentDocuments.current.filter((doc) => doc.rental_id === rental.id), 'insurance');
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
      const path = `${session.user.id}/${documentType}/${crypto.randomUUID()}-${safeName}`;
      await transferRentalDocument(path, file, await uploadAccessToken(), (bytes) => reportUpload(uploadBusyKey, bytes, file.size));
      const { data, error } = existingDocument?.id
        ? await supabase.rpc('replace_customer_rental_document', { p_document_id: existingDocument.id, p_file_path: path })
        : await supabase.from('rental_documents').insert({
          user_id: session.user.id,
          rental_id: rental.id,
          document_type: documentType,
          file_path: path,
          status: 'pending_review',
          extension_request_id: extensionRequestId,
        }).select().single();
      if (error) throw error;
      const nextDocuments = recordDocumentRows([data]);
      await syncRentalDocumentReviewStatus(rental, nextDocuments);
      await maybeMarkReadyForPickup(rental, nextDocuments);
      notify(`${documentTypeLabel(documentType)} ${existingDocument ? 'replaced' : 'uploaded'}.`, 'success');
      if (wizardOpen && documentType === 'license' && wizardStep === 3) setWizardStep(4);
      if (wizardOpen && documentType === 'insurance' && wizardStep === 4) setWizardStep(5);
    } catch (error) {
      notify(error?.message || 'The upload could not be saved. Please retry.', 'error');
    } finally {
      setDocumentUploadBusy((current) => ({ ...current, [uploadBusyKey]: false }));
    }
  }

  async function uploadInsurancePacket(items, { extensionRequestId = null } = {}) {
    if (!session?.user?.id || !Array.isArray(items) || !items.length) return false;
    for (const item of items) {
      const validationError = validateDocumentFile(item.file);
      if (validationError) {
        notify(validationError, 'error');
        return false;
      }
    }
    const busyKey = extensionRequestId ? 'extensionInsurance' : 'insurance';
    const uploadedPaths = [];
    const totalBytes = items.reduce((sum, { file }) => sum + file.size, 0);
    let sentBytes = 0;
    reportUpload(busyKey, 0, totalBytes);
    setDocumentUploadBusy((current) => ({ ...current, [busyKey]: true }));
    try {
      const rental = currentRental || (await createReservationIfNeeded());
      if (!rental?.id) return false;
      const token = await uploadAccessToken();
      const prior = latestInsurancePacket(currentDocuments.current.filter(doc => doc.rental_id === rental.id), extensionRequestId);
      const packetId = prior && !prior.coverageComplete && prior.status !== 'rejected' ? prior.id : crypto.randomUUID();
      const rows = [];
      for (const [index, item] of items.entries()) {
        const safeName = item.file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
        const path = `${session.user.id}/insurance/${packetId}/${Date.now()}-${index}-${safeName}`;
        await transferRentalDocument(path, item.file, token, (bytes) => reportUpload(busyKey, sentBytes + bytes, totalBytes));
        sentBytes += item.file.size;
        uploadedPaths.push(path);
        rows.push({
          user_id: session.user.id,
          rental_id: rental.id,
          document_type: 'insurance',
          file_path: path,
          status: 'pending_review',
          extension_request_id: extensionRequestId,
          insurance_packet_id: packetId,
          insurance_coverage_type: item.coverageType,
        });
      }
      // A lost database response may still have committed. Never delete files once saving starts.
      uploadedPaths.length = 0;
      const { data, error } = await supabase.from('rental_documents').insert(rows).select();
      if (error) throw error;
      const nextDocuments = recordDocumentRows(data);
      await syncRentalDocumentReviewStatus(rental, nextDocuments);
      await maybeMarkReadyForPickup(rental, nextDocuments);
      const packet = latestInsurancePacket(nextDocuments.filter(doc => doc.rental_id === rental.id), extensionRequestId);
      if (packet?.coverageComplete) notify('Insurance coverage uploaded.', 'success');
      if (packet?.coverageComplete && !extensionRequestId && wizardOpen && wizardStep === 4) setWizardStep(5);
      return {missingCoverage: missingInsuranceCoverage(packet)};
    } catch (error) {
      if (uploadedPaths.length) await supabase.storage.from('rental-documents').remove(uploadedPaths);
      notify(error?.message || 'The insurance packet could not be uploaded.', 'error');
      return false;
    } finally {
      setDocumentUploadBusy((current) => ({ ...current, [busyKey]: false }));
    }
  }

  async function openDocument(document) {
    const directUrl = document.file_url || document.document_url || document.public_url || document.url;
    const path = document.file_path || document.storage_path || document.path;

    if (directUrl) {
      window.open(directUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    if (!path) {
      notify('No document file path found for this upload.');
      return;
    }

    const { data, error } = await supabase.storage
      .from('rental-documents')
      .createSignedUrl(path, 60 * 5);

    if (error) {
      notify(error.message);
      return;
    }

    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  async function replaceDocument(event, document) {
    const file = event.target.files?.[0];
    if (!file || !session?.user?.id || !document?.id) return;
    const validationError = validateDocumentFile(file);
    if (validationError) {
      notify(validationError, 'error');
      event.target.value = '';
      return;
    }

    const busyKey = `replace:${document.id}`;
    setDocumentUploadBusy((current) => ({ ...current, [busyKey]: true }));
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
      const existingPath = document.file_path || document.storage_path || document.path;
      const path = existingPath || `${session.user.id}/${document.document_type}/${Date.now()}-${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from('rental-documents')
      .upload(path, file, { upsert: true });

    if (uploadError) {
      notify(uploadError.message);
      return;
    }

    const { data, error } = await supabase.rpc('replace_customer_rental_document', {
      p_document_id: document.id,
      p_file_path: path,
    });

    if (error) {
      notify(error.message);
      return;
    }

    if (!data) {
      notify('Document replaced in storage, but the database row was not returned. Run the rental_documents table RLS policies.');
      return;
    }

    const nextDocuments = documents.map((item) => (item.id === data.id ? data : item));
    setDocuments(nextDocuments);
    await syncRentalDocumentReviewStatus(currentRental, nextDocuments);
    await maybeMarkReadyForPickup(currentRental, nextDocuments);
      notify(`${documentTypeLabel(document.document_type)} replaced and sent for review.`);
      if (event.target) event.target.value = '';
    } finally {
      setDocumentUploadBusy((current) => ({ ...current, [busyKey]: false }));
    }
  }

  async function syncRentalDocumentReviewStatus(rental, nextDocuments) {
    if (!rental?.id || !['documents_needed', 'document_review'].includes(rental.status)) return;

    const rentalDocuments = nextDocuments.filter((document) => document.rental_id === rental.id);
    const hasLicense = isUsableDocument(latestDocument(nextDocuments, 'license'));
    const hasInsurance = isUsableInsurancePacket(latestInsurancePacket(rentalDocuments));

    if (!hasLicense || !hasInsurance) return;

    const { data: updatedRental, error } = await supabase.rpc('sync_customer_rental_document_review_status', {
      p_rental_id: rental.id,
    });

    if (error) {
      notify(error.message);
      return;
    }

    const { data, error: reloadError } = await supabase
      .from('rentals')
      .select('*, vehicles(*)')
      .eq('id', updatedRental.id)
      .single();

    if (reloadError) {
      notify(reloadError.message);
      return;
    }

    setRentals((prev) => prev.map((item) => (item.id === data.id ? data : item)));
    notify('Documents uploaded. Your rental is now in document review.', 'success');
  }

  async function maybeMarkReadyForPickup(rentalOverride = currentRental, nextDocuments = documents) {
    if (!rentalOverride?.id) return;
    if (rentalOverride.status === 'ready_for_pickup') return;
    if (!['documents_needed', 'document_review', 'approved'].includes(rentalOverride.status)) return;

    const rentalDocuments = nextDocuments.filter((document) => document.rental_id === rentalOverride.id);
    const ready =
      identityVerified &&
      isApprovedDocument(latestDocument(nextDocuments, 'license')) &&
      isApprovedInsurancePacket(latestInsurancePacket(rentalDocuments)) &&
      Boolean(rentalOverride.agreement_signed) &&
      rentalOverride.payment_status === 'paid';

    if (!ready) return;

    const { data: updatedRental, error } = await supabase.rpc('mark_customer_rental_ready_for_pickup_if_eligible', {
      p_rental_id: rentalOverride.id,
    });

    if (error) {
      notify(error.message);
      return;
    }

    const { data, error: reloadError } = await supabase
      .from('rentals')
      .select('*, vehicles(*)')
      .eq('id', updatedRental.id)
      .single();

    if (reloadError) {
      notify(reloadError.message);
      return;
    }

    setRentals((prev) => prev.map((item) => (item.id === data.id ? data : item)));
    notify('All steps complete. Your rental is ready for pickup.', 'success');
  }

  async function signAgreement(image = signatureImageData) {
    if (agreementSaving) return;
    setAgreementError('');
    if (!session?.user?.id) {
      setAgreementError('Your session expired. Sign in again to finish signing.');
      return;
    }

    if (!agreementChecked) {
      notify('Check the agreement box first.');
      return;
    }

    if (!signatureName.trim()) {
      notify('Type your full legal name as your signature.');
      return;
    }

    if (!image) {
      notify('Use your typed signature or draw in the signature box.');
      return;
    }

    setAgreementSaving(true);
    try {
      const rental = currentRental || (await createReservationIfNeeded());
      if (!rental?.id) throw new Error('Could not load your reservation. Please retry or contact Rent Me CT.');
      const snapshot = buildAgreementWithDetails({
        agreementText: AGREEMENT_TEXT,
        profile: { ...profile, ...profileForm },
        email: userEmail,
        vehicle: selectedVehicle || rental?.vehicles,
        reservation: {
          pickupDate: rental.pickup_date || reservationForm.pickupDate,
          returnDate: rental.return_date || reservationForm.returnDate,
          pickupTime: rental.pickup_time || reservationForm.pickupTime,
          returnTime: rental.return_time || reservationForm.returnTime,
        },
        rental: agreementRental(rental),
        approvedExtension: approvedUnpaidExtension,
        pricingPeriods: currentAccount?.pricing_periods,
        extensionVehicle: vehicles.find((item) => item.id === approvedUnpaidExtension?.replacement_vehicle_id),
        signatureName: signatureName.trim(),
        signatureImageData: image,
      });
      const agreementHash = await sha256(snapshot);

      const { data: signedRental, error } = await supabase.rpc('sign_rental_agreement', {
        p_rental_id: rental.id,
        p_signature_name: signatureName.trim(),
        p_agreement_version: AGREEMENT_VERSION,
        p_agreement_snapshot: snapshot,
        p_agreement_hash: agreementHash,
        p_user_agent: navigator.userAgent,
        p_signature_data: image,
      });

      if (error) throw error;
      const signedRentalId = typeof signedRental === 'string' ? signedRental : signedRental?.id;
      if (!signedRentalId) throw new Error('The signed agreement was saved, but its rental reference was missing.');

      const { data: updatedRental, error: reloadError } = await supabase
        .from('rentals')
        .select('*, vehicles(*)')
        .eq('id', signedRentalId)
        .single();

      // The signature RPC committed successfully; a read failure must not invite a duplicate signature.
      const savedRental = updatedRental || (typeof signedRental === 'object' ? { ...rental, ...signedRental } : { ...rental, agreement_signed: true, agreement_snapshot: snapshot, agreement_version: AGREEMENT_VERSION, agreement_signature_name: signatureName.trim() });
      if (reloadError) console.warn('Signed agreement reload delayed', reloadError.message);
      setRentals((prev) => prev.some((r) => r.id === savedRental.id)
        ? prev.map((r) => (r.id === savedRental.id ? savedRental : r)) : [...prev, savedRental]);
      setAgreementModalOpen(false);
      setWizardReminder(null);
      setPreviewCheckoutSection('payment');
      const reviewExtension = approvedUnpaidExtension && !extensionInsuranceRequired;
      if (wizardOpen) setWizardStep(6);
      if (reviewExtension && !rental.merchant_id) reviewBilling(rental.id); else setActiveTab('overview');
      notify(reviewExtension ? 'Agreement signed. Review the extension and any other charges.' : savedRental.payment_status==='paid' ? 'Agreement signed. Payment already received.' : 'Agreement signed successfully. Review your payment next.', 'success');
      await maybeMarkReadyForPickup(savedRental);
    } catch (error) {
      console.error('Agreement signing failed', error);
      const message = customerSafeMessage(error?.message || 'The agreement could not be signed. Please try again.');
      void checkBookingPayment();
      setAgreementError(message);
      notify(message, 'error');
    } finally {
      setAgreementSaving(false);
    }
  }

  async function sendSupportMessage(event) {
    event.preventDefault();

    const text = supportText.trim();
    if (!text || !session?.user?.id || supportSending) return;

    setSupportSending(true);
    try {
      const { data, error } = await supabase
        .from('rental_messages')
        .insert({
          user_id: session.user.id,
          rental_id: currentRental?.id || null,
          sender_role: 'client',
          message: text,
          read_by_admin: false,
          read_by_client: true,
        })
        .select()
        .single();

      if (error) {
        notify(error.message);
        return;
      }

      setMessages((current) => [...current, data]);
      setSupportText('');
    } finally {
      setSupportSending(false);
    }
  }

  async function confirmReturn() {
    if (!session?.user?.id || !currentRental?.id) {
      notify('No active rental to return.');
      return;
    }

    const alreadySent = messages.some((message) =>
      message.rental_id === currentRental.id &&
      message.sender_role === 'client' &&
      String(message.message || '').includes('RETURN CONFIRMATION')
    );

    if (alreadySent) {
      notify('Return confirmation has already been sent to Rent Me CT.');
      return;
    }

    if (pendingSameVehicleExtension) {
      notify('Return confirmation is locked while Rent Me CT decides your extension request.');
      return;
    }

    if (!returnCountdown.canConfirm) {
      notify(`Return confirmation unlocks ${formatRentMeCtDateTime(returnCountdown.unlockAt)}.`);
      return;
    }

    setReturnSaving(true);
    const { data: returnedRental, error: statusError } = await supabase.rpc('initiate_customer_rental_return', {
      p_rental_id: currentRental.id,
    });

    if (statusError) {
      setReturnSaving(false);
      notify(statusError.message);
      return;
    }

    const { data: messageData, error: messageError } = await supabase
      .from('rental_messages')
      .insert({
        user_id: session.user.id,
        rental_id: currentRental.id,
        sender_role: 'client',
        message: `RETURN CONFIRMATION: Customer reports the vehicle was returned to ${RENTMECT_ADDRESS} on ${new Date().toLocaleString()}. Please inspect, verify mileage/fuel/condition, then mark the rental completed.`,
        read_by_admin: false,
        read_by_client: true,
      })
      .select()
      .single();
    setReturnSaving(false);
    setReturnConfirmationOpen(false);

    const { data: updatedRental, error: reloadError } = await supabase
      .from('rentals')
      .select('*, vehicles(*)')
      .eq('id', returnedRental.id)
      .single();

    if (reloadError) {
      notify(reloadError.message);
      return;
    }

    if (messageData) setMessages([...messages, messageData]);
    setRentals((prev) => prev.map((item) => (item.id === updatedRental.id ? updatedRental : item)));
    notify(messageError
      ? 'Return recorded. Rent Me CT was notified through the operations queue; the message thread could not refresh.'
      : 'Return reported. Rent Me CT will inspect the vehicle before closing the rental or releasing the deposit.', 'success');
  }

  async function chooseTripChange(choice) {
    if (!currentRental?.id || !['return', 'extend', 'exchange'].includes(choice)) return;
    setTripChangeChoice(choice);
    setExtensionPreview(null);
    setSelectedExtensionVehicleId('');
    setTripCoupon('');
    if (choice === 'extend') setExtensionMode('extend');
    if (choice === 'exchange') setExtensionMode('switch');

    const { data, error } = await supabase.rpc('set_customer_trip_change_intent', {
      p_rental_id: currentRental.id,
      p_intent: choice,
    });
    if (error) {
      notify(error.message);
      return;
    }
    if (data) {
      setRentals((current) => current.map((rental) =>
        rental.id === data.id ? { ...rental, trip_change_intent: data.trip_change_intent } : rental
      ));
    }
  }

  async function requestExtension(event) {
    event.preventDefault();
    if (!currentRental?.id) return;
    if (!extensionWindow.open) {
      notify(extensionWindow.message);
      return;
    }
    if (!extensionReturnValidation.valid) {
      notify(extensionReturnValidation.message);
      return;
    }

    const sameVehicleReadyForSubmission = extensionMode === 'extend' && extensionPreview?.same_vehicle_available;
    setExtensionSaving(true);

    if (sameVehicleReadyForSubmission) {
      const { data, error } = await supabase.rpc(tripCoupon ? 'request_trip_with_coupon' : 'request_customer_rental_extension', {
        p_rental_id: currentRental.id,
        p_requested_return_date: extensionForm.returnDate,
        p_requested_return_time: extensionForm.returnTime,
        p_customer_note: extensionForm.note,
        ...(tripCoupon ? { p_code: tripCoupon, p_vehicle: null, p_expected_total: extensionPreview.quote.extension_total_amount } : { p_expected_daily_rate: extensionPreview.quote?.daily_rate }),
      });
      setExtensionSaving(false);

      if (error) {
        setExtensionPreview(null);
        notify(error.message);
        return;
      }

      setExtensionRequests((prev) => [data, ...prev.filter((request) => request.id !== data.id)]);
      setExtensionForm((prev) => ({ ...prev, note: '' }));
      setExtensionPreview(null);
      setSelectedExtensionVehicleId('');
      notify('Extension request sent. Upload the new insurance declaration page next; admin approval stays locked until it is approved.', 'success');
      return;
    }

    const previewRpc = extensionMode === 'switch'
      ? 'preview_customer_vehicle_switch_continuation_v2'
      : 'preview_customer_rental_extension_v2';
    const { data: preview, error: previewError } = await supabase.rpc(tripCoupon ? 'preview_trip_coupon' : previewRpc, {
      ...(tripCoupon ? { p_switch: extensionMode === 'switch', p_code: tripCoupon } : {}),
      p_rental_id: currentRental.id,
      p_requested_return_date: extensionForm.returnDate,
      p_requested_return_time: extensionForm.returnTime,
    });

    if (previewError) {
      setExtensionSaving(false);
      notify(previewError.message);
      return;
    }

    setExtensionPreview(preview);
    setSelectedExtensionVehicleId('');

    if (extensionMode === 'switch') {
      setExtensionSaving(false);
      notify(preview?.recommended_vehicles?.length
        ? 'Choose an available replacement vehicle below to send the switch request.'
        : 'No replacement vehicle is available for that continuation window right now.');
      return;
    }

    if (!preview?.same_vehicle_available) {
      setExtensionSaving(false);
      notify('That vehicle is not available through the requested return time. Review the available alternatives below.');
      return;
    }
    setExtensionSaving(false);
    notify('This car is available for the requested extension. Review the estimate, then submit it for approval.', 'success');
  }

  async function cancelExtensionRequest() {
    if (!pendingExtension?.id) return;

    setExtensionSaving(true);
    const { data, error } = await supabase.rpc('cancel_customer_rental_extension', {
      p_extension_request_id: pendingExtension.id,
    });
    setExtensionSaving(false);

    if (error) {
      notify(error.message);
      return;
    }

    setExtensionRequests((prev) => prev.map((request) => (request.id === data.id ? data : request)));
    setExtensionPreview(null);
    setSelectedExtensionVehicleId('');
    notify(tripChangeLabel + ' request cancelled.', 'success');
  }

  async function askForExtensionAlternative(vehicle) {
    if (!currentRental?.id) return;
    if (!extensionWindow.open) {
      notify(extensionWindow.message);
      return;
    }
    setExtensionSaving(true);
    const { data, error } = await supabase.rpc(tripCoupon ? 'request_trip_with_coupon' : 'request_customer_vehicle_switch_continuation', {
      p_rental_id: currentRental.id,
      ...(tripCoupon ? { p_code: tripCoupon, p_vehicle: vehicle.id, p_expected_total: vehicle.quote.extension_total_amount } : { p_replacement_vehicle_id: vehicle.id }),
      p_requested_return_date: extensionForm.returnDate,
      p_requested_return_time: extensionForm.returnTime,
      p_customer_note: extensionForm.note,
    });
    setExtensionSaving(false);
    if (error) return notify(error.message);
    setExtensionRequests((prev) => [data, ...prev.filter((request) => request.id !== data.id)]);
    setExtensionPreview(null);
    setSelectedExtensionVehicleId('');
    notify(`Switch request sent for ${vehicle.name}. Your current rental return stays unchanged until a replacement is paid.`, 'success');
  }

  function openMaps() {
    if (!paymentPaid) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(RENTMECT_ADDRESS)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function resumeReservation(rentalId = currentRental.id, payment = false) {
    if (!rentalId) return;
    const url = new URL(window.location.pathname, window.location.origin);
    url.searchParams.set('preview','1');
    url.searchParams.set('resumeRental',rentalId);
    if (payment) url.searchParams.set('section','payment');
    window.location.assign(url.toString());
  }

  async function beginWizard() {
    if (allGuidedStepsComplete) {
      notify('Your reservation is complete.');
      return;
    }
    if (currentRental && (!paymentPaid || !allGuidedStepsComplete) && !currentRental.merchant_id && !approvedUnpaidExtension) return resumeReservation();
    if (session?.user?.id && (!currentRental || getNextGuidedStep() === 1)) {
      void loadPortalSection('inventory', session.user.id, { force: inventoryStatus === 'error' });
    }
    setNotice(null);
    setWizardStep(currentRental ? getNextGuidedStep() : 1);
    setWizardOpen(true);
  }

  function getNextGuidedStep() {
    if (!contactStepCompleted) return 0;
    if (!vehicleStepCompleted) return 1;
    if (!identityVerified) return 2;
    if (!licenseUploaded) return 3;
    if (!insuranceUploaded) return 4;
    if (!agreementSigned) return 5;
    if (!paymentPaid) return 6;
    return 0;
  }

  function openWizardAtStep(step) {
    setActiveTab('overview');
    setWizardStep(step);
    setWizardOpen(true);
  }

  function warmBookingPayment() {
    preloadStripe();
    if (!currentRental?.id || currentRental.merchant_id || bookingFlowTestMode) return;
    void supabase.functions.invoke('stripe-web-hook', {body: {
      action:'prepare_booking_checkout', rentalId:currentRental.id, returnUrl:window.location.href,
    }}).catch(() => {}); // Final checkout retries preparation on demand.
  }

  async function callStripeIdentity(action, redirectToStripe = false, retryTransientReturn = true) {
    if (!session?.access_token || identitySaving) return null;
    setIdentitySaving(true);
    try {
      const returnUrl = new URL(window.location.pathname, window.location.origin);
      returnUrl.searchParams.set('identity', 'return');
      if (bookingPreviewCheckoutMode) {
        returnUrl.searchParams.set('preview', '1');
        for (const key of ['booking', 'source', 'adminRental', 'adminPath', 'resumeRental', 'bookingRequest']) {
          const value = initialUrlParams.get(key);
          if (value) returnUrl.searchParams.set(key, value);
        }
      }
      const preparePayment = action === 'create_identity_verification' && redirectToStripe &&
        bookingPreviewCheckoutMode && (cars2BookingHandoff || resumeRentalId) && !adminBookingRentalId && currentRental?.id;
      if (preparePayment) preloadStripe();
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/stripe-web-hook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action,
          ...(preparePayment ? {rentalId:currentRental.id, presentation:'inline'} : {}),
          returnUrl: returnUrl.toString(),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || data?.error) {
        notify(data?.error || `Stripe Identity could not be opened (${response.status}). Try again.`);
        return null;
      }
      let errorCode = data.errorCode || null;
      if (!errorCode && data.status === 'requires_input') {
        const { data: saved } = await supabase.from('profiles').select('identity_verification_error_code').eq('id', session.user.id).single();
        errorCode = saved?.identity_verification_error_code || null;
      }
      setProfile((current) => current ? {
        ...current,
        identity_verification_status: data.status,
        identity_verification_error_code: errorCode,
      } : current);
      if (data.verified) {
        notify('Stripe Identity verification is complete.', 'success');
        await loadPortalData(session.user.id, { silent: true });
      } else if (data.status === 'processing' && redirectToStripe) {
        notify('Stripe is reviewing your submission. This page will check for updates.');
      } else if (redirectToStripe && data.url) {
        sessionStorage.removeItem('rentmect_identity_phone_started');
        window.location.assign(data.url);
      }
      return { ...data, errorCode };
    } catch (error) {
      if (returningFromStripeIdentity && retryTransientReturn && isTransientPortalError(error)) {
        window.setTimeout(() => {
          callStripeIdentity(action, false, false);
        }, 900);
        return null;
      }
      notify(userFacingPortalError(error, 'Stripe Identity could not refresh. Select Refresh status to try again.'), 'error');
      return null;
    } finally {
      setIdentitySaving(false);
    }
  }

  function startIdentityVerification(method) {
    setIdentityByText(desktopIdentity && method === 'text');
    setIdentityNameConfirmationOpen(true);
    return Promise.resolve(null);
  }

  async function confirmIdentityVerification() {
    setIdentityNameConfirmationOpen(false);
    if (desktopIdentity && identityByText) {
      setTextingIdentity(true);
      try {
        const state = await callStripeIdentity('create_identity_verification', false);
        if (!state || state.verified || !state.url) return;
        const sent = await identityPhoneRequest({ action: 'send' }, session.access_token);
        const wait = { ...sent, userId: session.user.id, sentAt: Date.now(), initialError: state.errorCode || null };
        sessionStorage.setItem(identityPhoneKey, JSON.stringify(wait));
        setPhoneWait(wait);
      } catch (error) { notify(error.message || 'Could not send the text. Try again or continue on this device.'); }
      finally { setTextingIdentity(false); }
      return;
    }
    return callStripeIdentity('create_identity_verification', true);
  }

  function editDetailsBeforeIdentity(target) {
    setIdentityNameConfirmationOpen(false);
    setIdentityCorrectionTarget(target);
    if (bookingPreviewCheckoutMode) {
      setPreviewCheckoutSection('contact');
      return;
    }
    setWizardStep(0);
    setWizardOpen(true);
  }

  function refreshIdentityVerification(showNotice = false) {
    const result = callStripeIdentity('get_identity_verification', false);
    if (showNotice) result.then((data) => {
      if (!data) return;
      if (data.verified) notify('VERIFIED — Stripe successfully confirmed your identity.', 'success');
      else if (data.status === 'processing') notify('PROCESSING — Stripe received your submission and is still reviewing it.');

    });
    return result;
  }

  async function startStripeCheckout(presentation) {
    if (paymentSaving || balanceConfirmationFailed) return;

    setPaymentSaving(true);
    const targetExtension = approvedUnpaidExtension;
    let rental = currentRental;

    if (!targetExtension && paymentPaid) { setPaymentSaving(false); return; }
    if (targetExtension && !agreementSigned) {
      setPaymentSaving(false);
      setAgreementModalOpen(true);
      return;
    }

    if (targetExtension && extensionInsuranceRequired) {
      setPaymentSaving(false);
      notify('Upload new proof of insurance for this extension before opening Stripe.', 'error');
      return;
    }

    if (targetExtension) {
      setPaymentSaving(false);
      if(currentRental?.merchant_id) openAccountPayment('extension',targetExtension.id,targetExtension.rental_id);
      else reviewBilling(targetExtension.rental_id);
      return;
    }
    if (!targetExtension && checkoutExpired) {
      setPaymentSaving(false);
      notify('Your vehicle hold expired. Return to the fleet page to start a new booking.');
      return;
    }

    const independent = independentPayment(rental, livePayment) && !isBookingFlowTestVehicle(rental?.vehicles);
    if (!targetExtension && (!contactStepCompleted || !identityVerified || (!independent && (!licenseUploaded || !insuranceUploaded || !agreementSigned)))) {
      setPaymentSaving(false);
      notify(independent ? 'Verify your phone and identity before payment.' : 'Complete the remaining booking steps before payment.');
      setWizardStep(getNextGuidedStep());
      setWizardOpen(true);
      return;
    }

    if (!targetExtension && !rental) {
      rental = await createReservationIfNeeded();
    }

    if (!targetExtension && !rental?.id) {
      setPaymentSaving(false);
      return;
    }

    if (!targetExtension && isBookingFlowTestVehicle(rental?.vehicles || selectedVehicle)) {
      const { data: completedTestRental, error: testPaymentError } = await supabase.rpc('complete_booking_flow_test_payment', {
        p_rental_id: rental.id,
      });
      setPaymentSaving(false);
      if (testPaymentError || !completedTestRental) {
        notify(testPaymentError?.message || 'The no-charge test payment could not be completed.');
        return;
      }
      setRentals((current) => current.map((item) => item.id === completedTestRental.id
        ? { ...item, ...completedTestRental, vehicles: item.vehicles }
        : item));
      notify('Test booking completed. No payment was collected.', 'success');
      return;
    }

    if (presentation !== 'inline' && bill.combinedBookingCents) {
      setPaymentSaving(false);
      return resumeReservation(rental.id,true);
    }
    if (presentation !== 'inline' && rental && [rental.rental_total,rental.tax_amount,rental.security_deposit,rental.service_fee_total].some(value=>Number(value)>0)) {
      setPaymentSaving(false);
      openAccountPayment('rental',rental.id,rental.id);
      return;
    }
    const bookingId = pendingBookingId || getBookingIdFromUrl();
    const returnUrl = new URL(window.location.href);
    returnUrl.hash = '';
    for (const key of ['abandonToken', 'payment_intent', 'payment_intent_client_secret', 'redirect_status', 'session_id']) returnUrl.searchParams.delete(key);
    returnUrl.searchParams.delete('identity');
    returnUrl.searchParams.delete('guided');
    returnUrl.searchParams.delete('payment');
    returnUrl.searchParams.delete('charge');
    returnUrl.searchParams.delete('extension');
    if (bookingId) returnUrl.searchParams.set('booking', bookingId);
    const successUrl = new URL(returnUrl);
    successUrl.searchParams.set('payment', 'stripe_success');
    if (!userEmail) {
      successUrl.searchParams.set('preview', '1');
      successUrl.searchParams.set('resumeRental', rental.id);
    }
    const cancelUrl = new URL(returnUrl);
    cancelUrl.searchParams.set('payment', 'stripe_cancelled');
    const checkoutPayload = {
      action:'create_checkout',targetType:'rental',rentalId:rental.id, presentation:'inline',
      bookingRequestId:bookingRequestId || livePayment?.requestId || undefined,
      combinedBookingCents:bill.combinedBookingCents,
      successUrl:successUrl.toString(),cancelUrl:cancelUrl.toString(),
    };

    let data;
    try {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/stripe-web-hook`, {
        method:'POST',
        headers:{'Content-Type':'application/json', apikey:import.meta.env.VITE_SUPABASE_ANON_KEY, Authorization:`Bearer ${session.access_token}`},
        body:JSON.stringify(checkoutPayload),
        signal:AbortSignal.timeout(45000),
      });
      data = await response.json();
      if (!response.ok || data?.error) throw Error(data?.error || 'Stripe checkout could not be started.');
      if (bill.combinedBookingCents && data.amountCents !== bill.combinedBookingCents) {
        throw Error('The payment amount changed. Return to review and refresh your balance.');
      }
    } catch (error) {
      if (presentation==='inline') throw error;
      notify(error.message || 'Stripe checkout could not be started.');
      return;
    } finally { setPaymentSaving(false); }

    if (data?.noPaymentRequired) {
      await loadPortalData(session.user.id, { silent: true });
      notify('Your 100% discount covered the full checkout, including the waived security deposit. No Stripe payment was required.', 'success');
      return;
    }

    const hosted = hostedStripeUrl(data);
    if (hosted) { window.location.assign(hosted); return; }
    if (presentation==='inline' && data?.clientSecret && data?.sessionId && data?.publishableKey) {
      successUrl.searchParams.set('session_id',data.sessionId);
      return {...data,confirmationUrl:successUrl.toString()};
    }
    notify('Payment methods could not be opened. Please retry.');
  }

  function openAccountPayment(type,id,rentalId) {
    preloadStripe();
    window.location.hash = 'account-payment?' + new URLSearchParams({type,id,rental:rentalId});
  }

  function payAdditionalRentalCharge(charge) {
    openAccountPayment('charge',charge.id,charge.rental_id);
  }

  async function applyCustomerDiscount() {
    const code = String(discountInput || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (!currentRental?.id) return notify('Create the reservation before applying a discount code.');
    if (!code) return notify('Enter the discount code from the promotion.');
    setDiscountSaving(true);
    let data;
    try {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/stripe-web-hook`, {
        method:'POST', headers:{'Content-Type':'application/json',apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,Authorization:`Bearer ${session.access_token}`},
        body:JSON.stringify({action:'apply_booking_discount',rentalId:currentRental.id,discountCode:code}),
      });
      data = await response.json();
      if (!response.ok || !data?.id) throw Error(data?.error || 'That discount code could not be applied.');
    } catch (error) {
      notify(error.message);
      return {error:error.message};
    } finally { setDiscountSaving(false); }
    setRentals((current) => current.map((rental) =>
      rental.id === data.id ? { ...rental, ...data, vehicles: rental.vehicles } : rental
    ));
    setDiscountInput('');
    notify(`${data.discount_code} applied. You saved ${money(data.discount_amount)}.`, 'success');
    return {rental:data};
  }

  async function nextWizardStep(options = {}) {
    const phoneJustVerified = options?.phoneJustVerified === true;
    const contactReady = phoneJustVerified || Boolean(profile?.id && phoneVerified);

    if (wizardStep === 0 && !contactReady) {
      notify('Verify your phone number before continuing.');
      return;
    }

    if (wizardStep === 0) {
      if (identityCorrectionTarget) {
        const savedProfile = await saveProfileDetails(false);
        if (!savedProfile?.phone_verified) {
          notify('Verify the saved phone number before continuing.');
          return;
        }
        setIdentityCorrectionTarget('');
        setWizardStep(2);
        notify('Your corrected identity details are saved. Your email and phone remain verified.', 'success');
        return;
      }
    }

    if (wizardStep === 1 && !currentRental && !contactReady) {
      setWizardStep(0);
      return;
    }
    if (selectedVehicle && !currentRental && (wizardStep === 1 || (wizardStep === 0 && contactReady))) {
      const rental = await createReservationIfNeeded();
      if (!rental) return;
      resumeReservation(rental.id);
      return;
    }
    if ((wizardStep === 0 || wizardStep === 1) && currentRental) {
      setWizardStep(phoneJustVerified ? Math.max(2,getNextGuidedStep()) : getNextGuidedStep());
      return;
    }

    if (wizardStep === 1 && !selectedVehicle && !currentRental) {
      setWizardReminder({
        title: 'Select a vehicle to continue',
        text: 'Choose one of the available vehicles shown below, then create the reservation.',
      });
      return;
    }

    if (wizardStep === 2 && !identityVerified) {
      notify('Complete Stripe Identity verification before continuing.');
      return;
    }

    if (wizardStep === 3 && !licenseUploaded) {
      notify('Upload your driver license before continuing.');
      return;
    }

    if (wizardStep === 4 && !insuranceUploaded) {
      notify('Upload your insurance paperwork before continuing.');
      return;
    }

    if (wizardStep === 5 && !agreementSigned) {
      setWizardReminder({
        title: 'Sign the agreement before continuing',
        text: '1. Review and accept the agreement. 2. Type your legal name and choose a typed or drawn signature. 3. Press “Agree, sign & continue.”',
      });
      notify('Open Review & Sign to complete the three signing steps before pressing Next.');
      return;
    }

    if (wizardStep === 6 && !paymentPaid) {
      notify('Complete Stripe payment to finish the booking checklist.');
      return;
    }

    if (wizardStep === wizardSteps.length - 1) {
      setWizardOpen(false);
      return;
    }

    setWizardStep((step) => step + 1);
  }

  function previousWizardStep() {
    setWizardReminder(null);
    setWizardStep((step) => Math.max(0, step - 1));
  }

  const wizardSteps = [
    {
      title: 'Renter Details & Phone Verification',
      icon: ShieldCheck,
      status: contactStepCompleted ? 'Completed' : 'Required',
      completed: contactStepCompleted,
    },
    {
      title: 'Choose Dates & Vehicle',
      icon: Car,
      status: vehicleStepCompleted ? 'Completed' : 'Required',
      completed: vehicleStepCompleted,
    },
    {
      title: 'Verify Government ID & Selfie',
      icon: ShieldCheck,
      status: identityVerified ? 'Verified' : identityStatus === 'processing' ? 'Processing' : 'Required',
      completed: identityVerified,
    },
    {
      title: 'Upload Driver License',
      icon: Upload,
      status: licenseUploaded ? 'Completed' : 'Required',
      completed: licenseUploaded,
    },
    {
      title: 'Upload Insurance Declaration Page',
      icon: FileText,
      status: insuranceUploaded ? 'Completed' : 'Required',
      completed: insuranceUploaded,
    },
    {
      title: 'Review & Sign Rental Agreement',
      icon: FileSignature,
      status: agreementSigned ? 'Completed' : 'Required',
      completed: agreementSigned,
    },
    {
      title: 'Pay Deposit & Rental Payment',
      icon: CreditCard,
      status: paymentPaid ? 'Completed' : 'Final Step',
      completed: paymentPaid,
    },
  ];

  function agreementRental(r){
    if(!r||RentalTools)return r
    const packageCharge=currentRentalAdditionalCharges.find(c=>c.rental_id===r.id&&c.charge_type==='toll_package'&&c.status!=='waived')
    return {...r,reviewAddendum:{drivers:authorized?.id===r.id?authorized.drivers:[],toll:packageCharge?[packageCharge.name,money(packageCharge.total_amount),packageCharge.description].join(' · '):null}}
  }
  const agreementTextWithDetails = buildAgreementWithDetails({
    agreementText: AGREEMENT_TEXT,
    profile: { ...profile, ...profileForm },
    email: userEmail,
    vehicle: selectedVehicle || currentRental?.vehicles,
    reservation: reservationForm,
    rental: agreementRental(currentRental),
    approvedExtension: approvedUnpaidExtension,
    pricingPeriods: currentAccount?.pricing_periods,
    extensionVehicle: vehicles.find((item) => item.id === approvedUnpaidExtension?.replacement_vehicle_id),
    signatureName,
    signatureImageData,
  });

  // Billing includes returned rentals even when there is no current booking.
  const linkedRental = statementRentalId || rentalCharges.find(c => c.id === linkedChargeId)?.rental_id;
  const explicitStatement = linkedRental && linkedRental===currentRental?.id && bill.combinedBookingCents &&
    !currentRental.merchant_id && !isTripInProgress(currentRental) && !['completed','cancelled'].includes(currentRental.status)
    ? null : linkedRental;
  const tripStatement = isTripInProgress(currentRental);
  const billingStatements = explicitStatement ? [explicitStatement] : accountStatementIds(rentals, rentalCharges)
    .sort((a,b)=>Number(b===(billingFocus || currentRental?.id))-Number(a===(billingFocus || currentRental?.id)));
  const showBookingBill = !explicitStatement && !tripStatement && Boolean(currentRental || (checkoutIntent && estimate && !estimate.invalid));
  const bookingAmountDue = currentRental ? bill.payment : estimate && !estimate.invalid ? estimate.checkoutTotal + estimate.securityDeposit : null;
  const pastBalances = rentals.filter(r=>r.status==='completed' && !r.merchant_id && rentalCharges.some(c=>
    c.rental_id===r.id && ['pending','checkout_open','failed'].includes(c.status) && c.charge_type!=='rental_installment' && additionalChargeBalance(c)>0));
  function reviewBilling(id) {
    setBillingFocus(id);
    setActiveTab('payment');
    setStatementRevision(v=>v+1);
    window.scrollTo(0,0);
  }
  function openStatementCheckout(target,rentalId) {
    if(target.type==='balance')setBalancePayment({rentalId,items:target.items,staffRequest:target.staffRequest});
    if (target.type === 'rental' && rentalId === currentRental?.id && bill.combinedBookingCents) return resumeReservation(rentalId,true);
    openAccountPayment(target.type,target.id,rentalId);
  }

  const tabs = paymentPaid
    ? [
        { key: 'overview', label: 'Overview', icon: CalendarDays },
        { key: 'records', label: 'Records', icon: FileText },
        { key: 'payment', label: 'Billing', icon: CreditCard },
        { key: 'history', label: 'Rental History', icon: Clock },
        { key: 'messages', label: 'Messages', icon: MessageCircle },
      ]
    : [
        { key: 'overview', label: 'Overview', icon: CalendarDays },
        { key: 'guided', label: 'Reservation', icon: CheckCircle2 },
        { key: 'payment', label: 'Billing', icon: CreditCard },
        { key: 'messages', label: 'Messages', icon: MessageCircle },
      ];

  const canOpenExtension = canManageTrip && !returnConfirmationSent && currentRental.status !== 'return_initiated';
  const extensionActionLabel = openExtensionRequest ? 'View extension' : 'Extend rental';

  function openRentalExtension() {
    navigationRef.current?.close();
    setActiveTab('overview');
    setTripManagerOpen(true);
    if (!openExtensionRequest) void chooseTripChange('extend');
    window.requestAnimationFrame(() => {
      const title = document.getElementById('extensionWorkflowTitle');
      title?.focus({ preventScroll: true });
      title?.scrollIntoView({ block: 'start' });
    });
  }

  function selectClientTab(key) {
    setActiveTab(key);
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'auto' }));
    navigationRef.current?.close();
  }

  function retryPortalSection(label) {
    const sectionByLabel = {
      Fleet: 'inventory',
      Availability: 'inventory',
      Fees: 'billing',
      'Age-based pricing': 'billing',
      'Booking rules': 'billing',
      'Additional charges': 'charges',
      Messages: 'messages',
      Reports: 'reports',
      'Rental exceptions': 'exceptions',
      Documents: 'documents',
      Extensions: 'extensions',
    };
    const section = sectionByLabel[label];
    if (section) return loadPortalSection(section, session.user.id, { force: true });
    return loadPortalData(session.user.id, { silent: true });
  }

  if (releasedCheckout) return <CheckoutExpiredScreen reservationForm={reservationForm} released />;
  if (bookingPreviewFleetMode) return <BookingPreviewFleet />;

  if (startupError) return <div className="loading-screen"><div className="loading-card" role="alert"><h1>Connection interrupted</h1><p>{startupError}</p><button type="button" onClick={() => setStartupAttempt(value => value + 1)}>Retry connection</button></div></div>;
  if (loading) return <LoadingScreen stripeReturn={returningFromStripeIdentity || returningFromStripePayment} />;

  if (adminBookingToken && adminBookingError) {
    return (
      <div className="preview-guest-shell">
        <PreviewTopbar />
        <main className="preview-confirmation preview-handoff-error">
          <AlertTriangle size={50} />
          <p className="eyebrow">Secure booking link</p>
          <h1>We couldn’t open this booking.</h1>
          <p>{adminBookingError}</p>
        </main>
      </div>
    );
  }

  if (session && adminBookingToken && !adminBookingClaimed) return <LoadingScreen />;

  const loginPhoneMatches = Boolean(session?.user?.phone_confirmed_at && usLoginPhone(profileForm.phone) &&
    usLoginPhone(profileForm.phone) === usLoginPhone(session.user.phone));
  const enrollment = publicPhoneAccess && profile?.id === session?.user?.id && profile?.role === 'client' && session?.user?.email_confirmed_at
    ? <PhoneEnrollment key={session.user.id} user={session.user} contactPhone={profile?.phone || ''} /> : null;
  if (!session) {
    const phoneChoices = publicPhoneAccess && <PhoneChoices disabled={emailAuthBusy || checkoutExpired} onChoose={mode => {
      setEmailOtp('');
      setEmailOtpSent(false);
      setMessage('');
      setPhoneMode(mode);
    }} />;
    let pendingBooking;
    try { pendingBooking = JSON.parse(localStorage.getItem('rentmect_pending_booking') || 'null'); } catch { /* storage unavailable */ }
    const phoneForm = publicPhoneAccess && phoneMode && <PhoneAccess key={phoneMode} mode={phoneMode}
      expired={checkoutExpired} initialPhone={authForm.phone} onBack={() => setPhoneMode('')}
      onCreateAccount={number => {
        setAuthForm(current => ({ ...current, phone: number }));
        setPhoneMode('signup');
      }}
      booking={{ pending_booking: pendingBooking, pending_booking_id: pendingBookingId || getBookingIdFromUrl() || '' }} />;
    if (checkoutIntent && bookingPreviewCheckoutMode && !resumeRentalId) {
      return (
        <PreviewGuestExperience
          page={previewPage}
          setPage={setPreviewPage}
          phoneChoices={phoneChoices} phoneForm={phoneForm}
          authForm={authForm}
          setAuthForm={setAuthForm}
          handleAuth={handleAuth}
          updateEmailCode={updateEmailCode}
          emailOtp={emailOtp}
          emailOtpSent={emailOtpSent}
          emailRetryAt={emailRetryAt}
          changeEmail={() => { setEmailOtp(''); setEmailOtpSent(false); setMessage(''); }}
          emailAuthBusy={emailAuthBusy}
          message={message}
          reservationForm={reservationForm}
          vehicle={selectedVehicle}
          estimate={estimate}
          checkoutSecondsRemaining={checkoutSecondsRemaining}
          checkoutExpired={checkoutExpired}
          directCheckout={cars2BookingHandoff}
          adminBookingHandoff={adminBookingHandoff}
          changeCheckoutDatesOrVehicle={changeCheckoutDatesOrVehicle}
        />
      );
    }
    return (
        <AuthScreen
          phoneChoices={phoneChoices} phoneForm={phoneForm}
          authForm={authForm}
          setAuthForm={setAuthForm}
          handleAuth={handleAuth}
          updateEmailCode={updateEmailCode}
          emailOtp={emailOtp}
          emailOtpSent={emailOtpSent}
          emailRetryAt={emailRetryAt}
          changeEmail={() => { setEmailOtp(''); setEmailOtpSent(false); setMessage(''); }}
          emailAuthBusy={emailAuthBusy}
          message={message}
          checkoutIntent={checkoutIntent}
          pendingVehicleName={pendingVehicleName}
          reservationForm={reservationForm}
          checkoutSecondsRemaining={checkoutSecondsRemaining}
          checkoutExpired={checkoutExpired}
        />
    );
  }

  if (merchantDocumentsRoute) {
    if (!portalDataReady) return <LoadingScreen />;
    const documentRental = currentRental?.id === guidedAdminRentalId && currentRental?.merchant_id && currentRental?.payment_status === 'paid' && ['pending','documents_needed','document_review','approved','ready_for_pickup'].includes(currentRental.status) ? currentRental : null;
    return <Suspense fallback={<LoadingScreen />}><MerchantDocumentUpload key={guidedAdminRentalId} rental={documentRental} logo={logoUrl} signOut={signOut}
      licenseUploaded={licenseUploaded} insuranceUploaded={insuranceUploaded} busy={Boolean(documentUploadBusy.license||documentUploadBusy.insurance)} notice={notice?.text}
      onSubmit={async()=>{
        if(!documentRental||!licenseUploaded||!insuranceUploaded)throw new Error('Upload your driver’s license and insurance declaration page first.');
        if(['approved','ready_for_pickup'].includes(documentRental.status))return;
        const {error}=await supabase.rpc('sync_customer_rental_document_review_status',{p_rental_id:documentRental.id});
        if(error)throw error;
      }}>
      {licenseUploaded?<section className="panel"><h3>Driver’s license uploaded</h3><p>Your license is on file.</p></section>:<UploadCard progress={uploadProgress.license} title="Driver’s license" text="Upload a clear image or PDF of your driver’s license." icon={Upload} onUpload={event=>uploadDocument(event,'license')} busy={Boolean(documentUploadBusy.license)}/>}
      {insuranceUploaded?<section className="panel"><h3>Insurance uploaded</h3><p>Your declaration page is saved for this rental.</p></section>:<InsurancePacketUploader packet={currentInsurancePacket} title="Insurance declaration page" progress={uploadProgress.insurance} busy={Boolean(documentUploadBusy.insurance)} onUpload={uploadInsurancePacket}/>}
    </MerchantDocumentUpload></Suspense>;
  }

  if (pickupRentalId && session?.user?.id) {
    if (!portalDataReady) return <LoadingScreen />;
    const eligible = currentRental?.id === pickupRentalId && currentRental.user_id === session.user.id && pickupAvailable;
    return <main className="portal-main compact-main">
      {eligible ? (RentalTools ? <RentalTools mode="inspection" /> : <Suspense fallback={<LoadingScreen />}><CustomerPickup key={pickupRentalId} rentalId={pickupRentalId}/></Suspense>) : <section className="panel"><h2>Pickup inspection unavailable</h2><p>Check the rental and payment status or contact the office.</p></section>}
      <a className="secondary-btn" href={window.location.pathname}>Back to my rental</a>
    </main>;
  }
  if (resumeRentalId && !portalDataReady) return <LoadingScreen />;
  if (resumeRentalId && !currentRental) return <main className="preview-expired-screen">
    <h1>This reservation is unavailable</h1>
    <p>Open your account to see your current reservations.</p>
    <a className="primary-btn" href={window.location.pathname}>Back to my account</a>
  </main>;

  if (accountPayRoute.startsWith('#account-payment?')) {
    const params = new URLSearchParams(accountPayRoute.split('?')[1]);
    return <AccountPaymentPage key={accountPayRoute} type={params.get('type')} id={params.get('id')}
      staffRequest={params.get('type')==='balance' && balancePayment?.rentalId===params.get('rental') ? balancePayment.staffRequest : null}
      items={params.get('type')==='balance' && balancePayment?.rentalId===params.get('rental') ? balancePayment.items : null} rentalId={params.get('rental')} email={userEmail} onBack={() => {
        window.history.replaceState({},'',window.location.pathname+window.location.search);
        setAccountPayRoute('');
        if (params.get('type') === 'extension') {setActiveTab('overview');setTripManagerOpen(true);}
        else reviewBilling(params.get('rental'));
      }}/>;
  }

  if (!billingLink && bookingPreviewCheckoutMode && checkoutIntent && !previewPortalOpen) {
    if (balanceConfirmationFailed) {
      return <main className="preview-expired-screen" role="alert">
        <h1>Checking your payment</h1>
        <p>Your payment status is still being confirmed. Check its status before paying again.</p>
        <button className="primary-btn" onClick={() => window.location.reload()}>Check payment status</button>
      </main>;
    }
    return (
      <>
        {notice && !activeRentalConflict && (
          <div className="portal-notice-wrap">
            <Notice notice={notice} onDismiss={() => setNotice(null)} />
          </div>
        )}
        <PreviewCheckout
          earlyCouponField={earlyCouponField}
          publicBooking={Boolean(cars2BookingHandoff || resumeRentalId)}
          resumed={Boolean(resumeRentalId)}
          activeSection={previewCheckoutSection}
          setActiveSection={setPreviewCheckoutSection}
          reservationForm={reservationForm}
          estimate={estimate}
          identityProfile={profile}
          profileForm={profileForm}
          setProfileForm={setProfileForm}
          birthDateConfirmed={birthDateConfirmed}
          setConfirmedBirthDate={setConfirmedBirthDate}
          identityCorrectionTarget={identityCorrectionTarget}
          setIdentityCorrectionTarget={setIdentityCorrectionTarget}
          enrollment={enrollment}
          userEmail={userEmail}
          recordReceiptEmail={recordReceiptEmail}
          phoneCode={phoneCode}
          setPhoneCode={setPhoneCode}
          updateProfilePhone={updateProfilePhone}
          sendPhoneCode={async () => {
            if (await sendPhoneCode()) await continuePreviewContact({phoneJustVerified:true});
          }}
          verifyPhoneCode={async (code) => {
            const verified = await verifyPhoneCode(code);
            if (verified) await continuePreviewContact({ phoneJustVerified: true });
          }}
          sendingCode={sendingCode}
          verifyingCode={verifyingCode}
          loginPhoneMatches={loginPhoneMatches}
          phoneVerified={phoneVerified}
          contactStepCompleted={contactStepCompleted}
          continueContact={continuePreviewContact}
          reservationSaving={reservationSaving}
          currentRental={currentRental}
          activeRentalConflict={activeRentalConflict}
          vehicle={currentRental?.vehicles || selectedVehicle}
          identityStatus={identityStatus}
          identityErrorCode={identityErrorCode}
          identityVerified={identityVerified}
          identitySaving={identitySaving || textingIdentity}
          desktopIdentity={desktopIdentity && !currentRental?.merchant_id && phoneVerified && profile?.phone_verification_method !== 'admin_in_person'}
          phoneWait={phoneWait}
          startIdentityVerification={startIdentityVerification}
          refreshIdentityVerification={refreshIdentityVerification}
          uploadDocument={uploadDocument}
          insurancePacket={currentInsurancePacket}
          uploadInsurancePacket={uploadInsurancePacket}
          uploadProgress={uploadProgress}
          documentUploadBusy={documentUploadBusy}
          licenseUploaded={licenseUploaded}
          insuranceUploaded={insuranceUploaded}
          insuranceCoverage={insuranceCoverage}
          setInsuranceCoverage={setInsuranceCoverage}
          agreementSigned={agreementSigned}
          agreementForm={<CheckoutAgreement currentRental={currentRental} agreementText={agreementTextWithDetails} agreementChecked={agreementChecked}
            setAgreementChecked={setAgreementChecked} signatureName={signatureName} setSignatureName={setSignatureName}
            signatureImageData={signatureImageData} setSignatureImageData={setSignatureImageData}
            signAgreement={signAgreement} agreementSaving={agreementSaving} checkPayment={()=>checkBookingPayment(true)} agreementError={agreementError} />}
          openAgreement={() => setAgreementModalOpen(true)}
          paymentPaid={paymentPaid}
          livePayment={livePayment}
          linkId={bookingRequestId}
          checkPayment={()=>checkBookingPayment(true)}
          paymentPartiallyPaid={paymentPartiallyPaid}
          bill={bill}
          remainingRentalBalance={remainingRentalBalance}
          netRentalPaid={netRentalPaid}
          paymentSaving={paymentSaving}
          startStripeCheckout={startStripeCheckout}
          serviceFees={serviceFees}
          discountInput={discountInput}
          setDiscountInput={setDiscountInput}
          discountSaving={discountSaving}
          applyCustomerDiscount={applyCustomerDiscount}
          checkoutSecondsRemaining={checkoutSecondsRemaining}
          checkoutExpired={checkoutExpired}
          changeCheckoutDatesOrVehicle={changeCheckoutDatesOrVehicle}
          signOut={signOut}
          openPortal={() => {
            if (resumeRentalId) return window.location.assign(window.location.pathname);
            setActiveTab('overview');
            setTripManagerOpen(true);
            setPreviewPortalOpen(true);
          }}
          adminBookingHandoff={adminBookingHandoff}
        />
        {identityNameConfirmationOpen && <IdentityNameConfirmationModal byText={identityByText} lastFour={profile?.phone?.slice(-4)}
          fullName={profile?.full_name}
          birthday={profile?.date_of_birth}
          onCancel={() => setIdentityNameConfirmationOpen(false)}
          onCorrect={editDetailsBeforeIdentity}
          onConfirm={confirmIdentityVerification}
          onMatch={warmBookingPayment}
        />}
        {agreementModalOpen && (
          <FlowStepErrorBoundary label="rental agreement" onClose={() => setAgreementModalOpen(false)}>
            <AgreementModal
              agreementText={agreementTextWithDetails}
              agreementChecked={agreementChecked}
              agreementSigned={agreementSigned}
              setAgreementChecked={setAgreementChecked}
              signatureName={signatureName}
              setSignatureName={setSignatureName}
              signatureImageData={signatureImageData}
              setSignatureImageData={setSignatureImageData}
              signAgreement={signAgreement}
              agreementSaving={agreementSaving}
              checkPayment={()=>checkBookingPayment(true)} agreementError={agreementError}
              currentRental={currentRental}
              onClose={() => setAgreementModalOpen(false)}
            />
          </FlowStepErrorBoundary>
        )}
      </>
    );
  }

  return (
    <div className="portal-shell compact-shell customer-portal">
      <dialog className="customer-menu" ref={navigationRef} id="customer-menu" aria-label="Client navigation">
        <div className="customer-menu-toolbar">
          <img src={logoUrl} alt="Rent Me CT" />
          <button type="button" className="customer-menu-toggle" aria-label="Close client navigation" onClick={() => navigationRef.current.close()}><X size={24} /></button>
        </div>
        <nav className="customer-menu-links" aria-label="Account">
          {tabs.map(({ key, label }) => (
            <button key={key} type="button" onClick={() => selectClientTab(key)} aria-current={activeTab === key ? 'page' : undefined}>{label}</button>
          ))}
          {canOpenExtension && <button type="button" onClick={openRentalExtension}>{extensionActionLabel}</button>}
          {paymentPaid && <button type="button" onClick={() => { navigationRef.current.close(); openMaps(); }}>Pickup location</button>}
          <button type="button" onClick={() => { navigationRef.current.close(); signOut(); }}>Log out</button>
          <a className="customer-office-call" href="tel:+18605586031"><Phone size={18} /> Call the office</a>
        </nav>
      </dialog>

      <main id="portal-main-content" className="portal-main compact-main">
        {notice && <div className="portal-notice-wrap"><Notice notice={notice} onDismiss={() => setNotice(null)} /></div>}
        <header className="customer-menu-toolbar customer-page-toolbar">
          <img src={logoUrl} alt="Rent Me CT" />
          <button type="button" className="customer-menu-toggle" aria-label="Open client navigation" aria-haspopup="dialog" aria-controls="customer-menu" onClick={() => navigationRef.current.showModal()}>
            <span aria-hidden="true" />
          </button>
        </header>
        <div className="customer-greeting">
          <div><p className="eyebrow">Welcome back</p><h1>{clientFirstName}</h1></div>
          {(!paymentPaid || (!allGuidedStepsComplete && !approvedUnpaidExtension && currentRental?.status==='documents_needed')) && <button className="primary-btn" onClick={beginWizard}>
            {currentRental ? 'Resume Reservation' : 'Create Reservation'}
          </button>}
        </div>
        {enrollment}
        <PortalDataHealth health={portalHealth} onRetry={retryPortalSection} />

        {checkoutHoldActive && (
          <CheckoutHoldTimer
            secondsRemaining={checkoutSecondsRemaining}
            expired={checkoutExpired}
          />
        )}

        <MobileFlowStatus items={mobileStatusItems} />
        <ReturnReviewNotice report={latestOpenReturnReport} />

        {activeTab === 'overview' && (
          <>
            {currentEmergencyException && <section className={`customer-exception-notice ${new Date(currentEmergencyException.expires_at).getTime() <= Date.now() ? 'expired' : ''}`}>
              <AlertTriangle size={21}/>
              <div><strong>Rental released with temporary exceptions</strong><span>{(currentEmergencyException.exception_scopes || []).map(prettyStatus).join(', ')} remain incomplete. Complete them as soon as possible. Exception expires {new Date(currentEmergencyException.expires_at).toLocaleString()}.</span></div>
            </section>}
            <section className="hero-panel compact-hero" id="reservation">
              <div>
                <p className="eyebrow">{currentRental ? 'Current Rental' : 'Reservation Setup'}</p>
                <h2>{displayedVehicle?.name || 'Finish Your Rental'}</h2>
                {pickupAvailable && !RentalTools && <div className="customer-trip-actions">
                  <a className="primary-btn" href={'?pickupRental=' + encodeURIComponent(currentRental.id) + '#pickup'}>Pickup photos &amp; signature</a>
                </div>}
                {canOpenExtension && <div className="customer-trip-actions">
                  <p>Return by <strong>{formatRentalDate(overviewReturnDate, overviewReturnTime)}</strong></p>
                  <button type="button" className="primary-btn" onClick={openRentalExtension}><Clock size={18} /> {extensionActionLabel}</button>
                  {paymentPaid && <button type="button" className="customer-ghost" onClick={openMaps}><MapPin size={17} /> Pickup location</button>}
                </div>}
                {displayedVehicle && !isBookingFlowTestVehicle(displayedVehicle) && (
                  <div className="selected-vehicle-media">
                    <img src={getVehicleImage(displayedVehicle)} alt={`${displayedVehicle.name} rental vehicle`} width="640" height="400" loading="lazy" />
                  </div>
                )}
                <p>
                  {allGuidedStepsComplete
                    ? 'All required steps are complete. This is the active vehicle and trip currently recorded by Rent Me CT.'
                    : 'Complete your phone verification, vehicle, documents, agreement, and payment to finish your reservation.'}
                </p>

                <div className="reservation-summary compact-summary">
                  <SummaryItem label="Pickup" value={formatRentalDate(overviewPickupDate, overviewPickupTime)} />
                  {paymentPaid && <SummaryItem label="Pickup Address" value={RENTMECT_ADDRESS} />}
                  <SummaryItem label="Return" value={formatRentalDate(overviewReturnDate, overviewReturnTime)} />
                  <SummaryItem label="Vehicle" value={currentRental?.vehicles?.name || selectedVehicle?.name || 'Not selected yet'} />
                  <SummaryItem label="Status" value={prettyStatus(currentRental?.status || 'pending setup')} />
                </div>
              </div>
            </section>

            {currentRental && paymentPaid && RentalTools && <RentalTools mode="inspection" />}
            {tripStatement && !currentRental.merchant_id && <BalancePicker key={currentRental.id} compact rental={currentRental}
              client={supabase} revision={statementRevision} onReview={()=>reviewBilling(currentRental.id)}/>}
            {pastBalances.map(r=><BalancePicker compact key={r.id} rental={r} client={supabase}
              revision={statementRevision} onReview={()=>reviewBilling(r.id)}/>)}
            {!tripStatement && bill.items.length > 0 && <section className="panel">
              <BookingExtras bill={bill} summary/>
              <button type="button" className="secondary-btn" onClick={()=>setActiveTab('payment')}>Review billing</button>
            </section>}

            {currentRental && (
              <section className="panel return-panel">
                <p className="eyebrow">Manage Rental</p>
                <h3>{returnCountdown.label}</h3>
                <div className="reservation-summary compact-summary">
                  <SummaryItem label="Due" value={formatRentalDate(currentRental.return_date, currentRental.return_time)} />
                  <SummaryItem label="Time Left" value={returnCountdown.value} />
                  <SummaryItem label="Pickup / Return Location" value={paymentPaid ? RENTMECT_ADDRESS : 'Address provided after checkout'} />
                </div>
                {canManageTrip && <button className="secondary-btn manage-trip-btn" type="button" aria-expanded={showTripManager} onClick={() => setTripManagerOpen(!showTripManager)}>
                  <Car size={18}/> {showTripManager ? 'Hide Trip Options' : 'Manage This Trip'}
                </button>}
                {showTripManager && <>
                {canManageTrip && (
                  <div className="trip-change-chooser" aria-label="What would you like to do with this rental?">
                    <div>
                      <span className="extension-step-label">Step 1</span>
                      <strong>What do you need to do?</strong>

                    </div>
                    <div className="trip-change-options">
                      <button type="button" className={effectiveTripChangeChoice === 'return' ? 'active' : ''} disabled={extensionSaving} onClick={() => chooseTripChange('return')}>
                        <CheckCircle2 size={18}/> Return this car
                      </button>
                      <button type="button" className={effectiveTripChangeChoice === 'extend' ? 'active' : ''} disabled={extensionSaving} onClick={() => chooseTripChange('extend')}>
                        <Clock size={18}/> Keep this car longer
                      </button>
                      <button type="button" className={effectiveTripChangeChoice === 'exchange' ? 'active' : ''} disabled={extensionSaving} onClick={() => chooseTripChange('exchange')}>
                        <Car size={18}/> Switch to another car
                      </button>
                    </div>
                  </div>
                )}
                {(!canManageTrip || effectiveTripChangeChoice === 'return' || returnConfirmationSent) && <div className="return-action-block trip-stage-card">
                    <span className="extension-step-label">Step 2</span>
                    <h4>Report physical dropoff</h4>
                    <p className="muted">
                      Use this only after the vehicle is parked at the return location and the keys have been dropped off. Rent Me CT must inspect mileage, fuel, and condition before closing the rental or releasing the deposit.
                    </p>
                    {returnConfirmationSent && (
                      <div className="return-confirmation-box">
                        <CheckCircle2 size={20} />
                        <div>
                          <strong>Return confirmation sent</strong>
                          <span>Rent Me CT has been notified. We will inspect the vehicle and close out your rental.</span>
                        </div>
                      </div>
                    )}
                    {!returnConfirmationSent && !returnCountdown.canConfirm && (
                      <p className="return-unlock-note" role="status">
                        <Clock size={18}/>
                        <span>Return confirmation unlocks {formatRentMeCtDateTime(returnCountdown.unlockAt)}. If plans changed, message Rent Me CT instead of reporting the car returned.</span>
                      </p>
                    )}
                    <button className="primary-btn" type="button" onClick={() => setReturnConfirmationOpen(true)} disabled={returnSaving || returnConfirmationSent || Boolean(pendingSameVehicleExtension) || !returnCountdown.canConfirm}>
                      <CheckCircle2 size={18} /> {returnSaving ? 'Recording Return...' : returnConfirmationSent ? 'Return Reported' : pendingSameVehicleExtension ? 'Extension Decision Pending' : returnCountdown.canConfirm ? 'Report Vehicle Dropped Off' : 'Return Confirmation Locked'}
                    </button>
                  </div>}

                  {(['extend', 'exchange'].includes(effectiveTripChangeChoice) || pendingExtension || approvedUnpaidExtension || (latestExtensionStatus && !effectiveTripChangeChoice)) && <section className="extension-form" aria-labelledby="extensionWorkflowTitle">
                    <div className="extension-heading">
                      <div>

                        <strong id="extensionWorkflowTitle" tabIndex={-1}>{displayedExtensionMode === 'switch' ? 'Switch vehicle' : 'Keep this car longer'}</strong>
                      </div>

                    </div>

                    <PreviewCheckoutSection {...tripPanelProps('request')} number={1} title="Trip request"
                      summary={openExtensionRequest ? formatRentalDate(openExtensionRequest.requested_return_date, openExtensionRequest.requested_return_time) : 'Choose your dates and review the price'}
                      completed={Boolean(openExtensionRequest || extensionWorkflowStage === 'active')}>
                    {!openExtensionRequest && ['extend', 'exchange'].includes(effectiveTripChangeChoice) && extensionWindow.open && <form className="portal-form extension-request-form" onSubmit={requestExtension}>
                      <div className="original-return-binding">
                        <AlertTriangle size={19}/>
                        <span>Your current return remains <strong>{formatRentalDate(currentRental.return_date, currentRental.return_time)}</strong> until {effectiveTripChangeChoice === 'exchange' ? 'your vehicle switch is approved and paid' : 'Rent Me CT approves your extension'}.</span>
                      </div>
                      <label>Coupon code (optional)<input maxLength={24} disabled={extensionSaving} value={tripCoupon} onChange={(event) => {
                        setTripCoupon(event.target.value.toUpperCase().trim());
                        setExtensionPreview(null);
                        setSelectedExtensionVehicleId('');
                      }}/></label>
                      <div className="extension-date-time-grid">
                        <label className="extension-date-field">
                          <span>New return date</span>
                          <input
                            type="date" disabled={extensionSaving}
                            min={currentRental.return_date}
                            value={extensionForm.returnDate}
                            onChange={(event) => {
                              setExtensionPreview(null);
                              setSelectedExtensionVehicleId('');
                              setExtensionForm({ ...extensionForm, returnDate: event.target.value });
                            }}
                            required
                          />
                        </label>
                        <label className="extension-time-field">
                          <span>New return time</span>
                          <select disabled={extensionSaving} value={extensionForm.returnTime} onChange={(event) => {
                            setExtensionPreview(null);
                            setSelectedExtensionVehicleId('');
                            setExtensionForm({ ...extensionForm, returnTime: event.target.value });
                          }}>
                            {timeOptions().map((time) => <option key={time}>{time}</option>)}
                          </select>
                        </label>
                      </div>
                      {!extensionReturnValidation.valid && <p className="field-error" role="alert">{extensionReturnValidation.message}</p>}
                      <details className="trip-change-note"><summary>Add a note (optional)</summary><label>
                        <span>Note for Rent Me CT <small>(optional)</small></span>
                        <textarea
                          rows="3"
                          placeholder="Anything we should know about this request?"
                          value={extensionForm.note}
                          onChange={(event) => setExtensionForm({ ...extensionForm, note: event.target.value })}
                        />
                      </label></details>
                      {extensionSaving && !extensionPreview && <TripQuoteSkeleton/>}

                  {extensionPreview?.same_vehicle_available && extensionMode === 'extend' && (
                    <div className="extension-availability-card available" role="status">
                      <strong><CheckCircle2 size={17}/> Available through {formatRentalDate(extensionForm.returnDate, extensionForm.returnTime)}</strong>
                      <span>Review the full estimate before submitting. Availability and price are checked again when the request is created.</span>
                      {extensionPreview.quote?.coupon_code && <p>{extensionPreview.quote.coupon_code} applied · You save {money(extensionPreview.quote.coupon_savings)}</p>}
                      <p className="trip-quote-total">Added dates <strong>{money(extensionPreview.quote?.extension_total_amount || 0)}</strong></p><details><summary>Price breakdown</summary><div className="extension-quote-grid">
                        <small><span>Added rental</span><b>{money(extensionPreview.quote?.extension_rental_amount || 0)}</b></small>
                        <small><span>Tax and fees</span><b>{money(extensionPreview.quote?.extension_tax_amount || 0)}</b></small>
                        <small><span>Existing deposit</span><b>{money(extensionPreview.quote?.deposit_carried_amount || 0)} carried</b></small>
                        <small><span>Agreed daily rate for added dates</span><b>{money(extensionPreview.quote?.daily_rate || 0)}</b></small>
                        <small><span>Previous unpaid balance</span><b>{money(extensionPreview.quote?.previous_unpaid_balance || 0)}</b></small>
                        <small><span>Charges for added dates</span><b>{money(extensionPreview.quote?.extension_total_amount || 0)}</b></small>
                        <small><span>Total due</span><b>{money(extensionPreview.quote?.total_due || 0)}</b></small>
                      </div>
                      </details><small>No second security deposit is charged for keeping the same car. After submission, a new insurance declaration page is required. Approval updates your return immediately and adds the cost to your rental balance.</small>
                    </div>
                  )}
                  {extensionPreview && (extensionMode === 'switch' || !extensionPreview.same_vehicle_available) && (
                    <div className="extension-alternatives">
                      <p className="auth-message">
                        {extensionMode === 'switch'
                          ? `A switch starts at this rental's original return time: ${formatRentalDate(extensionPreview.switch_start_date, extensionPreview.switch_start_time)}.`
                          : `${extensionPreview.current_vehicle?.name || 'This vehicle'} is already blocked for that longer return window.`}
                        {extensionPreview.recommended_vehicles?.length ? ' Available replacement vehicles:' : ' No alternate vehicle is available for that window right now.'}
                      </p>
                      {extensionPreview.recommended_vehicles?.length > 0 && (<>
                        <h4 className="extension-quote-heading">Review quote and select one vehicle</h4>
                        <div className="extension-alternative-list" role="radiogroup" aria-label="Available replacement vehicles">
                          {extensionPreview.recommended_vehicles.map((vehicle) => (
                            <button className={`extension-alternative ${selectedExtensionVehicleId === vehicle.id ? 'selected' : ''}`} type="button" role="radio" aria-checked={selectedExtensionVehicleId === vehicle.id} key={vehicle.id} onClick={() => setSelectedExtensionVehicleId(vehicle.id)}>
                              <img src={getVehicleImage(vehicle)} alt="" width="640" height="400" loading="lazy" />
                              <span className="extension-alternative-copy">
                                <strong>{vehicle.name}</strong>
                                <small>{vehicle.similarity_rank === 0 ? 'Same model' : vehicle.similarity_rank === 1 ? 'Similar type' : vehicle.similarity_rank === 2 ? 'Same brand' : 'Available option'} • {money(vehicle.daily_rate)}/day</small>
                                {vehicle.quote?.coupon_code && <small>{vehicle.quote.coupon_code} applied · You save {money(vehicle.quote.coupon_savings)}</small>}
                                <b>Added dates and deposit · {money(vehicle.quote?.extension_total_amount || 0)}</b>
                                {selectedExtensionVehicleId === vehicle.id && <span className="extension-alternative-quote">
                                  <small><span>Added rental</span><b>{money(vehicle.quote?.extension_rental_amount || 0)}</b></small>
                                  <small><span>Tax and fees</span><b>{money(vehicle.quote?.extension_tax_amount || 0)}</b></small>
                                  <small><span>Deposit carried</span><b>{money(vehicle.quote?.deposit_carried_amount || 0)}</b></small>
                                  <small><span>Previous unpaid balance</span><b>{money(vehicle.quote?.previous_unpaid_balance || 0)}</b></small>
                                  <small><span>Added dates and deposit increase</span><b>{money(vehicle.quote?.extension_total_amount || 0)}</b></small>
                                  <small><span>Total due</span><b>{money(vehicle.quote?.total_due || 0)}</b></small>
                                </span>}
                                {selectedExtensionVehicleId === vehicle.id && <small>{Number(vehicle.quote?.deposit_increase_amount || 0) > 0 ? `${money(vehicle.quote.deposit_increase_amount)} additional deposit is included above. ` : ''}{Number(vehicle.quote?.deposit_decrease_amount || 0) > 0 ? `${money(vehicle.quote.deposit_decrease_amount)} remains protected until inspection. ` : ''}New insurance is required. Approval creates a payment deadline; nothing changes until payment.</small>}
                              </span>
                            </button>
                          ))}
                        </div>
                      </>)}
                      {selectedExtensionVehicle && <p className="selected-alternative-summary" role="status"><CheckCircle2 size={17}/> {selectedExtensionVehicle.name} selected. Review the estimate above, then submit one request.</p>}
                    </div>
                  )}

                      {!extensionPreview && <button className="primary-btn" disabled={extensionSaving || !extensionReturnValidation.valid}>
                        {extensionSaving ? 'Checking Availability…' : extensionMode === 'switch' ? 'Find Available Vehicles' : 'Check Availability'}
                      </button>}
                      {extensionPreview?.same_vehicle_available && extensionMode === 'extend' && <button className="primary-btn" disabled={extensionSaving}>
                        {extensionSaving ? 'Submitting Request…' : 'Submit Extension Request'}
                      </button>}
                      {extensionPreview && (extensionMode === 'switch' || !extensionPreview.same_vehicle_available) && <button className="primary-btn" type="button" onClick={() => askForExtensionAlternative(selectedExtensionVehicle)} disabled={extensionSaving || !selectedExtensionVehicle}>
                        {extensionSaving ? 'Submitting Request…' : selectedExtensionVehicle ? `Request ${selectedExtensionVehicle.name}` : 'Select a Vehicle to Continue'}
                      </button>}
                    </form>}

                    {!extensionWindow.open && !openExtensionRequest && ['extend', 'exchange'].includes(effectiveTripChangeChoice) && <div className="extension-window-closed" role="status">
                      <Clock size={20}/><div><strong>Request window not open yet</strong><span>{extensionWindow.message}</span></div>
                    </div>}
                      {openExtensionRequest && <p>Requested return · {formatRentalDate(openExtensionRequest.requested_return_date, openExtensionRequest.requested_return_time)}</p>}
                    </PreviewCheckoutSection>
                    <PreviewCheckoutSection {...tripPanelProps('review')} number={2} title="Insurance and approval"
                      summary={latestExtensionStatus ? extensionStatusTitle(latestExtensionStatus) : 'Available after you submit the request'}
                      completed={Boolean(approvedUnpaidExtension || extensionWorkflowStage === 'active')}>
                    {latestExtensionStatus && <div className={`extension-status-card ${latestExtensionStatus.status}`}>
                      <div className="extension-status-heading" aria-live="polite">
                        <span>{openExtensionRequest ? 'Current status' : 'Most recent request'}</span>
                        <strong>{extensionStatusTitle(latestExtensionStatus)}</strong>
                      </div>
                      <p>{extensionStatusText(latestExtensionStatus)}</p>
                      {pendingExtension && <p className="extension-status-detail">
                        Requested return: <strong>{formatRentalDate(pendingExtension.requested_return_date, pendingExtension.requested_return_time)}</strong>
                      </p>}
                      {pendingExtension && <p className="extension-status-detail"><strong>Your original return is still binding</strong> until this request is approved{pendingExtension.request_kind === 'switch_car_continuation' && ' and paid'}.</p>}
                      {extensionWorkflowStage === 'insurance' && <div className={`extension-insurance-step ${extensionInsuranceDocument?.status || 'missing'}`}>
                        <div>
                          <strong>Insurance for your new dates</strong>
                          <span>{extensionInsuranceDocument?.status === 'rejected'
                            ? 'The previous packet was rejected. Upload new files showing active coverage through the requested return.'
                            : 'Choose a policy file that covers your requested dates.'}</span>
                        </div>
                        <InsurancePacketUploader
                          compact
                          busy={Boolean(documentUploadBusy.extensionInsurance)}
                          progress={uploadProgress.extensionInsurance}
                          packet={extensionInsurancePacket}
                          onUpload={(items) => uploadInsurancePacket(items, { extensionRequestId: openExtensionRequest.id })}
                        />
                      </div>}
                      {extensionWorkflowStage === 'insurance_review' && <p className="extension-waiting-note"><Clock size={17}/> Insurance uploaded. Rent Me CT must approve it before deciding the request.</p>}
                      {extensionWorkflowStage === 'admin_review' && <p className="extension-waiting-note"><Clock size={17}/> Insurance approved. Rent Me CT is reviewing your {tripChangeLabel.toLowerCase()} request.</p>}
                      {pendingExtension && <button className="text-action" type="button" onClick={cancelExtensionRequest} disabled={extensionSaving}>Cancel this request</button>}
                      {['rejected', 'cancelled', 'expired'].includes(latestExtensionStatus.status) && <p className="extension-recovery-note">Choose “Keep this car longer” or “Switch to another car” above to check a different return or vehicle. You can also message Rent Me CT for help.</p>}
                    </div>}

                      {!latestExtensionStatus && <p>Submit your trip request to add coverage for the new dates.</p>}
                    </PreviewCheckoutSection>
                    <PreviewCheckoutSection {...tripPanelProps('payment')} number={3} title="Payment"
                      summary={approvedUnpaidExtension ? 'Trip change due · '+money(approvedUnpaidExtension.extension_total_amount) : approvedOnRental && extensionWorkflowStage === 'active' ? 'Included in rental balance' : extensionWorkflowStage === 'active' ? 'Payment recorded' : 'Available after approval'}
                      completed={extensionWorkflowStage === 'active' && (!approvedOnRental || Number(currentAccount?.total_balance_due) === 0)}>
                      {approvedUnpaidExtension && <div className="extension-status-card approved_pending_payment"><strong>{extensionStatusTitle(approvedUnpaidExtension)}</strong>
                      {approvedUnpaidExtension && <p className="extension-status-detail">
                        {currentAccount?.total_balance_due != null && <>Previous unpaid balance: <strong>{money(currentAccount.total_balance_due)}</strong>. {tripChangeLabel}: <strong>{money(approvedUnpaidExtension.extension_total_amount)}</strong>. Total due: <strong>{money(Number(currentAccount.total_balance_due) + Number(approvedUnpaidExtension.extension_total_amount))}</strong>. </>}
                        Pay the full balance in Billing, including the {tripChangeLabel.toLowerCase()} of <strong>{money(approvedUnpaidExtension.extension_total_amount)}</strong>{approvedUnpaidExtension.payment_due_at ? ` by ${new Date(approvedUnpaidExtension.payment_due_at).toLocaleString()}` : ''}. The original return remains binding until payment activates this request.
                      </p>}
                      {extensionWorkflowStage === 'payment' && <button className="primary-btn" type="button" onClick={startStripeCheckout} disabled={paymentSaving || extensionInsuranceRequired}>
                        <CreditCard size={18}/> {paymentSaving ? 'Loading payment methods…' : !agreementSigned ? 'Review & sign '+tripChangeLabel.toLowerCase()+' agreement' : 'Review & pay balance'}
                      </button>}
                      </div>}
                      {approvedOnRental && extensionWorkflowStage === 'active' && !currentRental.merchant_id &&
                        <button className="primary-btn" type="button" onClick={() => reviewBilling(currentRental.id)}>Review rental balance</button>}
                      {!approvedUnpaidExtension && <p>{extensionWorkflowStage === 'active' ? extensionStatusText(latestExtensionStatus) : 'Once approved, you can pay for the change here.'}</p>}
                    </PreviewCheckoutSection>
                  </section>}
                </>}

                {returnConfirmationOpen && <ReturnConfirmationModal
                  rental={currentRental}
                  saving={returnSaving}
                  onClose={() => !returnSaving && setReturnConfirmationOpen(false)}
                  onConfirm={confirmReturn}
                />}
              </section>
            )}

            {switchContinuationRental && switchContinuationRental.id !== currentRental?.id && (
              <section className="panel continuation-panel">
                <p className="eyebrow">Paid Continuation</p>
                <h3>Replacement Rental Unlocked</h3>
                <div className="reservation-summary compact-summary">
                  <SummaryItem label="Vehicle" value={switchContinuationRental.vehicles?.name || 'Replacement vehicle'} />
                  <SummaryItem label="Pickup" value={formatRentalDate(switchContinuationRental.pickup_date, switchContinuationRental.pickup_time)} />
                  <SummaryItem label="Return" value={formatRentalDate(switchContinuationRental.return_date, switchContinuationRental.return_time)} />
                  <SummaryItem label="Status" value={prettyStatus(switchContinuationRental.status)} />
                </div>
                <p className="muted">Your current rental still needs its normal return confirmation. The replacement rental keeps its own agreement and insurance review flow.</p>
              </section>
            )}

            {paymentPaid && !currentRental?.rental_receipt_destinations?.email && <BookingEmail rentalId={currentRental.id} initialEmail={userEmail || bookingBillingEmail(currentRental.id)} onSaved={recordReceiptEmail} />}
            {paymentPaid && <section className="panel" id="profile">
              <p className="eyebrow">Profile</p>
              <h3>Customer Information</h3>
              <div className="reservation-summary compact-summary">
                <SummaryItem label="Name" value={profile?.full_name || profileForm.full_name || 'On file'} />
                <SummaryItem label="Email" value={profile?.email || userEmail || 'On file'} />
                <SummaryItem label="Phone" value={profile?.phone || profileForm.phone || 'On file'} />
                <SummaryItem label="Date of birth" value={profile?.date_of_birth ? new Date(`${profile.date_of_birth}T00:00:00`).toLocaleDateString('en-US') : profileForm.date_of_birth || 'On file'} />
              </div>
              <p className="muted">These details were created during booking. Contact Rent Me CT if a legal identity or phone correction is required.</p>
            </section>}
          </>
        )}

        {activeTab === 'guided' && (
          <section className="panel centered-panel">
            <p className="eyebrow">Reservation</p>
            <h3>{currentRental ? 'Continue Your Reservation' : 'Create Your Reservation'}</h3>
            <p className="muted">{allGuidedStepsComplete ? 'Your reservation is complete.' : `Your progress is saved. Your next step is ${wizardSteps[getNextGuidedStep()]?.title || 'the reservation checklist'}.`}</p>
            <button className="primary-btn big-action" onClick={beginWizard}>
              <CheckCircle2 size={20} /> {allGuidedStepsComplete ? 'Reservation Complete' : currentRental ? 'Resume Reservation' : 'Create Reservation'}
            </button>
          </section>
        )}

        {activeTab === 'records' && (
          <>
            {(missingRequiredDocuments || documentsRejected) && (
              <section className="content-grid two compact-cards">
                {!licenseUploaded && (
                  <UploadCard
                    progress={uploadProgress.license}
                    title={licenseRejected ? 'Replace Driver License' : 'Upload Driver License'}
                    text={licenseRejected ? 'The saved driver license was rejected. Upload a replacement to keep it on file.' : 'Upload a clear image or PDF once. Returning rentals can reuse this driver license.'}
                    icon={Upload}
                    onUpload={(e) => uploadDocument(e, 'license')}
                    busy={Boolean(documentUploadBusy.license)}
                  />
                )}
                {!insuranceUploaded && (
                  <div className="insurance-upload-card">
                    <InsurancePacketUploader
                      progress={uploadProgress.insurance}
                      packet={currentInsurancePacket}
                      title={insuranceRejected ? 'Replace Insurance Packet' : 'Upload Insurance Packet'}
                      busy={Boolean(documentUploadBusy.insurance)}
                      onUpload={uploadInsurancePacket}
                    />
                  </div>
                )}
              </section>
            )}
            {licenseUploaded && !currentRentalLicenseDocument && (
              <p className="document-on-file-note">Driver license on file. This rental only needs a fresh insurance declaration-page upload.</p>
            )}
          {currentRental && !RentalTools && <React.Suspense fallback={null}><Services key={currentRental.id} client={supabase} rental={currentRental} mode="drivers" /></React.Suspense>}
            {currentRental && RentalTools && <RentalTools mode="drivers" />}
            <UploadedDocuments
              documents={documentsForActiveRental}
              currentRental={currentRental}
              openDocument={openDocument}
              replaceDocument={replaceDocument}
              busy={documentUploadBusy}
              agreementSigned={agreementSigned}
              openAgreement={() => setAgreementModalOpen(true)}
              downloadSignedAgreement={() => downloadAgreement(currentRental)}
            />
            {currentRental && RentalTools && <RentalTools mode="documents" />}
          </>
        )}

        {activeTab === 'payment' && <>
          <TollBalance client={supabase} charges={currentRentalAdditionalCharges} money={money}/>
          {currentRental && !RentalTools && <React.Suspense fallback={null}><Services key={currentRental.id} client={supabase} rental={currentRental} mode="tolls" /></React.Suspense>}
          {currentRental && RentalTools && <RentalTools mode="tolls" />}
          {balanceConfirmationFailed && <p className="panel" role="alert">Payment confirmation is unavailable. Refresh the page to check Stripe before paying again. <button type="button" className="secondary-btn" onClick={() => window.location.reload()}>Check payment status</button></p>}
          {billingStatements.map(id => {
            const rental=rentals.find(r=>r.id===id);
            const props={revision:statementRevision,client:supabase,rental,checkout:openStatementCheckout,confirming:paymentSaving || balanceConfirmationFailed};
            return (isTripInProgress(rental) || rental?.status==='completed') && !rental.merchant_id
              ? <BalancePicker key={id} {...props} onExtension={()=>{setActiveTab('overview');setTripManagerOpen(true);}}/>
              : <BalanceStatement key={id} {...props} rentalId={id}/>;
          })}
          {!billingStatements.length && !showBookingBill && <section className="panel"><h3>Billing</h3><p>{!portalDataReady || portalHealth.refreshing ? 'Loading your rentals…' : portalHealth.errors.some(e => e.label === 'Rentals') ? 'Your rentals could not be loaded.' : 'There are no rental invoices to display.'}</p><button type="button" className="secondary-btn" onClick={() => loadPortalData(session.user.id, {silent:true})}>Refresh rentals</button></section>}
          {tripStatement && !explicitStatement && approvedUnpaidExtension && <button className="secondary-btn" type="button" onClick={() => { setActiveTab('overview'); setTripManagerOpen(true); }}>Open Approved Extension</button>}
        </>}
        {activeTab === 'payment' && showBookingBill && (
          <section className="panel payment-panel-clean" id="payment">
            <p className="eyebrow">Billing</p>
            <h3>Deposit & Rental Payment</h3>
            <p className="muted">
              Review the exact amount due today before payment. Your remaining security deposit is refunded within 30 calendar days after return, or sooner if required by law. Deductions are itemized. Tickets and related fines may be charged or invoiced for up to one year after the scheduled return date, including approved extensions, with prior itemized notice and supporting documentation.
            </p>
            <Under25PricingNotice rental={currentRental} estimate={estimate} />
            <div className="payment-summary-grid">
              <div className="invoice-row"><span>Rental Days</span><strong>{currentRental ? getRentalDaysSafe(currentRental.pickup_date, currentRental.return_date) : estimate ? `${estimate.days} days` : 'Pending'}</strong></div>
              <div className="invoice-row"><span>Base Rental</span><strong>{currentRental ? money(currentRental.base_rental_total ?? currentRental.rental_total) : estimate ? money(estimate.baseRentalTotal) : 'Pending'}</strong></div>
              {Number(currentRental?.under_25_markup_amount || estimate?.markupAmount || 0) > 0 && <div className="invoice-row"><span>Under-25 Rental Markup ({Number(currentRental?.under_25_markup_percentage ?? estimate?.markupPercentage ?? 0)}%)</span><strong>{money(currentRental?.under_25_markup_amount ?? estimate?.markupAmount)}</strong></div>}
              {Number(currentRental?.discount_amount || 0) > 0 && <div className="invoice-row discount-row"><span>Discount ({currentRental.discount_code})</span><strong>−{money(currentRental.discount_amount)}</strong></div>}
              {Number(currentRental?.manual_discount_amount || 0) > 0 && <div className="invoice-row discount-row"><span>Manual reservation discount ({manualDiscountDescriptor(currentRental)})</span><strong>−{money(currentRental.manual_discount_amount)}</strong></div>}
              <div className="invoice-row"><span>Rental Total</span><strong>{currentRental ? money(currentRental.rental_total) : estimate ? money(estimate.rentalTotal) : 'Pending'}</strong></div>
              <div className="invoice-row"><span>CT Sales Tax{taxRateSuffix(currentRental ? currentRental.contract_sales_tax_rate : estimate?.taxRate)}</span><strong>{currentRental ? money(currentRental.tax_amount) : estimate ? money(estimate.taxAmount) : 'Pending'}</strong></div>
              <div className="invoice-row"><span>Refundable Security Deposit{currentRental?.under_25_deposit_adjustment_type || estimate?.under25 ? ' (Age 21–24)' : ''}</span><strong>{currentRental?.discount_waives_security_deposit ? 'Waived' : currentRental ? money(currentRental.security_deposit) : estimate ? money(estimate.securityDeposit) : 'Pending'}</strong></div>
              <ServiceFeesSummary tourism={Number(currentRental?.tourism_surcharge ?? estimate?.tourism ?? 0)} serviceFees={serviceFees} total={currentRental?.service_fee_total ?? estimate?.serviceFeeTotal} />
              <div className="invoice-row total-row"><span>{currentRental ? 'Rental invoice including deposit' : 'Total Due Today'}</span><strong>{currentRental ? money(currentRentalInvoiceTotal) : estimate && !estimate.invalid ? money(estimate.checkoutTotal + estimate.securityDeposit) : 'Pending'}</strong></div>
              {currentRental && <>
                {currentAccount?.pricing_periods?.map((period) => <div className="invoice-row" key={period.id}><span>{new Date(period.starts_at).toLocaleDateString('en-US', { timeZone: 'America/New_York' })} – {new Date(period.ends_at).toLocaleDateString('en-US', { timeZone: 'America/New_York' })} · {money(period.daily_rate)}/day (included above)</span><strong>{money(period.rental_amount)}</strong></div>)}
                <div className="invoice-row payment-credit-row"><span>Payments Credited</span><strong>−{money(currentRentalPaidToDate)}</strong></div>
                <div className="invoice-row balance-due-row"><span>Remaining Rental Balance</span><strong>{money(currentRentalBalanceDue)}</strong></div>
              </>}
            </div>
            {currentRental && !paymentPaid && <div className="discount-code-card">
              <div><Tag size={19}/><span><strong>{currentRental.discount_code ? `${currentRental.discount_code} applied` : 'Have a promotion code?'}</strong><small>{currentRental.discount_code ? `Your customer total includes ${money(currentRental.discount_amount)} in savings.` : 'Paste the code from the website banner or popup. Your exact total and Stripe payment update immediately.'}</small></span></div>
              {!currentRental.discount_code && <div className="discount-code-entry"><input aria-label="Discount code" value={discountInput} maxLength="24" placeholder="DISCOUNT CODE" onChange={(event) => setDiscountInput(event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}/><button type="button" className="secondary-btn" disabled={discountSaving || !discountInput.trim()} onClick={applyCustomerDiscount}>{discountSaving ? 'Applying…' : 'Apply code'}</button></div>}
            </div>}
            <details className="payment-terms-details">
              <summary>Rental terms and pickup requirements</summary>
              <div className="payment-summary-grid">
                <div className="invoice-row"><span>Mileage Included</span><strong>{MILEAGE_POLICY}</strong></div>
                <div className="invoice-row"><span>Pickup Address</span><strong>{paymentPaid ? RENTMECT_ADDRESS : 'Address provided after checkout and in your confirmation email'}</strong></div>
                <div className="invoice-row"><span>Required Before Pickup</span><strong>Phone, agreement, payment, saved driver license, and insurance for this rental</strong></div>
                <div className="invoice-row"><span>Cancellation</span><strong>{CANCELLATION_TERMS}</strong></div>
              </div>
            </details>
            <BookingExtras bill={bill} compact/>
            {currentRentalAdditionalCharges.length > 0 && (
              <div className="additional-charge-list">
                <h4>Additional rental charges</h4>
                <p className="muted">Tolls, add-ons, or other charges added by Rent Me CT appear here with their exact tax and payment status.</p>
                {currentRentalAdditionalCharges.map((charge) => {
                  const breakdown = charge.source_type==='tollspot' && charge.description?.split(' • Toll $').at(1)
                  const description = breakdown ? 'Toll $'+breakdown : charge.description
                  const waivedToll = breakdown && charge.status==='waived'
                  return <div className="invoice-row" key={charge.id}>
                  <span>{charge.name}{description ? ` — ${description}` : ''}<small>Rental {String(charge.rental_id).slice(0, 8).toUpperCase()} • {waivedToll ? 'No additional charge' : prettyStatus(charge.status)}</small></span>
                  <strong>{money(waivedToll ? 0 : ['pending', 'failed', 'checkout_open'].includes(charge.status) ? additionalChargeBalance(charge) : charge.total_amount)}{charge.allocation_managed && <small>{money(charge.total_amount)} original · {money(additionalChargeBalance(charge))} remaining</small>}</strong>
                  {currentRental?.merchant_id && ['pending', 'failed', 'checkout_open'].includes(charge.status) && <button className="secondary-btn" type="button" onClick={() => payAdditionalRentalCharge(charge)} disabled={paymentSaving || Boolean(livePayment?.requestId || charge.payment_receipt_id || charge.external_toll_receipt_id || charge.checkout_creation_token)}>{paymentSaving ? 'Opening…' : 'Pay charge'}</button>}
                </div>})}
              </div>
            )}
            <div className="agreement-status-box">
              <CheckCircle2 size={24} />
              <div>
                <strong>After payment</strong>
                <span>Rent Me CT reviews the required documents, confirms pickup, and keeps the reservation visible here for messages and return instructions.</span>
              </div>
            </div>
            {(missingRequiredDocuments || documentsRejected) && (
              <DocumentRequirementNotice
                licenseUploaded={licenseUploaded}
                insuranceUploaded={insuranceUploaded}
                licenseRejected={licenseRejected}
                insuranceRejected={insuranceRejected}
              />
            )}
            {paymentPaid && <p className="auth-message">{currentRental?.discount_waives_security_deposit ? 'Booking completed with the security deposit waived.' : 'Payment recorded. Deposit is marked as held.'}</p>}
            {approvedUnpaidExtension && (
              <div className="extension-payment-card">
                <strong>Manage this extension with your trip</strong>
                <span>The extension status, insurance requirement, payment deadline, and secure payment action are kept together under Manage This Trip.</span>
                <button className="secondary-btn" type="button" onClick={() => { setActiveTab('overview'); setTripManagerOpen(true); }}>Open Approved Extension</button>
              </div>
            )}
            {!approvedUnpaidExtension && <button className="primary-btn big-action" onClick={currentRental && !currentRental.merchant_id ? () => resumeReservation(currentRental.id,true) : startStripeCheckout} disabled={paymentSaving || checkoutExpired || paymentPaid}>
              <CreditCard size={18} /> {paymentPaid ? 'Payment Complete' : paymentSaving ? 'Loading payment methods…' : bookingAmountDue > 0 ? `Continue to payment · ${money(bookingAmountDue)}` : 'Complete booking'}
            </button>}
          </section>
        )}

        {activeTab === 'history' && (
          <section className="panel" id="history">
            <p className="eyebrow">Previous Orders</p>
            <h3>Rental History</h3>
            {previousRentals.length === 0 && <p className="muted">No previous rentals yet.</p>}
            {previousRentals.map((order) => (
              <div className="history-row" key={order.id}>
                <div>
                  <strong>{order.vehicles?.name || 'Vehicle'}</strong>
                  <span>{formatRentalDate(order.pickup_date, order.pickup_time)} - {formatRentalDate(order.return_date, order.return_time)}</span>
                </div>
                <em>{prettyStatus(order.status)}</em>
              </div>
            ))}
          </section>
        )}

        {activeTab === 'messages' && (
          <section className="panel messages-panel" id="messages">
            <p className="eyebrow">Support</p>
            <h3>Message Rent Me CT</h3>
            <div className="message-box tall-message-box">
              {messages.length === 0 && (
                <div className="message">
                  <strong>Rent Me CT</strong>
                  <p>Send us a message about pickup, return, extension, documents, agreement, or billing.</p>
                  <span>Now</span>
                </div>
              )}
              {messages.map((m) => (
                <div className={m.sender_role === 'client' ? 'message own' : 'message'} key={m.id}>
                  <strong>{m.sender_role === 'client' ? 'You' : 'Rent Me CT'}</strong>
                  <p>{m.message}</p>
                  <span>{new Date(m.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
            <form className="support-form" onSubmit={sendSupportMessage}>
              <label className="sr-only" htmlFor="client-support-message">Message Rent Me CT</label>
              <input
                id="client-support-message"
                value={supportText}
                onChange={(e) => setSupportText(e.target.value)}
                placeholder="Ask about pickup, return, extension, documents, billing..."
                disabled={supportSending}
              />
              <button disabled={supportSending || !supportText.trim()}>{supportSending ? 'Sending…' : 'Send'}</button>
            </form>
          </section>
        )}
      </main>

      {identityNameConfirmationOpen && <IdentityNameConfirmationModal byText={identityByText} lastFour={profile?.phone?.slice(-4)}
        fullName={profile?.full_name}
        birthday={profile?.date_of_birth}
        onCancel={() => setIdentityNameConfirmationOpen(false)}
        onCorrect={editDetailsBeforeIdentity}
        onConfirm={confirmIdentityVerification}
        onMatch={warmBookingPayment}
      />}

      {agreementModalOpen && (
        <FlowStepErrorBoundary label="rental agreement" onClose={() => setAgreementModalOpen(false)}>
          <AgreementModal
            agreementText={agreementTextWithDetails}
            agreementChecked={agreementChecked}
            agreementSigned={agreementSigned}
            setAgreementChecked={setAgreementChecked}
            signatureName={signatureName}
            setSignatureName={setSignatureName}
            signatureImageData={signatureImageData}
            setSignatureImageData={setSignatureImageData}
            signAgreement={signAgreement}
            agreementSaving={agreementSaving}
            checkPayment={()=>checkBookingPayment(true)} agreementError={agreementError}
            currentRental={currentRental}
            onClose={() => setAgreementModalOpen(false)}
          />
        </FlowStepErrorBoundary>
      )}

      {wizardOpen && (
        <FlowStepErrorBoundary label="reservation" onClose={() => setWizardOpen(false)}>
          <WizardModal
          earlyCouponField={earlyCouponField}
            wizardSteps={wizardSteps}
            wizardStep={wizardStep}
          setWizardOpen={setWizardOpen}
          wizardReminder={wizardReminder}
          setWizardReminder={setWizardReminder}
          previousWizardStep={previousWizardStep}
          nextWizardStep={nextWizardStep}
          setWizardStep={setWizardStep}
          profileForm={profileForm}
          setProfileForm={setProfileForm}
          birthDateConfirmed={birthDateConfirmed}
          setConfirmedBirthDate={setConfirmedBirthDate}
          identityCorrectionTarget={identityCorrectionTarget}
          setIdentityCorrectionTarget={setIdentityCorrectionTarget}
          phoneCode={phoneCode}
          setPhoneCode={setPhoneCode}
          updateProfilePhone={updateProfilePhone}
          sendPhoneCode={async () => {
            if (await sendPhoneCode()) await nextWizardStep({phoneJustVerified:true});
          }}
          verifyPhoneCode={async (code) => {
            const verified = await verifyPhoneCode(code);
            if (verified) await nextWizardStep({ phoneJustVerified: true });
          }}
          sendingCode={sendingCode}
          verifyingCode={verifyingCode}
          loginPhoneMatches={loginPhoneMatches}
          phoneVerified={phoneVerified}
          bookingFlowTestMode={bookingFlowTestMode}
          checkoutVehicleChoices={checkoutVehicleChoices}
          inventoryStatus={inventoryStatus}
          retryInventory={() => loadPortalSection('inventory', session.user.id, { force: true })}
          reservationForm={reservationForm}
          setReservationForm={setReservationForm}
          bookingPolicy={bookingPolicy}
          selectedVehicle={selectedVehicle}
          estimate={estimate}
          reservationSaving={reservationSaving}
          startStripeCheckout={startStripeCheckout}
          paymentSaving={paymentSaving}
          paymentPaid={paymentPaid}
          paymentPartiallyPaid={paymentPartiallyPaid}
          bill={bill}
          remainingRentalBalance={remainingRentalBalance}
          netRentalPaid={netRentalPaid}
          identityStatus={identityStatus}
          identityErrorCode={identityErrorCode}
          identityVerified={identityVerified}
          identitySaving={identitySaving || textingIdentity}
          desktopIdentity={desktopIdentity && !currentRental?.merchant_id && phoneVerified && profile?.phone_verification_method !== 'admin_in_person'}
          phoneWait={phoneWait}
          startIdentityVerification={startIdentityVerification}
          refreshIdentityVerification={refreshIdentityVerification}
          uploadDocument={uploadDocument}
          insurancePacket={currentInsurancePacket}
          uploadInsurancePacket={uploadInsurancePacket}
          uploadProgress={uploadProgress}
          documentUploadBusy={documentUploadBusy}
          licenseUploaded={licenseUploaded}
          insuranceUploaded={insuranceUploaded}
          agreementSigned={agreementSigned}
          openAgreement={() => { setWizardOpen(false); setAgreementError(''); setAgreementModalOpen(true); }}
          serviceFees={serviceFees}
          discountInput={discountInput}
          setDiscountInput={setDiscountInput}
          discountSaving={discountSaving}
          applyCustomerDiscount={applyCustomerDiscount}
          insuranceCoverage={insuranceCoverage}
          setInsuranceCoverage={setInsuranceCoverage}
            currentRental={currentRental}
            bookingAvailability={bookingAvailability}
            retryAvailability={() => setAvailabilityAttempt(value => value + 1)}
            hasWebsiteHold={Boolean(pendingBookingId || getBookingIdFromUrl())}
          />
        </FlowStepErrorBoundary>
      )}
    </div>
  );
}

function LegalNameFields({ profileForm, setProfileForm, identityVerified = false, className = '' }) {
  const updateName = (field, value) => {
    setProfileForm((current) => {
      const next = { ...current, [field]: value };
      next.full_name = [next.first_name, next.last_name]
        .map((part) => String(part || '').trim())
        .filter(Boolean)
        .join(' ');
      return next;
    });
  };

  return (
    <div className={`legal-name-fields ${className}`.trim()}>
      <label>
        <span>Legal first name</span>
        <input
          type="text"
          name="given-name"
          autoComplete="given-name"
          autoCapitalize="words"
          enterKeyHint="next"
          placeholder="As shown on your government ID"
          value={profileForm.first_name}
          onChange={(event) => updateName('first_name', event.target.value)}
          disabled={identityVerified}
        />
      </label>
      <label>
        <span>Legal last name</span>
        <input
          type="text"
          name="family-name"
          autoComplete="family-name"
          autoCapitalize="words"
          enterKeyHint="next"
          placeholder="As shown on your government ID"
          value={profileForm.last_name}
          onChange={(event) => updateName('last_name', event.target.value)}
          disabled={identityVerified}
        />
      </label>
      <LegalNameIdNotice />
    </div>
  );
}

function EmailMarketingPreference({ profileForm, setProfileForm }) {
  return (
    <label className="email-marketing-preference">
      <input
        type="checkbox"
        checked={Boolean(profileForm.email_marketing_opt_in)}
        onChange={(event) => setProfileForm((current) => ({ ...current, email_marketing_opt_in: event.target.checked }))}
      />
      <span>
        <strong>Email me occasional offers and Rent Me CT updates.</strong>
        <small>This is optional. You can unsubscribe from any marketing email at any time.</small>
      </span>
    </label>
  );
}

function SmsTransactionalPreference({ profileForm, setProfileForm }) {
  return (
    <div className="sms-consent-preference">
      <label>
        <input
          type="checkbox"
          checked={Boolean(profileForm.sms_transactional_opt_in)}
          onChange={(event) => setProfileForm((current) => ({ ...current, sms_transactional_opt_in: event.target.checked }))}
        />
        <span>
          <strong>Text me about my rental and Rent Me CT account.</strong>
          <small>This optional checkbox is for recurring transactional messages, not marketing.</small>
        </span>
      </label>
      <p>
        By checking this box, you agree to receive automated transactional texts from Rent Me CT about bookings, payments, documents, pickup, returns, extensions, and customer support. Message frequency varies. Message and data rates may apply. Reply <strong>STOP</strong> to unsubscribe or <strong>HELP</strong> for help. Consent is not a condition of purchase. Read the <a href={SMS_TERMS_URL} target="_blank" rel="noopener noreferrer">SMS Terms</a> and <a href={SMS_PRIVACY_URL} target="_blank" rel="noopener noreferrer">Privacy Policy</a>.
      </p>
    </div>
  );
}

function SmsVerificationDisclosure() {
  return <p className="sms-verification-disclosure">Selecting the verification-code button requests one automated security text from Rent Me CT. Message and data rates may apply.</p>;
}

function TripQuoteSkeleton() {
  return <div className="booking-card-placeholder trip-quote-skeleton" role="status">
    <span className="booking-loading-announcement">Checking availability and pricing…</span>
    <i/><i/><i/>
  </div>;
}

function AccountPaymentPage({type,id,rentalId,email,onBack,items,staffRequest}) {
  const [request,setRequest] = useState(null);
  const started = useRef(false);
  function load() {
    async function prepare() {
      const targetKey = {balance:'rentalId',extension:'extensionRequestId',charge:'chargeId',rental:'rentalId'}[type];
      if (!targetKey || !id || !rentalId || (type==='balance' && !items?.length)) throw Error('Return to your account to select a payment.');
      const url = new URL(window.location.pathname,window.location.origin);
      if (type === 'extension') url.searchParams.set('extension',id);
      else {url.searchParams.set('billing','1');url.searchParams.set('statement',rentalId);}
      url.searchParams.set('payment','stripe_success');
      const {data,error} = await supabase.functions.invoke('stripe-web-hook',{body:{
        action:'create_checkout',presentation:'inline',targetType:type==='balance'?'rental':type,[targetKey]:id,successUrl:url.toString(),
        bookingRequestId:staffRequest || undefined,
        balanceItems:staffRequest ? undefined : items?.map(({id,kind,cents})=>({id,kind,cents})),
      }});
      const hosted = !error && hostedStripeUrl(data);
      if (hosted) { window.location.assign(hosted); return; }
      if (error || !data?.clientSecret) {
        let detail=data?.error;
        try {detail ||= (await error?.context?.clone().json())?.error;} catch {}
        if (data?.noPaymentRequired) {window.location.replace('?billing=1&statement='+encodeURIComponent(rentalId));return;}
        throw Error(detail || 'Payment methods could not be loaded. Please retry.');
      }
      if(items && data.amountCents!==selectionTotal(items))throw Error('The payment amount changed. Return to Billing to review it.');
      url.searchParams.set('session_id',data.sessionId);
      return {...data,confirmationUrl:url.toString()};
    }
    setRequest(prepare().then(session=>({session}),error=>({error})));
  }
  useEffect(()=>{if(!started.current){started.current=true;load();}},[]);
  return <main className="final-payment-page">{request && <BookingCardPayment rentalId={rentalId} request={request} onRetry={load}
    onBack={onBack} logo={logoUrl} email={email} accountPayment amount={items?selectionTotal(items)/100:null}
    balanceDetails={items?()=> <PaymentItems items={items}/>:undefined}
    title={type==='extension'?'Trip change payment':'Balance payment'}/>}</main>;
}

function ReturnConfirmationModal({ rental, saving, onClose, onConfirm }) {
  const [confirmed, setConfirmed] = useState(false);
  const dialogRef = useDialogFocus(onClose);
  return <div className="modal-backdrop return-confirmation-modal-backdrop" role="presentation">
    <section ref={dialogRef} className="return-confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="returnConfirmationTitle" aria-describedby="returnConfirmationDescription" tabIndex="-1">
      <div className="modal-header">
        <div><p className="eyebrow">Physical dropoff</p><h2 id="returnConfirmationTitle">Has the vehicle actually been returned?</h2></div>
        <button type="button" className="wizard-close" onClick={onClose} disabled={saving} aria-label="Close return confirmation"><X size={20}/></button>
      </div>
      <p id="returnConfirmationDescription">Only continue after <strong>{rental?.vehicles?.name || 'the vehicle'}</strong> is parked at {RENTMECT_ADDRESS} and the keys have been dropped off.</p>
      <div className="return-confirmation-warning"><AlertTriangle size={20}/><span>This reports physical dropoff to Rent Me CT. It does not close the rental or release the deposit; an administrator must inspect the vehicle first.</span></div>
      <label className="checkbox-row return-confirmation-check">
        <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} disabled={saving}/>
        I confirm the vehicle and keys have been physically returned.
      </label>
      <div className="modal-actions">
        <button type="button" className="secondary-btn" onClick={onClose} disabled={saving}>Not yet</button>
        <button type="button" className="primary-btn" onClick={onConfirm} disabled={!confirmed || saving}>{saving ? 'Recording Return…' : 'Report Vehicle Dropped Off'}</button>
      </div>
    </section>
  </div>;
}

function ConfirmReservation({ vehicle, trip, onClose, onConfirm }) {
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const dialogRef = useDialogFocus(() => { if (!lock.current) onClose(); });
  async function confirm() {
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    try { await onConfirm(); }
    finally { lock.current = false; setSaving(false); onClose(); }
  }
  return <div className="vehicle-reminder-backdrop">
    <section ref={dialogRef} className="vehicle-reminder-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-reservation-title" tabIndex="-1">
      <h3 id="confirm-reservation-title">Create reservation?</h3>
      <strong>{vehicle.name}</strong>
      <p>Pickup · {formatRentalDate(trip.pickupDate, trip.pickupTime)}<br/>Return · {formatRentalDate(trip.returnDate, trip.returnTime)}</p>
      <button type="button" className="primary-btn" disabled={saving} onClick={confirm}>{saving ? 'Creating reservation…' : 'Yes, create reservation'}</button>
      <button type="button" className="secondary-btn" disabled={saving} onClick={onClose}>Choose another vehicle</button>
    </section>
  </div>;
}

function CheckoutPhoneCode({ value, onChange, onComplete, busy, sending }) {
  return (
    <label>
      <span>Phone verification code</span>
      <input className="preview-code-input" inputMode="numeric" autoComplete="one-time-code"
        placeholder="6-digit code" value={value} readOnly={busy} disabled={sending}
        onChange={(event) => {
          const code = event.target.value.replace(/\D/g, '');
          if (code.length > 6) return;
          onChange(code);
          if (code.length === 6) void onComplete(code);
        }}
      />
      <small role="status">{busy ? 'Verifying…' : 'Enter the code to continue automatically.'}</small>
    </label>
  );
}

function WizardModal({
  earlyCouponField,
  wizardSteps,
  wizardStep,
  setWizardOpen,
  wizardReminder,
  setWizardReminder,
  previousWizardStep,
  nextWizardStep,
  setWizardStep,
  profileForm,
  setProfileForm,
  birthDateConfirmed,
  setConfirmedBirthDate,
  identityCorrectionTarget,
  setIdentityCorrectionTarget,
  phoneCode,
  setPhoneCode,
  updateProfilePhone,
  sendPhoneCode,
  verifyPhoneCode,
  sendingCode,
  verifyingCode,
  loginPhoneMatches,
  phoneVerified,  bookingFlowTestMode,
  checkoutVehicleChoices,
  inventoryStatus,
  retryInventory,
  reservationForm,
  setReservationForm,
  bookingPolicy,
  selectedVehicle,
  estimate,
  reservationSaving,
  startStripeCheckout,
  paymentSaving,
  paymentPaid,
  paymentPartiallyPaid,
  bill, remainingRentalBalance,
  netRentalPaid,
  identityStatus,
  identityErrorCode,
  identityVerified,
  identitySaving,
  desktopIdentity, phoneWait,
  startIdentityVerification,
  refreshIdentityVerification,
  uploadDocument,
  uploadInsurancePacket,
  insurancePacket,
  uploadProgress,
  documentUploadBusy,
  licenseUploaded,
  insuranceUploaded,
  agreementSigned,
  openAgreement,
  serviceFees,
  discountInput,
  setDiscountInput,
  discountSaving,
  applyCustomerDiscount,
  insuranceCoverage,
  setInsuranceCoverage,
  currentRental,
  bookingAvailability,
  retryAvailability,
  hasWebsiteHold,
}) {
  const step = wizardSteps[wizardStep];
  const Icon = step.icon;
  const [vehicleReminder, setVehicleReminder] = useState(null);
  const dialogRef = useDialogFocus(() => setWizardOpen(false));
  const wizardBodyRef = useRef(null);
  const correctingIdentity = Boolean(identityCorrectionTarget);
  const showCorrectionName = ['full_name', 'identity_details'].includes(identityCorrectionTarget);
  const showCorrectionBirthday = ['date_of_birth', 'identity_details'].includes(identityCorrectionTarget);
  const bookingWindowState = getCustomerBookingWindow(reservationForm, bookingPolicy);
  const choosingTrip = wizardStep === 1 && !currentRental;
  const availableVehicles = bookingWindowState.valid ? checkoutVehicleChoices.filter(vehicle =>
    isBookingFlowTestVehicle(vehicle) || bookingAvailabilityDecision(bookingAvailability, reservationForm, vehicle.id).available ||
    (hasWebsiteHold && selectedVehicle?.id === vehicle.id)
  ) : [];
  const selectedAvailability = bookingAvailabilityDecision(bookingAvailability, reservationForm, selectedVehicle?.id);
  const wizardPrimaryDisabled = (wizardStep === 0 && verifyingCode) || reservationSaving;

  useEffect(() => {
    wizardBodyRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [wizardStep]);


  return (
    <div className="wizard-backdrop" role="presentation">
      <div ref={dialogRef} className="wizard-modal" role="dialog" aria-modal="true" aria-labelledby="guided-rental-step-title" tabIndex="-1">
        <div className="wizard-header">
          <div>
            {currentRental && <p className="eyebrow">Step {wizardStep + 1} of {wizardSteps.length}</p>}
            <h2 id="guided-rental-step-title"><Icon size={24} /> {step.title}</h2>
            {currentRental && <span>{step.status}</span>}
          </div>
          <button className="wizard-close" type="button" aria-label="Close reservation" onClick={() => setWizardOpen(false)}>
            <X size={20} />
          </button>
        </div>

        {currentRental && <div className="wizard-progress">
          {wizardSteps.map((item, index) => (
            <div
              key={item.title}
              className={[
                'wizard-dot',
                item.completed ? 'complete' : '',
                index === wizardStep && !item.completed ? 'active' : '',
              ].filter(Boolean).join(' ')}
            >
              {item.completed ? <CheckCircle2 size={15} /> : index + 1}
            </div>
          ))}
        </div>}

        {wizardReminder && (
          <div className="wizard-reminder" role="alert">
            <AlertTriangle size={19} />
            <div>
              <strong>{wizardReminder.title}</strong>
              <span>{wizardReminder.text}</span>
            </div>
            <button type="button" onClick={() => setWizardReminder(null)} aria-label="Dismiss reminder">
              <X size={16} />
            </button>
          </div>
        )}

        <div ref={wizardBodyRef} className="wizard-body">
          {wizardStep === 0 && (
            <div className="portal-form">
              <p className="muted">
                {correctingIdentity
                  ? 'Correct only the highlighted identity information below. Your verified email and phone number will not be changed.'
                  : 'Add your renter details once, then verify your phone. Your passwordless account is already connected to this booking.'}
              </p>

              {(!correctingIdentity || showCorrectionName) && <LegalNameFields
                profileForm={profileForm}
                setProfileForm={setProfileForm}
                identityVerified={identityVerified && !correctingIdentity}
              />}
              {identityVerified && !correctingIdentity && <small className="identity-name-lock-note">Identity is verified for this reservation. Your legal name and birthday stay locked.</small>}

              {(!correctingIdentity || showCorrectionBirthday) && <BirthdayInput
                idPrefix="wizard-birthday"
                value={profileForm.date_of_birth}
                onChange={(dateOfBirth) => setProfileForm((current) => ({ ...current, date_of_birth: dateOfBirth }))}
                confirmed={birthDateConfirmed}
                onConfirmedChange={(isConfirmed) => setConfirmedBirthDate(isConfirmed ? profileForm.date_of_birth : '')}
                autoFocus={identityCorrectionTarget === 'date_of_birth'}
                disabled={identityVerified && !correctingIdentity}
              />}

              {!correctingIdentity && <>
                <label>
                <span>What will you use the vehicle for?</span>
                <textarea
                  placeholder="Example: commuting to work, a family trip, or local personal errands"
                  maxLength="500"
                  value={profileForm.intended_vehicle_use}
                  onChange={(e) => setProfileForm({ ...profileForm, intended_vehicle_use: e.target.value })}
                  required
                />
                <small>{profileForm.intended_vehicle_use.length}/500 characters</small>
              </label>

                <label><span>Phone number</span><input
                  type="tel"
                  autoComplete="tel"
                  placeholder="Example: 8605551234"
                  value={profileForm.phone}
                  disabled={verifyingCode || sendingCode}
                  onChange={(e) => {
                    updateProfilePhone(e.target.value);
                  }}
                /></label>

                <EmailMarketingPreference profileForm={profileForm} setProfileForm={setProfileForm} />
                <SmsTransactionalPreference profileForm={profileForm} setProfileForm={setProfileForm} />
                <SmsVerificationDisclosure />

                <button className="primary-btn" type="button" onClick={sendPhoneCode} disabled={sendingCode || verifyingCode || phoneVerified}>
                  {phoneVerified ? 'Phone Verified' : loginPhoneMatches ? 'Save details with verified phone' : sendingCode ? 'Saving & sending...' : 'Save Details & Send Verification Code'}
                </button>
                {!phoneVerified && !loginPhoneMatches && <small>Your renter details and phone number are saved automatically before the code is sent.</small>}

                {!phoneVerified && !loginPhoneMatches && <CheckoutPhoneCode value={phoneCode} busy={verifyingCode} sending={sendingCode}
                  onChange={(code) => { setWizardReminder(null); setPhoneCode(code); }}
                  onComplete={verifyPhoneCode} />}
              </>}
            </div>
          )}

          {wizardStep === 1 && (
            <div className="portal-form">
              {earlyCouponField}
              <div className="vehicle-date-grid">
                <label>Pickup date<input
                  type="date"
                  min={getTodayDateInputValue()}
                  value={reservationForm.pickupDate}
                  onChange={(e) => {
                    setWizardReminder(null);
                    const pickupDate = e.target.value || getTodayDateInputValue();
                    setReservationForm((current) => ensureCustomerMinimumReturn({ ...current, pickupDate }, bookingPolicy));
                  }}
                /></label>

                <label>Return date<input
                  type="date"
                  min={getNextDateInputValue(reservationForm.pickupDate || getTodayDateInputValue())}
                  value={reservationForm.returnDate}
                  onChange={(e) => {
                    setWizardReminder(null);
                    setReservationForm({ ...reservationForm, returnDate: e.target.value });
                  }}
                /></label>

                <label>Pickup time<select
                  value={reservationForm.pickupTime}
                  onChange={(e) => {
                    setWizardReminder(null);
                    setReservationForm((current) => ensureCustomerMinimumReturn({ ...current, pickupTime: e.target.value }, bookingPolicy));
                  }}
                >
                  {timeOptions().map((t) => <option key={t}>{t}</option>)}
                </select></label>

                <label>Return time<select
                  value={reservationForm.returnTime}
                  onChange={(e) => {
                    setWizardReminder(null);
                    setReservationForm({ ...reservationForm, returnTime: e.target.value });
                  }}
                >
                  {timeOptions().map((t) => <option key={t}>{t}</option>)}
                </select></label>
              </div>

              <div className={`booking-policy-customer-note ${bookingWindowState.valid ? 'valid' : 'invalid'}`} role="status">
                <Clock size={18}/>
                <span>{bookingWindowState.valid
                  ? `${formatCustomerAdvanceNotice(bookingPolicy)} This trip is ${formatCustomerDuration(bookingWindowState.actualMinutes)} and is billed as ${bookingWindowState.billableDays} day${bookingWindowState.billableDays === 1 ? '' : 's'}.`
                  : bookingWindowState.error}</span>
              </div>

              {(inventoryStatus === 'loading' || inventoryStatus === 'idle') && (
                <div className="vehicle-picker-status" role="status">
                  <span className="loading-spinner" aria-hidden="true" />
                  <strong>Loading available vehicles…</strong>
                </div>
              )}

              {inventoryStatus === 'error' && (
                <div className="vehicle-picker-status error" role="alert">
                  <strong>Vehicles could not load.</strong>
                  <span>Try again without closing your reservation.</span>
                  <button className="secondary-btn" type="button" onClick={retryInventory}>Retry Vehicles</button>
                </div>
              )}

              {inventoryStatus === 'ready' && bookingWindowState.valid && availableVehicles.length === 0 && (
                <div className="vehicle-picker-status" role="status">
                  {selectedAvailability.status === 'loading' ? 'Checking availability…' :
                    bookingAvailability.status === 'error' ? <><span>Availability could not load.</span><button type="button" className="secondary-btn" onClick={retryAvailability}>Retry availability</button></> :
                    'No vehicles available for these dates. Choose different dates or times.'}
                </div>
              )}
              {inventoryStatus === 'ready' && availableVehicles.length > 0 && <div className="vehicle-picker-grid">
                {availableVehicles.map((vehicle) => {
                  const selected = reservationForm.vehicleId === vehicle.id;
                  return (
                    <button
                      type="button"
                      key={vehicle.id}
                      className={[
                        'vehicle-picker-card',
                        selected ? 'selected' : '',
                      ].filter(Boolean).join(' ')}
                      onClick={() => {
                        setWizardReminder(null);
                        setReservationForm({ ...reservationForm, vehicleId: vehicle.id });
                        setVehicleReminder(vehicle);
                      }}
                      aria-pressed={selected}
                    >
                      <span className="vehicle-picker-image">
                        {isBookingFlowTestVehicle(vehicle)
                          ? <span className="test-vehicle-placeholder"><Car size={28} /><small>No photo — test only</small></span>
                          : <img
                              src={getVehicleImage(vehicle)}
                              alt={`${vehicle.name} rental vehicle`}
                              width="640"
                              height="400"
                              loading="eager"
                              decoding="async"
                              onError={(event) => {
                                const fallback = getVehicleImageFallback(vehicle, 0);
                                if (event.currentTarget.src !== fallback) event.currentTarget.src = fallback;
                              }}
                            />}
                      </span>
                      <span className="vehicle-picker-info">
                        <strong>{vehicle.name}</strong>
                        <span>{money(vehicle.daily_rate)}/day</span>

                      </span>
                      <span className="vehicle-picker-action">Select vehicle</span>
                    </button>
                  );
                })}
              </div>}

              {estimate && (
                <div className="invoice-row">
                  <span>{estimate.invalid ? estimate.error || 'Quote unavailable' : `${estimate.days} rental days`}</span>
                  <strong>{estimate.invalid ? 'Invalid' : `${money(estimate.checkoutTotal)} + deposit ${money(estimate.securityDeposit)}`}</strong>
                  {!estimate.invalid && profileForm.date_of_birth && <small>{isCustomerUnder25(profileForm.date_of_birth) ? 'Under-25 deposit applied' : 'Standard deposit applied'}</small>}
                </div>
              )}

            </div>
          )}

          {wizardStep === 5 && <div className="wizard-agreement-step">
            <div className="guided-step-success" role="status"><FileSignature size={22}/><div>
              <strong>{agreementSigned ? 'Agreement signed successfully' : 'Sign your agreement in 3 steps'}</strong>
              <span>{agreementSigned ? 'Continue to secure payment below.' : 'Review and accept, add a typed or drawn signature, then save. Each step shows what is complete.'}</span>
            </div></div>
            <button className="primary-btn" type="button" onClick={openAgreement}>{agreementSigned ? 'View signed agreement' : 'Review & sign agreement'}</button>
          </div>}

          {wizardStep === 6 && (
            <div>
              <p className="muted">
                Confirm the totals, refundable deposit rules, mileage, pickup address, and required items before continuing to payment.
              </p>

              <Under25PricingNotice rental={currentRental} estimate={estimate} />

              <div className="invoice-row"><span>Rental Days</span><strong>{currentRental ? getRentalDaysSafe(currentRental.pickup_date, currentRental.return_date) : estimate ? `${estimate.days} days` : 'Pending'}</strong></div>
              <div className="invoice-row"><span>Base Rental</span><strong>{currentRental ? money(currentRental.base_rental_total ?? currentRental.rental_total) : estimate ? money(estimate.baseRentalTotal) : 'Pending'}</strong></div>
              {Number(currentRental?.under_25_markup_amount || estimate?.markupAmount || 0) > 0 && <div className="invoice-row"><span>Under-25 Rental Markup ({Number(currentRental?.under_25_markup_percentage ?? estimate?.markupPercentage ?? 0)}%)</span><strong>{money(currentRental?.under_25_markup_amount ?? estimate?.markupAmount)}</strong></div>}
              {Number(currentRental?.discount_amount || 0) > 0 && <div className="invoice-row discount-row"><span>Discount ({currentRental.discount_code})</span><strong>−{money(currentRental.discount_amount)}</strong></div>}
              {Number(currentRental?.manual_discount_amount || 0) > 0 && <div className="invoice-row discount-row"><span>Manual reservation discount ({manualDiscountDescriptor(currentRental)})</span><strong>−{money(currentRental.manual_discount_amount)}</strong></div>}
              <div className="invoice-row"><span>Rental Total</span><strong>{currentRental ? money(currentRental.rental_total) : estimate ? money(estimate.rentalTotal) : 'Pending'}</strong></div>
              <div className="invoice-row"><span>Taxes{taxRateSuffix(currentRental ? currentRental.contract_sales_tax_rate : estimate?.taxRate)}</span><strong>{currentRental ? money(currentRental.tax_amount) : estimate ? money(estimate.taxAmount) : 'Pending'}</strong></div>
              <div className="invoice-row"><span>Refundable Security Deposit{currentRental?.under_25_deposit_adjustment_type || estimate?.under25 ? ' (Age 21–24)' : ''}</span><strong>{currentRental?.discount_waives_security_deposit ? 'Waived' : currentRental ? money(currentRental.security_deposit) : estimate ? money(estimate.securityDeposit) : 'Pending'}</strong></div>
              <ServiceFeesSummary tourism={Number(currentRental?.tourism_surcharge ?? estimate?.tourism ?? 0)} serviceFees={serviceFees} total={currentRental?.service_fee_total ?? estimate?.serviceFeeTotal} />
              {paymentPartiallyPaid && <><div className="invoice-row discount-row"><span>Payments already received</span><strong>−{money(netRentalPaid)}</strong></div><div className="invoice-row total-row"><span>Remaining rental balance</span><strong>{money(remainingRentalBalance)}</strong></div></>}
              <BookingExtras bill={bill}/>
              <div className="invoice-row"><span>Mileage</span><strong>{MILEAGE_POLICY}</strong></div>
              <div className="invoice-row"><span>Pickup</span><strong>{paymentPaid ? RENTMECT_ADDRESS : 'Farmington, CT — address provided after checkout'}</strong></div>
              <div className="invoice-row"><span>Booking checklist</span><strong>Phone, Identity, license, insurance, and agreement are complete before payment unlocks.</strong></div>
              {currentRental && !paymentPaid && <div className="discount-code-card">
                <div><Tag size={19}/><span><strong>{currentRental.discount_code ? `${currentRental.discount_code} applied` : 'Promotion code'}</strong><small>{currentRental.discount_code ? `You saved ${money(currentRental.discount_amount)}.` : 'Apply the code before opening Stripe.'}</small></span></div>
                {!currentRental.discount_code && <div className="discount-code-entry"><input aria-label="Discount code" value={discountInput} maxLength="24" placeholder="DISCOUNT CODE" onChange={(event) => setDiscountInput(event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}/><button type="button" className="secondary-btn" disabled={discountSaving || !discountInput.trim()} onClick={applyCustomerDiscount}>{discountSaving ? 'Applying…' : 'Apply code'}</button></div>}
              </div>}

              {paymentPaid && <p className="auth-message">{currentRental?.discount_waives_security_deposit ? 'Booking completed with the security deposit waived.' : 'Payment recorded. Deposit is marked as held.'}</p>}
              {(!identityVerified || !licenseUploaded || !insuranceUploaded) && (
                <div className="pickup-reminder-box compact-reminder">
                  <ShieldCheck size={22} />
                  <div>
                  <strong>Verification still required</strong>
                  <span>Return to the required checklist step before opening Stripe.</span>
                  </div>
                </div>
              )}
              <button className="primary-btn" onClick={startStripeCheckout} disabled={paymentSaving || paymentPaid}>
                {paymentPaid ? 'Payment Complete' : paymentSaving ? 'Loading payment methods…' : paymentPartiallyPaid ? `Pay Remaining ${money(remainingRentalBalance)}` : 'Continue to payment'}
              </button>
            </div>
          )}

          {wizardStep === 2 && (
            <IdentityVerificationPanel
              status={identityStatus}
              verified={identityVerified}
              errorCode={identityErrorCode}
              saving={identitySaving}
              desktopIdentity={desktopIdentity} phoneWait={phoneWait}
              onStart={startIdentityVerification}
              onRefresh={() => refreshIdentityVerification(true)}
              onEditProfile={(target) => {
                setWizardReminder(null);
                setIdentityCorrectionTarget(target);
                setWizardStep(0);
              }}
            />
          )}

          {wizardStep === 3 && (
            <div>
              <p className="muted">
                {licenseUploaded
                  ? 'Your driver license is already on file for future rentals. Replace it here if Rent Me CT asks for a new copy.'
                  : 'Upload a clear driver license image or PDF once. Rent Me CT can reuse it for returning rentals.'}
              </p>
              <PreviewUploadCard title="Driver license" text="PDF, JPEG, PNG, or WebP up to 10 MB." complete={licenseUploaded}
                busy={Boolean(documentUploadBusy.license)} progress={uploadProgress.license}
                onUpload={(event) => { setWizardReminder(null); uploadDocument(event, 'license'); }} />
            </div>
          )}

          {wizardStep === 4 && (
            <div>
              <p className="muted">
                {insuranceUploaded
                  ? 'Insurance is uploaded for this rental. Rent Me CT will review it before vehicle release.'
                  : 'Upload your insurance declaration page showing the policyholder, active dates, and coverage. Other insurance documents will be rejected.'}
              </p>
              <InsurancePacketUploader packet={insurancePacket} checkout saved={insuranceUploaded} busy={Boolean(documentUploadBusy.insurance)}
                progress={uploadProgress.insurance} onUpload={(items) => { setWizardReminder(null); return uploadInsurancePacket(items); }} />
            </div>
          )}
        </div>

        {!choosingTrip && <div className="wizard-actions">
          <button
            className="secondary-btn"
            type="button"
            onClick={!currentRental && wizardStep === 0 ? () => setWizardStep(1) : previousWizardStep}
            disabled={wizardStep <= 0 && Boolean(currentRental)}
          >
            Back
          </button>
          {(wizardStep !== 0 || phoneVerified || correctingIdentity) && (
            <button
              className="primary-btn"
              type="button"
              onClick={wizardStep === 5 && !agreementSigned ? openAgreement : nextWizardStep}
              disabled={wizardPrimaryDisabled}
            >
              {wizardStep === wizardSteps.length - 1
                ? 'Finish'
                : wizardStep === 5
                  ? agreementSigned ? 'Continue to secure payment' : 'Jump to signature'
                  : 'Next'}
            </button>
          )}
        </div>}

        {vehicleReminder && <ConfirmReservation vehicle={vehicleReminder} trip={reservationForm} onConfirm={nextWizardStep} onClose={() => setVehicleReminder(null)}/>}
      </div>
    </div>
  );
}

function typedSignatureImage(signatureName) {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 220;
  const context = canvas.getContext('2d');
  context.fillStyle = '#172033';
  context.font = 'italic 52px Georgia, serif';
  context.fillText(signatureName.trim(), 24, 130, 852);
  return canvas.toDataURL('image/png');
}

function PreviousAgreementSignature({ currentRental, disabled, onUse }) {
  const [previousSignature, setPreviousSignature] = useState(null);
  useEffect(() => {
    let active = true;
    setPreviousSignature(null);
    if (!currentRental?.id || !currentRental.user_id) return;
    supabase.from('rental_signatures').select('signature_name,signature_data,agreement_snapshot')
      .eq('rental_id', currentRental.id).eq('user_id', currentRental.user_id)
      .order('signed_at', { ascending: false }).limit(1).maybeSingle().then(({ data }) => {
        if (!active || !data?.signature_name) return;
        const image = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(data.signature_data)
          ? data.signature_data : extractSignatureImage(data.agreement_snapshot);
        if (image) setPreviousSignature({ rentalId: currentRental.id, name: data.signature_name, image });
      }).catch(() => {});
    return () => { active = false; };
  }, [currentRental?.id, currentRental?.user_id]);

  if (!previousSignature || previousSignature.rentalId !== currentRental?.id) return null;
  return <button type="button" className="secondary-btn" disabled={disabled}
    onClick={() => onUse(previousSignature)}>Use my previous signature for this agreement</button>;
}

function CheckoutAgreement({ currentRental, agreementText, agreementChecked, setAgreementChecked, signatureName,
  setSignatureName, signatureImageData, setSignatureImageData, signAgreement, agreementSaving, checkPayment, agreementError }) {
  return <form className="checkout-agreement" onSubmit={(event) => {
    event.preventDefault();
    if (signatureName.trim()) void signAgreement(signatureImageData || typedSignatureImage(signatureName));
  }}>
    <div className="agreement-scroll-box" tabIndex="0" aria-label="Complete rental agreement"
      dangerouslySetInnerHTML={{ __html: agreementMarkup(agreementText) }} />
    <fieldset className="agreement-sign-fields" disabled={agreementSaving}>
      <legend>Electronic signature</legend>
      <label className="signature-field"><span>Full legal name</span>
        <input className="signature-input" autoComplete="name" value={signatureName} required pattern=".*\S.*"
          onChange={(event) => { setSignatureName(event.target.value); setSignatureImageData(''); }} />
      </label>
      <PreviousAgreementSignature currentRental={currentRental} disabled={!agreementChecked} onUse={({ name, image }) => {
        setSignatureName(name);
        setSignatureImageData(image);
      }} />
      <details><summary>{signatureImageData ? 'View or change signature' : 'Draw a signature instead'}</summary>
        <SignaturePad value={signatureImageData} disabled={agreementSaving} onChange={setSignatureImageData} />
      </details>
      <label className="checkbox-row"><input type="checkbox" required checked={agreementChecked}
        onChange={(event) => setAgreementChecked(event.target.checked)} />
        <span>I have read and agree to the rental agreement and consent to sign electronically using the name above or my drawn signature.</span>
      </label>
      {agreementError && <button type="button" className="preview-secondary-button" onClick={checkPayment}>Check payment status</button>}
      {agreementError && <p className="agreement-signing-error" role="alert">{agreementError}</p>}
      <button type="submit" className="preview-primary-button"><FileSignature size={18} />
        {agreementSaving ? 'Saving signed agreement…' : 'Agree & sign'}
      </button>
    </fieldset>
  </form>;
}

function AgreementModal({
  agreementText, agreementChecked, agreementSigned, setAgreementChecked,
  signatureName, setSignatureName, signatureImageData, setSignatureImageData,
  signAgreement, agreementSaving, checkPayment, agreementError, currentRental, onClose,
}) {
  const dialogRef = useDialogFocus(() => { if (!agreementSaving) onClose(); });
  const scrollRef = useRef(null);
  const signBoxRef = useRef(null);
  const acknowledgmentRef = useRef(null);
  const nameRef = useRef(null);
  const [validationError, setValidationError] = useState('');
  // An old snapshot may remain after an amendment requires a new signature.
  const alreadySigned = Boolean(agreementSigned && currentRental?.agreement_snapshot);
  const displayedAgreement = alreadySigned ? currentRental.agreement_snapshot : agreementText;
  const ready = agreementChecked && signatureName.trim() && signatureImageData;

  function jumpToSignature() {
    signBoxRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    acknowledgmentRef.current?.focus({ preventScroll: true });
  }

  function useTypedSignature() {
    if (!signatureName.trim()) {
      setValidationError('Step 2: Enter your full legal name first.');
      nameRef.current?.focus();
      return;
    }
    setSignatureImageData(typedSignatureImage(signatureName));
    setValidationError('');
  }

  function submit() {
    if (agreementSaving) return;
    if (!agreementChecked) {
      setValidationError('Step 1: Check the box to accept the agreement and consent to electronic signing.');
      acknowledgmentRef.current?.focus();
    } else if (!signatureName.trim()) {
      setValidationError('Step 2: Enter your full legal name.');
      nameRef.current?.focus();
    } else if (!signatureImageData) {
      setValidationError('Step 2: Press “Use my typed signature” or draw in the signature box.');
      signBoxRef.current?.querySelector('.signature-type-button')?.focus();
    } else {
      setValidationError('');
      void signAgreement();
    }
  }

  return <div className="modal-backdrop" role="presentation">
    <div ref={dialogRef} className="agreement-modal" role="dialog" aria-modal="true" aria-labelledby="agreement-modal-title" tabIndex="-1" aria-busy={agreementSaving}>
      <div className="modal-header">
        <div><p className="eyebrow">Rental Agreement</p><h2 id="agreement-modal-title">{alreadySigned ? 'Signed agreement' : 'Sign in 3 steps'}</h2></div>
        <button className="wizard-close" type="button" aria-label="Close rental agreement" disabled={agreementSaving} onClick={onClose}><X size={20} /></button>
      </div>
      {!alreadySigned && <>
        <ol className="agreement-steps" aria-label="Signing progress">
          <li className={agreementChecked ? 'complete' : ''}>1. Review & accept {agreementChecked && '✓'}</li>
          <li className={signatureName.trim() && signatureImageData ? 'complete' : ''}>2. Add signature {signatureName.trim() && signatureImageData && '✓'}</li>
          <li>3. Save & continue</li>
        </ol>
        <div className="agreement-quick-actions"><button className="secondary-btn agreement-jump-button" type="button" onClick={jumpToSignature}>Go to signing steps <ArrowDown size={17} /></button></div>
      </>}
      <div ref={scrollRef} className="agreement-scroll-box" tabIndex="0" aria-label="Complete rental agreement">
        {alreadySigned && currentRental.agreement_version?.startsWith('paper:') ? <p>Signed on paper. Download the scanned agreement below.</p> : <div dangerouslySetInnerHTML={{__html: agreementMarkup(displayedAgreement, alreadySigned ? currentRental?.agreement_signed_at : null)}}/>}
      </div>
      {!alreadySigned && <div ref={signBoxRef} className="agreement-sign-box">
        <fieldset disabled={agreementSaving} className="agreement-sign-fields">
          <legend>Complete your electronic signature</legend>
          <label className="checkbox-row"><input ref={acknowledgmentRef} type="checkbox" checked={agreementChecked} onChange={(event) => { setAgreementChecked(event.target.checked); setValidationError(''); }} />
            <span><strong>1. Review & accept</strong><br />I have read and agree to the rental agreement and consent to sign electronically. My typed or drawn signature is my signature on this agreement.</span>
          </label>
          <label className="signature-field"><span>2. Full legal name</span><input ref={nameRef} autoComplete="name" className="signature-input" placeholder="Enter your full legal name" value={signatureName} onChange={(event) => {
            setSignatureName(event.target.value);
            setSignatureImageData('');
            setValidationError('');
          }} /></label>
          <PreviousAgreementSignature currentRental={currentRental} disabled={!agreementChecked} onUse={({ name, image }) => {
            setSignatureName(name);
            setSignatureImageData(image);
            setValidationError('');
          }} />
          <button className="secondary-btn signature-type-button" type="button" onClick={useTypedSignature}>Use my typed signature</button>
          <p className="signature-help">Or draw below with your finger, mouse, or pen.</p>
          <SignaturePad value={signatureImageData} disabled={agreementSaving} onChange={(value) => { setSignatureImageData(value); setValidationError(''); }} />
        </fieldset>
        <p className={`agreement-signing-feedback ${ready ? 'complete' : ''}`} role="status" aria-live="polite">
          {agreementSaving ? 'Saving your signed agreement. Please keep this window open…' : ready ? 'Signature ready. Step 3: Press “Agree, sign & continue” to save it.' : signatureImageData ? 'Signature added. Complete the acknowledgment and your legal name to continue.' : 'Your signature has not been saved yet. Add it above, then complete step 3.'}
        </p>
        {agreementError && <button type="button" className="secondary-btn" onClick={checkPayment}>Check payment status</button>}
        {(validationError || agreementError) && <p className="agreement-signing-error" role="alert">{validationError || agreementError}</p>}
      </div>}
      {alreadySigned && !currentRental.agreement_version?.startsWith('paper:') && <p className="agreement-review-status complete">{displayedAgreement.startsWith('APPROVED EXTENSION ADDENDUM') ? 'The approved return appears in the extension addendum. The signature date is the original signing date.' : 'Signed agreement copy. Repeated fields come from your original signed details.'}</p>}
      <div className="button-row end-row agreement-sign-actions">
        {!alreadySigned && <button className="primary-btn" type="button" onClick={submit} disabled={agreementSaving}><FileSignature size={17} />{agreementSaving ? 'Saving signed agreement…' : '3. Agree, sign & continue'}</button>}
        {alreadySigned && <button className="secondary-btn" type="button" onClick={() => downloadAgreement(currentRental)}>Download Agreement</button>}
        <button className="secondary-btn" type="button" disabled={agreementSaving} onClick={onClose}>{alreadySigned ? 'Close' : 'Finish later'}</button>
      </div>
    </div>
  </div>;
}

function SignaturePad({ value, onChange, disabled = false }) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const movedRef = useRef(false);

  function getPoint(event) {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY, lineScale: (scaleX + scaleY) / 2 };
  }
  function start(event) {
    if (disabled || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    const canvas = canvasRef.current;
    canvas.setPointerCapture(event.pointerId);
    const context = canvas.getContext('2d');
    const point = getPoint(event);
    drawingRef.current = true;
    movedRef.current = false;
    context.lineWidth = 2.4 * point.lineScale;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = '#172033';
    context.beginPath();
    context.moveTo(point.x, point.y);
  }
  function move(event) {
    if (!drawingRef.current || disabled) return;
    event.preventDefault();
    const context = canvasRef.current.getContext('2d');
    const point = getPoint(event);
    context.lineTo(point.x, point.y);
    context.stroke();
    movedRef.current = true;
  }
  function stop() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    // A tap alone leaves an empty canvas and is not a signature.
    if (movedRef.current) onChange(canvasRef.current.toDataURL('image/png'));
  }
  function clear() {
    if (disabled) return;
    drawingRef.current = false;
    canvasRef.current.getContext('2d').clearRect(0, 0, 720, 220);
    onChange('');
  }
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const context = canvas.getContext('2d');
    let cancelled = false;
    if (!value) { context.clearRect(0, 0, canvas.width, canvas.height); return undefined; }
    const image = new Image();
    image.onload = () => {
      if (cancelled || drawingRef.current) return;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
    };
    image.src = value;
    return () => { cancelled = true; };
  }, [value]);
  return <div className="signature-pad-wrap">
    <div className="signature-pad-header"><strong>Signature preview / draw here</strong><button className="link-btn" type="button" disabled={disabled} onClick={clear}>Clear signature</button></div>
    <canvas ref={canvasRef} className="signature-pad" width="720" height="220" onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} aria-label="Draw your signature" aria-disabled={disabled} />
  </div>;
}

function InsuranceOptionsPanel({ insuranceCoverage, setInsuranceCoverage }) {
  return <div className="insurance-options-panel">
    <div>
      <strong>Insurance options</strong>
      <span>Confirm your policy includes both coverages before upload.</span>
    </div>
    <div className="insurance-checks">
      <label><input type="checkbox" checked={insuranceCoverage.collision} onChange={(event) => setInsuranceCoverage({ ...insuranceCoverage, collision: event.target.checked })} /> Collision coverage</label>
      <label><input type="checkbox" checked={insuranceCoverage.liability} onChange={(event) => setInsuranceCoverage({ ...insuranceCoverage, liability: event.target.checked })} /> Liability coverage</label>
    </div>
    <a className="secondary-btn" href="#payment">Review payment and insurance requirements</a>
  </div>;
}

function InsurancePacketUploader({ title='Insurance packet', busy=false, onUpload, checkout=false, compact=false, packet, saved=false, progress=0 }) {
  const [files, setFiles] = useState([]);
  const [classified, setClassified] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploadError,setUploadError] = useState('');
  const lock = useRef(false);
  const dialog = useRef(null);
  const file = files[classified.length];
  const missing = missingInsuranceCoverage(packet);
  const [promptCoverage, setPromptCoverage] = useState('');
  const nextFileInput = useRef(null);
  const followUpButton = useRef(null);
  function pick(event) {
    if (!event.target.files?.length) return;
    setPromptCoverage('');
    setUploadError('');
    setFiles(Array.from(event.target.files || []));
    setClassified([]);
    event.target.value = '';
  }
  useEffect(() => {
    const show = !saving && (file || promptCoverage);
    if (show && !dialog.current.open) dialog.current.showModal();
    if (!show && dialog.current.open) dialog.current.close();
    if (promptCoverage) followUpButton.current?.focus();
  }, [file, promptCoverage, saving]);
  async function choose(coverageType) {
    if (lock.current) return;
    const next = [...classified,{file,coverageType}];
    if (next.length < files.length) { setClassified(next); return; }
    lock.current = true;
    setUploadError('');
    setSaving(true);
    try {
      const result = await onUpload(next);
      if (result) { setPromptCoverage(result.missingCoverage || ''); setFiles([]); setClassified([]); }
      else setUploadError('Upload did not finish. Check the file and select its coverage to retry.');
    } finally { lock.current=false; setSaving(false); }
  }
  const choices = [
    ['combined','Liability and collision','Both coverages appear in this file.',ShieldCheck],
    ['liability','Liability only','Covers injury or damage to others.',Shield],
    ['collision','Collision only','Covers damage to the rental vehicle.',Car],
  ];
  return <div className={'insurance-packet-uploader'+(compact?' compact':checkout?' checkout-packet':'')}>
    <PreviewUploadCard compact={compact} actionLabel={missing ? 'Add '+missing+' coverage' : 'Upload insurance'} title={missing ? 'Add '+missing+' coverage' : title}
      text={missing ? 'Your first file is saved. Choose the file for the remaining coverage.' : 'Choose your policy file, then tell us what it covers.'}
      complete={saved} busy={busy || saving} progress={progress} multiple onUpload={pick} />
    <dialog ref={dialog} className="coverage-dialog" aria-label={promptCoverage ? `Add ${promptCoverage} coverage` : 'Choose insurance coverage'}
      onCancel={event => { if (saving) event.preventDefault(); else { setFiles([]); setPromptCoverage(''); } }}>
      {promptCoverage && <>
        <div className="coverage-heading"><CheckCircle2 aria-hidden="true"/><button type="button" aria-label="Close" onClick={() => setPromptCoverage('')}><X size={20}/></button></div>
        <h2>Add {promptCoverage} coverage</h2>
        <p>Your {promptCoverage === 'liability' ? 'collision' : 'liability'} file is saved. Choose the file showing {promptCoverage} coverage to finish.</p>
        <button type="button" ref={followUpButton} className="preview-primary-button" onClick={() => nextFileInput.current.click()}><Upload size={17}/> Choose {promptCoverage} file</button>
        <input hidden ref={nextFileInput} type="file" multiple accept="image/*,application/pdf" onChange={pick}/>
      </>}
      {file && <>
        <div className="coverage-heading"><ShieldCheck aria-hidden="true"/><button type="button" disabled={saving} aria-label="Close coverage choices" onClick={() => setFiles([])}><X size={20}/></button></div>
        <h2>What does this file cover?</h2><p>{file.name}{files.length>1 && ' · '+(classified.length+1)+' of '+files.length}</p>
        {choices.map(([value,label,detail,Icon]) => <button type="button" key={value} className={'coverage-choice coverage-'+value}
          disabled={saving} onClick={() => choose(value)}><Icon size={22} aria-hidden="true"/><span><strong>{label}</strong><small>{detail}</small></span></button>)}
        {uploadError && <p role="alert">{uploadError}</p>}
      </>}
    </dialog>
  </div>;
}

function ServiceFeesSummary({ serviceFees, total, tourism = 0 }) {
  const feeTotal = Number(total ?? serviceFees.reduce((sum, fee) => sum + Number(fee.amount || 0), 0));
  if (!serviceFees.length && feeTotal <= 0) return null;

  return <><div className="invoice-row"><span>Connecticut tourism surcharge</span><strong>{money(tourism)}</strong></div>{feeTotal > tourism && <div className="invoice-row fee-summary-row">
    <span>Booking Fees</span>
    <strong>
      {serviceFees.length ? `${serviceFees.map((fee) => `${fee.name}: ${money(fee.amount)}`).join(' | ')} — ${money(feeTotal-tourism)} total` : money(feeTotal-tourism)}
    </strong>
  </div>}</>;
}

function LoadingScreen({ stripeReturn = false }) {
  const messages = stripeReturn
    ? [
        'Confirming your Stripe update…',
        'Refreshing your rental checklist…',
        'Opening your next required step…',
      ]
    : [
        'Loading your secure rental portal…',
        'Checking your booking details…',
        'Preparing your next required step…',
      ];
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setMessageIndex((current) => stripeReturn
        ? Math.min(current + 1, messages.length - 1)
        : (current + 1) % messages.length);
    }, stripeReturn ? 2400 : 1600);
    return () => window.clearInterval(interval);
  }, [messages.length, stripeReturn]);

  return (
    <div className="loading-screen" role="status" aria-live="polite">
      <div className="loading-card">
        <img className="loading-logo" src={logoUrl} alt="Rent Me CT" width="512" height="180" />
        <div className="client-loading-spinner" aria-hidden="true">
          <span />
        </div>
        <p className="eyebrow">{stripeReturn ? 'Secure Stripe return' : 'Secure customer portal'}</p>
        <h1>{stripeReturn ? 'Finishing your Stripe step' : 'Getting your rental ready'}</h1>
        <p className="loading-stage" key={messageIndex}>{messages[messageIndex]}</p>
        <div className="loading-progress-dots" aria-hidden="true">
          {messages.map((_, index) => <span key={index} className={index === messageIndex ? 'active' : ''} />)}
        </div>
        <small>Keep this page open. Your completed steps are saved.</small>
      </div>
    </div>
  );
}

function Notice({ notice, onDismiss }) {
  const isError = notice.type === 'error';
  const Icon = isError ? AlertTriangle : CheckCircle2;
  return (
    <div className={`notice-banner ${notice.type || 'info'}`} role={isError ? 'alert' : 'status'} aria-live={isError ? 'assertive' : 'polite'} aria-atomic="true">
      <Icon className="notice-icon" size={21} aria-hidden="true" />
      <span>{notice.text}</span>
      <button type="button" className="notice-dismiss" onClick={onDismiss} aria-label="Dismiss notification"><X size={17}/></button>
    </div>
  );
}

function PortalDataHealth({ health, onRetry }) {
  if (!health?.errors?.length && !health?.refreshing) return null;
  const lastUpdated = health.lastUpdated ? new Date(health.lastUpdated).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
  if (!health.errors.length) {
    return <div className="portal-data-health refreshing" role="status" aria-live="polite"><Clock size={18}/><span>Refreshing your rental information{lastUpdated ? ` • last updated ${lastUpdated}` : ''}…</span></div>;
  }
  return <section className="portal-data-health error" role="alert" aria-live="assertive">
    <AlertTriangle size={20}/>
    <div>
      <strong>Some information could not refresh</strong>
      <span>{health.errors.map((item) => item.label).join(', ')} may be incomplete. Your existing information has not been changed.</span>
      <details><summary>View details</summary><ul>{health.errors.map((item) => <li key={item.label}><strong>{item.label}:</strong> {item.message} <button type="button" onClick={() => onRetry(item.label)} disabled={health.refreshing}>Retry section</button></li>)}</ul></details>
    </div>
    <button type="button" className="secondary-btn" onClick={() => health.errors.forEach((item) => onRetry(item.label))} disabled={health.refreshing}>{health.refreshing ? 'Retrying…' : 'Retry failed sections'}</button>
  </section>;
}

function userFacingPortalError(error, fallback = 'Something went wrong. Please try again.') {
  const message = [
    error?.message,
    error?.details,
    error?.hint,
    error?.code,
    typeof error === 'string' ? error : '',
  ].filter(Boolean).join(' ').trim();
  if (!message) return fallback;
  if (/already has an active rental|already have an active rental|one rental vehicle at a time|only one rental at a time/i.test(message)) {
    return SINGLE_RENTAL_BOOKING_MESSAGE;
  }
  if (/failed to fetch|network|load failed|connection|timeout/i.test(message)) return 'The connection was interrupted. Check your internet connection and try again.';
  if (/jwt|token|session|not authenticated/i.test(message)) return 'Your secure session needs to be refreshed. Sign in again and retry.';
  if (/already uses this mobile number|profiles_normalized_phone_unique_idx/i.test(message)) {
    return 'This mobile number is already linked to another Rent Me CT account. Sign in with the email for that account, or contact Rent Me CT to safely correct the account. A verification code was not sent.';
  }
  if (/already uses this email|profiles_normalized_email_unique_idx/i.test(message)) {
    return 'This email is already linked to a Rent Me CT account. Sign in to that account or use Forgot Password. Your renter details were not changed.';
  }
  if (isVerifiedActiveRentalPhoneLock(error)) {
    return 'This verified phone number is locked while your rental is active. Contact Rent Me CT to change it safely, or continue using the verified number already on the account.';
  }
  if (/duplicate key|already exists/i.test(message)) return 'That update was already recorded. Refresh to see the latest status.';
  return fallback;
}

function isVerifiedActiveRentalPhoneLock(error) {
  const message = [
    error?.message,
    error?.details,
    error?.hint,
    error?.code,
    typeof error === 'string' ? error : '',
  ].filter(Boolean).join(' ').trim();
  return /verified phone number is locked while an approved rental is active/i.test(message);
}

function customerSafeMessage(message, fallback = 'Something went wrong. Please try again.') {
  const text = String(message || '').trim();
  if (!text) return fallback;
  if (/external payment is being recorded|resume or cancel the pending payment/i.test(text)) return 'We’re checking your payment. Check payment status and try signing again. Please don’t pay twice.';
  if (
    /(?:insert|update|delete|select)\s+(?:on|from|into)\s+table|foreign key|constraint|violates|duplicate key|relation\s+["']|column\s+["']|schema cache|sqlstate|pgrst\d+|row-level security|permission denied for (?:table|schema|function)|null value in column|syntax error at or near|sensitive verification results|restricted api key|access-verification-results|stripe\.com\/docs\/identity/i.test(text)
  ) {
    return fallback;
  }
  return text;
}

function isTransientPortalError(error) {
  const message = String(error?.message || error || '').trim();
  return /failed to fetch|network|load failed|connection|timeout/i.test(message);
}

function validateDocumentFile(file) {
  if (file.size > MAX_DOCUMENT_BYTES) return 'Choose a document smaller than 10 MB.';
  if (!ACCEPTED_DOCUMENT_TYPES.includes(file.type)) return 'Choose a PDF, JPEG, PNG, or WebP document.';
  return '';
}

function useDialogFocus(onClose) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const focusableSelector = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const firstFocusable = dialog.querySelector(focusableSelector);
    window.requestAnimationFrame(() => (firstFocusable || dialog).focus());
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event) => {
      const openDialogs = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')]
        .filter((element) => element instanceof HTMLElement && element.offsetParent !== null);
      if (openDialogs.at(-1) !== dialog) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = [...dialog.querySelectorAll(focusableSelector)].filter((element) => element instanceof HTMLElement && element.offsetParent !== null);
      if (!focusable.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);
  return dialogRef;
}

class PortalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    console.error('Client portal render failed', error);
  }
  render() {
    if (this.state.failed) {
      return <main className="portal-error-boundary"><div><AlertTriangle size={28}/><h1>We couldn’t display your portal</h1><p>Your rental information was not changed. Refresh the page to reconnect securely.</p><button type="button" className="primary-btn" onClick={() => window.location.reload()}>Refresh portal</button></div></main>;
    }
    return this.props.children;
  }
}

class FlowStepErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    console.error(`${this.props.label || 'Guided step'} render failed`, error);
  }
  render() {
    if (this.state.failed) {
      return (
        <div className="modal-backdrop" role="presentation">
          <div className="flow-step-error" role="alert">
            <AlertTriangle size={30} />
            <h2>This step needs to reconnect</h2>
            <p>Your rental progress was not erased. Close this step and resume it from the dashboard.</p>
            <div className="button-row">
              <button type="button" className="primary-btn" onClick={this.props.onClose}>Return to reservation</button>
              <button type="button" className="secondary-btn" onClick={() => window.location.reload()}>Refresh portal</button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function MobileFlowStatus({ items }) {
  if (!items?.length) return null;

  return (
    <section className="mobile-flow-status" aria-label="Rental status">
      {items.map((item) => (
        <div className={`mobile-flow-card ${item.tone || 'info'}`} key={item.key}>
          <strong>{item.title}</strong>
          <span>{item.text}</span>
        </div>
      ))}
    </section>
  );
}

function ReturnReviewNotice({ report }) {
  if (!report) return null;

  const depositHeld = Number(report.deposit_held_amount || 0);
  const issueLabel = prettyStatus(report.issue_type || 'return review');

  return (
    <section className="return-review-notice" aria-label="Return review status">
      <AlertTriangle size={22} />
      <div>
        <p className="eyebrow">Return Review</p>
        <h3>{issueLabel} case open</h3>
        <p>
          Rent Me CT is reviewing this return. {depositHeld > 0 ? `Your ${money(depositHeld)} security deposit is on hold while the case is reviewed.` : 'We will update you before anything changes with your deposit.'}
        </p>
        {report.description && <span>{report.description}</span>}
      </div>
      <strong>{prettyStatus(report.status || 'open')}</strong>
    </section>
  );
}

function PreviewVehicleGallery({ vehicle, compact = false, badge = '' }) {
  const images = getVehicleImages(vehicle);
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartX = useRef(null);
  const imageKey = images.join('|');

  useEffect(() => {
    setActiveIndex(0);
  }, [vehicle?.id, imageKey]);

  const show = (requestedIndex) => {
    setActiveIndex((requestedIndex + images.length) % images.length);
  };

  const recoverImage = (event, index) => {
    const fallback = getVehicleImageFallback(vehicle, index);
    const currentSource = event.currentTarget.getAttribute('src');
    if (fallback && currentSource !== fallback) {
      event.currentTarget.src = fallback;
      return;
    }
    event.currentTarget.hidden = true;
  };

  return (
    <section className={`preview-vehicle-gallery${compact ? ' compact' : ''}`} aria-label={`${vehicle?.name || 'Vehicle'} photos`}>
      <div
        className="preview-vehicle-gallery-frame"
        onTouchStart={(event) => {
          if (event.touches.length === 1) touchStartX.current = event.touches[0].clientX;
        }}
        onTouchEnd={(event) => {
          if (touchStartX.current === null || !event.changedTouches.length) return;
          const distance = event.changedTouches[0].clientX - touchStartX.current;
          touchStartX.current = null;
          if (Math.abs(distance) >= 42) show(activeIndex + (distance > 0 ? -1 : 1));
        }}
      >
        <img
          src={images[activeIndex]}
          alt={`${vehicle?.name || 'Vehicle'} photo ${activeIndex + 1} of ${images.length}`}
          width="960"
          height="600"
          onError={(event) => recoverImage(event, activeIndex)}
        />
        {badge && <span className="preview-badge">{badge}</span>}
        <button className="preview-gallery-arrow previous" type="button" onClick={() => show(activeIndex - 1)} aria-label="Show previous vehicle photo">
          <ChevronLeft size={compact ? 18 : 22} />
        </button>
        <button className="preview-gallery-arrow next" type="button" onClick={() => show(activeIndex + 1)} aria-label="Show next vehicle photo">
          <ChevronRight size={compact ? 18 : 22} />
        </button>
        <span className="preview-gallery-counter" aria-live="polite">{activeIndex + 1} / {images.length}</span>
      </div>
      <div className="preview-gallery-thumbnails" aria-label="Choose a vehicle photo">
        {images.map((image, index) => (
          <button
            className={index === activeIndex ? 'active' : ''}
            type="button"
            key={`${image}-${index}`}
            onClick={() => show(index)}
            aria-label={`Show ${vehicle?.name || 'vehicle'} photo ${index + 1}`}
            aria-current={index === activeIndex ? 'true' : undefined}
          >
            <img src={image} alt="" width="240" height="150" onError={(event) => recoverImage(event, index)} />
          </button>
        ))}
      </div>
    </section>
  );
}

function PreviewGuestExperience({
  page,
  setPage,
  phoneChoices, phoneForm,
  authForm,
  setAuthForm,
  handleAuth,
  updateEmailCode,
  emailOtp,
  emailOtpSent,
  emailRetryAt,
  changeEmail,
  emailAuthBusy,
  message,
  reservationForm,
  vehicle,
  estimate,
  checkoutSecondsRemaining,
  checkoutExpired,
  directCheckout = false,
  adminBookingHandoff = null,
  changeCheckoutDatesOrVehicle,
}) {
  const emailInputRef = useRef(null);
  const emailCodeInputRef = useRef(null);
  const days = Math.max(1, getRentalDays(reservationForm.pickupDate, reservationForm.returnDate));
  const displayVehicle = vehicle || { id: BOOKING_FLOW_TEST_VEHICLE_ID, name: 'Booking Flow Test Vehicle', brand: 'Rent Me CT', model: 'Checkout Preview', vehicle_type: 'Internal Test', daily_rate: 1, security_deposit: 300, description: 'Internal test vehicle for the booking flow.', features: TEST_VEHICLE_FEATURES };
  const features = getVehicleFeatures(displayVehicle);
  const rental = Number(estimate?.rentalTotal ?? Number(displayVehicle.daily_rate || 0) * days);
  const tourism = estimate?.tourism ?? (days <= 30 ? days : 0);
  const serviceFeeTotal = Number(estimate?.serviceFeeTotal ?? tourism);
  const tax = Number(estimate?.taxAmount ?? (days <= 30 ? Math.round(rental * CT_SHORT_RENTAL_TAX_RATE * 100) / 100 : NaN));
  const deposit = Number(estimate?.securityDeposit ?? displayVehicle.security_deposit ?? 300);
  const total = rental + serviceFeeTotal + tax + deposit;
  const update = (key, value) => setAuthForm({ ...authForm, [key]: value });

  useEffect(() => {
    if (page !== 'checkout') return;
    window.scrollTo({ top: 0, behavior: 'auto' });
    window.requestAnimationFrame(() => emailInputRef.current?.focus({ preventScroll: true }));
  }, [page]);

  useEffect(() => {
    if (!emailOtpSent || page !== 'checkout') return;
    window.requestAnimationFrame(() => {
      emailCodeInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      emailCodeInputRef.current?.focus({ preventScroll: true });
    });
  }, [emailOtpSent, page]);

  if (checkoutExpired) {
    return <CheckoutExpiredScreen reservationForm={reservationForm} />;
  }

  if (page === 'checkout') {
    const adminManagedBooking = Boolean(adminBookingHandoff?.rental_id);
    const returningPath = adminBookingHandoff?.customer_path === 'returning';
    const publicSignIn = directCheckout && !adminManagedBooking;
    const emailForm = phoneForm || (
      <form className="preview-auth-section" onSubmit={emailOtpSent ? (event) => event.preventDefault() : handleAuth}>
        {!publicSignIn && <div className="preview-section-number">1</div>}
        <div className="preview-section-content">
          <div className="preview-section-title">
            <div>
              {publicSignIn ? <h1>Sign in to continue</h1> : <h2>Contact information</h2>}
              <p hidden={publicSignIn}>{adminManagedBooking ? 'Use the exact email that received this booking link.' : 'We’ll use this email for your receipt and secure trip access.'}</p>
            </div>
            <ShieldCheck size={22} />
          </div>
          <label>
            <span>Email address</span>
            <input
              ref={emailInputRef}
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={authForm.email}
              onChange={(event) => update('email', event.target.value)}
              disabled={emailOtpSent || emailAuthBusy}
              required
            />
          </label>
          {emailOtpSent && (
            <label>
              <span>One-time email code</span>
              <input
                ref={emailCodeInputRef}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="Enter the code from your email"
                value={emailOtp}
                readOnly={emailAuthBusy}
                onChange={(event) => updateEmailCode(event.target.value)}
                required
              />
            </label>
          )}
          {!emailOtpSent && <button className="preview-primary-button" type="submit" disabled={emailAuthBusy || checkoutExpired}>
            {emailAuthBusy ? 'Please wait…' : publicSignIn ? 'Email me a sign-in code' : 'Continue with email'}
            <ChevronRight size={18} />
          </button>}
          {message && <p className="preview-inline-message" role="status" aria-live="polite">{message}</p>}
          {emailOtpSent && <EmailCodeRecovery retryAt={emailRetryAt} busy={emailAuthBusy} resend={handleAuth} changeEmail={changeEmail} />}
          {phoneChoices}
          <p hidden={publicSignIn} className="preview-security-note"><ShieldCheck size={16} /> {adminManagedBooking
            ? 'The link never signs anyone in automatically. The booking email must be verified.'
            : 'Returning customers receive the same secure code—no temporary passwords.'}</p>
        </div>
      </form>
    );
    if (publicSignIn) {
      return (
        <main className="preview-public-signin">
          {checkoutSecondsRemaining !== null && <CheckoutHoldTimer secondsRemaining={checkoutSecondsRemaining} expired={checkoutExpired} compact />}
          {emailForm}
        </main>
      );
    }
    return (
      <div className="preview-guest-shell">
        <PreviewTopbar
          onBack={adminManagedBooking ? undefined : () => directCheckout ? changeCheckoutDatesOrVehicle() : setPage('details')}
          label={directCheckout ? 'Change dates or vehicle' : 'Back to vehicle details'}
        />
        <main className="preview-checkout-layout preview-guest-checkout">
          <section className="preview-checkout-column">
            <div className="preview-page-heading">
              <p className="eyebrow">Secure checkout</p>
              <h1>{adminManagedBooking ? 'Review your selected trip.' : 'Let’s get your trip ready.'}</h1>
              <p>{adminManagedBooking
                ? 'Rent Me CT selected the vehicle and dates shown here. Enter the email attached to this booking to continue.'
                : 'Your account is created automatically. No password to remember.'}</p>
              {adminManagedBooking && (
                <div className="preview-guided-path-banner">
                  <ShieldCheck size={20} />
                  <div>
                    <strong>{returningPath ? 'Returning customer fast path' : 'New customer guided setup'}</strong>
                    <span>{returningPath
                      ? 'Your verified phone, Stripe Identity check, and approved driver license will be reused. You will only complete requirements still missing for this rental.'
                      : 'After email login, the checklist will guide you through phone, identity, documents, agreement, and payment.'}</span>
                  </div>
                </div>
              )}
            </div>
            {emailForm}
          </section>
          <PreviewTripSummary
            reservationForm={reservationForm}
            rentalTotal={rental}
            serviceFeeTotal={serviceFeeTotal}
            tourism={tourism}
            taxRate={estimate?.taxRate ?? (days <= 30 ? CT_SHORT_RENTAL_TAX_RATE : null)} taxAmount={tax}
            securityDeposit={deposit}
            total={total}
            vehicle={displayVehicle}
            secondsRemaining={checkoutSecondsRemaining}
            expired={checkoutExpired}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="preview-detail-shell">
      <PreviewTopbar />
      <main className="preview-detail-main">
        <PreviewVehicleGallery vehicle={displayVehicle} badge="Selected vehicle" />

        <div className="preview-detail-layout">
          <div className="preview-detail-copy">
            <p className="eyebrow">Your rental</p>
            <h1>{displayVehicle.name}</h1>
            <p className="preview-vehicle-subtitle">{[displayVehicle.brand, displayVehicle.model, displayVehicle.vehicle_type].filter(Boolean).join(' • ')}</p>
            <div className="preview-spec-pills">
              <span><Car size={17} /> 5 seats</span>
              <span><CreditCard size={17} /> Automatic</span>
              <span><ShieldCheck size={17} /> Verified fleet</span>
            </div>

            <section className="preview-detail-section">
              <h2>About this vehicle</h2>
              <p>{displayVehicle.description || 'A clean, reliable Rent Me CT vehicle. Your selected dates and times have carried over automatically.'}</p>
            </section>

            <section className="preview-detail-section">
              <h2>Vehicle features</h2>
              <div className="preview-feature-grid">
                {features.map((feature) => <span key={feature}><CheckCircle2 size={17} /> {feature}</span>)}
              </div>
            </section>

            <section className="preview-detail-section preview-policy-grid">
              <div><strong>250 miles/day</strong><span>Included with your rental</span></div>
              <div><strong>Secure verification</strong><span>Identity and documents protected</span></div>
              <div><strong>Farmington pickup</strong><span>Address provided after checkout and in your confirmation email.</span></div>
            </section>
          </div>

          <aside className="preview-detail-card">
            <p className="preview-price"><strong>{money(rental)}</strong> rental subtotal</p>
            <div className="preview-trip-dates">
              <div><span>Trip start</span><strong>{formatRentalDate(reservationForm.pickupDate, reservationForm.pickupTime)}</strong></div>
              <div><span>Trip end</span><strong>{formatRentalDate(reservationForm.returnDate, reservationForm.returnTime)}</strong></div>
            </div>
            <div className="preview-price-row"><span>{days} rental {days === 1 ? 'day' : 'days'}</span><strong>{money(rental)}</strong></div>
            {tourism > 0 && <div className="preview-price-row"><span>Connecticut tourism surcharge</span><strong>{money(tourism)}</strong></div>}
            {serviceFeeTotal > tourism && <div className="preview-price-row"><span>Booking fees</span><strong>{money(serviceFeeTotal-tourism)}</strong></div>}
            <div className="preview-price-row"><span>Estimated tax{taxRateSuffix(estimate?.taxRate ?? (days <= 30 ? CT_SHORT_RENTAL_TAX_RATE : null))}</span><strong>{Number.isFinite(tax) ? money(tax) : 'Quote pending'}</strong></div>
            <div className="preview-price-row"><span>Refundable deposit</span><strong>{money(deposit)}</strong></div>
            <div className="preview-price-row preview-total-row"><span>Due today</span><strong>{Number.isFinite(total) ? money(total) : 'Quote pending'}</strong></div>
            <button className="preview-primary-button" type="button" onClick={() => setPage('checkout')} disabled={checkoutExpired}>
              Continue to checkout <ChevronRight size={18} />
            </button>
            <small><ShieldCheck size={14} /> You won’t be charged on this screen.</small>
          </aside>
        </div>
      </main>
      <div className="preview-mobile-checkout-bar">
        <span><small>Due today</small><strong>{money(total)}</strong></span>
        <button type="button" onClick={() => setPage('checkout')} disabled={checkoutExpired}>Continue to checkout <ChevronRight size={18}/></button>
      </div>
    </div>
  );
}

function PreviewTopbar({ onBack, label = 'Rent Me CT' }) {
  return (
    <header className="preview-topbar">
      <div className="preview-topbar-inner">
        {onBack ? (
          <button type="button" onClick={onBack}><ArrowLeft size={18} /> {label}</button>
        ) : <span className="preview-mode-label">{label}</span>}
        <img src={logoUrl} alt="Rent Me CT" width="512" height="180" />
        <span className="preview-secure-label"><ShieldCheck size={16} /> Secure booking</span>
      </div>
    </header>
  );
}

function BookingExtras({bill, summary=false, compact=false}) {
  if (bill?.failed) return <p role="alert">Additional charges could not be checked. Refresh to verify your full balance.</p>;
  if (!bill?.items.length) return null;
  return <section className="booking-extras" aria-label="Outstanding booking balance">
    <div><span>Rental and deposit remaining</span><b>{money(bill.rental)}</b></div>
    <div><strong>Additional charges</strong><b>{money(bill.extras)}</b></div>
    {!compact && bill.items.map(item => <div key={item.id}><span>{item.name}</span><b>{money(item.amount)}</b></div>)}
    <div className="booking-full-due"><span>Total outstanding</span><b>{money(bill.outstanding)}</b></div>
    {!summary && bill.payment < bill.outstanding && <small>{bill.payment > 0 ? 'This payment covers '+money(bill.payment)+'. ' : ''}Review the remaining charges in Billing.</small>}
  </section>;
}

function PreviewCheckout({
  earlyCouponField,
  publicBooking,
  resumed,
  activeSection,
  setActiveSection,
  reservationForm,
  estimate,
  identityProfile,
  profileForm,
  setProfileForm,
  birthDateConfirmed,
  setConfirmedBirthDate,
  identityCorrectionTarget,
  setIdentityCorrectionTarget,
  enrollment,
  userEmail,
  recordReceiptEmail,
  phoneCode,
  setPhoneCode,
  updateProfilePhone,
  sendPhoneCode,
  verifyPhoneCode,
  sendingCode,
  verifyingCode,
  loginPhoneMatches,
  phoneVerified,  contactStepCompleted,
  continueContact,
  reservationSaving,
  currentRental,
  activeRentalConflict,
  vehicle,
  identityStatus,
  identityErrorCode,
  identityVerified,
  identitySaving,
  desktopIdentity, phoneWait,
  startIdentityVerification,
  refreshIdentityVerification,
  uploadDocument,
  uploadInsurancePacket,
  insurancePacket,
  uploadProgress,
  documentUploadBusy,
  licenseUploaded,
  insuranceUploaded,
  insuranceCoverage,
  setInsuranceCoverage,
  agreementSigned,
  agreementForm,
  openAgreement,
  paymentPaid, livePayment, linkId, checkPayment,
  paymentPartiallyPaid,
  bill, remainingRentalBalance,
  netRentalPaid,
  paymentSaving,
  startStripeCheckout,
  serviceFees,
  discountInput,
  setDiscountInput,
  discountSaving,
  applyCustomerDiscount,
  checkoutSecondsRemaining,
  checkoutExpired,
  changeCheckoutDatesOrVehicle,
  signOut,
  openPortal,
  adminBookingHandoff = null,
}) {
  const documentsComplete = licenseUploaded && insuranceUploaded;
  const independent=independentPayment(currentRental,livePayment) && !isBookingFlowTestVehicle(vehicle);
  const recovery=bookingRecovery({independent,paid:paymentPaid,contact:contactStepCompleted,identity:identityVerified,
    documents:documentsComplete,signed:agreementSigned,status:livePayment,linkId});
  const bookingComplete=recovery.next==='complete';
  const completedCount = [contactStepCompleted, identityVerified, documentsComplete, agreementSigned, paymentPaid].filter(Boolean).length;
  const rentalTotal = Number(currentRental?.rental_total ?? estimate?.rentalTotal ?? 0);
  const serviceFeeTotal = Number(currentRental?.service_fee_total ?? estimate?.serviceFeeTotal ?? 0);
  const taxAmount = Number(currentRental?.tax_amount ?? estimate?.taxAmount ?? 0);
  const securityDeposit = Number(currentRental?.security_deposit ?? estimate?.securityDeposit ?? 0);
  const total = rentalTotal + serviceFeeTotal + taxAmount + securityDeposit;
  const amountDue = recovery.requestedAmount ?? (bill.combinedBookingCents ? bill.payment : paymentPartiallyPaid ? Number(remainingRentalBalance || 0) : total);
  const depositWaived = Boolean(currentRental?.discount_waives_security_deposit);
  const correctingIdentity = Boolean(identityCorrectionTarget);
  const showCorrectionName = ['full_name', 'identity_details'].includes(identityCorrectionTarget);
  const showCorrectionBirthday = ['date_of_birth', 'identity_details'].includes(identityCorrectionTarget);
  const adminManagedBooking = Boolean(adminBookingHandoff?.rental_id);
  const returningAdminPath = adminBookingHandoff?.customer_path === 'returning';

  const inlinePayment = Boolean(recovery.requestedAmount || bill.combinedBookingCents) || (publicBooking || adminManagedBooking || independent) && !paymentPartiallyPaid && !isBookingFlowTestVehicle(vehicle) && total > 0;
  const [paymentRequest, setPaymentRequest] = useState(null);
  const openingPayment = useRef(false);
  const [paymentPage, setPaymentPage] = useState(() => window.location.hash === '#secure-payment');
  useEffect(() => {
    const onHistory = () => setPaymentPage(window.location.hash === '#secure-payment');
    window.addEventListener('hashchange', onHistory);
    return () => window.removeEventListener('hashchange', onHistory);
  }, []);
  function backToReview() {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    setPaymentPage(false);
    setActiveSection('payment');
  }
  // The reservation we just created becomes a pending payment on the next poll.
  // Keep the mounted card fields when that same full amount is confirmed.
  const paymentKey = [currentRental?.id,total,currentRental?.discount_code,linkId ||
    (bill.items.length && bill.payment === bill.outstanding ? 'full-'+bill.outstanding : livePayment?.requestId)].join(':');
  useEffect(() => {
    if (inlinePayment && (identityVerified || agreementSigned)) preloadStripe();
  }, [inlinePayment, identityVerified, agreementSigned]);
  function openPayment() {
    if (!recovery.canPay || bill.checking || bill.failed || paymentSaving || openingPayment.current) return;
    openingPayment.current = true;
    if (window.location.hash !== '#secure-payment') window.location.hash = 'secure-payment';
    setPaymentPage(true);
    const result = startStripeCheckout('inline').then(session => ({session}), error => ({error}))
      .finally(() => { openingPayment.current=false; });
    setPaymentRequest({key:paymentKey,result,requestId:livePayment?.requestId});
  }
  useEffect(() => {
    if (paymentPage && paymentRequest && paymentRequest.key !== paymentKey) {
      if (paymentRequest.requestId && paymentRequest.requestId !== livePayment?.requestId) backToReview();
      else if (inlinePayment) openPayment();
      else backToReview();
    }
    else if (paymentPage && !paymentRequest && inlinePayment && recovery.canPay && !checkoutExpired && !paymentPaid && currentRental?.id) openPayment();
  }, [paymentPage, paymentRequest, inlinePayment, documentsComplete, contactStepCompleted, identityVerified,
    agreementSigned, checkoutExpired, paymentPaid, paymentKey, currentRental?.id, recovery.canPay, bill.checking, bill.failed]);

  const previousDocumentsComplete = useRef(false);
  useEffect(() => {
    const finishedDocuments = documentsComplete && !previousDocumentsComplete.current;
    previousDocumentsComplete.current = documentsComplete;
    if (paymentPaid) { if (!bookingComplete) setActiveSection(recovery.next); return; }
    if (activeSection === 'identity' && identityVerified) setActiveSection('documents');
    if (activeSection === 'documents' && finishedDocuments) setActiveSection('agreement');
    if (activeSection === 'agreement' && agreementSigned) setActiveSection('payment');
  }, [identityVerified, documentsComplete, agreementSigned, paymentPaid, setActiveSection, recovery.next]);

  useEffect(() => {
    const section = document.querySelector(`[data-checkout-section="${activeSection}"]`);
    if (!section) return;
    window.requestAnimationFrame(() => section.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    }));
  }, [activeSection]);

  if (activeRentalConflict) {
    return (
      <div className="preview-checkout-shell">
        <PreviewTopbar />
        <main className="preview-confirmation preview-booking-blocked" role="alert" aria-live="assertive">
          <AlertTriangle size={54} />
          <p className="eyebrow">Reservation not created</p>
          <h1>You already have an active rental.</h1>
          <p>Rent Me CT allows one rental at a time. This second reservation was not confirmed.</p>
          <div className="preview-confirmation-trip">
            <strong>{activeRentalConflict.vehicles?.name || 'Your current Rent Me CT vehicle'}</strong>
            <span>Current return: {formatRentalDate(activeRentalConflict.return_date, activeRentalConflict.return_time)}</span>
          </div>
          <p>To keep your current vehicle longer, open Manage Rental and request an extension.</p>
          <button className="preview-primary-button" type="button" onClick={openPortal}>Open Manage Rental <ChevronRight size={18} /></button>
        </main>
      </div>
    );
  }

  if (bookingComplete && !currentRental?.rental_receipt_destinations?.email) {
    return <div className="preview-checkout-shell">
      <PreviewTopbar />
      <main className="preview-confirmation">
        <CheckCircle2 size={48} />
        <h1>Payment received</h1>
        <BookingExtras bill={bill}/>
        <p>Enter your email for your receipt and signed agreement, then view your booking confirmation.</p>
        <BookingEmail rentalId={currentRental.id} initialEmail={userEmail || bookingBillingEmail(currentRental.id)} onSaved={recordReceiptEmail} />
      </main>
    </div>;
  }

  if (bookingComplete) {
    return (
      <div className="preview-checkout-shell">
        <PreviewTopbar />
        <main className="preview-confirmation">
          <CheckCircle2 size={54} />
          <p className="eyebrow">Booking received</p>
          <h1>Your booking is complete.</h1>
          <BookingExtras bill={bill}/>
          {bill.items.length > 0 && <a className="preview-secondary-button" href={'?billing=1&statement='+encodeURIComponent(currentRental.id)}>Review remaining charges</a>}
          <p>Your documents will be emailed to {currentRental.rental_receipt_destinations.email}.</p>
          <div className="preview-confirmation-trip">
            <strong>Booking {currentRental.id.replace(/-/g,'').slice(0,10).toUpperCase()}</strong>
            {currentRental.payment_amount_cents != null ? <span>Amount paid {money(currentRental.payment_amount_cents / 100)}</span>
              : currentRental.external_payment_amount != null ? <span>Amount paid {money(currentRental.external_payment_amount)}</span> : <span>Payment recorded</span>}
          </div>
          <div className="preview-confirmation-trip">
            <strong>{vehicle?.name || 'Your Rent Me CT vehicle'}</strong>
            <span>{formatRentalDate(reservationForm.pickupDate, reservationForm.pickupTime)}</span>
            <span>to {formatRentalDate(reservationForm.returnDate, reservationForm.returnTime)}</span>
          </div>
          <div className="preview-confirmation-trip">
            <strong>Pickup / Return Address</strong>
            <span>{RENTMECT_ADDRESS}</span>
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(RENTMECT_ADDRESS)}`} target="_blank" rel="noopener noreferrer">Get pickup directions</a>
          </div>
          <button className="preview-primary-button" type="button" onClick={openPortal}>Manage trip in client portal <ChevronRight size={18} /></button>
        </main>
      </div>
    );
  }

  if (checkoutExpired) {
    return <CheckoutExpiredScreen reservationForm={reservationForm} />;
  }

  if (recovery.canPay && paymentPage && paymentRequest?.key === paymentKey && inlinePayment) {
    return <main className="final-payment-page">
      <BookingCardPayment rentalId={currentRental.id} request={paymentRequest.result} onRetry={openPayment} onBack={backToReview}
        combined={Boolean(bill.items.length && bill.payment === bill.outstanding)} balanceDetails={amount => <BookingExtras bill={{...bill,payment:amount}}/>} logo={logoUrl} email={userEmail} amount={amountDue} discountCode={currentRental?.discount_code}
        discountAmount={currentRental?.discount_amount} discountInput={discountInput} setDiscountInput={setDiscountInput}
        discountSaving={discountSaving} applyDiscount={applyCustomerDiscount}/>
    </main>;
  }

  return (
    <div className="preview-checkout-shell">
      <PreviewTopbar />
      <main className="preview-checkout-layout">
        <section className="preview-checkout-column">
          <div className="preview-page-heading preview-signed-in-heading">
            <div>
              <p className="eyebrow">Verify & pay</p>
              <h1>{currentRental?.id ? 'Your reservation' : 'Complete your booking.'}</h1>
              <p>{completedCount} of 5 sections complete{userEmail && ' • Signed in as ' + userEmail}</p>
              {adminManagedBooking ? (
                <div className="preview-guided-path-banner">
                  <ShieldCheck size={20} />
                  <div>
                    <strong>{returningAdminPath ? 'Returning customer fast path' : 'New customer guided setup'}</strong>
                    <span>{returningAdminPath
                      ? 'Verified phone, Stripe Identity, and approved driver license records remain completed. Finish only the open sections below.'
                      : 'The vehicle and dates were selected by Rent Me CT. Complete each open section below.'}</span>
                  </div>
                </div>
              ) : resumed ? (
                <button className="preview-change-booking-button" type="button" onClick={openPortal}><ArrowLeft size={16}/> Back to my account</button>
              ) : (
                <button className="preview-change-booking-button" type="button" onClick={changeCheckoutDatesOrVehicle} disabled={reservationSaving}>
                  <ArrowLeft size={16} /> Change dates or choose another vehicle
                </button>
              )}
            </div>
            <button className="preview-text-button" type="button" onClick={signOut}>Sign out</button>
          </div>

          {enrollment}
          {!paymentPaid && !livePayment?.requestId && earlyCouponField}
          {currentRental && <div className="preview-guided-path-banner">
            <div role="status">{recovery.message && <p>{recovery.message}</p>}
              {!paymentPaid && <button type="button" className="preview-secondary-button" onClick={checkPayment}>Check payment status</button>}
            </div>
          </div>}
          <PreviewCheckoutSection sectionKey="contact" number="1" title="Contact information" summary={contactStepCompleted ? `${profileForm.full_name} • Phone verified` : 'Tell us who will be driving'} completed={contactStepCompleted} open={activeSection === 'contact'} onOpen={() => setActiveSection('contact')}>
            {correctingIdentity && <div className="identity-correction-notice" role="status">
              <strong>Correct only the highlighted identity information.</strong>
              <span>Your verified email and phone number will not be changed or verified again.</span>
            </div>}
            <div className="preview-form-grid">
              {(!correctingIdentity || showCorrectionName) && <LegalNameFields
                className="preview-full-field"
                profileForm={profileForm}
                setProfileForm={setProfileForm}
                identityVerified={identityVerified && !correctingIdentity}
              />}
              {identityVerified && !correctingIdentity && <small className="preview-full-field identity-name-lock-note">Identity is verified for this reservation. Your legal name and birthday stay locked.</small>}
              {(!correctingIdentity || showCorrectionBirthday) && <BirthdayInput
                idPrefix="preview-birthday"
                value={profileForm.date_of_birth}
                onChange={(dateOfBirth) => setProfileForm((current) => ({ ...current, date_of_birth: dateOfBirth }))}
                confirmed={birthDateConfirmed}
                onConfirmedChange={(isConfirmed) => setConfirmedBirthDate(isConfirmed ? profileForm.date_of_birth : '')}
                autoFocus={identityCorrectionTarget === 'date_of_birth'}
                disabled={identityVerified && !correctingIdentity}
              />}
              {!correctingIdentity && <>
                {userEmail && <label className="preview-full-field"><span>Email</span><input value={userEmail} disabled /></label>}
                <label className="preview-full-field"><span>What will you use the vehicle for?</span><textarea maxLength="500" value={profileForm.intended_vehicle_use} onChange={(event) => setProfileForm({ ...profileForm, intended_vehicle_use: event.target.value })} placeholder="Personal transportation, work, family trip…" /></label>
                <label className="preview-full-field"><span>Mobile number</span><input disabled={verifyingCode || sendingCode} value={profileForm.phone} onChange={(event) => updateProfilePhone(event.target.value)} placeholder="(860) 555-0123" /></label>
                <div className="preview-full-field"><EmailMarketingPreference profileForm={profileForm} setProfileForm={setProfileForm} /></div>
                <div className="preview-full-field"><SmsTransactionalPreference profileForm={profileForm} setProfileForm={setProfileForm} /></div>
                <div className="preview-full-field"><SmsVerificationDisclosure /></div>
              </>}
            </div>
            {!correctingIdentity && <div className="preview-inline-actions">
              <button className="preview-secondary-button" type="button" onClick={sendPhoneCode} disabled={sendingCode || verifyingCode || phoneVerified}>{phoneVerified ? 'Phone verified' : loginPhoneMatches ? 'Save details with verified phone' : sendingCode ? 'Saving & sending…' : 'Save details & send verification code'}</button>
              {!phoneVerified && !loginPhoneMatches && <small>Your renter details and phone number are saved automatically before the code is sent.</small>}
              {!phoneVerified && !loginPhoneMatches && <CheckoutPhoneCode value={phoneCode} busy={verifyingCode} sending={sendingCode}
                onChange={setPhoneCode} onComplete={verifyPhoneCode} />}
            </div>}
            {(correctingIdentity || phoneVerified) && <button className="preview-primary-button" type="button" onClick={continueContact} disabled={verifyingCode || reservationSaving || checkoutExpired}>{reservationSaving ? 'Continuing…' : correctingIdentity ? 'Save correction & return to Identity' : 'Continue'} <ChevronRight size={18} /></button>}
          </PreviewCheckoutSection>

          <PreviewCheckoutSection sectionKey="identity" number="2" title="Identity verification" summary={identityVerified ? 'Verified for this reservation' : identityStatus === 'processing' ? 'Verification processing' : 'Government ID and selfie'} completed={identityVerified} open={activeSection === 'identity'} onOpen={() => setActiveSection('identity')}>
            <IdentityVerificationPanel
              status={identityStatus}
              errorCode={identityErrorCode}
              verified={identityVerified}
              saving={identitySaving}
              desktopIdentity={desktopIdentity} phoneWait={phoneWait}
              legalName={identityProfile?.full_name}
              birthday={identityProfile?.date_of_birth}
              onStart={startIdentityVerification}
              onRefresh={() => refreshIdentityVerification(true)}
              onEditProfile={(target) => {
                setIdentityCorrectionTarget(target);
                setActiveSection('contact');
              }}
            />
          </PreviewCheckoutSection>

          <PreviewCheckoutSection sectionKey="documents" number="3" title="Driver documents" summary={documentsComplete ? `${licenseUploaded && returningAdminPath ? 'Saved license reused' : 'License uploaded'} • Insurance uploaded` : `${licenseUploaded ? (returningAdminPath ? 'Saved license reused' : 'License uploaded') : 'License required'} • ${insuranceUploaded ? 'Insurance uploaded' : 'Insurance required'}`} completed={documentsComplete} open={activeSection === 'documents'} onOpen={() => setActiveSection('documents')}>
            <div className="preview-upload-grid">
              <PreviewUploadCard title="Driver license" text="PDF, JPEG, PNG, or WebP up to 10 MB. Reused for future rentals." complete={licenseUploaded} busy={Boolean(documentUploadBusy.license)} progress={uploadProgress.license} onUpload={(event) => uploadDocument(event, 'license')} />
              <InsurancePacketUploader packet={insurancePacket} checkout saved={insuranceUploaded} busy={Boolean(documentUploadBusy.insurance)} progress={uploadProgress.insurance} onUpload={uploadInsurancePacket} />
            </div>
          {currentRental && !RentalTools && <React.Suspense fallback={null}><Services key={currentRental.id} client={supabase} rental={currentRental} mode="drivers" /></React.Suspense>}
            {currentRental && RentalTools && <RentalTools mode="drivers" />}
            {currentRental && RentalTools && documentsComplete && <button type="button" className="preview-primary-button" onClick={() => setActiveSection('agreement')}>Continue to agreement</button>}
          </PreviewCheckoutSection>

          <PreviewCheckoutSection sectionKey="agreement" number="4" title="Rental agreement" summary={agreementSigned ? 'Agreement signed' : 'Review the terms and add your signature'} completed={agreementSigned} open={activeSection === 'agreement'} onOpen={() => setActiveSection('agreement')}>
          {currentRental && !RentalTools && !agreementSigned && <React.Suspense fallback={null}><Services key={currentRental.id} client={supabase} rental={currentRental} mode="tolls" /></React.Suspense>}
            {currentRental && RentalTools && !agreementSigned && <RentalTools mode="tolls" />}
            {agreementSigned
              ? <button className="preview-secondary-button" type="button" onClick={openAgreement}>View signed agreement</button>
              : contactStepCompleted && identityVerified && documentsComplete ? agreementForm : <p>Complete contact information, identity verification and driver documents before signing.</p>}
          </PreviewCheckoutSection>

          <PreviewCheckoutSection sectionKey="payment" number="5" title="Payment" summary={bill.items.length ? 'Total outstanding '+money(bill.outstanding) : paymentPaid ? 'Payment complete' : recovery.requestedAmount ? `Requested payment ${money(amountDue)}` : paymentPartiallyPaid ? `Remaining balance ${money(amountDue)}` : `Due today ${money(total)}`} completed={paymentPaid} open={activeSection === 'payment'} onOpen={() => setActiveSection('payment')}>
            {recovery.canPay && (!documentsComplete || !agreementSigned) && <p>Payment does not complete pickup requirements. Finish the driver documents and agreement before pickup.</p>}
            <BookingExtras bill={bill}/>
            {RentalTools ? <RentalTools mode="payment"/> : paymentPaid ? <p>Rental payment received.</p>
              : bill.checking || bill.failed ? <p>{bill.failed ? 'Refresh your balance before paying.' : 'Checking your balance…'}</p>
              : !recovery.canPay ? <p>{recovery.message || 'Finish the earlier steps before paying.'}</p>
              : recovery.requestedAmount ? <button type="button" className="preview-primary-button" disabled={paymentSaving || checkoutExpired} onClick={openPayment}>Review requested payment · {money(amountDue)}</button>
              : <>
            <Under25PricingNotice rental={currentRental} estimate={estimate} total={total} />
            {currentRental?.discount_code ? (
              <div className="preview-discount-applied" role="status">
                <span><strong>{currentRental.discount_code}</strong> applied</span>
                <strong>−{money(currentRental.discount_amount)}</strong>
              </div>
            ) : (
              <details className="booking-promo"><summary><Tag size={15}/> Add a promo code</summary>
              <div className="preview-discount-entry">
                <label htmlFor="previewDiscountCode">Promotion or discount code</label>
                <div>
                  <input
                    id="previewDiscountCode"
                    value={discountInput}
                    maxLength="24"
                    placeholder="DISCOUNT CODE"
                    onChange={(event) => setDiscountInput(event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
                  />
                  <button
                    type="button"
                    className="preview-secondary-button"
                    disabled={discountSaving || !discountInput.trim() || !currentRental?.id}
                    onClick={applyCustomerDiscount}
                  >
                    {discountSaving ? 'Applying…' : 'Apply code'}
                  </button>
                </div>
                {!currentRental?.id && <small>Finish the contact section first, then apply your code before payment.</small>}
              </div></details>
            )}
            {Number(currentRental?.manual_discount_amount || 0) > 0 && <div className="preview-discount-applied manual-adjustment" role="status">
              <span><strong>Manual reservation discount ({manualDiscountDescriptor(currentRental)})</strong></span>
              <strong>−{money(currentRental.manual_discount_amount)}</strong>
            </div>}
            <div className="preview-payment-breakdown">
              {Number(currentRental?.manual_discount_amount || 0) > 0 && <><div><span>Rental before manual discount</span><strong>{money(currentRental.pre_manual_discount_rental_total)}</strong></div><div className="discount-row"><span>Manual reservation discount ({manualDiscountDescriptor(currentRental)})</span><strong>−{money(currentRental.manual_discount_amount)}</strong></div></>}
              <div><span>Rental</span><strong>{money(rentalTotal)}</strong></div>
              <div><span>CT sales tax{taxRateSuffix(currentRental ? currentRental.contract_sales_tax_rate : estimate?.taxRate)}</span><strong>{money(taxAmount)}</strong></div>
              <div><span>Refundable security deposit{currentRental?.under_25_deposit_adjustment_type || estimate?.under25 ? ' (Age 21–24)' : ''}</span><strong>{depositWaived ? 'Waived' : money(securityDeposit)}</strong></div>
              <ServiceFeesSummary tourism={Number(currentRental?.tourism_surcharge ?? estimate?.tourism ?? 0)} serviceFees={serviceFees} total={serviceFeeTotal} />
              {paymentPartiallyPaid && <div className="discount-row"><span>Payments already received</span><strong>−{money(netRentalPaid)}</strong></div>}
              <div className="preview-payment-total"><span>{bill.items.length ? 'This payment' : paymentPartiallyPaid ? 'Remaining rental balance' : 'Total due today'}</span><strong>{money(amountDue)}</strong></div>
            </div>
            {inlinePayment
              ? <button type="button" className="preview-primary-button preview-pay-button" disabled={paymentSaving || !recovery.canPay || checkoutExpired || discountSaving} onClick={openPayment}><CreditCard size={18}/> Continue to payment · {money(amountDue)}</button>
              : <>
            <p className="preview-security-note"><ShieldCheck size={16} /> {isBookingFlowTestVehicle(vehicle) ? 'Internal test checkout records no charge and can never be used for a real vehicle.' : paymentPartiallyPaid ? 'Your previous payment and deposit remain credited. Stripe will collect only this revised-rental balance.' : 'Review the total to complete your booking.'}</p>
            <button className="preview-primary-button preview-pay-button" type="button" onClick={startStripeCheckout} disabled={paymentSaving || !agreementSigned || checkoutExpired}>{paymentSaving ? 'Completing…' : isBookingFlowTestVehicle(vehicle) ? 'Complete no-charge test booking' : paymentPartiallyPaid ? `Pay remaining ${money(amountDue)}` : `Pay ${money(total)} & book trip`} <ChevronRight size={18} /></button>
              </>}
            </>}
          </PreviewCheckoutSection>
        </section>

        <PreviewTripSummary bill={bill} paymentPaid={paymentPaid} requested={recovery.requestedAmount} taxRate={currentRental ? currentRental.contract_sales_tax_rate : estimate?.taxRate} tourism={Number(currentRental?.tourism_surcharge ?? estimate?.tourism ?? 0)} reservationForm={reservationForm} rentalTotal={rentalTotal} serviceFeeTotal={serviceFeeTotal} taxAmount={taxAmount} securityDeposit={securityDeposit} depositWaived={depositWaived} total={total} secondsRemaining={checkoutSecondsRemaining} expired={checkoutExpired} vehicle={vehicle} under25={Boolean(currentRental?.under_25_deposit_adjustment_type || estimate?.under25)} />
      </main>
    </div>
  );
}

function PreviewCheckoutSection({ sectionKey, number, title, summary, completed, open, onOpen, children }) {
  return (
    <section data-checkout-section={sectionKey} className={`preview-checkout-section ${open ? 'open' : ''} ${completed ? 'complete' : ''}`}>
      <button className="preview-checkout-section-header" type="button" onClick={onOpen} aria-expanded={open}>
        <span className="preview-section-number">{completed ? <CheckCircle2 size={18} /> : number}</span>
        <span><strong>{title}</strong><small>{summary}</small></span>
        <span className="checkout-section-toggle" aria-hidden="true">{open ? <Minus size={16}/> : <Plus size={16}/>}</span>
      </button>
      {open && <div className="preview-checkout-section-body">{children}</div>}
    </section>
  );
}

function PreviewUploadCard({ title, text, complete, compact = false, actionLabel, busy = false, progress = 0, multiple = false, pending = false, onUpload }) {
  const files = useRef(null);
  const uploaded = complete && !busy && !pending;
  const progressText = progress === 100 ? '100% uploaded · Saving…' : `Uploading ${progress}%`;
  return <div className="checkout-file-picker">
    <button type="button" className={compact ? 'primary-btn compact-document-upload' : `preview-upload-card ${uploaded ? 'complete' : ''}`} onClick={() => files.current.click()} disabled={busy}
      aria-label={compact ? undefined : `${uploaded ? 'Replace' : pending ? 'Add files to' : 'Upload'} ${title.toLowerCase()}`}>
      {uploaded ? <CheckCircle2 size={25} aria-hidden="true" /> : <Upload size={25} aria-hidden="true" />}
      <strong>{compact ? (busy ? progressText : actionLabel) : uploaded ? `${title} uploaded` : title}</strong>
      {!compact && <span>{uploaded ? 'Saved for review.' : text}</span>}
      {busy && <progress aria-label={`${title} upload progress`} value={progress} max="100" />}
      {!compact && <em role="status">{busy ? progressText : pending ? 'Add more files' : uploaded ? multiple ? 'Replace insurance files' : 'Replace license' : multiple ? 'Choose files' : 'Choose file'}</em>}
    </button>
    <input type="file" hidden ref={files} aria-label={title} multiple={multiple} accept="image/*,application/pdf" onChange={onUpload} disabled={busy} />
  </div>;
}

function Under25PricingNotice({ rental, estimate, total }) {
  const markupAmount = Number(rental?.under_25_markup_amount ?? estimate?.markupAmount ?? 0);
  const markupPercentage = Number(rental?.under_25_markup_percentage ?? estimate?.markupPercentage ?? 0);
  const baseDeposit = Number(rental?.base_security_deposit ?? estimate?.baseSecurityDeposit ?? rental?.security_deposit ?? estimate?.securityDeposit ?? 0);
  const adjustedDeposit = Number(rental?.security_deposit ?? estimate?.securityDeposit ?? 0);
  const applies = Boolean(rental?.under_25_deposit_adjustment_type || estimate?.under25 || markupAmount > 0);
  if (!applies) return null;
  const dueToday = Number(total ?? (
    Number(rental?.rental_total ?? estimate?.rentalTotal ?? 0) +
    Number(rental?.service_fee_total ?? estimate?.serviceFeeTotal ?? 0) +
    Number(rental?.tax_amount ?? estimate?.taxAmount ?? 0) +
    adjustedDeposit
  ));
  return (
    <div className="under25-pricing-notice" role="status" aria-live="polite">
      <ShieldCheck size={21} />
      <div>
        <strong>Age 21–24 pricing applied</strong>
        <p>Your saved date of birth shows the driver is under 25. The rental adjustment is {money(markupAmount)}{markupPercentage > 0 ? ` (${markupPercentage}%)` : ''}, and the refundable security deposit is {money(adjustedDeposit)}{baseDeposit !== adjustedDeposit ? ` instead of ${money(baseDeposit)}` : ''}.</p>
        <span>Your updated total due today is {money(dueToday)}.</span>
      </div>
    </div>
  );
}

function PreviewTripSummary({ bill, paymentPaid, requested, taxRate, reservationForm, rentalTotal, serviceFeeTotal = 0, tourism = 0, taxAmount, securityDeposit, depositWaived = false, total, secondsRemaining, expired, vehicle, under25 = false }) {
  const displayVehicle = vehicle || { name: 'Booking Flow Test Vehicle', id: BOOKING_FLOW_TEST_VEHICLE_ID };
  const features = getVehicleFeatures(displayVehicle);
  return (
    <aside className="preview-trip-summary">
      <div className="preview-trip-vehicle">
        <div><span>Your booking</span><strong>{displayVehicle.name}</strong></div>
        <PreviewVehicleGallery vehicle={displayVehicle} compact />
        <div className="preview-trip-features">
          {features.map((feature) => <span key={feature}><CheckCircle2 size={13} /> {feature}</span>)}
        </div>
      </div>
      <div className="preview-trip-summary-dates">
        <div><CalendarDays size={18} /><span><small>Pickup</small><strong>{formatRentalDate(reservationForm.pickupDate, reservationForm.pickupTime)}</strong></span></div>
        <div><Clock size={18} /><span><small>Return</small><strong>{formatRentalDate(reservationForm.returnDate, reservationForm.returnTime)}</strong></span></div>
        <div><MapPin size={18} /><span><small>Pickup location</small><strong>Farmington, CT — address provided after checkout</strong></span></div>
      </div>
      {secondsRemaining !== null && <CheckoutHoldTimer secondsRemaining={secondsRemaining} expired={expired} />}
      <div className="preview-trip-prices">
        <div><span>Rental</span><strong>{money(rentalTotal)}</strong></div>
        {tourism > 0 && <div><span>Connecticut tourism surcharge</span><strong>{money(tourism)}</strong></div>}
        {Number(serviceFeeTotal) > tourism && <div><span>{RentalTools ? 'Toll package' : 'Booking fees'}</span><strong>{money(serviceFeeTotal-tourism)}</strong></div>}
        <div><span>Estimated tax{taxRateSuffix(taxRate)}</span><strong>{Number.isFinite(taxAmount) ? money(taxAmount) : 'Quote pending'}</strong></div>
        <div><span>Refundable deposit{under25 ? ' (Age 21–24)' : ''}</span><strong>{depositWaived ? 'Waived' : money(securityDeposit)}</strong></div>
        {bill?.items.length ? <BookingExtras bill={bill}/> :
        <div className="preview-total-row"><span>{paymentPaid ? 'Payment received' : requested ? 'Requested payment' : 'Due today'}</span><strong>{paymentPaid ? 'Paid' : requested ? money(requested) : Number.isFinite(total) ? money(total) : 'Quote pending'}</strong></div>}
      </div>
      <p><ShieldCheck size={15} /> Secure checkout • Your progress is saved</p>
    </aside>
  );
}

function EmailCodeRecovery({ retryAt, busy, resend, changeEmail }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setNow(Date.now());
    if (retryAt <= Date.now()) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= retryAt) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [retryAt]);
  const seconds = Math.max(0, Math.ceil((retryAt - now) / 1000));
  return <div className="email-code-recovery">
    <button type="button" disabled={busy || seconds > 0} onClick={resend}>
      {seconds ? `Resend code in ${seconds}s` : 'Resend code'}
    </button>
    <button type="button" disabled={busy} onClick={changeEmail}>Use a different email</button>
  </div>;
}

function AuthScreen({
  phoneChoices, phoneForm,
  authForm,
  setAuthForm,
  handleAuth,
  updateEmailCode,
  emailOtp,
  emailOtpSent,
  emailRetryAt,
  changeEmail,
  emailAuthBusy,
  message,
  checkoutIntent,
  pendingVehicleName,
  reservationForm,
  checkoutSecondsRemaining,
  checkoutExpired
}) {
  const emailCodeInputRef = useRef(null);

  useEffect(() => {
    if (!emailOtpSent) return;
    window.requestAnimationFrame(() => {
      emailCodeInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      emailCodeInputRef.current?.focus({ preventScroll: true });
    });
  }, [emailOtpSent]);

  if (checkoutIntent && checkoutExpired) {
    return <CheckoutExpiredScreen reservationForm={reservationForm} />;
  }

  const update = (key, value) => setAuthForm({ ...authForm, [key]: value });

  return (
    <div className="auth-screen">
      {phoneForm ? <div className="auth-card">
        {checkoutIntent && checkoutSecondsRemaining !== null && <CheckoutHoldTimer secondsRemaining={checkoutSecondsRemaining} expired={checkoutExpired} compact />}
        {phoneForm}
      </div> : <form className="auth-card" onSubmit={emailOtpSent ? (event) => event.preventDefault() : handleAuth}>
        <header className="auth-heading">
          <img className="auth-logo" src={logoUrl} alt="Rent Me CT" width="512" height="180" />
          <span className="auth-portal-label">Client portal</span>
          <h2>{checkoutIntent ? 'Continue your booking' : 'Secure sign in'}</h2>
          <p className="muted">Enter your email and we’ll send a one-time code. No password required.</p>
        </header>

        {checkoutIntent && checkoutSecondsRemaining !== null && (
          <CheckoutHoldTimer secondsRemaining={checkoutSecondsRemaining} expired={checkoutExpired} compact />
        )}

        <div className="auth-fields">
          <label className="auth-field">
            <span>Email address</span>
            <input
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={authForm.email}
              onChange={(e) => update('email', e.target.value)}
              disabled={emailOtpSent || emailAuthBusy}
              required
            />
          </label>

          {emailOtpSent && (
            <label className="auth-field">
              <span>One-time email code</span>
              <input
                ref={emailCodeInputRef}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="8-digit code"
                value={emailOtp}
                readOnly={emailAuthBusy}
                onChange={(event) => updateEmailCode(event.target.value)}
                required
              />
            </label>
          )}
        </div>

        {message && <p className="auth-message" role="status" aria-live="polite">{message}</p>}

        {!emailOtpSent && <button className="primary-btn" type="submit" disabled={emailAuthBusy || checkoutExpired}>
          {emailAuthBusy ? 'Please wait…' : 'Email My Secure Sign-In'}
        </button>}

        {emailOtpSent && <EmailCodeRecovery retryAt={emailRetryAt} busy={emailAuthBusy} resend={handleAuth} changeEmail={changeEmail} />}

        {phoneChoices}
        <p className="auth-legal-links">By continuing, you acknowledge the <a href="https://rentmect.com/terms.html" target="_blank" rel="noopener noreferrer">Website and SMS Terms</a> and <a href="https://rentmect.com/privacy-policy.html" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</p>
      </form>}
    </div>
  );
}

function isPendingBookingStillUsable(booking) {
  const expiresAt = booking?.expiresAt || booking?.expires_at;
  if (!expiresAt) return false;
  const expiry = new Date(expiresAt).getTime();
  return Number.isFinite(expiry) && expiry > Date.now() && !['expired', 'cancelled', 'completed'].includes(String(booking?.status || 'pending').toLowerCase());
}

function clearSavedBookingStorage() {
  try {
    localStorage.removeItem('rentmect_pending_booking');
    localStorage.removeItem('rentMeCtBooking');
    localStorage.removeItem('pendingBooking');
  } catch {
    // A blocked storage API must not prevent the authenticated rental from loading.
  }
}

function CheckoutHoldTimer({ secondsRemaining, expired, compact = false }) {
  return (
    <div className={`checkout-hold-timer ${expired ? 'expired' : ''} ${compact ? 'compact' : ''}`} role="timer" aria-live="polite">
      <Clock size={compact ? 18 : 21} />
      <div>
        <strong>{expired ? 'Vehicle hold expired' : `${formatCheckoutCountdown(secondsRemaining)} remaining`}</strong>
        <span>{expired ? 'Return to the fleet page to begin a new booking.' : 'Finish the required steps before this vehicle is released.'}</span>
      </div>
    </div>
  );
}

function CheckoutExpiredScreen({ reservationForm, released = false }) {
  return (
    <div className="preview-checkout-shell">
      <PreviewTopbar label="Secure booking" />
      <main className="preview-expired-screen" role="alert">
        <AlertTriangle size={52} />
        <p className="eyebrow">{released ? 'Vehicle hold released' : 'Vehicle hold expired'}</p>
        <h1>Let’s restart your booking.</h1>
        <p>
          {released ? 'This reservation no longer holds the vehicle.' : 'The checkout hold ended and the vehicle is available to other customers again.'}
          Your selected dates and times will carry back to the fleet page.
        </p>
        <button
          className="preview-primary-button"
          type="button"
          onClick={() => restartExpiredBooking(reservationForm)}
        >
          Choose a vehicle and restart <ChevronRight size={18} />
        </button>
        {!released && <small>No payment was taken for the expired checkout.</small>}
      </main>
    </div>
  );
}

function restartExpiredBooking(reservationForm = {}) {
  try {
    localStorage.removeItem('rentmect_pending_booking');
    localStorage.removeItem('rentMeCtBooking');
    localStorage.removeItem('pendingBooking');
  } catch {
    // Continue to the fleet even when browser storage is unavailable.
  }

  navigateToFleet(reservationForm);
}

function navigateToFleet(reservationForm = {}) {
  let target;
  try {
    const referrer = document.referrer ? new URL(document.referrer) : null;
    target = referrer?.pathname.endsWith('/cars-2.html')
      ? new URL(referrer.pathname, referrer.origin)
      : /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)
        ? new URL(`${window.location.protocol}//${window.location.hostname}:5501/cars-2.html`)
        : new URL('https://rentmect.com/cars-2.html');
  } catch {
    target = new URL('https://rentmect.com/cars-2.html');
  }

  [
    ['pickupDate', reservationForm.pickupDate],
    ['returnDate', reservationForm.returnDate],
    ['pickupTime', reservationForm.pickupTime],
    ['returnTime', reservationForm.returnTime],
  ].forEach(([key, value]) => {
    if (value) target.searchParams.set(key, value);
  });

  window.location.assign(target.toString());
}

function SummaryItem({ label, value }) {
  return (
    <div>
      <span>{label}</span>
      <strong>{value || 'Pending'}</strong>
    </div>
  );
}

function Metric({ icon: Icon, label, value }) {
  return (
    <div className="metric-card">
      <Icon size={22} />
      <span>{label}</span>
      <strong>{value || 'Pending'}</strong>
    </div>
  );
}

function identityMatchResults(status, errorCode) {
  const code = String(errorCode || '').toLowerCase();
  if (status === 'verified') {
    return [
      { label: 'Identity check', result: 'Verified', matched: true },
    ];
  }
  if (code === 'name_mismatch') {
    return [
      { label: 'Legal name', result: 'Does not match', matched: false },
    ];
  }
  if (code === 'date_of_birth_mismatch') {
    return [
      { label: 'Date of birth', result: 'Does not match', matched: false },
    ];
  }
  if (code === 'identity_details_mismatch') {
    return [
      { label: 'Legal name', result: 'Does not match', matched: false },
      { label: 'Date of birth', result: 'Does not match', matched: false },
    ];
  }
  return [];
}

function identityCorrectionGuidance(errorCode) {
  const code = String(errorCode || '').toLowerCase();
  if (code === 'date_of_birth_mismatch') {
    return {
      title: 'Your saved date of birth does not match your government ID',
      explanation: 'Correct the date of birth in Renter details so it exactly matches the ID you submitted.',
      fix: 'Select the correction button below, update the date of birth, save and continue, then run Stripe Identity again.',
      action: 'Correct date of birth',
      field: 'date_of_birth',
      preservesContact: true,
    };
  }
  if (code === 'name_mismatch') {
    return {
      title: 'Your saved legal name does not match your government ID',
      explanation: 'Correct your full legal name in Renter details so spelling, first name, and last name match the ID you submitted.',
      fix: 'Select the correction button below, update the legal name, save and continue, then run Stripe Identity again.',
      action: 'Correct legal name',
      field: 'full_name',
      preservesContact: true,
    };
  }
  if (code === 'identity_details_mismatch') {
    return {
      title: 'Your saved legal name and date of birth do not match your government ID',
      explanation: 'Correct both fields in Renter details so they exactly match the ID you submitted.',
      fix: 'Select the correction button below, update both highlighted details, save and continue, then run Stripe Identity again.',
      action: 'Correct renter details',
      field: 'identity_details',
      preservesContact: true,
    };
  }
  if (code === 'profile_details_changed') {
    return {
      title: 'Your corrected renter details are saved',
      explanation: 'Start a new Stripe Identity check so Stripe can compare your ID with the corrected information.',
      fix: 'Select Run Stripe Identity again and complete the new ID and selfie check.',
      action: '',
      preservesContact: true,
    };
  }
  const stripeFailures = {
    abandoned: {
      title: 'Your Stripe Identity check was not submitted',
      explanation: 'The ID and selfie check was closed before the final submission.',
      fix: 'Start Stripe Identity again and continue until Stripe confirms the submission is complete.',
    },
    consent_declined: {
      title: 'Stripe Identity consent was not accepted',
      explanation: 'Stripe cannot run the ID and selfie check without the required consent.',
      fix: 'Start again and accept Stripe’s verification consent. Contact Rent Me CT if you need help with an alternative review.',
    },
    device_not_supported: {
      title: 'Stripe could not use this device’s camera',
      explanation: 'Camera access was unavailable or not allowed.',
      fix: 'Allow camera access and retry, or use a different phone with a working camera.',
    },
    document_expired: {
      title: 'The government ID you submitted is expired',
      explanation: 'Stripe requires a current, unexpired photo ID.',
      fix: 'Retry with an unexpired driver license, state ID, or passport.',
    },
    document_type_not_supported: {
      title: 'Stripe does not accept the document type you submitted',
      explanation: 'The uploaded document is not a supported government photo ID.',
      fix: 'Retry with a driver license, state ID, or passport.',
    },
    document_type_not_allowed: {
      title: 'Stripe does not accept the document type you submitted',
      explanation: 'The uploaded document is not allowed for this government ID check.',
      fix: 'Retry with a driver license, state ID, or passport.',
    },
    document_unverified_other: {
      title: 'Stripe could not verify the government ID',
      explanation: 'The document image or document details could not be verified.',
      fix: 'Retry with the original, unexpired ID in good lighting. Make sure every edge and all text are clear.',
    },
    selfie_document_missing_photo: {
      title: 'The submitted ID does not contain a face photo',
      explanation: 'Stripe cannot compare a selfie with an ID that has no visible portrait.',
      fix: 'Retry with a supported government ID that includes a clear photo of your face.',
    },
    selfie_face_mismatch: {
      title: 'The selfie does not match the photo on the ID',
      explanation: 'Stripe could not confirm that the person taking the selfie is the person shown on the ID.',
      fix: 'The person named on the rental must retry using their own ID and live selfie in good lighting.',
    },
    selfie_unverified_other: {
      title: 'Stripe could not verify the selfie',
      explanation: 'The selfie image was not clear enough to complete the face check.',
      fix: 'Retry in good lighting with your full face visible and follow Stripe’s camera prompts.',
    },
    selfie_manipulated: {
      title: 'Stripe could not accept the selfie image',
      explanation: 'Stripe requires a new, live camera image without filters, screenshots, or image edits.',
      fix: 'Retry and take a fresh live selfie using Stripe’s camera screen.',
    },
    country_not_supported: {
      title: 'Stripe cannot verify an ID from this country',
      explanation: 'The issuing country is not currently supported by Stripe Identity.',
      fix: 'Contact Rent Me CT for help with an alternative identity review.',
    },
    under_supported_age: {
      title: 'Stripe cannot verify this age',
      explanation: 'Stripe reported that the person is below the supported age for Identity verification.',
      fix: 'Check that the saved birthday and submitted ID are correct, then contact Rent Me CT.',
    },
  };
  if (stripeFailures[code]) return { ...stripeFailures[code], action: '', preservesContact: false };
  return null;
}

function IdentityDetailsReview({ legalName, birthday, onEdit, disabled }) {
  return <div className="identity-details-review">
    <div><span>Name on your government ID</span><strong>{legalName || 'Enter your legal name'}</strong>
      <button type="button" className="link-btn" disabled={disabled} onClick={() => onEdit('full_name')}>Edit legal name</button></div>
    <div><span>Date of birth on your government ID</span><strong>{readableBirthday(birthday) || 'Enter your date of birth'}</strong>
      <button type="button" className="link-btn" disabled={disabled} onClick={() => onEdit('date_of_birth')}>Edit date of birth</button></div>
  </div>;
}

function IdentityNameConfirmationModal({ byText, lastFour, fullName, birthday, onCancel, onCorrect, onConfirm, onMatch }) {
  const dialogRef = useDialogFocus(onCancel);
  const [confirmed, setConfirmed] = useState(false);
  const [continuing, setContinuing] = useState(false);

  async function continueToStripe() {
    if (!confirmed || continuing) return;
    setContinuing(true);
    await onConfirm?.();
  }

  return <div className="modal-backdrop identity-name-confirmation-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
    <section ref={dialogRef} className="identity-name-confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="identity-name-confirmation-title">
      <header className="identity-name-confirmation-header">
        <div><p className="eyebrow">Before Stripe Identity</p><h2 id="identity-name-confirmation-title">Check your name and birthday against your ID</h2></div>
        <button type="button" className="wizard-close" onClick={onCancel} aria-label="Close"><X size={20}/></button>
      </header>
      <div className="identity-name-confirmation-body">
        <div className="identity-name-critical-note"><AlertTriangle size={24}/><div><strong>Middle name or initial matters.</strong><span>If your government ID shows a middle name or middle initial, enter it immediately after your legal first name. Missing or mismatched name details can prevent Stripe from verifying you.</span></div></div>
        <IdentityDetailsReview legalName={fullName} birthday={birthday} onEdit={onCorrect} disabled={continuing} />
        <label className="identity-name-confirm-checkbox">
          <input type="checkbox" checked={confirmed} onChange={(event) => {
            setConfirmed(event.target.checked);
            if (event.target.checked) onMatch();
          }}/>
          <span><strong>I checked my government ID.</strong> My saved name and birthday match my ID, including any middle name or initial.</span>
        </label>
      </div>
      <footer className="identity-name-confirmation-actions">
        <button type="button" className="primary-btn" onClick={continueToStripe} disabled={!confirmed || continuing}>{byText ? 'Text verification link to •••• ' + lastFour : continuing ? 'Opening Stripe…' : 'Confirm details & verify ID'}</button>
      </footer>
    </section>
  </div>;
}

function IdentityVerificationPanel({ desktopIdentity, phoneWait, legalName, birthday, status, verified, errorCode, saving, onStart, onRefresh, onEditProfile }) {
  const requiresInput = ['unverified', 'requires_input', 'canceled', 'redacted'].includes(status);
  const waiting = desktopIdentity && phoneWait && !verified && status === 'requires_input' && (!errorCode || errorCode === phoneWait.initialError);
  const linkExpired = waiting && Date.parse(phoneWait.expiresAt) <= Date.now();
  const failed = !waiting && ['requires_input', 'canceled', 'redacted'].includes(status);
  const configurationRequired = status === 'configuration_required' || errorCode === 'identity_results_access_required';
  const matchResults = identityMatchResults(status, errorCode);
  const resultsUnavailable = errorCode === 'identity_results_access_required';
  const closed = ['canceled', 'redacted'].includes(status);
  const correction = waiting || configurationRequired || status === 'processing' || verified ? null :
    identityCorrectionGuidance(errorCode) || (failed ? {
      title: closed ? 'Your identity check was closed' : 'Stripe needs another identity check',
      explanation: closed ? 'This session ended before your identity was approved.' : 'Stripe has not approved this submission or provided a more specific reason.',
      fix: 'Select Retry Stripe Identity. Have your original, unexpired photo ID ready and follow the ID and selfie prompts. If you still need help, call the office.',
    } : null);
  const normalizedErrorCode = String(errorCode || '').toLowerCase();
  const identityDetailsMismatch = ['name_mismatch', 'date_of_birth_mismatch', 'identity_details_mismatch'].includes(normalizedErrorCode);
  const correctionTarget = normalizedErrorCode === 'date_of_birth_mismatch'
    ? 'date_of_birth'
    : normalizedErrorCode === 'name_mismatch'
      ? 'full_name'
      : normalizedErrorCode === 'identity_details_mismatch'
        ? 'identity_details'
        : '';
  const retryRequired = status !== 'unverified' || (
    Boolean(normalizedErrorCode) &&
    normalizedErrorCode !== 'profile_details_changed'
  );
  const identityActionLabel = identityDetailsMismatch
    ? 'Run Stripe Identity again'
    : retryRequired
      ? 'Retry Stripe Identity'
      : legalName ? 'Confirm details & verify ID' : 'Start Stripe Identity';
  return <div className={`identity-verification-panel ${verified ? 'verified' : status}`} role="status" aria-live="polite">
    {failed ? <AlertTriangle size={30} /> : verified ? <CheckCircle2 size={30} /> : <ShieldCheck size={30} />}
    <div>
      <strong className="identity-status-title">{verified ? 'Identity verified' : linkExpired ? 'Request a fresh link if needed' : waiting ? 'Check your phone' : status === 'processing' ? 'Stripe is checking your submission' : configurationRequired ? 'Rent Me CT needs to check your verification' : correction?.title || 'Verify your government ID and selfie'}</strong>
      <span>{verified
        ? 'Identity verification is complete for this reservation. Required license and insurance documents must still be on file.'
        : configurationRequired
          ? 'This is a Rent Me CT secure-results configuration issue, not a failed customer verification. Do not upload your ID or selfie again. Your completed Stripe session is saved.'
        : status === 'processing'
          ? 'Keep this page open. We’ll check for a result automatically. You can also refresh the status below.'
          : linkExpired ? 'If you already submitted your ID, keep this page open for the result. Otherwise request a new link below.'
          : waiting ? 'We sent a link to the number ending in ' + phoneWait.lastFour + '. Keep this page open while you verify.'
          : desktopIdentity && !correction ? 'Use your phone camera for the ID and selfie. You can finish booking here.'
          : correction?.explanation || 'You will continue to Stripe’s secure hosted verification. Stripe captures the ID and selfie; do not email these images to us.'}</span>
      {matchResults.length > 0 && <div className="identity-match-results" aria-label="Stripe Identity comparison results">
        {matchResults.map((item) => <span className={item.matched ? 'matched' : 'mismatch'} key={item.label}>
          <strong>{item.label}</strong>
          {item.result}
        </span>)}
      </div>}
      {correction && <div className="identity-fix-guidance" role="alert">
        <strong>How to fix this</strong>
        <span>{correction.fix}</span>
        {correction.preservesContact && <small>Your verified email stays verified. Your phone also stays verified as long as you do not change the phone number.</small>}
        {correction.action && onEditProfile && <button type="button" className="identity-correction-button" onClick={() => onEditProfile(correctionTarget)}>{correction.action}</button>}
      </div>}
      {(configurationRequired || failed) && <a href="tel:+18605586031">Call Rent Me CT for help</a>}
      {resultsUnavailable && <span className="identity-results-warning" role="alert">Stripe received your submission, but Rent Me CT could not securely retrieve the comparison results. You do not need to resubmit unless we contact you.</span>}
      <small>This identity check does not replace Rent Me CT’s separate driver-license validity and insurance review.</small>
      {legalName && status === 'unverified' && !configurationRequired && <>
        <IdentityDetailsReview legalName={legalName} birthday={birthday} onEdit={onEditProfile} disabled={saving} />
        <small>Check both details against your ID, including any middle name or initial.</small>
      </>}
      <div className="identity-verification-actions">
        {requiresInput && !configurationRequired && desktopIdentity && <button type="button" className="primary-btn" onClick={() => onStart('text')} disabled={saving || (waiting && Date.now() - phoneWait.sentAt < 60000)}>{saving ? 'Please wait…' : waiting ? 'Resend verification link' : 'Text me a verification link'}</button>}
        {requiresInput && !configurationRequired && !desktopIdentity && <button type="button" className="primary-btn" onClick={onStart} disabled={saving}>{saving ? 'Opening Stripe...' : identityActionLabel}</button>}
        {!verified && (!desktopIdentity || !requiresInput || waiting || configurationRequired) && <button type="button" className="secondary-btn" onClick={onRefresh} disabled={saving}>{saving ? 'Checking...' : 'Refresh status'}</button>}
      </div>
    </div>
  </div>;
}

function ChecklistItem({ icon: Icon, title, status, completed, onOpen }) {
  return (
    <div className={completed ? 'check-item complete' : 'check-item'}>
      <Icon size={20} />
      <div>
        <strong>{title}</strong>
        <span>{status}</span>
      </div>
      {completed ? <CheckCircle2 size={20} /> : <button type="button" onClick={onOpen}>Open</button>}
    </div>
  );
}

function LegalNameIdNotice() {
  return (
    <div className="name-id-match-notice" role="note">
      <AlertTriangle size={17} />
      <span><strong>Match your ID exactly.</strong> If your ID shows a middle name, type it immediately after your first name. Stripe Identity may reject a missing or mismatched name.</span>
    </div>
  );
}

function UploadCard({ icon: Icon, title, text, busy = false, progress = 0, onUpload }) {
  return <div className="panel action-card">
    <Icon size={28} /><h3>{title}</h3><p className="muted">{text}</p>
    <PreviewUploadCard compact title="Driver license" actionLabel="Upload driver license" busy={busy} progress={progress} onUpload={onUpload} />
  </div>;
}

function DocumentRequirementNotice({
  licenseUploaded,
  insuranceUploaded,
  licenseRejected,
  insuranceRejected,
}) {
  const rejected = licenseRejected || insuranceRejected;
  const missing = [
    !licenseUploaded ? 'driver license' : '',
    !insuranceUploaded ? 'insurance for this rental' : '',
  ].filter(Boolean);

  return (
    <div className={rejected ? 'pickup-reminder-box rejected' : 'pickup-reminder-box'}>
      <ShieldCheck size={22} />
      <div>
        <strong>{rejected ? 'Document replacement required' : 'Required before pickup'}</strong>
        <span>
          {rejected
            ? `Rent Me CT rejected ${[
              licenseRejected ? 'the saved driver license' : '',
              insuranceRejected ? 'this rental insurance upload' : '',
            ].filter(Boolean).join(' and ')}. Upload a replacement before vehicle release.`
            : `Upload ${missing.join(' and ')} before Rent Me CT can release the vehicle.`}
        </span>
      </div>
    </div>
  );
}

function ActionCard({ icon: Icon, title, text, onClick }) {
  return (
    <div className="panel action-card">
      <Icon size={28} />
      <h3>{title}</h3>
      <p className="muted">{text}</p>
      <button className="secondary-btn" onClick={onClick}>Start</button>
    </div>
  );
}

function UploadedDocuments({
  documents,
  currentRental,
  openDocument,
  replaceDocument,
  busy = {},
  agreementSigned = false,
  openAgreement,
  downloadSignedAgreement,
}) {
  const sortedDocuments = [...documents].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

  return (
    <section className="panel uploaded-documents-panel">
      <p className="eyebrow">Uploaded Documents</p>
      <h3>Review Or Replace Files</h3>
      {!currentRental && <p className="muted">Create a reservation first. Insurance is tied to each rental; your driver license can stay on file.</p>}
      {currentRental && sortedDocuments.length === 0 && <p className="muted">No documents uploaded for this rental yet.</p>}
      <div className="uploaded-document-list">
        {sortedDocuments.map((document) => (
          <div className="uploaded-document-row" key={document.id}>
            <div>
              <strong>{documentTypeLabel(document.document_type)}{document.document_type === 'insurance' ? ` — ${insuranceCoverageLabel(document.insurance_coverage_type)}` : ''}</strong>
              <span>{prettyStatus(document.status || 'pending_review')} • {document.created_at ? new Date(document.created_at).toLocaleString() : 'Recently uploaded'}</span>
            </div>
            <div className="document-actions">
              <button className="secondary-btn" type="button" onClick={() => openDocument(document)}>
                <FileText size={16} /> Open
              </button>
              <label className={`secondary-btn ${busy[`replace:${document.id}`] ? 'is-busy' : ''}`}>
                <Upload size={16} /> {busy[`replace:${document.id}`] ? 'Replacing…' : 'Replace'}
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                  onChange={(event) => replaceDocument(event, document)}
                  disabled={Boolean(busy[`replace:${document.id}`])}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          </div>
        ))}
      </div>
      <div className="records-agreement-subsection">
        <p className="eyebrow">Rental Agreements</p>
        <h3>Rental Agreement</h3>
        <div className="uploaded-document-list agreement-document-list">
          <div className="uploaded-document-row rental-agreement-record">
            <div>
              <strong>Rental agreement</strong>
              <span>
                {agreementSigned
                  ? `Signed${currentRental?.agreement_signed_at ? ` • ${new Date(currentRental.agreement_signed_at).toLocaleString()}` : ''}`
                  : currentRental ? 'Signature required before pickup' : 'Create a reservation before signing'}
              </span>
            </div>
            <div className="document-actions agreement-document-actions" role="group" aria-label="Rental agreement actions">
              <button className="primary-btn agreement-record-action" type="button" onClick={openAgreement} disabled={!currentRental}>
                <FileSignature size={16} /> {agreementSigned ? 'View Signed Agreement' : 'Review & Sign Agreement'}
              </button>
              {currentRental?.agreement_snapshot && (
                <button className="secondary-btn agreement-record-action" type="button" onClick={downloadSignedAgreement}>
                  <Download size={16} /> Download Signed Agreement
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function normalizeUSPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');

  if (digits.length === 10) {
    return `+1${digits}`;
  }

  if (digits.length === 11 && digits.startsWith('1')) {
    return `+${digits}`;
  }

  if (String(phone || '').trim().startsWith('+')) {
    return String(phone).trim();
  }

  return phone;
}

async function functionInvokeErrorMessage(error, fallback) {
  const response = error?.context;
  if (response?.clone) {
    try {
      const body = await response.clone().json();
      if (body?.error || body?.message) return body.error || body.message;
    } catch {
      // Function failures do not always include a JSON response body.
    }
  }
  const message = String(error?.message || '').trim();
  return message && !/non-2xx status code/i.test(message) ? message : fallback;
}

function getRentalDays(start, end) {
  const pickup = new Date(`${start}T00:00:00Z`);
  const dropoff = new Date(`${end}T00:00:00Z`);
  return Math.ceil((dropoff - pickup) / (1000 * 60 * 60 * 24));
}

function getRentalDaysSafe(start, end) {
  if (!start || !end) return 'Pending';
  const days = getRentalDays(start, end);
  return days > 0 ? `${days} days` : 'Invalid';
}

function getCustomerBookingWindow(reservation, policy = DEFAULT_BOOKING_POLICY) {
  const pickupAt = parseEasternBookingDateTime(reservation?.pickupDate, reservation?.pickupTime);
  const returnAt = parseEasternBookingDateTime(reservation?.returnDate, reservation?.returnTime);
  const minimumMinutes = Math.max(1, Number(policy.minimum_rental_days || 1)) * 1440;
  const advanceMinutes = Math.max(0, Number(policy.advance_notice_minutes || 0));
  if (!pickupAt || !returnAt) {
    return { valid: false, actualMinutes: 0, billableDays: 0, error: 'Choose valid pickup and return dates and times.' };
  }
  const actualMinutes = Math.floor((returnAt.getTime() - pickupAt.getTime()) / 60000);
  const minimumReturn = rentalDayShortcut(pickupAt, minimumMinutes / 1440);
  const earliestReturn = parseEasternBookingDateTime(minimumReturn.returnDate, minimumReturn.returnTime);
  const billingMinutes = rentalCalendarMinutes(pickupAt, returnAt);
  if (billingMinutes < minimumMinutes) {
    return {
      valid: false,
      actualMinutes: Math.max(0, actualMinutes),
      billableDays: 0,
      error: `Rentals require at least ${minimumMinutes / 1440} rental day(s), ending at the same Eastern time. The earliest return is ${formatRentalDate(easternDateInput(earliestReturn), earliestReturn.toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }))}.`,
    };
  }
  const earliestPickup = new Date(Date.now() + advanceMinutes * 60000);
  if (pickupAt < earliestPickup) {
    return {
      valid: false,
      actualMinutes,
      billableDays: Math.ceil(billingMinutes / 1440),
      error: `The earliest available pickup is ${earliestPickup.toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}.`,
    };
  }
  return { valid: true, actualMinutes, billableDays: Math.ceil(billingMinutes / 1440), error: '' };
}

function ensureCustomerMinimumReturn(reservation, policy = DEFAULT_BOOKING_POLICY) {
  const pickupAt = parseEasternBookingDateTime(reservation?.pickupDate, reservation?.pickupTime);
  const returnAt = parseEasternBookingDateTime(reservation?.returnDate, reservation?.returnTime);
  const minimumMilliseconds = Math.max(1, Number(policy.minimum_rental_days || 1)) * 86400000;
  if (!pickupAt || (returnAt && rentalCalendarMinutes(pickupAt, returnAt) * 60000 >= minimumMilliseconds)) return reservation;
  const minimumReturn = rentalDayShortcut(pickupAt, minimumMilliseconds / 86400000);
  return {
    ...reservation,
    ...minimumReturn,
  };
}

function parseEasternBookingDateTime(dateValue, timeValue) {
  const dateMatch = String(dateValue || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const timeMatch = String(timeValue || '').match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!dateMatch || !timeMatch) return null;
  let hour = Number(timeMatch[1]) % 12;
  if (timeMatch[3].toUpperCase() === 'PM') hour += 12;
  const targetWallClock = Date.UTC(Number(dateMatch[1]), Number(dateMatch[2]) - 1, Number(dateMatch[3]), hour, Number(timeMatch[2]), 0);
  let instant = targetWallClock;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const eastern = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date(instant)).filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
    const observedWallClock = Date.UTC(Number(eastern.year), Number(eastern.month) - 1, Number(eastern.day), Number(eastern.hour), Number(eastern.minute), Number(eastern.second));
    instant += targetWallClock - observedWallClock;
  }
  const parsed = new Date(instant);
  return Number.isFinite(parsed.getTime()) ? parsed : null;
}

function easternDateInput(date) {
  const eastern = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date).filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
  return `${eastern.year}-${eastern.month}-${eastern.day}`;
}

function formatCustomerDuration(minutes) {
  const value = Math.max(0, Math.round(Number(minutes) || 0));
  if (value % 1440 === 0) return `${value / 1440} day${value === 1440 ? '' : 's'}`;
  if (value % 60 === 0) return `${value / 60} hour${value === 60 ? '' : 's'}`;
  return `${Math.floor(value / 60)}h ${value % 60}m`;
}

function formatCustomerAdvanceNotice(policy = DEFAULT_BOOKING_POLICY) {
  const minutes = Math.max(0, Number(policy.advance_notice_minutes || 0));
  if (minutes === 0) return 'Same-day pickup is available.';
  return `Pickup requires ${formatCustomerDuration(minutes)} advance notice.`;
}

function getTodayDateInputValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
function customerAge(dateOfBirth, today = new Date()) {
  const [year, month, day] = String(dateOfBirth || '').split('-').map(Number);
  if (!year || !month || !day) return null;
  const birthDate = new Date(year, month - 1, day);
  if (
    Number.isNaN(birthDate.getTime()) ||
    birthDate.getFullYear() !== year ||
    birthDate.getMonth() + 1 !== month ||
    birthDate.getDate() !== day ||
    birthDate > today
  ) return null;
  let age = today.getFullYear() - year;
  const birthdayHasPassed = today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);
  if (!birthdayHasPassed) age -= 1;
  return age;
}
function isValidBirthDate(dateOfBirth) {
  const age = customerAge(dateOfBirth);
  return age !== null && age >= 21 && age <= 120;
}
function hasFirstAndLastName(value) {
  return String(value || '').trim().split(/\s+/).filter(Boolean).length >= 2;
}
function splitLegalName(value) {
  const parts = String(value || '').trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts.shift() || '',
    lastName: parts.join(' '),
  };
}
function isCustomerUnder25(dateOfBirth) {
  const age = customerAge(dateOfBirth);
  return age !== null && age >= 21 && age < 25;
}

function getNextDateInputValue(value) {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + 1);
  return getTodayDateInputValue(date);
}

function money(value) {
  const num = Number(value || 0);
  return num.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
  });
}

function manualDiscountDescriptor(rental) {
  if (rental?.manual_discount_type === 'percentage') return `${Number(rental.manual_discount_value || 0)}% off rental`;
  return `${money(rental?.manual_discount_value || rental?.manual_discount_amount || 0)} off rental`;
}

function calculateUnder25Deposit(baseDeposit, settings = DEFAULT_UNDER_25_PRICING) {
  const base = Math.max(0, Number(baseDeposit || 0));
  if (settings.deposit_adjustment_enabled === false) return base;
  const adjustment = Math.max(0, Number(settings.deposit_adjustment_value || 0));
  return settings.deposit_adjustment_type === 'percentage'
    ? base * (1 + adjustment / 100)
    : base + adjustment;
}

function formatCheckoutCountdown(totalSeconds) {
  const safeSeconds = Math.max(0, Number(totalSeconds || 0));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function formatRentalDate(date, time) {
  if (!date) return 'Pending';
  const formatted = new Date(`${date}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return `${formatted}${time ? ` ${time}` : ''}`;
}

function vehicleImageKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/&amp;/g, 'and')
    .replace(/mercedes benz/g, 'mercedes')
    .replace(/benz/g, 'mercedes')
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

function isBookingFlowTestVehicle(vehicle) {
  return BOOKING_FLOW_TEST_ENABLED && vehicle?.id === BOOKING_FLOW_TEST_VEHICLE_ID;
}

const VEHICLE_IMAGES_BY_KEY = Object.fromEntries(
  DEFAULT_VEHICLE_IMAGE_NAMES.map((name) => [vehicleImageKey(name), `${PUBLIC_FLEET_ASSET_BASE_URL}/${name}.webp`])
);

function getVehicleImage(vehicle) {
  if (Array.isArray(vehicle?.image_urls) && vehicle.image_urls[0]) return vehicle.image_urls[0];
  const imageKey = vehicleImageKey(vehicle?.name);
  if (VEHICLE_IMAGES_BY_KEY[imageKey]) return VEHICLE_IMAGES_BY_KEY[imageKey];

  const fallbackKey = Object.keys(VEHICLE_IMAGES_BY_KEY).find((key) =>
    imageKey.includes(key) || key.includes(imageKey)
  );

  return fallbackKey ? VEHICLE_IMAGES_BY_KEY[fallbackKey] : Object.values(VEHICLE_IMAGES_BY_KEY)[0];
}

function preloadVehicleImages(vehicles) {
  if (typeof window === 'undefined' || typeof window.Image !== 'function') return;
  (vehicles || []).slice(0, 16).forEach((vehicle) => {
    const image = new window.Image();
    image.decoding = 'async';
    image.src = getVehicleImage(vehicle);
  });
}

function getVehicleImages(vehicle) {
  if (isBookingFlowTestVehicle(vehicle)) return TEST_VEHICLE_PREVIEW_IMAGES;
  const uploaded = parseVehicleList(vehicle?.image_urls);
  const primary = uploaded[0] || getVehicleImage(vehicle);
  const fleet = getVehicleFleetNumber(vehicle);
  const highResolutionImages = fleet ? FLEET_GALLERY_IMAGES[fleet] : null;
  const builtIn = Array.isArray(highResolutionImages) && highResolutionImages.length >= 4
    ? highResolutionImages.slice(0, 4)
    : fleet
      ? Array.from({ length: 4 }, (_, index) => {
        const imageKey = `${fleet}-${index + 1}`;
        const extension = VEHICLE_GALLERY_JPG_IMAGES.has(imageKey) ? 'jpg' : 'webp';
        return `${PUBLIC_FLEET_ASSET_BASE_URL}/fleet-2/${imageKey}.${extension}`;
      })
      : uploaded.slice(1);
  return [...new Set([primary, ...builtIn].filter(Boolean))].slice(0, 5);
}

function getVehicleImageFallback(vehicle, index) {
  if (isBookingFlowTestVehicle(vehicle)) return TEST_VEHICLE_PREVIEW_IMAGES[index] || TEST_VEHICLE_PREVIEW_IMAGES[0];

  if (index <= 0) {
    const imageKey = vehicleImageKey(vehicle?.name);
    if (VEHICLE_IMAGES_BY_KEY[imageKey]) return VEHICLE_IMAGES_BY_KEY[imageKey];
    const fallbackKey = Object.keys(VEHICLE_IMAGES_BY_KEY).find((key) =>
      imageKey.includes(key) || key.includes(imageKey)
    );
    return fallbackKey ? VEHICLE_IMAGES_BY_KEY[fallbackKey] : Object.values(VEHICLE_IMAGES_BY_KEY)[0];
  }

  const fleet = getVehicleFleetNumber(vehicle);
  if (!fleet) return getVehicleImage(vehicle);
  const galleryIndex = Math.min(index, 4);
  const imageKey = `${fleet}-${galleryIndex}`;
  const extension = VEHICLE_GALLERY_JPG_IMAGES.has(imageKey) ? 'jpg' : 'webp';
  return `${PUBLIC_FLEET_ASSET_BASE_URL}/fleet-2/${imageKey}.${extension}`;
}

function getVehicleFleetNumber(vehicle) {
  return String(vehicle?.name || '').match(/#([a-z0-9]+)/i)?.[1]?.toUpperCase() || '';
}

function parseVehicleList(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter(Boolean);
  } catch {
    // Legacy newline and comma-separated values are normalized below.
  }
  return String(value).split(/\r?\n|,/).map((item) => item.trim()).filter(Boolean);
}

function getVehicleFeatures(vehicle) {
  const saved = parseVehicleList(vehicle?.features);
  if (saved.length) return saved;
  const fleet = getVehicleFleetNumber(vehicle);
  if (VEHICLE_FEATURE_GROUPS.compactSuv.has(fleet)) return ['SUV', 'Compact', 'Efficient'];
  if (VEHICLE_FEATURE_GROUPS.hatchback.has(fleet)) return ['Compact', 'Hatchback', 'Efficient'];
  if (VEHICLE_FEATURE_GROUPS.truck.has(fleet)) return ['Truck', '4x4', 'Work Ready'];
  if (VEHICLE_FEATURE_GROUPS.van.has(fleet)) return ['Van', 'Passenger/Utility', 'Spacious'];
  if (VEHICLE_FEATURE_GROUPS.suv.has(fleet)) return ['SUV', 'Luxury', 'Comfortable'];
  return ['Sedan', 'Luxury', 'Comfortable'];
}

function prettyStatus(status) {
  const map = {
    none: 'No Active Rental',
    pending: 'Pending',
    pending_setup: 'Pending Setup',
    ready_for_pickup: 'Ready for pickup',
    documents_needed: 'Documents Needed',
    document_review: 'Document Review',
    approved: 'Approved',
    active: 'Active',
    overdue: 'Overdue',
    completed: 'Completed',
    cancelled: 'Cancelled',
    'pending setup': 'Pending Setup',
  };

  return map[status] || status;
}

function latestDocument(documents, type) {
  return documents
    .filter((doc) => doc.document_type === type)
    .sort((a, b) => new Date(b.updated_at || b.created_at || 0) - new Date(a.updated_at || a.created_at || 0))[0];
}

function latestInsurancePacket(documents = [], extensionRequestId = null) {
  const packetGroups = new Map();
  documents.filter((document) => document.document_type === 'insurance')
    .filter((document) => extensionRequestId ? document.extension_request_id === extensionRequestId : !document.extension_request_id)
    .forEach((document) => {
      const packetId = document.insurance_packet_id || document.id;
      if (!packetGroups.has(packetId)) packetGroups.set(packetId, []);
      packetGroups.get(packetId).push(document);
    });
  const latest = [...packetGroups.entries()].sort(([, left], [, right]) => (
    Math.max(...right.map((document) => new Date(document.created_at || 0).getTime()))
    - Math.max(...left.map((document) => new Date(document.created_at || 0).getTime()))
  ))[0];
  if (!latest) return null;
  const [id, packetDocuments] = latest;
  const coverage = new Set(packetDocuments.map((document) => document.insurance_coverage_type || 'combined'));
  const coverageComplete = coverage.has('combined') || (coverage.has('liability') && coverage.has('collision'));
  const rejected = packetDocuments.some((document) => document.status === 'rejected');
  const approved = coverageComplete && packetDocuments.every((document) => document.status === 'approved');
  const status = rejected ? 'rejected' : approved ? 'approved' : 'pending_review';
  const representative = [...packetDocuments].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))[0];
  return { id, documents: packetDocuments, representative, coverageComplete, status };
}

function missingInsuranceCoverage(packet) {
  if (!packet || packet.coverageComplete || packet.status === 'rejected') return '';
  const types = packet.documents.map(doc => doc.insurance_coverage_type);
  if (types.includes('liability')) return 'collision';
  if (types.includes('collision')) return 'liability';
  return '';
}

function isUsableInsurancePacket(packet) {
  return Boolean(packet?.coverageComplete && packet.status !== 'rejected');
}

function isApprovedInsurancePacket(packet) {
  return packet?.status === 'approved';
}

function isUsableDocument(document) {
  return Boolean(document && document.status !== 'rejected');
}

function isApprovedDocument(document) {
  return document?.status === 'approved';
}

function documentTypeLabel(type) {
  const map = {
    license: 'Driver license',
    insurance: 'Insurance policy',
  };

  return map[type] || type;
}

function insuranceCoverageLabel(type) {
  return { combined: 'Combined coverage', liability: 'Liability', collision: 'Collision', other: 'Supporting file' }[type || 'combined'] || 'Insurance file';
}

function extensionStatusTitle(request) {
  if (!request) return 'No extension request';
  const kind = request.request_kind === 'switch_car_continuation' ? 'Switch request' : 'Extension request';

  if (request.status === 'pending') return `${kind} pending`;
  if (request.status === 'approved' || request.status === 'approved_pending_payment') return `${kind} approved`;
  if (request.status === 'activated') return `${kind} active`;
  if (request.status === 'rejected') return `${kind} declined`;
  if (request.status === 'cancelled') return `${kind} cancelled`;
  return prettyStatus(request.status);
}

function extensionStatusText(request) {
  if (!request) return '';
  const requestedReturn = formatRentalDate(request.requested_return_date, request.requested_return_time);

  if (request.status === 'pending') {
    return `Rent Me CT is reviewing your request through ${requestedReturn}.`;
  }

  if (request.status === 'approved') return `Your extension through ${requestedReturn} was approved. The cost is included in your rental balance.`;
  if (request.status === 'approved_pending_payment') {
    return request.request_kind === 'switch_car_continuation'
      ? `Approved through ${requestedReturn}. Pay from this status card before the deadline to activate the replacement vehicle.`
      : `Approved through ${requestedReturn}. Pay from this status card before the deadline to activate the new return time.`;
  }

  if (request.status === 'activated') {
    return request.request_kind === 'switch_car_continuation'
      ? 'Payment is recorded. Your replacement rental is available in this portal.'
      : `Payment is recorded. Your active return window is now ${requestedReturn}.`;
  }

  if (request.status === 'rejected') {
    return request.admin_note
      ? `Rent Me CT could not approve this request: ${request.admin_note}`
      : 'Rent Me CT could not approve this request. Try a different return or vehicle, or message us for help.';
  }

  if (request.status === 'cancelled') {
    return 'This request was cancelled or its payment hold was released. Your original return remains in effect. Submit a new request if the extension window is still open.';
  }

  if (request.status === 'expired') {
    return 'The payment deadline passed and the calendar hold was released. Your original return remains in effect. Check availability again to create a new request.';
  }

  return prettyStatus(request.status);
}

function timeOptions() {
  const times = [];
  for (let minutes = 9 * 60; minutes < 24 * 60; minutes += 30) {
    const hour = Math.floor(minutes / 60);
    const minute = minutes % 60;
    const suffix = hour >= 12 && hour < 24 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    times.push(`${displayHour}:${String(minute).padStart(2, '0')} ${suffix}`);
  }
  return times;
}


function normalizeVehicleName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/mercedes benz/g, 'mercedes')
    .replace(/benz/g, 'mercedes')
    .replace(/\s+/g, ' ')
    .trim();
}

async function sha256(value) {
  const bytes = new TextEncoder().encode(value);
  const buffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(buffer)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function buildAgreementWithDetails({ agreementText, profile, email, vehicle, reservation, rental, signatureName, signatureImageData, approvedExtension, extensionVehicle, pricingPeriods }) {
  const details = `
AUTO-FILLED RENTAL DETAILS

Agreement Version: ${AGREEMENT_VERSION}
Signed Snapshot Generated: ${new Date().toISOString()}

Renter Name: ${profile?.full_name || rental?.customer_name_snapshot || signatureName || 'Pending'}
Pickup Date/Time: ${formatRentalDate(rental?.pickup_date || reservation?.pickupDate, rental?.pickup_time || reservation?.pickupTime)}
Return Date/Time: ${formatRentalDate(rental?.return_date || reservation?.returnDate, rental?.return_time || reservation?.returnTime)}
Address: ${profile?.address || "Pending"}
Intended Vehicle Use: ${profile?.intended_vehicle_use || 'Pending'}
Phone: ${profile?.phone || 'Pending'}
Email: ${email || 'Pending'}

Vehicle: ${vehicle?.name || 'Pending'}${rental?.contract_agreed_vehicle_value ? `\nAgreed Vehicle Value at Contract Inception: ${money(rental.contract_agreed_vehicle_value)}` : ''}
Connecticut Tourism Surcharge: ${money(rental?.tourism_surcharge || 0)}
Make: ${vehicle?.brand || vehicle?.make || 'Pending'}
Model: ${vehicle?.model || 'Pending'}
Year: ${vehicle?.model_year || vehicle?.year || 'Pending'}
VIN: ${vehicle?.vin || 'Pending'}
License Plate: ${vehicle?.plate_number || vehicle?.license_plate || 'Pending'}

Return Location: Farmington, CT. The exact pickup and return address is provided after checkout and in your booking confirmation email.

${rentalPricingDetails(pricingPeriods, money)}
Base Rental Total: ${rental?.base_rental_total ? money(rental.base_rental_total) : rental?.rental_total ? money(rental.rental_total) : 'Pending'}
Under-25 Rental Markup: ${Number(rental?.under_25_markup_amount || 0) > 0 ? `${money(rental.under_25_markup_amount)} (${Number(rental.under_25_markup_percentage || 0)}%)` : 'Not applied'}
Promotion Discount: ${Number(rental?.discount_amount || 0) > 0 ? `${money(rental.discount_amount)} (${rental.discount_code || 'promotion'})` : 'Not applied'}
Manual Reservation Discount: ${Number(rental?.manual_discount_amount || 0) > 0 ? `${manualDiscountDescriptor(rental)}; ${money(rental.manual_discount_amount)} rental-subtotal adjustment before recalculated tax` : 'Not applied'}
Rental Total: ${rental?.rental_total ? money(rental.rental_total) : 'Pending'}
Tax Amount${taxRateSuffix(rental?.contract_sales_tax_rate)}: ${rental?.tax_amount != null ? money(rental.tax_amount) : 'Pending'}
Security Deposit: ${rental?.discount_waives_security_deposit ? 'Waived by discount code' : rental ? money(rental.security_deposit) : vehicle?.security_deposit ? money(vehicle.security_deposit) : 'Pending'}
Mileage Policy: ${MILEAGE_POLICY}
Cancellation Terms: ${CANCELLATION_TERMS}
Typed Signature: ${signatureName || rental?.agreement_signature_name || 'Pending'}
Drawn Signature Image: ${signatureImageData || extractSignatureImage(rental?.agreement_snapshot) || 'Pending'}

------------------------------------------------------------
`;

  return `${details}\n${extensionAgreementDetails(approvedExtension, extensionVehicle, formatRentalDate, money)}\n${fillAddendum(agreementText,details,rental,profile,{rate:rentalPricingDetails(pricingPeriods,money), ...rental?.reviewAddendum})}`;
}

function extractSignatureImage(snapshot = '') {
  const match = String(snapshot).match(/Drawn Signature Image:\s*(data:image\/png;base64,[^\s]+)/);
  return match?.[1] || '';
}

async function downloadAgreement(rental) {
  if (rental?.agreement_version?.startsWith('paper:')) {
    try {
      const { data: doc, error } = await supabase.from('rental_documents').select('file_path')
        .eq('id', rental.agreement_version.slice(6)).eq('rental_id', rental.id).eq('document_type','agreement').single();
      if (error) throw error;
      const result = await supabase.storage.from('rental-documents').createSignedUrl(doc.file_path, 60, { download: true });
      if (result.error) throw result.error;
      const link = document.createElement('a');
      link.href = result.data.signedUrl;
      link.click();
    } catch { window.alert('The signed scan could not be downloaded. Please try again.'); }
    return;
  }
  if (!rental?.agreement_snapshot) return;
  const { html, filename } = agreementCopy(rental);
  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const PORTAL_CONSENT_KEY = 'rentmect_privacy_choices_v1';
const PORTAL_CONSENT_VERSION = '2026-07-30';

function portalConsentDefaults() {
  return {
    necessary: true,
    functional: false,
    analytics: false,
    marketing: false,
    globalPrivacyControl: navigator.globalPrivacyControl === true,
    version: PORTAL_CONSENT_VERSION,
    timestamp: null,
  };
}

function readPortalConsent() {
  const defaults = portalConsentDefaults();
  try {
    const stored = JSON.parse(localStorage.getItem(PORTAL_CONSENT_KEY) || 'null');
    if (!stored || stored.version !== PORTAL_CONSENT_VERSION) return defaults;
    return {
      ...defaults,
      functional: Boolean(stored.functional),
      analytics: defaults.globalPrivacyControl ? false : Boolean(stored.analytics),
      marketing: defaults.globalPrivacyControl ? false : Boolean(stored.marketing),
      timestamp: stored.timestamp || null,
    };
  } catch {
    return defaults;
  }
}

function PortalComplianceLayer() {
  const [consent, setConsent] = useState(readPortalConsent);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [draft, setDraft] = useState(consent);
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);

  const openPreferences = () => {
    previousFocusRef.current = document.activeElement;
    setDraft(readPortalConsent());
    setPreferencesOpen(true);
  };

  const closePreferences = () => {
    setPreferencesOpen(false);
    window.requestAnimationFrame(() => {
      if (previousFocusRef.current instanceof HTMLElement) previousFocusRef.current.focus();
    });
  };

  const saveConsent = (next) => {
    const globalPrivacyControl = navigator.globalPrivacyControl === true;
    const value = {
      necessary: true,
      functional: Boolean(next.functional),
      analytics: globalPrivacyControl ? false : Boolean(next.analytics),
      marketing: globalPrivacyControl ? false : Boolean(next.marketing),
      globalPrivacyControl,
      version: PORTAL_CONSENT_VERSION,
      timestamp: new Date().toISOString(),
    };
    try {
      localStorage.setItem(PORTAL_CONSENT_KEY, JSON.stringify(value));
    } catch {
      // Keep the current page choice when browser storage is unavailable.
    }
    setConsent(value);
    setDraft(value);
    setPreferencesOpen(false);
    window.dispatchEvent(new CustomEvent('rentmect:consent-changed', { detail: value }));
  };

  useEffect(() => {
    window.rentmectPortalConsent = {
      get: readPortalConsent,
      allows: (category) => category === 'necessary' || Boolean(readPortalConsent()[category]),
      open: openPreferences,
    };
    return () => { delete window.rentmectPortalConsent; };
  });

  useEffect(() => {
    if (!preferencesOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.requestAnimationFrame(() => dialogRef.current?.focus());
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closePreferences();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')]
        .filter((element) => element instanceof HTMLElement && element.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [preferencesOpen]);

  return <>
    <footer className="portal-compliance-footer" aria-label="Rent Me CT legal and privacy links">
      <span>© 2026 Ancona Enterprises, Inc. d/b/a Rent Me CT</span>
      <nav aria-label="Legal links">
        <a href="https://rentmect.com/privacy-policy.html">Privacy</a>
        <a href="https://rentmect.com/terms.html">Terms</a>
        <a href="https://rentmect.com/cookie-policy.html">Cookie Policy</a>
        <a href="https://rentmect.com/accessibility.html">Accessibility</a>
        <a href="https://rentmect.com/rental-policies.html">Rental Policies</a>
        <a href="https://rentmect.com/sitemap.html">Sitemap</a>
        <a href="https://rentmect.com/privacy-choices.html">Do Not Sell or Share</a>
        <button type="button" onClick={openPreferences}>Manage Cookie Preferences</button>
      </nav>
    </footer>

    {!consent.timestamp && <section className="portal-privacy-banner" aria-label="Privacy choices">
      <div><strong>Your privacy choices</strong><p>This portal uses necessary browser storage for secure sign-in, booking, and payments. No advertising or analytics pixel is currently active.</p><a href="https://rentmect.com/cookie-policy.html">Cookie and Browser Storage Policy</a></div>
      <div className="portal-privacy-actions">
        <button type="button" onClick={() => saveConsent({ functional: true, analytics: true, marketing: true })}>Accept all</button>
        <button type="button" onClick={() => saveConsent({ functional: false, analytics: false, marketing: false })}>Reject non-essential</button>
        <button type="button" onClick={openPreferences}>Customize</button>
      </div>
    </section>}

    {preferencesOpen && <div className="portal-privacy-modal">
      <button type="button" className="portal-privacy-backdrop" onClick={closePreferences} aria-label="Close privacy preferences" />
      <section ref={dialogRef} className="portal-privacy-panel" role="dialog" aria-modal="true" aria-labelledby="portalPrivacyTitle" tabIndex="-1">
        <div className="portal-privacy-heading"><div><p className="eyebrow">Privacy controls</p><h2 id="portalPrivacyTitle">Manage cookie and storage preferences</h2></div><button type="button" className="portal-privacy-close" onClick={closePreferences} aria-label="Close privacy preferences"><X size={22}/></button></div>
        <p>Necessary storage keeps you signed in and supports requested booking, document, identity, payment, and security functions. The portal currently has no analytics or advertising pixels.</p>
        <div className="portal-privacy-choice-list">
          <label><span><strong>Necessary</strong><small>Secure sign-in, booking, fraud prevention, and your consent record. Always on.</small></span><input type="checkbox" checked disabled readOnly /></label>
          <label><span><strong>Functional</strong><small>Optional display preferences.</small></span><input type="checkbox" checked={Boolean(draft.functional)} onChange={(event) => setDraft({ ...draft, functional: event.target.checked })} /></label>
          <label><span><strong>Analytics</strong><small>Audience measurement. No provider is currently active.</small></span><input type="checkbox" checked={Boolean(draft.analytics)} disabled={draft.globalPrivacyControl} onChange={(event) => setDraft({ ...draft, analytics: event.target.checked })} /></label>
          <label><span><strong>Marketing</strong><small>Targeted advertising. No advertising pixel is currently active.</small></span><input type="checkbox" checked={Boolean(draft.marketing)} disabled={draft.globalPrivacyControl} onChange={(event) => setDraft({ ...draft, marketing: event.target.checked })} /></label>
        </div>
        {draft.globalPrivacyControl && <p className="portal-gpc-notice"><strong>Global Privacy Control detected.</strong> Analytics and marketing remain off while this signal is enabled.</p>}
        <div className="portal-privacy-actions modal-actions"><button type="button" onClick={() => saveConsent(draft)}>Save choices</button><button type="button" onClick={() => saveConsent({ functional: false, analytics: false, marketing: false })}>Reject non-essential</button></div>
        <a className="portal-privacy-rights-link" href="https://rentmect.com/privacy-choices.html">View privacy rights and opt-out information</a>
      </section>
    </div>}
  </>;
}

const entryParams = new URLSearchParams(window.location.search);
const phoneReturn = entryParams.get('identityPhone') === 'done' ||
  (entryParams.get('identity') === 'return' && Number(sessionStorage.getItem('rentmect_identity_phone_started')) > Date.now() - 3600000);
if (phoneReturn) {
  sessionStorage.removeItem('rentmect_identity_phone_started');
  window.history.replaceState({}, '', '?identityPhone=done');
}
const portalRoot = document.getElementById('root');
portalRoot.tabIndex = -1;
const Invitation=lazy(()=>import('./workspace/Invitation.jsx'))
const inviteToken=entryParams.has('documents')?location.hash.slice(1):null
if(inviteToken!==null)history.replaceState({},'','?documents=1')
createRoot(portalRoot).render(inviteToken!==null?<Suspense fallback={<LoadingScreen/>}><Invitation token={inviteToken}/></Suspense>:<>
  <a className="portal-skip-link" href="#root">Skip to portal content</a>
  <PortalErrorBoundary><Suspense fallback={<LoadingScreen />}>{(entryParams.has('identityPhone') || phoneReturn) ? <IdentityPhonePage returned={phoneReturn} /> : entryParams.has('merchant') ? <MerchantPortal /> : <App />}</Suspense></PortalErrorBoundary>
  <PortalComplianceLayer />
</>);
