import { createUniqueId } from '../../utils/id';
import { normalizeIndianMobile } from '../../utils/otpAuth';
import { isValidEmail, isValidIndianMobile } from '../../utils/validators';
import { authorizationApi } from '../wallet';
import {
  ConfirmPhoneChangeInput,
  ConfirmPhoneChangeResult,
  ProfileApi,
  ProfileUpdateInput,
  ProfileUpdateResult,
  RequestPhoneChangeInput,
  RequestPhoneChangeResult,
  UploadProfilePhotoInput,
  UploadProfilePhotoResult,
} from './types';

const INITIAL_REGISTERED_MOBILES = ['9876543210', '9123456789', '9988776655'];

export function createMockProfileApi(): ProfileApi {
  const registeredMobiles = new Set<string>(INITIAL_REGISTERED_MOBILES);

  return {
    async updateProfile(input: ProfileUpdateInput): Promise<ProfileUpdateResult> {
      const cleanName = input.name.trim();
      if (cleanName.length < 2) {
        throw new Error('Display name must be at least 2 characters.');
      }
      const cleanEmail = input.email?.trim() || undefined;
      if (cleanEmail && !isValidEmail(cleanEmail)) {
        throw new Error('Enter a valid email address.');
      }
      const cleanEmergency = input.emergencyContactPhone
        ? normalizeIndianMobile(input.emergencyContactPhone)
        : undefined;
      if (cleanEmergency && !isValidIndianMobile(cleanEmergency)) {
        throw new Error('Enter a valid 10-digit emergency contact number.');
      }
      return {
        name: cleanName,
        email: cleanEmail,
        emergencyContactPhone: cleanEmergency,
        language: input.language,
        updatedAt: new Date().toISOString(),
      };
    },

    async requestPhoneChange(input: RequestPhoneChangeInput): Promise<RequestPhoneChangeResult> {
      const currentClean = normalizeIndianMobile(input.currentMobile);
      const nextClean = normalizeIndianMobile(input.newMobile);

      if (!isValidIndianMobile(nextClean)) {
        return {
          ok: false,
          errorCode: 'INVALID_MOBILE',
          errorReason: 'Enter a valid 10-digit Indian mobile number starting with 6–9.',
        };
      }
      if (nextClean === currentClean) {
        return {
          ok: false,
          errorCode: 'SAME_NUMBER',
          errorReason: 'New mobile number must differ from your current number.',
        };
      }
      if (registeredMobiles.has(nextClean)) {
        return {
          ok: false,
          errorCode: 'DUPLICATE_MOBILE',
          errorReason: 'This mobile number is already used by another driver account.',
        };
      }

      const nowMs = input.nowMs ?? Date.now();
      if (input.reauthMode === 'PIN') {
        const pinCheck = await authorizationApi.verifyWalletPin(
          input.driverId,
          input.pin ?? '',
          nowMs,
        );
        if (!pinCheck.verified) {
          return {
            ok: false,
            errorCode: pinCheck.lockedUntilMs ? 'REAUTH_LOCKED' : 'REAUTH_FAILED',
            errorReason: pinCheck.reason ?? 'Wallet PIN verification failed.',
          };
        }
      } else {
        const otpCheck = await authorizationApi.verifyOtp({
          challengeId: input.oldChallengeId ?? '',
          otp: input.oldOtp ?? '',
          nowMs,
        });
        if (!otpCheck.verified) {
          return {
            ok: false,
            errorCode: otpCheck.lockedUntilMs ? 'REAUTH_LOCKED' : 'REAUTH_FAILED',
            errorReason: otpCheck.reason ?? 'Current number OTP verification failed.',
          };
        }
      }

      const challenge = await authorizationApi.requestOtp({
        driverId: input.driverId,
        purpose: 'PHONE_CHANGE_NEW',
        destination: nextClean,
        nowMs,
      });

      return {
        ok: true,
        newPhoneChallenge: challenge,
      };
    },

    async confirmPhoneChange(input: ConfirmPhoneChangeInput): Promise<ConfirmPhoneChangeResult> {
      const nextClean = normalizeIndianMobile(input.newMobile);
      const currentClean = normalizeIndianMobile(input.currentMobile);
      if (!isValidIndianMobile(nextClean)) {
        return { ok: false, errorReason: 'Invalid target phone number.' };
      }

      const verify = await authorizationApi.verifyOtp({
        challengeId: input.newChallengeId,
        otp: input.newOtp,
        nowMs: input.nowMs ?? Date.now(),
      });
      if (!verify.verified) {
        return {
          ok: false,
          attemptsRemaining: verify.attemptsRemaining,
          lockedUntilMs: verify.lockedUntilMs,
          errorReason: verify.reason ?? 'OTP verification failed.',
        };
      }

      registeredMobiles.delete(currentClean);
      registeredMobiles.add(nextClean);

      return {
        ok: true,
        updatedMobile: nextClean,
        refreshedTokens: {
          accessToken: createUniqueId('tok_access'),
          refreshToken: createUniqueId('tok_refresh'),
          expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
        },
      };
    },

    async uploadProfilePhoto(input: UploadProfilePhotoInput): Promise<UploadProfilePhotoResult> {
      if (!input.photoUri) {
        return {
          ok: false,
          photoId: '',
          pendingUri: '',
          status: 'PENDING_REVIEW',
          submittedAt: new Date().toISOString(),
          errorReason: 'Captured photo file is missing.',
        };
      }
      if (!input.livenessSessionId) {
        return {
          ok: false,
          photoId: '',
          pendingUri: '',
          status: 'PENDING_REVIEW',
          submittedAt: new Date().toISOString(),
          errorReason: 'Liveness check must succeed before uploading profile photo.',
        };
      }
      if (input.photoUri.includes('upload-fail')) {
        return {
          ok: false,
          photoId: '',
          pendingUri: '',
          status: 'PENDING_REVIEW',
          submittedAt: new Date().toISOString(),
          errorReason: 'Network error while uploading photo. Please retry.',
        };
      }
      return {
        ok: true,
        photoId: createUniqueId('photo'),
        pendingUri: input.photoUri,
        status: 'PENDING_REVIEW',
        submittedAt: new Date().toISOString(),
      };
    },

    registerSimulatedMobile(mobile: string) {
      const clean = normalizeIndianMobile(mobile);
      if (isValidIndianMobile(clean)) {
        registeredMobiles.add(clean);
      }
    },

    resetForTests() {
      registeredMobiles.clear();
      for (const m of INITIAL_REGISTERED_MOBILES) {
        registeredMobiles.add(m);
      }
    },
  };
}
