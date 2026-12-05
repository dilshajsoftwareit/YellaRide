import AsyncStorage from '@react-native-async-storage/async-storage';

export type MyRating = {
  average: number;
  ratedRides: number;
  demo: boolean;
};

const DEMO_RATING: MyRating = { average: 4.5, ratedRides: 12, demo: true };

async function ratingKey() {
  const phone = (await AsyncStorage.getItem('userPhone')) ?? 'guest';
  return `myRating:${phone}`;
}

export async function getMyRating(): Promise<MyRating | null> {
  try {
    const raw = await AsyncStorage.getItem(await ratingKey());
    if (raw) {
      const value = JSON.parse(raw) as Partial<MyRating>;
      if (
        typeof value.average === 'number' && value.average >= 0 && value.average <= 5 &&
        Number.isInteger(value.ratedRides) && (value.ratedRides ?? -1) >= 0
      ) {
        return { average: value.average, ratedRides: value.ratedRides!, demo: false };
      }
    }
  } catch {
    // Missing or invalid local rating data is handled as no rating below.
  }
  return __DEV__ ? DEMO_RATING : null;
}

/** Store a verified account rating returned by the ratings service. */
export async function saveMyRating(rating: Omit<MyRating, 'demo'>): Promise<void> {
  if (rating.average < 0 || rating.average > 5 || !Number.isInteger(rating.ratedRides) || rating.ratedRides < 0) {
    throw new Error('Invalid rating summary');
  }
  await AsyncStorage.setItem(await ratingKey(), JSON.stringify({ ...rating, demo: false }));
}
