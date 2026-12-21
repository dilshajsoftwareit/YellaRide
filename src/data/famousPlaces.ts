import type { ImageSourcePropType } from 'react-native';

export type FamousPlace = {
  id: string;
  name: string;
  subtitle: string;
  image: ImageSourcePropType;
  latitude: number;
  longitude: number;
  category: 'transport' | 'beach' | 'park' | 'temple';
};

export const famousPlaces: FamousPlace[] = [
  {
    id: 'vizag-rtc-complex',
    name: 'Vizag RTC Complex (Bus Station)',
    subtitle: 'Dwaraka Nagar, Visakhapatnam',
    image: require('../../assets/places/vizag-rtc-complex.jpg'),
    latitude: 17.728,
    longitude: 83.3045,
    category: 'transport',
  },
  {
    id: 'visakhapatnam-railway-station',
    name: 'Visakhapatnam Railway Station',
    subtitle: 'Dondaparthy, Visakhapatnam',
    image: require('../../assets/places/visakhapatnam-railway-station.jpg'),
    latitude: 17.7231,
    longitude: 83.3012,
    category: 'transport',
  },
  {
    id: 'visakhapatnam-international-airport',
    name: 'Visakhapatnam International Airport',
    subtitle: 'Airport Road, Visakhapatnam',
    image: require('../../assets/places/visakhapatnam-international-airport.jpg'),
    latitude: 17.7211,
    longitude: 83.2245,
    category: 'transport',
  },
  {
    id: 'rk-beach',
    name: 'RK Beach (Ramakrishna Beach)',
    subtitle: 'Beach Road',
    image: require('../../assets/places/rk-beach.jpg'),
    latitude: 17.7144,
    longitude: 83.3248,
    category: 'beach',
  },
  {
    id: 'kailasagiri-hill-park',
    name: 'Kailasagiri Hill Park',
    subtitle: 'Hilltop park and ropeway',
    image: require('../../assets/places/kailasagiri-hill-park.jpg'),
    latitude: 17.749,
    longitude: 83.3426,
    category: 'park',
  },
  {
    id: 'rushikonda-beach',
    name: 'Rushikonda Beach',
    subtitle: 'Water sports and beach',
    image: require('../../assets/places/rushikonda-beach.jpg'),
    latitude: 17.7825,
    longitude: 83.3849,
    category: 'beach',
  },
  {
    id: 'simhachalam-temple',
    name: 'Simhachalam Temple',
    subtitle: 'Famous hill temple',
    image: require('../../assets/places/simhachalam-temple.jpg'),
    latitude: 17.7665,
    longitude: 83.2508,
    category: 'temple',
  },
  {
    id: 'vuda-park',
    name: 'VUDA Park',
    subtitle: 'Park on Beach Road',
    image: require('../../assets/places/vuda-park.jpg'),
    latitude: 17.7189,
    longitude: 83.323,
    category: 'park',
  },
];