import { isDemoMode, SECURITY_POLICY } from '../config/policy';
import {
  isPinLockedOut,
  PinLockoutState,
  recordFailedPinAttempt,
} from '../utils/rideVerification';

// Typed minimally so Jest tests stay compatible with strict tsconfig without adding @types/node.
interface NodeFs {
  existsSync: (path: string) => boolean;
  readFileSync: (path: string, enc: string) => string;
}
interface NodePath {
  join: (...parts: string[]) => string;
}
declare const require: (id: string) => unknown;
declare const __dirname: string;

const fs = require('fs') as NodeFs;
const path = require('path') as NodePath;

describe('Phase 0 Group D — ride verification safety & demo gating', () => {
  const originalDemoEnv = process.env.EXPO_PUBLIC_DEMO_MODE;

  afterEach(() => {
    if (originalDemoEnv === undefined) {
      delete process.env.EXPO_PUBLIC_DEMO_MODE;
    } else {
      process.env.EXPO_PUBLIC_DEMO_MODE = originalDemoEnv;
    }
  });

  test('F-07: PIN verification locks out after 3 consecutive wrong attempts and resets after expiry', () => {
    const startMs = 1_700_000_000_000;
    let state: PinLockoutState = { failedAttempts: 0, lockedUntilMs: null };

    const attempt1 = recordFailedPinAttempt(state, startMs);
    expect(attempt1.locked).toBe(false);
    expect(attempt1.attemptsRemaining).toBe(2);
    state = attempt1.nextState;

    const attempt2 = recordFailedPinAttempt(state, startMs + 1000);
    expect(attempt2.locked).toBe(false);
    expect(attempt2.attemptsRemaining).toBe(1);
    state = attempt2.nextState;

    const attempt3 = recordFailedPinAttempt(state, startMs + 2000);
    expect(attempt3.locked).toBe(true);
    expect(attempt3.attemptsRemaining).toBe(0);
    expect(attempt3.nextState.lockedUntilMs).toBe(startMs + 2000 + SECURITY_POLICY.pinLockoutMs);
    expect(isPinLockedOut(attempt3.nextState.lockedUntilMs, startMs + 3000)).toBe(true);

    // After lockout window expires, lockout lifts
    expect(
      isPinLockedOut(
        attempt3.nextState.lockedUntilMs,
        startMs + 2000 + SECURITY_POLICY.pinLockoutMs + 1,
      ),
    ).toBe(false);
  });

  test('F-07: VerifyRideScreen removes camera-denial/catch auto-verify fallback and has once-only QR scan guard', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../screens/ride/VerifyRideScreen.tsx'),
      'utf8',
    );
    const scannerBlockStart = src.indexOf('const openQrScanner');
    const scannerBlockEnd = src.indexOf('return (', scannerBlockStart);
    const scannerBlock = src.slice(scannerBlockStart, scannerBlockEnd);

    expect(scannerBlock).not.toContain('handleVerify');
    expect(scannerBlock).not.toContain('qrPayload');
    expect(scannerBlock).toContain('setCameraNeeded(true)');
    expect(src).toContain('Camera needed');
    expect(src).toContain('Linking.openSettings()');
    expect(src).toContain('scanLockedRef.current = true');
    expect(src).toContain('recordFailedPinAttempt');
  });

  test('F-32: isDemoMode() returns false in non-demo config and all demo/simulate UI surfaces are gated', () => {
    process.env.EXPO_PUBLIC_DEMO_MODE = 'false';
    expect(isDemoMode()).toBe(false);

    process.env.EXPO_PUBLIC_DEMO_MODE = 'true';
    expect(isDemoMode()).toBe(true);

    const gatedUiFiles = [
      '../components/wallet/WalletHeader.tsx',
      '../services/wallet/mockWalletApis.ts',
      '../components/wallet/UpiQrCard.tsx',
      '../components/kyc/DigiLockerModal.tsx',
      '../components/kyc/InAppCameraModal.tsx',
      '../screens/ride/VerifyRideScreen.tsx',
      '../screens/ride/PaymentScreen.tsx',
      '../screens/wallet/W1WalletHomeScreen.tsx',
      '../screens/wallet/W10WithdrawalTrackerScreen.tsx',
      '../screens/account/AccountScreen.tsx',
      '../screens/onboarding/SelfieScreen.tsx',
      '../screens/system/StateScreen.tsx',
      '../screens/kyc/VehicleDetailsScreen.tsx',
      '../screens/account/MyDocumentsScreen.tsx',
      '../screens/kyc/DigiLockerKycScreen.tsx',
      '../screens/auth/LoginScreen.tsx',
      '../screens/auth/OTPScreen.tsx',
      '../screens/home/HomeScreen.tsx',
      '../screens/home/OnlineRidesScreen.tsx',
    ];

    for (const relPath of gatedUiFiles) {
      const content = fs.readFileSync(path.join(__dirname, relPath), 'utf8');
      expect(content).toContain('isDemoMode');
    }

    // Overview remains free of demo actions; status permits explicitly gated local testing.
    const hub = fs.readFileSync(path.join(__dirname, '../screens/kyc/KycHubScreen.tsx'), 'utf8');
    expect(hub).not.toMatch(/demo|simulat|mock/i);
    const status = fs.readFileSync(path.join(__dirname, '../screens/kyc/KycStatusScreen.tsx'), 'utf8');
    expect(status).toMatch(/isDemoMode\(\)\s*&&\s*isMockKycProvider\(\)/);
    expect(status).toContain('{demoApproval && (');
    const slice = fs.readFileSync(path.join(__dirname, '../store/kycSlice.ts'), 'utf8');
    expect(slice).toMatch(/if\s*\(\s*!isDemoMode\(\)\s*\|\|\s*!isMockKycProvider\(\)\s*\)\s*throw/);

    // Legacy WalletScreen / WithdrawScreen / walletSlice are removed in Phase 1;
    // ensure internal W1-W15 labels are absent from Earnings & WalletHome too.
    expect(fs.existsSync(path.join(__dirname, '../screens/earnings/WalletScreen.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(__dirname, '../screens/earnings/WithdrawScreen.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(__dirname, '../store/walletSlice.ts'))).toBe(false);

    const earningsSrc = fs.readFileSync(
      path.join(__dirname, '../screens/earnings/EarningsScreen.tsx'),
      'utf8',
    );
    expect(earningsSrc).not.toMatch(/W1[–-]W15/);
  });
});
