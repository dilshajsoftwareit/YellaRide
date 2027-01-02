const KEY = 'yellaride_support_complete_v2';
const SHARED = 'yellaride_workspaces_demo_v1';
const names = ['Priya Sharma', 'Ravi Kumar', 'Meera Nair', 'Arun Kumar', 'Sneha Reddy', 'Kiran Rao', 'Anjali Das', 'Rahul Varma', 'Divya Singh', 'Mahesh B', 'Suresh Naidu', 'Pooja Rani'];
const issues = [
  'Incorrect fare charged',
  'Driver arrived late',
  'Refund not received',
  'Ride cancelled unexpectedly',
  'Unsafe driving complaint',
  'Payment deducted twice',
  'Parcel pickup delayed',
  'Lost item in vehicle',
  'App not loading live map',
  'Driver rude behavior',
  'Damaged parcel delivery',
  'Wrong parcel weight charge',
  'Route deviation',
  'Emergency assistance request',
  'App crashes on UPI checkout',
  'Wrong pickup location'
];
const categories = [
  'Ride & Fare Issues',
  'Captain & Vehicle Issues',
  'Payment Issues',
  'Ride & Fare Issues',
  'Captain & Vehicle Issues',
  'Payment Issues',
  'Parcel Issues',
  'Others',
  'App Not Working',
  'Captain & Vehicle Issues',
  'Parcel Issues',
  'Parcel Issues',
  'Ride & Fare Issues',
  'Others',
  'App Not Working',
  'Ride & Fare Issues'
];
const channels = ['Raise a Ticket', 'Call Support', 'Raise a Ticket', 'Raise a Ticket', 'Call Support', 'Raise a Ticket', 'Call Support', 'Raise a Ticket'];
const agents = ['Anjali R.', 'Rahul K.', 'Kiran S.', 'Pooja V.', 'Divya S.'];
const date = i => new Date(Date.now() - i * 3600000).toLocaleString('en-IN');

const seed = () => ({
  tickets: Array.from({ length: 72 }, (_, i) => ({
    id: `TKT-${String(1001 + i)}`,
    rideId: categories[i % categories.length] === 'Parcel Issues' ? `PCL-${4001 + (i % 8)}` : `YR-${2001 + (i % 24)}`,
    requester: names[i % names.length],
    requesterType: i % 3 === 0 ? 'Driver' : 'Passenger',
    subject: issues[i % issues.length],
    category: categories[i % categories.length],
    channel: channels[i % channels.length],
    priority: i % 13 === 0 ? 'Critical' : i % 4 === 0 ? 'High' : 'Medium',
    status: ['Open', 'In Progress', 'Resolved', 'Escalated', 'Pending'][i % 5],
    agent: agents[i % agents.length],
    created: date(i),
    notes: [],
    replies: [],
    history: [{ action: 'Ticket created', at: date(i), by: 'System' }],
    resolution: '',
    evidence: i % 4 === 0 ? 'Screenshot attached' : 'No attachments',
    slaHours: i % 13 === 0 ? 1 : 24
  })),
  refunds: Array.from({ length: 24 }, (_, i) => ({
    id: `RF-${1101 + i}`,
    ticketId: `TKT-${1001 + ((i * 3) % 72)}`,
    requester: names[i % names.length],
    amount: [120, 180, 250, 320, 450][i % 5],
    reason: ['Double payment', 'Fare adjustment', 'Cancelled ride', 'Unprocessed refund'][i % 4],
    status: i % 4 === 0 ? 'Approved' : i % 4 === 1 ? 'Pending Admin' : i % 4 === 2 ? 'Draft' : 'Rejected',
    method: i % 3 === 0 ? 'Cash' : i % 2 ? 'UPI' : 'Wallet',
    created: date(i)
  })),
  calls: Array.from({ length: 45 }, (_, i) => ({
    id: `CALL-${1001 + i}`,
    caller: names[i % names.length],
    type: i % 3 === 0 ? 'Driver' : 'Passenger',
    direction: i % 4 === 0 ? 'Outgoing' : 'Incoming',
    issue: issues[i % issues.length],
    agent: agents[i % agents.length],
    status: ['Answered', 'Missed', 'Callback Pending', 'Answered'][i % 4],
    duration: `${2 + (i % 8)}m ${10 + (i % 45)}s`,
    time: date(i),
    ticketId: `TKT-${1001 + (i % 72)}`,
    notes: ''
  })),
  articles: Array.from({ length: 42 }, (_, i) => ({
    id: `KB-${1001 + i}`,
    title: [
      'How to request a refund',
      'Handling an unsafe ride report',
      'Driver payout troubleshooting',
      'How to track or resolve a parcel issue',
      'Responding to fare disputes',
      'Account verification checklist',
      'Cancellation policy',
      'Escalation procedures',
      'Handling payment failures',
      'Customer communication standards',
      'App troubleshooting',
      'Ride & Parcel booking FAQ'
    ][i % 12] + (i >= 12 ? ` — Guide ${Math.floor(i / 12) + 1}` : ''),
    category: [
      'Payment Issues',
      'Captain & Vehicle Issues',
      'Captain & Vehicle Issues',
      'Parcel Issues',
      'Ride & Fare Issues',
      'Others',
      'Ride & Fare Issues',
      'Others',
      'Payment Issues',
      'Others',
      'App Not Working',
      'Ride & Fare Issues'
    ][i % 12],
    updated: date(i),
    views: 120 + i * 9,
    content: 'Verify the ride or parcel ID, review available evidence, follow the current company policy, document the action, and escalate if authorization or safety review is required.',
    status: i % 8 === 0 ? 'Draft' : 'Published'
  })),
  feedback: Array.from({ length: 64 }, (_, i) => ({
    id: `FB-${1001 + i}`,
    customer: names[i % names.length],
    agent: agents[i % agents.length],
    ticketId: `TKT-${1001 + (i % 72)}`,
    rating: [5, 4, 5, 3, 2, 4, 5, 1][i % 8],
    comment: ['Very helpful and polite', 'Quick resolution', 'Clear explanation', 'Long wait time', 'Agent did not listen', 'Professional service', 'Refund explained clearly', 'Rude response'][i % 8],
    date: date(i),
    status: i % 8 === 4 || i % 8 === 7 ? 'Needs Review' : 'Reviewed'
  })),
  audit: [],
  notifications: [],
  safety: Array.from({ length: 16 }, (_, i) => ({
    id: `SOS-${1001 + i}`,
    ticketId: `TKT-${1001 + ((i * 13) % 72)}`,
    issue: ['Unsafe driving', 'Harassment report', 'Accident during ride', 'Threatening behavior'][i % 4],
    priority: i % 3 === 0 ? 'Critical' : 'High',
    status: ['Open', 'Investigating', 'Escalated', 'Resolved'][i % 4],
    agent: agents[i % agents.length],
    created: date(i)
  }))
});

