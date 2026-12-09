
import { useEffect, useMemo, useState } from 'react';
import {
  Wallet, Users, CarFront, Clock3, Search,
  ArrowUpRight, ArrowDownLeft, X, Eye
} from 'lucide-react';

const wallets = [
  { id:'PW-1001', name:'Rahul Sharma', type:'Passenger', balance:1250, dues:0, status:'Active' },
  { id:'PW-1002', name:'Priya Reddy', type:'Passenger', balance:850, dues:0, status:'Active' },
  { id:'PW-1003', name:'Arun Kumar', type:'Passenger', balance:2400, dues:0, status:'Active' },
  { id:'PW-1004', name:'Sneha Rao', type:'Passenger', balance:1750, dues:0, status:'Active' },
  { id:'PW-1005', name:'Anjali Sharma', type:'Passenger', balance:3200, dues:0, status:'Active' },
  { id:'PW-1006', name:'Karthik Reddy', type:'Passenger', balance:1100, dues:0, status:'Active' },
  { id:'PW-1007', name:'Divya Nair', type:'Passenger', balance:950, dues:0, status:'Active' },
  { id:'PW-1008', name:'Vikram Singh', type:'Passenger', balance:2850, dues:0, status:'Active' },
  { id:'PW-1009', name:'Meena Kumari', type:'Passenger', balance:750, dues:0, status:'Inactive' },
  { id:'PW-1010', name:'Rohit Varma', type:'Passenger', balance:1350, dues:0, status:'Active' },

  { id:'DW-1001', name:'Ravi Kumar', type:'Driver', balance:3200, dues:450, status:'Active' },
  { id:'DW-1002', name:'Kiran Rao', type:'Driver', balance:1850, dues:250, status:'Active' },
  { id:'DW-1003', name:'Suresh Babu', type:'Driver', balance:4200, dues:600, status:'Active' },
  { id:'DW-1004', name:'Mahesh Reddy', type:'Driver', balance:2750, dues:300, status:'Active' },
  { id:'DW-1005', name:'Prasad Kumar', type:'Driver', balance:1950, dues:200, status:'Active' },
  { id:'DW-1006', name:'Ramesh Naidu', type:'Driver', balance:3100, dues:350, status:'Active' },
  { id:'DW-1007', name:'Naveen Kumar', type:'Driver', balance:2250, dues:400, status:'Active' },
  { id:'DW-1008', name:'Satish Rao', type:'Driver', balance:1750, dues:150, status:'Inactive' },
  { id:'DW-1009', name:'Ajay Sharma', type:'Driver', balance:2600, dues:300, status:'Active' },
  { id:'DW-1010', name:'Venkat Rao', type:'Driver', balance:1150, dues:250, status:'Active' }
];

const transactions = [
  { id:'TXN-1001', name:'Rahul Sharma', type:'Top-up', amount:500, method:'UPI', status:'Success' },
  { id:'TXN-1002', name:'Priya Reddy', type:'Ride Payment', amount:180, method:'Wallet', status:'Success' },
  { id:'TXN-1003', name:'Ravi Kumar', type:'Withdrawal', amount:1200, method:'Bank', status:'Pending' },
  { id:'TXN-1004', name:'Kiran Rao', type:'Commission Due', amount:250, method:'Wallet', status:'Pending' },
  { id:'TXN-1005', name:'Rahul Sharma', type:'Refund', amount:150, method:'UPI', status:'Pending' },
  { id:'TXN-1006', name:'Arun Kumar', type:'Top-up', amount:1000, method:'UPI', status:'Success' },
  { id:'TXN-1007', name:'Sneha Rao', type:'Ride Payment', amount:320, method:'Wallet', status:'Success' },
  { id:'TXN-1008', name:'Suresh Babu', type:'Withdrawal', amount:2000, method:'Bank', status:'Success' },
  { id:'TXN-1009', name:'Anjali Sharma', type:'Refund', amount:220, method:'UPI', status:'Pending' },
  { id:'TXN-1010', name:'Mahesh Reddy', type:'Commission Due', amount:300, method:'Wallet', status:'Pending' },
  { id:'TXN-1011', name:'Divya Nair', type:'Top-up', amount:750, method:'Card', status:'Success' },
  { id:'TXN-1012', name:'Vikram Singh', type:'Ride Payment', amount:450, method:'UPI', status:'Success' },
  { id:'TXN-1013', name:'Ramesh Naidu', type:'Withdrawal', amount:1500, method:'Bank', status:'Failed' },
  { id:'TXN-1014', name:'Karthik Reddy', type:'Ride Payment', amount:190, method:'Wallet', status:'Success' },
  { id:'TXN-1015', name:'Meena Kumari', type:'Refund', amount:120, method:'UPI', status:'Success' }
];

