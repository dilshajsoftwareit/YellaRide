/** Keep the ride workspace unavailable while first-time onboarding is unfinished. */
export function canEnterDriverHome(
  authenticated: boolean,
  driver: { kycStatus?: string; trainingCompleted?: boolean } | null | undefined,
  overallStatus?: string,
): boolean {
  return authenticated &&
    driver?.kycStatus === 'APPROVED' &&
    overallStatus !== 'AUTO_APPROVED' &&
    driver?.trainingCompleted === true;
}
