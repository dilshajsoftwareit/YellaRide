
import { useMemo, useState, useEffect } from 'react';
import {
  Search,
  MessageSquare,
  CheckCircle,
  Clock,
  Send,
  X,
  FileText,
  User,
  Car
} from 'lucide-react';
import { initialTickets } from '../../data/supportSeed';
import { logAction } from '../../config/audit';

const STORAGE_KEY = 'yellaride_support_tickets_v2';
// Where each demo ticket came from. BACKEND: saved on the ticket as "channel".
const DEFAULT_CHANNEL = { 'TKT-1001': 'App', 'TKT-1002': 'Call', 'TKT-1003': 'Chat', 'TKT-1004': 'Call', 'TKT-1005': 'Email', 'TKT-1006': 'App', 'TKT-1007': 'Call', 'TKT-1008': 'Chat' };

const makeSupportReplyId = () => `MSG-${Date.now()}`;
const makeSupportReplyDate = () => new Date().toLocaleString();

// Normalize ticket data
const normalizeTicket = ticket => ({
  ...ticket,
  userType: ticket.userType || 'Passenger',
  channel: ticket.channel || DEFAULT_CHANNEL[ticket.id] || 'App',
  replies: Array.isArray(ticket.replies) ? ticket.replies : [],
  resolutionNote: ticket.resolutionNote || '',
  assignedTo: ticket.assignedTo || 'Support Agent'
});

// Load saved tickets and merge with demo tickets
const loadTickets = () => {
  try {
    const savedTickets = localStorage.getItem(STORAGE_KEY);

    if (savedTickets) {
      const parsedTickets = JSON.parse(savedTickets);

      if (Array.isArray(parsedTickets)) {
        const savedById = new Map(
          parsedTickets
            .filter(ticket => ticket?.id)
            .map(ticket => [ticket.id, ticket])
        );

        const demoTickets = initialTickets.map(defaultTicket => {
          const savedTicket = savedById.get(defaultTicket.id);

          return normalizeTicket({
            ...defaultTicket,
            ...(savedTicket || {}),
            userType: savedTicket?.userType || defaultTicket.userType,
            replies: Array.isArray(savedTicket?.replies)
              ? savedTicket.replies
              : defaultTicket.replies,
            resolutionNote:
              savedTicket?.resolutionNote ?? defaultTicket.resolutionNote
          });
        });

        const extraTickets = parsedTickets
          .filter(ticket =>
            ticket?.id &&
            !initialTickets.some(demo => demo.id === ticket.id)
          )
          .map(normalizeTicket);

        return [...demoTickets, ...extraTickets];
      }
    }
  } catch (error) {
    console.error('Error loading support tickets:', error);
  }

  return initialTickets.map(normalizeTicket);
};

