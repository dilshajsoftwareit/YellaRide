// YellaRide Driver Ranking & Tier Engine
// Shared across Admin Drivers Management and Operations Driver Performance.
// Production hook: replace score calculation with backend /api/drivers/rankings response when live.

export const RANK_TIERS = [
  {
    name: 'Platinum',
    slug: 'platinum',
    minScore: 85,
    requireVerified: true,
    perks: 'Priority dispatch, 0% peak fee boost & instant bank payouts'
  },
  {
    name: 'Gold',
    slug: 'gold',
    minScore: 72,
    requireVerified: false,
    perks: 'Priority peak-hour requests & reduced platform commission'
  },
  {
    name: 'Silver',
    slug: 'silver',
    minScore: 58,
    requireVerified: false,
    perks: 'Standard ride dispatch & weekly trip milestone bonuses'
  },
  {
    name: 'Bronze',
    slug: 'bronze',
    minScore: 0,
    requireVerified: false,
    perks: 'Onboarding tier — complete trips & KYC to unlock Silver'
  }
];

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function scoreDriver(driver) {
  const rides = Number(driver.rides || 0);
  const hasRating = driver.rating != null && !Number.isNaN(Number(driver.rating));
  const rating = hasRating ? Number(driver.rating) : 0;

  const acceptance = driver.acceptanceRate != null
    ? Number(driver.acceptanceRate)
    : hasRating
      ? clamp(Math.round(58 + rating * 7.5), 62, 99)
      : 72;

  const completion = driver.completionRate != null
    ? Number(driver.completionRate)
    : hasRating
      ? clamp(Math.round(64 + rating * 6.8), 68, 99)
      : 78;

  const cancellations = Number(driver.cancellations || 0);
  const isBlocked = String(driver.status || '').toLowerCase() === 'blocked';
  const kycNorm = String(driver.kyc || driver.kycStatus || 'Verified').toLowerCase();
  const isVerified = kycNorm === 'verified' || kycNorm === 'approved';
  const isRejected = kycNorm === 'rejected';

  // Weighted 100-point rubric:
  // 35 pts Rating + 20 pts Ride Volume + 20 pts Acceptance + 15 pts Completion + 10 pts Compliance
  const ratingPts = hasRating ? Math.round((clamp(rating, 0, 5) / 5) * 35) : 14;
  const volumePts = Math.round((clamp(rides, 0, 300) / 300) * 20);
  const acceptancePts = Math.round((clamp(acceptance, 0, 100) / 100) * 20);
  const completionPts = Math.round((clamp(completion, 0, 100) / 100) * 15);
  const complianceRaw = isBlocked || isRejected ? 0 : isVerified ? 10 : 5;
  const penalty = Math.min(8, cancellations * 2);
  const compliancePts = Math.max(0, complianceRaw - penalty);

  const score = clamp(
    ratingPts + volumePts + acceptancePts + completionPts + compliancePts,
    10,
    100
  );

  let tierObj = RANK_TIERS[RANK_TIERS.length - 1];
  for (const t of RANK_TIERS) {
    if (score >= t.minScore && (!t.requireVerified || (isVerified && !isBlocked))) {
      tierObj = t;
      break;
    }
  }

  return {
    score,
    tier: tierObj.name,
    tierSlug: tierObj.slug,
    perks: tierObj.perks,
    acceptanceRate: acceptance,
    completionRate: completion,
    breakdown: {
      ratingPts,
      volumePts,
      acceptancePts,
      completionPts,
      compliancePts
    }
  };
}

export function attachDriverRankings(drivers) {
  const scored = drivers.map(driver => ({
    ...driver,
    ranking: scoreDriver(driver)
  }));

  const sortedIds = [...scored]
    .sort((a, b) => {
      if (b.ranking.score !== a.ranking.score) return b.ranking.score - a.ranking.score;
      const rA = a.rating ?? 0;
      const rB = b.rating ?? 0;
      if (rB !== rA) return rB - rA;
      return Number(b.rides || 0) - Number(a.rides || 0);
    })
    .map(d => d.id);

  const rankById = new Map(sortedIds.map((id, idx) => [id, idx + 1]));

  return scored.map(driver => ({
    ...driver,
    ranking: {
      ...driver.ranking,
      rank: rankById.get(driver.id) || 1
    }
  }));
}
