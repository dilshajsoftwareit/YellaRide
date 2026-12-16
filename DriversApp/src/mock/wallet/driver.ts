import { WalletDriverProfile } from './types';

/** Single source of truth for driver UPI details used by Collect Payment and Wallet QR cards. */
export const DRIVER_UPI_PROFILE = {
  name: 'Ramesh Kumar',
  vpa: 'ramesh.driver@okaxis',
} as const;

export const INITIAL_WALLET_DRIVER: WalletDriverProfile = {
  id: 'drv_101',
  name: DRIVER_UPI_PROFILE.name,
  mobile: '9876543210',
  city: 'Visakhapatnam',
  vehicleNumber: 'AP31EF4821',
  kycApproved: true,
  panPresent: true,
  panMasked: '•••••1234F',
};