function SupportComplaints({ user }) {
  const [tickets, setTickets] = useState(loadTickets);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [userTypeFilter, setUserTypeFilter] = useState('All');

  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [replyMessage, setReplyMessage] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');

  // Save tickets whenever they change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
    } catch (error) {
      console.error('Error saving support tickets:', error);
    }
  }, [tickets]);

  const selectedTicket = tickets.find(
    ticket => ticket.id === selectedTicketId
  );

  // Filter tickets
  const filteredTickets = useMemo(() => {
    return tickets.filter(ticket => {
      const text = search.toLowerCase();

      const matchesSearch =
        ticket.id.toLowerCase().includes(text) ||
        (ticket.passenger || '').toLowerCase().includes(text) ||
        (ticket.issue || '').toLowerCase().includes(text);

      const matchesStatus =
        statusFilter === 'All' ||
        ticket.status === statusFilter;

      const matchesUserType =
        userTypeFilter === 'All' ||
        ticket.userType === userTypeFilter;

      return matchesSearch && matchesStatus && matchesUserType;
    });
  }, [tickets, search, statusFilter, userTypeFilter]);

  // Update ticket
  const updateTicket = (ticketId, updates) => {
    setTickets(previousTickets =>
      previousTickets.map(ticket => {
        if (ticket.id !== ticketId) return ticket;

        const changes =
          typeof updates === 'function'
            ? updates(ticket)
            : updates;

        return { ...ticket, ...changes };
      })
    );
  };

  // Update ticket status
  const updateStatus = (ticketId, newStatus) => {
    if (newStatus === 'Resolved' && !resolutionNote.trim()) {
      alert('Please enter a resolution note before resolving this ticket.');
      return;
    }

    updateTicket(ticketId, {
      status: newStatus,
      assignedTo: 'Support Agent',
      resolutionNote: resolutionNote.trim()
    });
    const note = newStatus === 'Resolved' ? ` — ${resolutionNote.trim()}` : '';
    logAction(user, `${ticketId} marked ${newStatus}${note}`, 'Support');
  };

  // Send reply
  const sendReply = () => {
    if (!replyMessage.trim() || !selectedTicket) return;

    if (selectedTicket.status === 'Resolved') {
      alert('Please reopen this ticket before sending a reply.');
      return;
    }

    const newReply = {
      id: makeSupportReplyId(),
      sender: 'Support Agent',
      message: replyMessage.trim(),
      date: makeSupportReplyDate()
    };

    updateTicket(selectedTicket.id, ticket => ({
      replies: [...(ticket.replies || []), newReply],
      status: ticket.status === 'Open'
        ? 'In Progress'
        : ticket.status,
      assignedTo: 'Support Agent'
    }));

    logAction(user, `${selectedTicket.id}: reply sent to ${selectedTicket.passenger}`, 'Support');
    setReplyMessage('');
  };

  // Styles
  const cardStyle = {
    background: '#fff',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    padding: '20px'
  };

  const statusStyle = status => ({
    display: 'inline-block',
    padding: '5px 9px',
    borderRadius: '20px',
    fontSize: '11px',
    fontWeight: 700,
    background:
      status === 'Resolved'
        ? '#dcfce7'
        : status === 'In Progress'
          ? '#fef3c7'
          : '#fee2e2',
    color:
      status === 'Resolved'
        ? '#15803d'
        : status === 'In Progress'
          ? '#b45309'
          : '#b91c1c'
  });

  const priorityStyle = priority => ({
    fontWeight: 600,
    color:
      priority === 'Urgent'
        ? '#dc2626'
        : priority === 'High'
          ? '#ea580c'
          : '#b45309'
  });

  const tabStyle = active => ({
    padding: '10px 18px',
    border: active ? '1px solid #2563eb' : '1px solid #e2e8f0',
    background: active ? '#eff6ff' : '#fff',
    color: active ? '#2563eb' : '#475569',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: 600,
    display: 'flex',
    alignItems: 'center',
    gap: '7px'
  });

  return (
    <div style={{ padding: '24px', color: '#1e293b' }}>

      {/* Heading */}
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ margin: 0, fontSize: '24px' }}>
          Support & Complaints
        </h2>
        <p style={{ color: '#64748b', fontSize: '14px' }}>
          Manage passenger and driver complaints and support requests.
        </p>
      </div>

      {/* Statistics */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '16px',
        marginBottom: '24px'
      }}>
        <div style={cardStyle}>
          <FileText size={22} color="#2563eb" />
          <p style={{ color: '#64748b', fontSize: '13px' }}>Total Tickets</p>
          <h2 style={{ margin: 0 }}>{tickets.length}</h2>
        </div>

        <div style={cardStyle}>
          <Clock size={22} color="#dc2626" />
          <p style={{ color: '#64748b', fontSize: '13px' }}>Open Tickets</p>
          <h2 style={{ margin: 0 }}>
            {tickets.filter(t => t.status === 'Open').length}
          </h2>
        </div>

        <div style={cardStyle}>
          <MessageSquare size={22} color="#d97706" />
          <p style={{ color: '#64748b', fontSize: '13px' }}>In Progress</p>
          <h2 style={{ margin: 0 }}>
            {tickets.filter(t => t.status === 'In Progress').length}
          </h2>
        </div>

        <div style={cardStyle}>
          <CheckCircle size={22} color="#16a34a" />
          <p style={{ color: '#64748b', fontSize: '13px' }}>Resolved</p>
          <h2 style={{ margin: 0 }}>
            {tickets.filter(t => t.status === 'Resolved').length}
          </h2>
        </div>
      </div>

      {/* Tickets */}
      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Support Tickets</h3>

        {/* Passenger / Driver Tabs */}
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '10px',
          margin: '18px 0'
        }}>
          <button
            onClick={() => setUserTypeFilter('All')}
            style={tabStyle(userTypeFilter === 'All')}
          >
            All Tickets ({tickets.length})
          </button>

          <button
            onClick={() => setUserTypeFilter('Passenger')}
            style={tabStyle(userTypeFilter === 'Passenger')}
          >
            <User size={16} />
            Passenger ({tickets.filter(t => t.userType === 'Passenger').length})
          </button>

          <button
            onClick={() => setUserTypeFilter('Driver')}
            style={tabStyle(userTypeFilter === 'Driver')}
          >
            <Car size={16} />
            Driver ({tickets.filter(t => t.userType === 'Driver').length})
          </button>
        </div>

        {/* Search and Status Filter */}
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '12px',
          margin: '18px 0'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flex: 1,
            minWidth: '220px',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            padding: '0 12px'
          }}>
            <Search size={18} color="#64748b" />
            <input
              type="text"
              placeholder="Search ticket, user or issue..."
              value={search}
              onChange={event => setSearch(event.target.value)}
              style={{
                flex: 1,
                padding: '11px 0',
                border: 'none',
                outline: 'none'
              }}
            />
          </div>

          <select
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
            style={{
              padding: '11px',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
              background: '#fff'
            }}
          >
            <option value="All">All statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>

        {/* Table */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{
            width: '100%',
            minWidth: '950px',
            borderCollapse: 'collapse',
            fontSize: '13px'
          }}>
            <thead>
              <tr style={{ background: '#f8fafc', color: '#64748b' }}>
                {[
                  'Ticket ID',
                  'User Type',
                  'Name',
                  'Issue',
                  'Category',
                  'Channel',
                  'Priority',
                  'Status',
                  'Assigned To',
                  'Date',
                  'Action'
                ].map(heading => (
                  <th key={heading} style={{
                    textAlign: 'left',
                    padding: '14px 12px',
                    borderBottom: '1px solid #e2e8f0'
                  }}>
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filteredTickets.length > 0 ? (
                filteredTickets.map(ticket => (
                  <tr key={ticket.id}>
                    <td style={{ padding: '15px 12px' }}>
                      <strong>{ticket.id}</strong>
                    </td>

                    <td style={{ padding: '15px 12px' }}>
                      <span style={{
                        background: ticket.userType === 'Driver' ? '#fef3c7' : '#eff6ff',
                        color: ticket.userType === 'Driver' ? '#92400e' : '#1d4ed8',
                        padding: '5px 9px',
                        borderRadius: '20px',
                        fontSize: '11px',
                        fontWeight: 700
                      }}>
                        {ticket.userType}
                      </span>
                    </td>

                    <td style={{ padding: '15px 12px' }}>
                      {ticket.passenger}
                    </td>

                    <td style={{ padding: '15px 12px' }}>{ticket.issue}</td>
                    <td style={{ padding: '15px 12px' }}>{ticket.category}</td>

                    <td style={{ padding: '15px 12px' }}>
                      <span style={{
                        background: ticket.channel === 'Call' ? '#dcfce7' : '#f1f5f9',
                        color: ticket.channel === 'Call' ? '#166534' : '#475569',
                        padding: '5px 9px', borderRadius: '20px', fontSize: '11px', fontWeight: 700
                      }}>
                        {ticket.channel === 'Call' ? '📞 Call' : ticket.channel}
                      </span>
                    </td>

                    <td style={{ padding: '15px 12px' }}>
                      <span style={priorityStyle(ticket.priority)}>
                        {ticket.priority}
                      </span>
                    </td>

                    <td style={{ padding: '15px 12px' }}>
                      <span style={statusStyle(ticket.status)}>
                        {ticket.status}
                      </span>
                    </td>

                    <td style={{ padding: '15px 12px' }}>
                      {ticket.assignedTo}
                    </td>

                    <td style={{ padding: '15px 12px' }}>{ticket.date}</td>

                    <td style={{ padding: '15px 12px' }}>
                      <button
                        onClick={() => {
                          setSelectedTicketId(ticket.id);
                          setReplyMessage('');
                          setResolutionNote(ticket.resolutionNote || '');
                        }}
                        style={{
                          background: '#eff6ff',
                          color: '#2563eb',
                          border: 'none',
                          padding: '8px 12px',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontWeight: 600
                        }}
                      >
                        View / Manage
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="10" style={{
                    textAlign: 'center',
                    padding: '25px',
                    color: '#64748b'
                  }}>
                    No support tickets found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p style={{
          color: '#64748b',
          fontSize: '12px',
          marginBottom: 0
        }}>
          Showing {filteredTickets.length} of {tickets.length} tickets
        </p>
      </div>

      {/* Ticket Modal */}
      {selectedTicket && (
        <div
          onClick={() => setSelectedTicketId(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15,23,42,0.55)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '20px',
            zIndex: 1000,
            overflowY: 'auto'
          }}
        >
          <div
            onClick={event => event.stopPropagation()}
            style={{
              background: '#fff',
              borderRadius: '14px',
              padding: '24px',
              width: '100%',
              maxWidth: '650px',
              maxHeight: '90vh',
              overflowY: 'auto'
            }}
          >
            {/* Modal Header */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div>
                <h3 style={{ margin: 0 }}>Ticket Management</h3>
                <p style={{ color: '#64748b', fontSize: '13px' }}>
                  {selectedTicket.id}
                </p>
              </div>

              <button
                onClick={() => setSelectedTicketId(null)}
                style={{
                  border: 'none',
                  background: '#f1f5f9',
                  borderRadius: '8px',
                  padding: '8px',
                  cursor: 'pointer'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Complaint Details */}
            <div style={{
              background: '#f8fafc',
              borderRadius: '10px',
              padding: '16px',
              marginTop: '16px'
            }}>
              <h4 style={{ marginTop: 0 }}>Complaint Details</h4>

              <p><strong>User Type:</strong> {selectedTicket.userType}</p>
              <p><strong>Name:</strong> {selectedTicket.passenger}</p>
              <p><strong>Issue:</strong> {selectedTicket.issue}</p>
              <p><strong>Category:</strong> {selectedTicket.category}</p>

              <p>
                <strong>Priority:</strong>{' '}
                <span style={priorityStyle(selectedTicket.priority)}>
                  {selectedTicket.priority}
                </span>
              </p>

              <p><strong>Submitted:</strong> {selectedTicket.date}</p>
              <p><strong>Assigned To:</strong> {selectedTicket.assignedTo}</p>

              <p>
                <strong>Status:</strong>{' '}
                <span style={statusStyle(selectedTicket.status)}>
                  {selectedTicket.status}
                </span>
              </p>
            </div>

            {/* Conversation */}
            <div style={{ marginTop: '22px' }}>
              <h4>
                <MessageSquare
                  size={17}
                  style={{ verticalAlign: 'middle', marginRight: '7px' }}
                />
                Conversation History
              </h4>

              {(selectedTicket.replies || []).length > 0 ? (
                selectedTicket.replies.map((reply, index) => (
                  <div key={reply.id || index} style={{
                    background: '#eff6ff',
                    borderRadius: '9px',
                    padding: '12px',
                    marginBottom: '10px'
                  }}>
                    <strong>{reply.sender}</strong>
                    <p style={{ margin: '7px 0' }}>{reply.message}</p>
                    <small style={{ color: '#64748b' }}>{reply.date}</small>
                  </div>
                ))
              ) : (
                <p style={{ color: '#94a3b8', fontSize: '13px' }}>
                  No replies yet.
                </p>
              )}
            </div>

            {/* Reply */}
            <div style={{ marginTop: '20px' }}>
              <h4>
                Reply to {selectedTicket.userType}
              </h4>

              <textarea
                rows={3}
                placeholder="Type your response..."
                value={replyMessage}
                onChange={event => setReplyMessage(event.target.value)}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '12px',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  resize: 'vertical'
                }}
              />

              <button
                onClick={sendReply}
                disabled={!replyMessage.trim() || selectedTicket.status === 'Resolved'}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  marginTop: '10px',
                  padding: '10px 15px',
                  background: '#2563eb',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '7px',
                  cursor: 'pointer',
                  opacity: !replyMessage.trim() || selectedTicket.status === 'Resolved' ? 0.5 : 1
                }}
              >
                <Send size={15} />
                Send Reply
              </button>

              {selectedTicket.status === 'Resolved' && (
                <p style={{ color: '#15803d', fontSize: '12px' }}>
                  This ticket is resolved. Reopen it to send another reply.
                </p>
              )}
            </div>

            {/* Resolution Note */}
            <div style={{ marginTop: '22px' }}>
              <h4>
                <FileText
                  size={17}
                  style={{ verticalAlign: 'middle', marginRight: '7px' }}
                />
                Resolution Note
              </h4>

              <textarea
                rows={3}
                placeholder="Enter how this complaint was handled and resolved..."
                value={resolutionNote}
                onChange={event => {
                  const value = event.target.value;
                  setResolutionNote(value);

                  updateTicket(selectedTicket.id, {
                    resolutionNote: value
                  });
                }}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '12px',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  resize: 'vertical'
                }}
              />
            </div>

            {/* Status */}
            <div style={{ marginTop: '22px' }}>
              <h4>Manage Ticket Status</h4>

              <select
                value={selectedTicket.status}
                onChange={event =>
                  updateStatus(selectedTicket.id, event.target.value)
                }
                style={{
                  width: '100%',
                  padding: '12px',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  background: '#fff'
                }}
              >
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
              </select>

              <p style={{ color: '#64748b', fontSize: '12px' }}>
                A resolution note is required before marking a complaint as resolved.
              </p>
            </div>

            <button
              onClick={() => setSelectedTicketId(null)}
              style={{
                width: '100%',
                marginTop: '22px',
                padding: '12px',
                background: '#f1f5f9',
                color: '#334155',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: 600
              }}
            >
              Close Ticket Details
            </button>
          </div>
        </div>
      )}

      {/* Demo Notice */}
      <p style={{
        color: '#94a3b8',
        fontSize: '11px',
        marginTop: '18px'
      }}>
        Demo mode: These sample passenger and driver tickets, replies,
        resolution notes and status updates are saved in this browser.
        Backend integration and actual notifications will be connected later.
      </p>
    </div>
  );
}

export default SupportComplaints;
