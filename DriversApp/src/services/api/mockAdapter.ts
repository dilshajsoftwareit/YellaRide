import { isValidEmail, isValidIndianMobile , maskDocumentNumber } from '../../utils/validators';
import { getNextRideStop, getRideStops } from '../../utils/rideStops';
import {
  DEMO_MOBILE,
  DEMO_OTP,
  DEMO_RIDE_OTP,
  buildDemoSharedIncomingRide,
  demoDriverBase,
  demoPastRides,
  initialDocuments,
  sampleIncomingRides,
} from '../../mocks/data';
import {
  AuthTokens,
  BankAccount,
  Document,
  DocumentType,
  Driver,
  Ride,
  RideStatus,
  SharedRide,
  Vehicle,
} from '../../types';
import { calculateFareBreakdown, isVehicleEligibleForShared } from '../../utils/fare';
import { syncRideFromSharedRide } from '../../utils/rideStateMachine';
import { validateNoShowEligibility } from '../../utils/arrivedTimer';
import { createUniqueId } from '../../utils/id';
import { createOtpAttemptState, evaluateOtpAttempt, OtpAttemptState } from '../../utils/otpAuth';
import { canMarkScheduledArrived } from '../../utils/scheduledRideStateMachine';
import {
  createInitialLedger,
  createMockOpsHandlers,
  recordMockRideRewards,
} from './mockOpsHandlers';
import { BackendAdapter } from './types';
import { secureStorage } from '../storage/secureStorage';
export function emailKey(email: string) {
  return (
    'yr_email_' +
    Array.from(email.trim().toLowerCase(), (c) => c.codePointAt(0)!.toString(16)).join('.')
  );
}