const transactionDetails = {
  'TXN-1001': { date:'09 Dec 2026', time:'09:15 AM', destination:'Wallet', reference:'DEMO-UPI-1001' },
  'TXN-1002': { date:'09 Dec 2026', time:'09:30 AM', destination:'Passenger Wallet', reference:'DEMO-WAL-1002', rideId:'YR-2002' },
  'TXN-1003': { date:'09 Dec 2026', time:'11:30 AM', destination:'Bank account •••• 4321', reference:'Not assigned', note:'Withdrawal request awaiting processing.' },
  'TXN-1004': { date:'09 Dec 2026', time:'11:45 AM', destination:'Platform dues ledger', reference:'Not assigned', note:'Commission amount is outstanding.' },
  'TXN-1005': { date:'09 Dec 2026', time:'12:00 PM', destination:'UPI refund', reference:'Not assigned', note:'Refund awaiting approval.' },
  'TXN-1006': { date:'09 Dec 2026', time:'12:15 PM', destination:'Wallet', reference:'DEMO-UPI-1006' },
  'TXN-1007': { date:'09 Dec 2026', time:'12:30 PM', destination:'Passenger Wallet', reference:'DEMO-WAL-1007' },
  'TXN-1008': { date:'09 Dec 2026', time:'12:45 PM', destination:'Bank account •••• 7812', reference:'DEMO-BANK-1008' },
  'TXN-1009': { date:'09 Dec 2026', time:'01:00 PM', destination:'UPI refund', reference:'Not assigned', note:'Refund request under review.' },
  'TXN-1010': { date:'09 Dec 2026', time:'01:15 PM', destination:'Platform dues ledger', reference:'Not assigned', note:'Commission amount is outstanding.' },
  'TXN-1011': { date:'09 Dec 2026', time:'01:30 PM', destination:'Wallet', reference:'DEMO-CARD-1011' },
  'TXN-1012': { date:'09 Dec 2026', time:'01:45 PM', destination:'UPI', reference:'DEMO-UPI-1012' },
  'TXN-1013': { date:'09 Dec 2026', time:'02:00 PM', destination:'Bank account •••• 6521', reference:'DEMO-FAILED-1013', note:'Bank transfer failed in this sample scenario.' },
  'TXN-1014': { date:'09 Dec 2026', time:'02:15 PM', destination:'Passenger Wallet', reference:'DEMO-WAL-1014' },
  'TXN-1015': { date:'09 Dec 2026', time:'02:30 PM', destination:'UPI refund', reference:'DEMO-UPI-1015' }
};


const money = n => `₹${n.toLocaleString('en-IN')}`;

