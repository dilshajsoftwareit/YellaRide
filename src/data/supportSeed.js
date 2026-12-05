// src/data/supportSeed.js
// Sample tickets and calls, used by the Support pages and the Admin Overview.
const MIN = 60000;
const daysAgo = n => new Date(Date.now() - n * 864e5).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

export const initialTickets = [
  {
    id: 'TKT-1001',
    userType: 'Passenger',
    passenger: 'Rahul Verma',
    issue: 'Payment deducted twice',
    category: 'Payment',
    priority: 'High',
    status: 'Open',
    date: daysAgo(2),
    assignedTo: 'Support Agent',
    replies: [],
    resolutionNote: ''
  },
  {
    id: 'TKT-1002',
    userType: 'Passenger',
    passenger: 'Priya Sharma',
    issue: 'Driver arrived late',
    category: 'Ride',
    priority: 'Medium',
    status: 'In Progress',
    date: daysAgo(2),
    assignedTo: 'Support Agent',
    replies: [],
    resolutionNote: ''
  },
  {
    id: 'TKT-1003',
    userType: 'Passenger',
    passenger: 'Harsha Vardhan',
    issue: 'Unable to cancel ride',
    category: 'Technical',
    priority: 'High',
    status: 'Open',
    date: daysAgo(3),
    assignedTo: 'Support Agent',
    replies: [],
    resolutionNote: ''
  },
  {
    id: 'TKT-1004',
    userType: 'Passenger',
    passenger: 'Sneha Reddy',
    issue: 'Driver behaviour complaint',
    category: 'Driver',
    priority: 'Urgent',
    status: 'Resolved',
    date: daysAgo(3),
    assignedTo: 'Support Agent',
    replies: [],
    resolutionNote: 'Complaint reviewed and resolved by the support team.'
  },
  {
    id: 'TKT-1005',
    userType: 'Passenger',
    passenger: 'Manoj Kumar',
    issue: 'Refund not received',
    category: 'Payment',
    priority: 'Medium',
    status: 'In Progress',
    date: daysAgo(4),
    assignedTo: 'Support Agent',
    replies: [],
    resolutionNote: ''
  },
  {
    id: 'TKT-1006',
    userType: 'Driver',
    passenger: 'Arjun Reddy',
    issue: 'Ride earnings not credited',
    category: 'Earnings',
    priority: 'High',
    status: 'Open',
    date: daysAgo(1),
    assignedTo: 'Support Agent',
    replies: [],
    resolutionNote: ''
  },
  {
    id: 'TKT-1007',
    userType: 'Driver',
    passenger: 'Mahesh Babu',
    issue: 'Unable to go online',
    category: 'Technical',
    priority: 'Urgent',
    status: 'In Progress',
    date: daysAgo(1),
    assignedTo: 'Support Agent',
    replies: [],
    resolutionNote: ''
  },
  {
    id: 'TKT-1008',
    userType: 'Driver',
    passenger: 'Satish Kumar',
    issue: 'Document verification delay',
    category: 'KYC',
    priority: 'Medium',
    status: 'Open',
    date: daysAgo(0),
    assignedTo: 'Support Agent',
    replies: [],
    resolutionNote: ''
  },
  { id: 'TKT-1009', userType: 'Passenger', passenger: 'Priya Sharma', issue: 'Driver was rude during ride YR-2002', category: 'Driver', priority: 'High', status: 'Open', date: daysAgo(0), assignedTo: 'Support Agent', channel: 'Call', replies: [], resolutionNote: '' },
  { id: 'TKT-1010', userType: 'Passenger', passenger: 'Meghana Rao', issue: 'No driver assigned for ride YR-2007', category: 'Ride', priority: 'Urgent', status: 'Open', date: daysAgo(0), assignedTo: 'Support Agent', channel: 'Call', replies: [], resolutionNote: '' },
  { id: 'TKT-1011', userType: 'Passenger', passenger: 'Rohit Sharma', issue: 'Fare shown is higher than the estimate', category: 'Payment', priority: 'Medium', status: 'Resolved', date: daysAgo(3), assignedTo: 'Support Agent', channel: 'App', replies: [], resolutionNote: 'Fare checked against the rate card. Difference refunded to wallet.' },
  { id: 'TKT-1012', userType: 'Driver', passenger: 'Mahesh Babu', issue: 'Weekly payout not received', category: 'Earnings', priority: 'Medium', status: 'Open', date: daysAgo(1), assignedTo: 'Support Agent', channel: 'Email', replies: [], resolutionNote: '' }
];

// BACKEND: GET /api/support/calls. Recordings come from the call provider (Exotel / Knowlarity / Twilio).
export const seedCalls = () => [
  { id: 'CALL-9001', at: Date.now() - 6 * MIN, direction: 'Inbound', who: 'Priya Sharma', type: 'Passenger', phone: '9876543212', rideId: 'YR-2002', reason: 'Driver', agent: 'Support Agent', seconds: 214, outcome: 'Ticket created', ticketId: 'TKT-1009', notes: 'Says the driver refused to switch on the AC and raised his voice.' },
  { id: 'CALL-9002', at: Date.now() - 12 * MIN, direction: 'Inbound', who: 'Meghana Rao', type: 'Passenger', phone: '9876543222', rideId: 'YR-2007', reason: 'Ride', agent: 'Support Agent', seconds: 96, outcome: 'Escalated to Operations', ticketId: 'TKT-1010', notes: 'No driver for 7 minutes. Sent to Operations for manual dispatch.' },
  { id: 'CALL-9003', at: Date.now() - 38 * MIN, direction: 'Inbound', who: 'Unknown number', type: 'Passenger', phone: '9000011122', rideId: '', reason: 'Technical', agent: '-', seconds: 0, outcome: 'Missed', ticketId: '', notes: '' },
  { id: 'CALL-9004', at: Date.now() - 70 * MIN, direction: 'Outbound', who: 'Harsha Vardhan', type: 'Passenger', phone: '9876543235', rideId: '', reason: 'Technical', agent: 'Support Agent', seconds: 142, outcome: 'Resolved on call', ticketId: 'TKT-1003', notes: 'Walked him through cancelling from the ride screen.' },
  { id: 'CALL-9005', at: Date.now() - 3 * 60 * MIN, direction: 'Inbound', who: 'Mahesh Babu', type: 'Driver', phone: '9876544007', rideId: '', reason: 'Earnings', agent: 'Support Agent', seconds: 188, outcome: 'Ticket created', ticketId: 'TKT-1012', notes: 'Weekly payout not received.' },
  { id: 'CALL-9006', at: Date.now() - 5 * 60 * MIN, direction: 'Inbound', who: 'Rahul Verma', type: 'Passenger', phone: '9876543218', rideId: 'YR-2005', reason: 'Safety', agent: 'Operations Manager', seconds: 305, outcome: 'Escalated to Operations', ticketId: '', notes: 'Fare argument with the driver. SOS SOS-5002 already open.' },
  { id: 'CALL-9007', at: Date.now() - 26 * 60 * MIN, direction: 'Outbound', who: 'Rohit Sharma', type: 'Passenger', phone: '9876543223', rideId: '', reason: 'Payment', agent: 'Support Agent', seconds: 120, outcome: 'Resolved on call', ticketId: 'TKT-1011', notes: 'Explained the fare. Refunded the difference to the wallet.' }
];
