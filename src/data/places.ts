// Mock data. Later this will come from the Java API / a maps service.
// Coordinates are approximate, which is fine for testing fares and routes.
export type Place = {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
};

export const allPlaces: Place[] = [
  // Visakhapatnam
  { id: '1', name: 'RK Beach', address: 'Beach Road, Visakhapatnam', latitude: 17.7144, longitude: 83.3248 },
  { id: '2', name: 'Visakhapatnam Railway Station', address: 'Dondaparthy, Visakhapatnam', latitude: 17.7231, longitude: 83.3012 },
  { id: '3', name: 'CARE Hospital', address: 'Ramnagar, Visakhapatnam', latitude: 17.7126, longitude: 83.3032 },
  { id: '4', name: 'Dwaraka Nagar', address: 'Dwaraka Nagar, Visakhapatnam', latitude: 17.7276, longitude: 83.3079 },
  { id: '5', name: 'Kailasagiri', address: 'Kailasagiri Hill, Visakhapatnam', latitude: 17.7490, longitude: 83.3426 },
  { id: '6', name: 'MVP Colony', address: 'MVP Colony, Visakhapatnam', latitude: 17.7414, longitude: 83.3367 },
  { id: '7', name: 'Rushikonda Beach', address: 'Rushikonda, Visakhapatnam', latitude: 17.7825, longitude: 83.3849 },
  { id: '8', name: 'Visakhapatnam Airport', address: 'Airport Road, Visakhapatnam', latitude: 17.7211, longitude: 83.2245 },
  { id: '9', name: 'Simhachalam Temple', address: 'Simhachalam, Visakhapatnam', latitude: 17.7665, longitude: 83.2508 },
  { id: '10', name: 'Gajuwaka', address: 'Gajuwaka, Visakhapatnam', latitude: 17.689, longitude: 83.209 },
  { id: '11', name: 'Madhurawada', address: 'Madhurawada, Visakhapatnam', latitude: 17.8, longitude: 83.3631 },
  { id: '13', name: 'Jagadamba Junction', address: 'Jagadamba Centre, Visakhapatnam', latitude: 17.7106, longitude: 83.3002 },
  { id: '14', name: 'Siripuram', address: 'Siripuram, Visakhapatnam', latitude: 17.7197, longitude: 83.3152 },
  { id: '15', name: 'Andhra University', address: 'Waltair, Visakhapatnam', latitude: 17.7295, longitude: 83.3185 },
  { id: '16', name: 'King George Hospital (KGH)', address: 'Maharanipeta, Visakhapatnam', latitude: 17.7120, longitude: 83.2987 },
  { id: '17', name: 'Dwaraka Bus Station', address: 'Dwaraka Nagar, Visakhapatnam', latitude: 17.7280, longitude: 83.3045 },
  { id: '18', name: 'Gopalapatnam', address: 'Gopalapatnam, Visakhapatnam', latitude: 17.7566, longitude: 83.2158 },
  { id: '19', name: 'Pendurthi', address: 'Pendurthi, Visakhapatnam', latitude: 17.8048, longitude: 83.202 },
  { id: '20', name: 'Visakhapatnam Steel Plant', address: 'Ukkunagaram, Visakhapatnam', latitude: 17.62, longitude: 83.19 },
  { id: '21', name: 'Yarada Beach', address: 'Yarada, Visakhapatnam', latitude: 17.6538, longitude: 83.2754 },
  { id: '22', name: 'Submarine Museum', address: 'Beach Road, Visakhapatnam', latitude: 17.7186, longitude: 83.3294 },

  // Narsipatnam (approximate)
  { id: '12', name: 'APSRTC Bus Stand', address: 'Narsipatnam, Andhra Pradesh', latitude: 17.6669, longitude: 82.6125 },
  { id: '23', name: 'Balighattam', address: 'Narsipatnam, Andhra Pradesh', latitude: 17.662, longitude: 82.618 },
  { id: '24', name: 'Sivapuram', address: 'Narsipatnam, Andhra Pradesh', latitude: 17.67, longitude: 82.605 },
  { id: '25', name: 'Area Hospital', address: 'Narsipatnam, Andhra Pradesh', latitude: 17.669, longitude: 82.613 },

  // Nearby towns and cities
  { id: '26', name: 'Anakapalle', address: 'Anakapalle, Andhra Pradesh', latitude: 17.6913, longitude: 83.0037 },
  { id: '27', name: 'Yelamanchili', address: 'Yelamanchili, Andhra Pradesh', latitude: 17.5513, longitude: 82.8548 },
  { id: '28', name: 'Tuni', address: 'Tuni, Andhra Pradesh', latitude: 17.3586, longitude: 82.5469 },
  { id: '29', name: 'Bheemili', address: 'Bheemunipatnam, Andhra Pradesh', latitude: 17.889, longitude: 83.451 },
  { id: '30', name: 'Araku Valley', address: 'Araku, Andhra Pradesh', latitude: 18.3273, longitude: 82.8759 },
  { id: '31', name: 'Vizianagaram', address: 'Vizianagaram, Andhra Pradesh', latitude: 18.1067, longitude: 83.3956 },
  { id: '32', name: 'Srikakulam', address: 'Srikakulam, Andhra Pradesh', latitude: 18.2949, longitude: 83.8938 },
  { id: '33', name: 'Kakinada', address: 'Kakinada, Andhra Pradesh', latitude: 16.9891, longitude: 82.2475 },
  { id: '34', name: 'Rajahmundry', address: 'Rajahmundry, Andhra Pradesh', latitude: 17.0005, longitude: 81.804 },
  { id: '35', name: 'Vijayawada', address: 'Vijayawada, Andhra Pradesh', latitude: 16.5062, longitude: 80.648 },
];

export const recentPlaces: Place[] = [allPlaces[0], allPlaces[1], allPlaces[2]];

export const defaultRegion = {
  latitude: 17.6868,
  longitude: 83.2185,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};