export default function WalletTransactions() {
  const [tab, setTab] = useState('Passenger');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');


const [selectedTransaction, setSelectedTransaction] = useState(null);

useEffect(() => {
  if (!selectedTransaction) return;

  const handleEscape = (event) => {
    if (event.key === 'Escape') {
      setSelectedTransaction(null);
    }
  };

  window.addEventListener('keydown', handleEscape);

  return () => {
    window.removeEventListener('keydown', handleEscape);
  };
}, [selectedTransaction]);


  const summary = useMemo(() => ({
    passenger: wallets.filter(w => w.type === 'Passenger')
      .reduce((sum, w) => sum + w.balance, 0),
    driver: wallets.filter(w => w.type === 'Driver')
      .reduce((sum, w) => sum + w.balance, 0),
    dues: wallets.filter(w => w.type === 'Driver')
      .reduce((sum, w) => sum + w.dues, 0),
    pending: transactions.filter(t => t.status === 'Pending').length
  }), []);

  const stats = [
    { label:'Passenger Wallets', value:money(summary.passenger), Icon:Users, color:'#2563eb' },
    { label:'Driver Wallets', value:money(summary.driver), Icon:CarFront, color:'#16a34a' },
    { label:'Driver Dues', value:money(summary.dues), Icon:Wallet, color:'#ea580c' },
    { label:'Pending Transactions', value:summary.pending, Icon:Clock3, color:'#7c3aed' }
  ];

  const matches = item => {
    const searchable = Object.values(item).join(' ').toLowerCase();
    return searchable.includes(search.toLowerCase()) &&
      (statusFilter === 'All' || item.status === statusFilter);
  };

  const filteredWallets = wallets.filter(
    w => w.type === tab && matches(w)
  );
  const filteredTransactions = transactions.filter(matches);
  const results = tab === 'Transactions'
    ? filteredTransactions.length
    : filteredWallets.length;

  const columns = tab === 'Transactions'
  ? ['Transaction ID', 'User', 'Type', 'Amount', 'Method', 'Status', 'Action']
  : ['Wallet ID', 'Name', 'Balance', 'Dues', 'Status'];

  return (
    <div className="yr-wallet-page">
      <header className="yr-wallet-heading">
        <div>
          <h1>Wallet & Transactions</h1>
          <p>Passenger and Driver Wallet Management</p>
          <span className="yr-wallet-demo">
            Demo Data Only — Backend and payment gateway integration pending.
          </span>
        </div>
      </header>

      <div className="yr-wallet-kpis">
        {stats.map(({ label, value, Icon, color }) => (
          <div
            className="yr-wallet-kpi"
            key={label}
            style={{ backgroundColor: color }}
          >
            <Icon size={25} />
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <section className="yr-wallet-panel">
        <div className="yr-wallet-toolbar">
          <div className="yr-wallet-tabs">
            {['Passenger', 'Driver', 'Transactions'].map(t => (
              <button
                type="button"
                key={t}
                className={tab === t ? 'active' : ''}
                onClick={() => {
                  setTab(t);
                  setSearch('');
                  setStatusFilter('All');
                }}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="yr-wallet-filters">
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
            >
              <option value="All">All Status</option>
              {(tab === 'Transactions'
                ? ['Success', 'Pending', 'Failed']
                : ['Active', 'Inactive']
              ).map(s => <option key={s}>{s}</option>)}
            </select>

            <label className="yr-wallet-search">
              <Search size={18} />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search records..."
              />
            </label>
          </div>
        </div>

        <div className="yr-wallet-table-wrap">
          <table className="yr-wallet-table">
            <thead>
              <tr>
                {columns.map(h => <th key={h}>{h}</th>)}
              </tr>
            </thead>

            <tbody>
              {tab === 'Transactions'
                ? filteredTransactions.map(t => (
                    <tr key={t.id}>
                      <td>{t.id}</td>
                      <td>{t.name}</td>
                      <td>
                        <span className="yr-wallet-type">
                          {t.type === 'Top-up'
                            ? <ArrowDownLeft size={15} />
                            : <ArrowUpRight size={15} />}
                          {t.type}
                        </span>
                      </td>
                      <td className="yr-wallet-amount">{money(t.amount)}</td>
                      <td>{t.method}</td>
                      <td>
                        <span className={`yr-wallet-status ${t.status.toLowerCase()}`}>
                          {t.status}
                        </span>
                      </td>

<td>
  <button
    type="button"
    className="yr-wallet-view-btn"
    onClick={() => setSelectedTransaction(t)}
    aria-label={`View details for ${t.id}`}
  >
    <Eye size={16} />
    View
  </button>
</td>

                    </tr>
                  ))
                : filteredWallets.map(w => (
                    <tr key={w.id}>
                      <td>{w.id}</td>
                      <td className="yr-wallet-name">{w.name}</td>
                      <td className="yr-wallet-amount">{money(w.balance)}</td>
                      <td>{money(w.dues)}</td>
                      <td>
                        <span className={`yr-wallet-status ${w.status.toLowerCase()}`}>
                          {w.status}
                        </span>
                      </td>
                    </tr>
                  ))
              }

              {results === 0 && (
                <tr>
                  <td colSpan={columns.length} className="yr-wallet-empty">
                    No matching records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="yr-wallet-footer">
          <span>Showing {results} demo records</span>
          <span>Read-only wallet management preview</span>
        </div>
      </section>

{selectedTransaction && (
  <div
    className="yr-wallet-drawer-overlay"
    onMouseDown={(event) => {
      if (event.target === event.currentTarget) {
        setSelectedTransaction(null);
      }
    }}
  >
    <aside
      className="yr-wallet-drawer"
      role="dialog"
      aria-modal="true"
      aria-label="Transaction Details"
    >
      <div className="yr-wallet-drawer-header">
        <div>
          <h2>Transaction Details</h2>
          <p>{selectedTransaction.id}</p>
        </div>

        <button
          type="button"
          className="yr-wallet-drawer-close"
          onClick={() => setSelectedTransaction(null)}
          aria-label="Close transaction details"
        >
          <X size={20} />
        </button>
      </div>

      <div className="yr-wallet-drawer-content">
        <div className="yr-wallet-drawer-amount">
          <span>Transaction Amount</span>
          <strong>{money(selectedTransaction.amount)}</strong>
          <span className={`yr-wallet-status ${selectedTransaction.status.toLowerCase()}`}>
            {selectedTransaction.status}
          </span>
        </div>

        <div className="yr-wallet-detail-list">
          {[
            ['Transaction ID', selectedTransaction.id],
            ['User / Driver', selectedTransaction.name],
            ['Transaction Type', selectedTransaction.type],
            ['Payment Method', selectedTransaction.method],
            ['Date', transactionDetails[selectedTransaction.id]?.date || 'Not available'],
            ['Time', transactionDetails[selectedTransaction.id]?.time || 'Not available'],
            ['Destination', transactionDetails[selectedTransaction.id]?.destination || 'Not available'],
            ['Reference Number', transactionDetails[selectedTransaction.id]?.reference || 'Not available'],
            ['Ride ID', transactionDetails[selectedTransaction.id]?.rideId || 'Not linked'],
            ['Remarks', transactionDetails[selectedTransaction.id]?.note || 'No additional remarks']
          ].map(([label, value]) => (
            <div className="yr-wallet-detail-row" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>

        <p className="yr-wallet-drawer-note">
          Demo record only. No actual payment, withdrawal or refund is processed.
        </p>
      </div>

      <div className="yr-wallet-drawer-footer">
        <button
          type="button"
          onClick={() => setSelectedTransaction(null)}
        >
          Close Details
        </button>
      </div>
    </aside>
  </div>
)}

    </div>
  );
}
