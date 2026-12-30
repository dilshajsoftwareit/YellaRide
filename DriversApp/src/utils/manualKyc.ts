
import { GENDER_OPTIONS, ManualKycDraft, isKycFuelType } from '../types/kyc';
import {
  isValidDob,
  isValidEmail,
  isValidIndianMobile,
  isValidDlNumber,
  isValidLicenseDateRange,
  isValidVehicleReg,
} from './validators';

export function manualSteps(
  d: ManualKycDraft | undefined,
  live: boolean,
) {
  return [
    // Step 1: Personal information and saved selfie
    Boolean(
      d &&
      live &&
      (d.fullName ?? '').trim().length > 1 &&
      isValidDob(d.dateOfBirth ?? '') &&
      GENDER_OPTIONS.includes(d.gender) &&
      isValidEmail(d.email ?? '') &&
      isValidIndianMobile(d.mobileNumber ?? ''),
    ),

    // Step 2: Identity document collection
    Boolean(
      d?.identityType === 'PAN'
        ? d.panMaskedNumber &&
          d.panFrontUri
        : d?.identityType === 'AADHAAR' &&
          d.aadhaarMaskedNumber &&
          d.aadhaarFrontUri &&
          d.aadhaarBackUri,
    ),

    // Step 3: Driving licence
    Boolean(
      d &&
      isValidDlNumber(d.licenseNumber ?? '') &&
      isValidLicenseDateRange(
        d.licenseIssuedDate ?? '',
        d.licenseExpiryDate ?? '',
      ) &&
      d.licenseFrontUri &&
      d.licenseBackUri,
    ),

    // Step 4: Vehicle information and documents
    Boolean(
      d &&
      d.vehicleCategory &&
      d.vehicleBrand &&
      d.vehicleModel &&
      d.vehicleColor &&
      isKycFuelType(d.vehicleFuel) &&
      isValidVehicleReg(d.registrationNumber ?? '') &&
      d.frontViewUri &&
      d.rearViewUri &&
      d.sideViewUri &&
      d.rcFrontUri &&
      d.rcBackUri,
    ),
  ];
}