function latency(ms = 120): Promise<void> {
  if (process.env.NODE_ENV === 'test') {
    return Promise.resolve();
  }
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createMockAdapter(): BackendAdapter {
  const challenges = new Map<
    string,
    { binding: string; id: string; expires: number; tries: number }
  >();
  let driverState: Driver = { ...demoDriverBase };
  let docsState: Document[] = initialDocuments.map((d) => ({ ...d }));
  let ridesState: Ride[] = demoPastRides.map((r) => ({ ...r }));
  let activeRide: Ride | null = null;
  let queuedRide: Ride | null = null;
  const pendingRequestsById = new Map<string, Ride>();
  const cancelledQueuedReasons = new Map<string, string>();
  const settledRideIds = new Set<string>();
  let pendingRegistrationMobile: string | null = null;
  const otpAttemptsByMobile = new Map<string, OtpAttemptState>();
  const ledger = createInitialLedger();
  let sampleIdx = 0;

  return {
    mode: 'mock',
    auth: {
      async changeContact(request, driver) {
        const { field, value, step } = request;
        const source = field === 'email' ? driver.mobile : driver.email;
        if (!source) throw Error('Add an email before changing your phone number.');
        if (
          !value ||
          (field === 'email'
            ? !isValidEmail(value) || value !== value.trim().toLowerCase()
            : !isValidIndianMobile(value)) ||
          value === driver[field]?.toLowerCase()
        )
          throw Error('Enter a different, valid contact.');
        const key = 'yellaride_demo_driver_';
        if (
          field === 'mobile'
            ? value === DEMO_MOBILE || (await secureStorage.getItem(key + value))
            : value === 'driver@example.com' || (await secureStorage.getItem(emailKey(value)))
        )
          throw Error('Already used by another account.');
        const binding = JSON.stringify([driver.mobile, driver.email, field, value]);
        const issue = (phase: string) => {
          const id = createUniqueId('contact');
          challenges.set(driver.id, {
            id,
            binding: binding + phase,
            expires: Date.now() + 300000,
            tries: 3,
          });
          return { challengeId: id };
        };
        if (step === 'start') return issue('current');
        const challenge = challenges.get(driver.id);
        if (
          !challenge ||
          challenge.id !== request.challengeId ||
          challenge.binding !== binding + step ||
          challenge.expires <= Date.now() ||
          challenge.tries <= 0
        )
          throw Error('Code expired or locked. Start again.');
        if (request.otp !== DEMO_OTP) {
          challenge.tries--;
          throw Error('Incorrect code. Attempts left: ' + challenge.tries);
        }
        challenges.delete(driver.id);
        if (step === 'current') return issue('new');
        const updated = { ...driver, [field]: value };
        await secureStorage.setItem(key + updated.mobile, JSON.stringify(updated));
        if (updated.email) await secureStorage.setItem(emailKey(updated.email), updated.mobile);
        if (field === 'mobile') {
          if (driver.mobile === DEMO_MOBILE) await secureStorage.setItem('yr_demo_moved', '1');
          await secureStorage.deleteItem(key + driver.mobile);
        }
        if (field === 'email' && driver.email)
          await secureStorage.deleteItem(emailKey(driver.email));
        driverState = updated;
        return { verified: true };
      },
      async sendOtp(mobile) {
        await latency(140);
        const current = otpAttemptsByMobile.get(mobile);
        if (current?.lockedUntilMs && Date.now() < current.lockedUntilMs) {
          const remainingSec = Math.max(1, Math.ceil((current.lockedUntilMs - Date.now()) / 1000));
          throw new Error(`OTP_LOCKED:${remainingSec}`);
        }
        return { requestId: createUniqueId('req') };
      },
      async verifyOtp(mobile, otp) {
        await latency(160);
        const now = Date.now();
        const attempt = otpAttemptsByMobile.get(mobile) ?? createOtpAttemptState();
        if (attempt.lockedUntilMs !== null && now < attempt.lockedUntilMs) {
          const remainingSec = Math.max(1, Math.ceil((attempt.lockedUntilMs - now) / 1000));
          throw new Error(`OTP_LOCKED:${remainingSec}`);
        }
        if (otp !== DEMO_OTP) {
          const evalRes = evaluateOtpAttempt(attempt, false, now);
          otpAttemptsByMobile.set(mobile, evalRes.nextState);
          if (evalRes.locked) {
            throw new Error(`OTP_LOCKED:${evalRes.lockedRemainingSeconds}`);
          }
          throw new Error('INVALID_OTP');
        }
        otpAttemptsByMobile.set(mobile, createOtpAttemptState());
        const loginEmail = mobile.includes('@') ? mobile.toLowerCase() : undefined;
        if (loginEmail) {
          mobile =
            (await secureStorage.getItem(emailKey(loginEmail))) ??
            (loginEmail === 'driver@example.com' ? DEMO_MOBILE : '');
          if (!mobile) throw Error('INVALID_OTP');
        }
        let isDemo =
          mobile === DEMO_MOBILE &&
          pendingRegistrationMobile !== mobile &&
          !(await secureStorage.getItem('yr_demo_moved'));
        let savedDriver: Driver | null = null;
        if (pendingRegistrationMobile !== mobile) {
          const saved = await secureStorage
            .getItem('yellaride_demo_driver_' + mobile)
            .catch(() => null);
          if (saved) savedDriver = JSON.parse(saved) as Driver;
        }
        if (
          loginEmail &&
          (savedDriver ? savedDriver.email?.toLowerCase() : isDemo ? 'driver@example.com' : '') !==
            loginEmail
        )
          throw Error('INVALID_OTP');
        if (savedDriver) isDemo = false;
        driverState = {
          ...(savedDriver ??
            (pendingRegistrationMobile === mobile
              ? driverState
              : {
                  ...demoDriverBase,
                  id: mobile === DEMO_MOBILE && !isDemo ? createUniqueId('drv') : 'drv_' + mobile,
                  kycStatus: 'NOT_STARTED' as const,
                  trainingCompleted: false,
                })),
          mobile,
          isOnline: false,
          name:
            savedDriver?.name ??
            (isDemo
              ? demoDriverBase.name
              : pendingRegistrationMobile === mobile
                ? driverState.name
                : 'New Driver Partner'),
          ...(isDemo
            ? { email: 'driver@example.com', kycStatus: 'APPROVED', trainingCompleted: true }
            : {}),
        };
        if (isDemo) {
          docsState = docsState.map((doc) => ({ ...doc, status: 'verified' }));
        } else if (pendingRegistrationMobile !== mobile) {
          docsState = initialDocuments.map((doc) => ({
            ...doc,
            status: savedDriver?.kycStatus === 'APPROVED' ? 'verified' : 'not_uploaded',
          }));
        }
        pendingRegistrationMobile = null;
        const tokens: AuthTokens = {
          accessToken: `mock-jwt-${mobile}-${createUniqueId('tok')}`,
          refreshToken: `mock-refresh-${mobile}`,
          expiresAt: Date.now() + 3600 * 1000,
        };
        return { tokens, driver: { ...driverState }, isNewUser: !isDemo && !savedDriver };
      },
      async register(payload) {
        await latency(160);
        if (
          payload.email &&
          (payload.email.trim().toLowerCase() === 'driver@example.com' ||
            (await secureStorage.getItem(emailKey(payload.email))))
        )
          throw Error('Email already registered.');
        driverState = {
          ...demoDriverBase,
          id: createUniqueId('drv'),
          name: payload.name,
          mobile: payload.mobile,
          email: payload.email,
          city: payload.city,
          language: payload.language,
          referralCodeUsed: payload.referralCodeUsed,
          kycStatus: 'NOT_STARTED',
          trainingCompleted: false,
          isOnline: false,
        };
        docsState = initialDocuments.map((doc) => ({ ...doc }));
        pendingRegistrationMobile = payload.mobile;
        return { requestId: createUniqueId('reg') };
      },
      async refreshToken(refreshToken) {
        await latency(80);
        return {
          accessToken: `mock-jwt-refreshed-${createUniqueId('tok')}`,
          refreshToken,
          expiresAt: Date.now() + 3600 * 1000,
        };
      },
      async logout() {
        await latency(60);
        activeRide = null;
        queuedRide = null;
        pendingRequestsById.clear();
        cancelledQueuedReasons.clear();
      },
    },
    driver: {
      async getProfile() {
        await latency(100);
        return { ...driverState };
      },
      async updatePersonalDetails(patch) {
        await latency(120);
        driverState = { ...driverState, ...patch };
        return { ...driverState };
      },
      async updateVehicle(vehicle: Vehicle) {
        await latency(120);
        driverState = { ...driverState, vehicle };
        return vehicle;
      },
      async updateBankAccount(bank: BankAccount) {
        await latency(120);
        driverState = { ...driverState, bankAccount: { ...bank, verified: false } };
        return driverState.bankAccount!;
      },
      async getDocuments() {
        await latency(80);
        return docsState.map((document) => ({
          ...document,
          documentNumber: document.documentNumber
            ? maskDocumentNumber(document.documentNumber)
            : undefined,
        }));
      },
      async sendDocumentOtp(type: DocumentType) {
        void type;
        throw new Error('IDENTITY_PROVIDER_NOT_CONFIGURED');
      },
      async verifyDocumentOtp(type: DocumentType, otp: string) {
        void type;
        void otp;
        return false;
      },
      async uploadDocument(
        type: DocumentType,
        fileUri: string,
        docNumber?: string,
        issuingState?: string,
      ) {
        void issuingState;
        await latency(140);
        docsState = docsState.map((d) =>
          d.type === type
            ? {
                ...d,
                status: 'pending',
                fileUri,
                documentNumber: docNumber ? maskDocumentNumber(docNumber) : d.documentNumber,
                rejectionReason: undefined,
                otpVerified: false,
                updatedAt: new Date().toISOString(),
              }
            : d,
        );
        return { ...docsState.find((d) => d.type === type)! };
      },
      async uploadSelfie(fileUri: string) {
        await latency(140);
        driverState = { ...driverState, avatarUri: fileUri };
        return { selfieUri: fileUri };
      },
      async submitKycForReview() {
        await latency(140);
        driverState = { ...driverState, kycStatus: 'PENDING_REVIEW' };
        return { kycStatus: driverState.kycStatus };
      },
      async completeTraining() {
        await latency(100);
        driverState = { ...driverState, trainingCompleted: true };
        return { success: true, trainingCompleted: true, completedAt: new Date().toISOString() };
      },
      async setOnlineStatus(online) {
        await latency(80);
        driverState = { ...driverState, isOnline: online };
        return { isOnline: online };
      },
    },
    rides: {
      async getRideHistory() {
        await latency(100);
        return [...ridesState];
      },
      async simulateIncomingRequest(vehicleType = driverState.vehicle?.type ?? 'cab', options) {
        await latency(80);
        if (options?.forceMode === 'shared' && isVehicleEligibleForShared(vehicleType)) {
          const sharedRide = buildDemoSharedIncomingRide(
            vehicleType,
            createUniqueId('shreq'),
            options.commissionDiscountPct ?? 0,
          );
          pendingRequestsById.set(sharedRide.id, sharedRide);
          return { ...sharedRide };
        }
        const template =
          sampleIncomingRides[options?.withStops ? 0 : sampleIdx % sampleIncomingRides.length];
        sampleIdx += 1;
        const demoStops = options?.withStops
          ? [
              { id: createUniqueId('stop'), ...sampleIncomingRides[1].pickup },
              { id: createUniqueId('stop'), ...demoPastRides[0].drop },
            ]
          : undefined;
        const distanceKm = template.distanceKm + (demoStops ? 3.5 : 0);
        const breakdown = calculateFareBreakdown({
          vehicleType,
          distanceKm,
          durationMinutes: Math.round(distanceKm * 2.8),
          surgeMultiplier: 1.15,
          tipAmount: template.fareBreakdown.tipAmount,
          commissionDiscountPct: options?.commissionDiscountPct,
        });
        const ride: Ride = {
          ...template,
          rideMode: 'solo',
          distanceKm,
          ...(demoStops ? { stops: demoStops, routeRevision: 1 } : {}),
          id: createUniqueId('ride'),
          fare: breakdown.grossTotal,
          fareBreakdown: breakdown,
          status: RideStatus.REQUESTED,
          requestedAt: new Date().toISOString(),
          verificationOtp: DEMO_RIDE_OTP,
        };
        pendingRequestsById.set(ride.id, ride);
        return { ...ride };
      },
      async acceptRide(rideId) {
        await latency(100);
        const pending = pendingRequestsById.get(rideId);
        pendingRequestsById.delete(rideId);
        const base =
          pending ??
          (activeRide && activeRide.id === rideId
            ? activeRide
            : {
                ...sampleIncomingRides[0],
                id: rideId,
                requestedAt: new Date().toISOString(),
              });
        const accepted: Ride = {
          ...base,
          status: RideStatus.ACCEPTED,
          acceptedAt: new Date().toISOString(),
        };
        if (activeRide && activeRide.id !== rideId) {
          queuedRide = accepted;
          return { ...accepted };
        }
        activeRide = accepted;
        return { ...activeRide };
      },
      async declineRide(rideId) {
        await latency(60);
        pendingRequestsById.delete(rideId);
        if (queuedRide?.id === rideId) {
          queuedRide = null;
        }
      },
      async markArrived(rideId) {
        await latency(80);
        if (!activeRide || activeRide.id !== rideId) throw new Error('RIDE_NOT_FOUND');
        if (activeRide.scheduledPickupAt) {
          const check = canMarkScheduledArrived(activeRide.scheduledPickupAt);
          if (!check.allowed) {
            throw new Error(`ARRIVED_TOO_EARLY:${check.minutesRemaining}`);
          }
        }
        // Never allow client re-calls to reset an existing server-recorded arrivedAt timestamp.
        activeRide = {
          ...activeRide,
          status: RideStatus.ARRIVED,
          arrivedAt: activeRide.arrivedAt ?? new Date().toISOString(),
        };
        return { ...activeRide };
      },
      async verifyAndStartRide(rideId, codeOrOtp) {
        await latency(100);
        const cleaned = codeOrOtp.trim();
        const expectedOtp = activeRide?.verificationOtp ?? DEMO_RIDE_OTP;
        if (
          cleaned !== expectedOtp &&
          cleaned !== DEMO_RIDE_OTP &&
          cleaned !== activeRide?.qrPayload
        ) {
          throw new Error('INVALID_RIDE_OTP');
        }
        if (!activeRide || activeRide.id !== rideId) throw new Error('RIDE_NOT_FOUND');
        activeRide = {
          ...activeRide,
          status: RideStatus.STARTED,
          startedAt: new Date().toISOString(),
        };
        return { ...activeRide };
      },
      async completeRideStop(rideId, stopId, routeRevision) {
        await latency(100);
        if (!activeRide || activeRide.id !== rideId || activeRide.status !== RideStatus.STARTED)
          throw new Error('RIDE_NOT_FOUND');
        if (getRideStops(activeRide).some((stop) => stop.id === stopId && stop.completedAt))
          return { ...activeRide };
        if (
          (activeRide.routeRevision ?? 0) !== routeRevision ||
          getNextRideStop(activeRide)?.id !== stopId
        )
          throw new Error('STOP_ORDER_CHANGED');
        activeRide = {
          ...activeRide,
          stops: getRideStops(activeRide).map((stop) =>
            stop.id === stopId ? { ...stop, completedAt: new Date().toISOString() } : stop,
          ),
          routeRevision: routeRevision + 1,
        };
        return { ...activeRide };
      },
      async simulatePassengerStop(rideId) {
        if (
          !activeRide ||
          activeRide.id !== rideId ||
          activeRide.status !== RideStatus.STARTED ||
          activeRide.rideMode === 'shared'
        )
          throw new Error('RIDE_NOT_FOUND');
        const point = {
          latitude: 17.728,
          longitude: 83.305,
          address: 'Dwaraka Nagar Main Road, Visakhapatnam',
        };
        if (getRideStops(activeRide).some((stop) => stop.address === point.address))
          return { ...activeRide };
        activeRide = {
          ...activeRide,
          stops: [...getRideStops(activeRide), { id: createUniqueId('stop'), ...point }],
          routeRevision: (activeRide.routeRevision ?? 0) + 1,
          distanceKm: activeRide.distanceKm + 1.5,
        };
        return { ...activeRide };
      },
      async completeRide(rideId) {
        await latency(100);
        if (!activeRide || activeRide.id !== rideId) throw new Error('RIDE_NOT_FOUND');
        if (getNextRideStop(activeRide)) throw new Error('STOPS_INCOMPLETE');
        activeRide = {
          ...activeRide,
          status: RideStatus.COMPLETED,
          completedAt: new Date().toISOString(),
        };
        recordMockRideRewards(ledger, activeRide);
        return { ...activeRide };
      },
      async confirmPayment(rideId, simulateFailure = false, paymentMethodOverride) {
        await latency(140);
        if (simulateFailure) throw new Error('PAYMENT_FAILED');
        if (!activeRide || activeRide.id !== rideId) {
          const settled = ridesState.find((r) => r.id === rideId);
          if (settled && (settled.paymentStatus === 'completed' || settledRideIds.has(rideId))) {
            return { ...settled };
          }
          throw new Error('RIDE_NOT_FOUND');
        }
        // Idempotent settlement: repeated calls for the same ride never double-credit/debit
        if (activeRide.paymentStatus === 'completed' || settledRideIds.has(rideId)) {
          return { ...activeRide };
        }
        settledRideIds.add(rideId);
        const effectiveMethod = paymentMethodOverride ?? activeRide.paymentMethod;
        activeRide = {
          ...activeRide,
          paymentMethod: effectiveMethod,
          paymentStatus: 'completed',
        };
        if (effectiveMethod === 'cash') {
          // Driver collected gross cash directly from rider; deduct platform commission from wallet
          const commission = activeRide.fareBreakdown.platformCommission;
          ledger.walletBalance -= commission;
          ledger.transactions = [
            {
              id: `tx_${rideId}_cash_comm`,
              type: 'debit',
              category: 'commission',
              title: `Cash Commission • ${activeRide.drop.address.split(',')[0]}`,
              subtitle: `CASH settlement • Collected ₹${activeRide.fareBreakdown.grossTotal}`,
              amount: commission,
              createdAt: new Date().toISOString(),
              rideId: activeRide.id,
            },
            ...ledger.transactions,
          ];
        } else {
          const net = activeRide.fareBreakdown.netEarnings;
          ledger.walletBalance += net;
          ledger.transactions = [
            {
              id: `tx_${rideId}_online_net`,
              type: 'credit',
              category: 'ride_earning',
              title: `Ride • ${activeRide.drop.address.split(',')[0]}`,
              subtitle: `${effectiveMethod.toUpperCase()} settlement`,
              amount: net,
              createdAt: new Date().toISOString(),
              rideId: activeRide.id,
            },
            ...ledger.transactions,
          ];
        }
        return { ...activeRide };
      },
      async finalizeRide(rideId) {
        await latency(80);
        const base =
          activeRide && activeRide.id === rideId
            ? activeRide
            : ridesState.find((r) => r.id === rideId);
        if (!base) throw new Error('RIDE_NOT_FOUND');
        const finished: Ride = {
          ...base,
          status: RideStatus.COMPLETED,
        };
        ridesState = [finished, ...ridesState.filter((r) => r.id !== finished.id)];
        if (activeRide?.id === rideId) {
          if (queuedRide && !cancelledQueuedReasons.has(queuedRide.id)) {
            activeRide = { ...queuedRide, status: RideStatus.ACCEPTED };
            queuedRide = null;
          } else {
            activeRide = null;
          }
        }
        return { ...finished };
      },
      async validateQueuedRide(rideId) {
        await latency(60);
        const cancelledReason = cancelledQueuedReasons.get(rideId);
        if (cancelledReason) {
          return { valid: false, reason: cancelledReason };
        }
        if (queuedRide && queuedRide.id === rideId && queuedRide.status === RideStatus.CANCELLED) {
          return {
            valid: false,
            reason: queuedRide.cancellationReason ?? 'Your next ride was cancelled.',
          };
        }
        return { valid: true };
      },
      async registerScheduledActiveRide(ride) {
        await latency(60);
        activeRide = { ...ride };
        return { ...activeRide };
      },
      async syncSharedRideState(rideId: string, sharedRide: SharedRide) {
        await latency(30);
        if (activeRide && activeRide.id === rideId) {
          activeRide = syncRideFromSharedRide(activeRide, sharedRide);
          return { ...activeRide };
        }
        throw new Error('RIDE_NOT_FOUND');
      },
      async rateRider(rideId, rating, tags, comment, keepForSettlement) {
        await latency(100);
        const base =
          activeRide && activeRide.id === rideId
            ? activeRide
            : ridesState.find((r) => r.id === rideId);
        if (!base) throw new Error('RIDE_NOT_FOUND');
        const finished: Ride = {
          ...base,
          status: RideStatus.COMPLETED,
          riderRatingGiven: rating,
          riderFeedbackTags: tags,
          riderComment: comment,
        };
        ridesState = [finished, ...ridesState.filter((r) => r.id !== finished.id)];
        if (activeRide?.id === rideId) activeRide = keepForSettlement ? finished : null;
        return finished;
      },
      async cancelRide(rideId, reason, isNoShow = false) {
        await latency(100);
        if (queuedRide && queuedRide.id === rideId) {
          const cancelledQueued: Ride = {
            ...queuedRide,
            status: RideStatus.CANCELLED,
            cancelledAt: new Date().toISOString(),
            cancellationReason: reason,
            cancellationFee: 0,
          };
          cancelledQueuedReasons.set(rideId, reason);
          queuedRide = null;
          ridesState = [cancelledQueued, ...ridesState.filter((r) => r.id !== cancelledQueued.id)];
          return cancelledQueued;
        }
        const base =
          activeRide && activeRide.id === rideId
            ? activeRide
            : (ridesState.find((r) => r.id === rideId) ?? ridesState[0]);
        if (isNoShow) {
          // The mock server keeps its state in memory. After an app reload it can forget when the
          // driver arrived, so only enforce the wait when that timestamp is actually known.
          const serverArrivedAt =
            activeRide && activeRide.id === rideId ? activeRide.arrivedAt : base?.arrivedAt;
          if (serverArrivedAt) {
            const check = validateNoShowEligibility(serverArrivedAt);
            if (!check.eligible) {
              throw new Error(`NO_SHOW_WAIT_NOT_ELAPSED:${check.waitState.remainingSeconds}`);
            }
          }
        }
        const fee = isNoShow ? 40 : 0;
        const cancelled: Ride = {
          ...base,
          id: rideId,
          status: RideStatus.CANCELLED,
          cancelledAt: new Date().toISOString(),
          cancellationReason: reason,
          cancellationFee: fee,
        };
        if (fee > 0) {
          ledger.walletBalance += fee;
          ledger.transactions = [
            {
              id: createUniqueId('tx'),
              type: 'credit',
              category: 'cancellation_fee',
              title: 'Rider No-Show Fee',
              subtitle: reason,
              amount: fee,
              createdAt: new Date().toISOString(),
              rideId,
            },
            ...ledger.transactions,
          ];
        }
        ridesState = [cancelled, ...ridesState.filter((r) => r.id !== cancelled.id)];
        activeRide = null;
        return cancelled;
      },
    },
    ...createMockOpsHandlers(latency, ledger),
  };
}
