import { MaterialCommunityIcons } from '@expo/vector-icons';

// Change this to your real support number.
export const SUPPORT_PHONE = '1800000000';

export type Faq = { q: string; a: string };

export type HelpTopic = {
  id: string;
  title: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  color: string;
  faqs: Faq[];
};

// Mock. Later: GET /rides?status=completed&page=1&size=1
export const LAST_RIDE = {
  id: 'mock-1',
  place: 'MG Road Bus Stop',
  when: '15 Nov 2026 \u2022 09:09 PM',
  fare: 35,
  status: 'Completed',
  icon: 'motorbike' as keyof typeof MaterialCommunityIcons.glyphMap,
};

// Placeholder text. Review it and change it to match your real policies.
export const TOPICS: HelpTopic[] = [
  {
    id: 'fare',
    title: 'Ride fare related issues',
    icon: 'receipt',
    color: '#F5B301',
    faqs: [
      {
        q: 'Why is my fare different from the estimate?',
        a: 'The estimate uses the expected route. The final fare can change if the route, waiting time or traffic changes, or if surge applies. You can see the full breakup on the trip summary.',
      },
      {
        q: 'What is surge pricing?',
        a: 'When many people need rides at the same time and few drivers are free, fares can go up for a short time. You always see the fare before you book.',
      },
      {
        q: 'I was charged a cancellation fee. Why?',
        a: 'A small fee can apply if you cancel after the driver has arrived or has been on the way for a while. The cancel screen shows if a fee applies before you confirm.',
      },
      {
        q: 'How do coupons work?',
        a: 'Tap Offers on the fares screen, enter a code or pick an offer, and press Done. The discount is taken off the fare. Each coupon has a minimum fare.',
      },
    ],
  },
  {
    id: 'captain',
    title: 'Captain and Vehicle related issues',
    icon: 'motorbike',
    color: '#0B1F3A',
    faqs: [
      {
        q: 'How do I start my trip with the pickup PIN or QR?',
        a: 'When the driver arrives, show the QR on your screen or tell the driver your pickup PIN. The trip starts only after the driver verifies it.',
      },
      {
        q: 'The driver or vehicle does not match the app.',
        a: 'Do not take the ride. Cancel it and raise a ticket. For safety, always check the plate number and driver name before you start.',
      },
      {
        q: 'The driver asked for extra money.',
        a: 'Pay only the fare shown in the app. If a driver asks for more, raise a ticket with the ride and we will look into it.',
      },
      {
        q: 'My driver is not coming.',
        a: 'Use the Call button on the ride screen to contact the driver. If there is no reply, cancel the ride and book again. You will not be charged a fee if the driver is late.',
      },
    ],
  },
  {
    id: 'payment',
    title: 'Payment related issues',
    icon: 'cash-multiple',
    color: '#2E9E5B',
    faqs: [
      {
        q: 'My payment failed but money was deducted.',
        a: 'Do not pay again. Failed payments are usually returned to the original payment method. If it does not come back, raise a ticket with the ride.',
      },
      {
        q: 'How do I change my payment method?',
        a: 'On the fares screen, tap the payment button (it shows Cash or your UPI app) and choose another method before you book.',
      },
      {
        q: 'How long do refunds take?',
        a: 'Refunds go back to the original payment method. The time depends on your bank or UPI app.',
      },
    ],
  },
  {
    id: 'parcel',
    title: 'Parcel related issues',
    icon: 'package-variant-closed',
    color: '#D9822B',
    faqs: [
      {
        q: 'My parcel was not delivered.',
        a: 'Open the parcel tracking screen to see the status. If the parcel shows delivered but the receiver did not get it, raise a ticket.',
      },
      {
        q: 'What is the pickup OTP and delivery OTP?',
        a: 'The pickup OTP is given to the rider when they collect the parcel. The receiver gives the delivery OTP to the rider when they receive it.',
      },
      {
        q: 'What can I send by parcel?',
        a: 'Small items that fit on a bike. Illegal, dangerous or very valuable items cannot be sent.',
      },
    ],
  },
  {
    id: 'other',
    title: 'Other Topics',
    icon: 'cog-outline',
    color: '#5F6B7A',
    faqs: [
      {
        q: 'I lost an item in the vehicle.',
        a: 'Raise a ticket and choose your ride. We will help you contact the driver.',
      },
      {
        q: 'How do I change the app language?',
        a: 'Go to Profile, then Language, and choose English, Telugu or Hindi.',
      },
      {
        q: 'How do I update my name or email?',
        a: 'Go to Profile and tap Edit profile. Your phone number cannot be changed there.',
      },
      {
        q: 'The app is not working properly.',
        a: 'Close the app and open it again, and check your internet. If the problem continues, raise a ticket and tell us what happened.',
      },
    ],
  },
];