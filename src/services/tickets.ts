import AsyncStorage from '@react-native-async-storage/async-storage';

export type TicketStatus = 'Open' | 'In progress' | 'Resolved';

export type Ticket = {
  id: string;
  categoryId: string;
  category: string;
  message: string;
  rideNote: string | null;
  status: TicketStatus;
  createdAt: number;
};

const KEY = 'helpTickets';

// Mock, kept on this phone. Later: GET /tickets.
export async function getTickets(): Promise<Ticket[]> {
  try {
    const v = await AsyncStorage.getItem(KEY);
    return v ? (JSON.parse(v) as Ticket[]) : [];
  } catch (e) {
    return [];
  }
}

// Mock. Later: POST /tickets.
export async function addTicket(t: {
  categoryId: string;
  category: string;
  message: string;
  rideNote: string | null;
}): Promise<Ticket> {
  const ticket: Ticket = {
    id: String(Date.now()),
    categoryId: t.categoryId,
    category: t.category,
    message: t.message,
    rideNote: t.rideNote,
    status: 'Open',
    createdAt: Date.now(),
  };
  const list = await getTickets();
  await AsyncStorage.setItem(KEY, JSON.stringify([ticket, ...list]));
  return ticket;
}