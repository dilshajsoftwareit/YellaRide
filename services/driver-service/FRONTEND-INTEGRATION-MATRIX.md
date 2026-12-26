# Driver App ↔ Backend integration matrix

Reference inspected: uploaded `YellaRide-DriversApp-Yellaride/DriversApp/src/services/api/realAdapter.ts` and `src/services/kyc/realKycAdapter.ts`.

| Frontend feature | Frontend path(s) | Current Driver Service status |
|---|---|---|
| Auth OTP/register/refresh/logout | `/api/v1/auth/*` | Not exposed at these exact paths in the current controller mappings; reconcile with `DriverAuthController` and gateway |
| Driver profile | `/api/v1/driver/profile` | Controller exists |
| Vehicle | `/api/v1/driver/vehicle` | Controller exists |
| Bank details | `/api/v1/driver/bank` | Controller exists |
| Documents | `/api/v1/driver/documents` | Controller exists |
| Document OTP | `/api/v1/driver/documents/{type}/otp/*` | Controller exists; configure real OTP provider |
| Selfie | `/api/v1/driver/selfie` | Controller exists |
| KYC submit | `/api/v1/driver/kyc/submit` | Submit controller exists; does not equal the full `/kyc/*` provider adapter |
| Training | `/api/v1/driver/training/complete` | Controller exists |
| Availability | `/api/v1/driver/availability` | Controller exists |
| Ride lifecycle/history | `/api/v1/driver/rides`, `/api/v1/rides/*` | Separate Ride Booking / Trip Management services required |
| Wallet | `/api/v1/driver/wallet*` | Separate Payment Wallet service required |
| Rewards/streaks/coins | `/api/v1/driver/rewards`, `/streaks`, `/coins` | No matching driver-service controller; separate rewards implementation required |
| SOS | `/api/v1/safety/*` | Separate Safety SOS service required |
| Emergency contacts | `/api/v1/driver/emergency-contacts` | No matching controller in this source |
| Support | `/api/v1/support/tickets*` | Separate Support service required |
| Chat | `/api/v1/rides/{id}/chat` | Real-time/chat service required |
| Notifications | `/api/v1/driver/notifications*` | Notification service required |

This matrix is an integration boundary check, not a claim that the unimplemented APIs are already available. Use the API Gateway to route frontend requests to the owning microservice once those services are implemented.