export function readSupport() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.tickets) && Array.isArray(s.audit)) return s;
  } catch {
    return seed();
  }
  return seed();
}

export function saveSupport(s) {
  localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new Event('yellaride-support-change'));
}

export function audit(s, actor, action, ref = '', before = '', after = '') {
  s.audit.unshift({
    id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    actor,
    action,
    ref,
    before: String(before),
    after: String(after),
    at: new Date().toLocaleString('en-IN')
  });
  s.audit = s.audit.slice(0, 1200);
}

export function mutate(actor, action, ref, fn, before = '', after = '') {
  const s = readSupport();
  fn(s);
  audit(s, actor, action, ref, before, after);
  saveSupport(s);
  return s;
}

export function sendToAdmin(actor, title, body, ref) {
  const s = readSupport();
  s.notifications.unshift({
    id: `SN-${Date.now()}`,
    from: 'SUPPORT',
    to: 'ADMIN',
    title,
    body,
    ref,
    read: false,
    at: new Date().toLocaleString('en-IN')
  });
  audit(s, actor, 'Sent Admin notification', ref, '', title);
  saveSupport(s);
  let d;
  try {
    d = JSON.parse(localStorage.getItem(SHARED));
  } catch {
    d = null;
  }
  if (!d || !Array.isArray(d.notifications)) {
    d = { rides: [], tickets: [], notifications: [], audit: [] };
  }
  d.notifications.unshift({
    id: `NTF-${Date.now()}`,
    from: 'SUPPORT',
    to: 'ADMIN',
    title,
    body,
    ref,
    at: new Date().toLocaleString('en-IN'),
    read: false
  });
  d.audit = d.audit || [];
  d.audit.unshift({
    description: `Support notification: ${title} (${ref})`,
    by: actor,
    at: new Date().toLocaleString('en-IN')
  });
  localStorage.setItem(SHARED, JSON.stringify(d));
  window.dispatchEvent(new Event('yellaride-workspace-change'));
}

export const agentNames = agents;
