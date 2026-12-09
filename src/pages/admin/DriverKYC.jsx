import MaskedValue from './MaskedValue';
import { logAction } from '../../config/audit';
import { useState } from 'react';
import {
  Search,
  Eye,
  CheckCircle,
  XCircle,
  Clock,
  FileText,
  X,
  RefreshCw
} from 'lucide-react';
import {
  getRequiredDocuments,
  getOptionalDocuments,
  getDocumentStatus,
  getDocumentReason,
  getOverallStatus,
  getExpiryState,
  getOnlineBlockers,
  rejectionReasons
} from './kycData';

const OTHER_REASON = rejectionReasons[rejectionReasons.length - 1];

export default function DriverKYC({ kycRecords, setKycRecords, currentUser }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [selectedKYC, setSelectedKYC] = useState(null);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [rejectingDocument, setRejectingDocument] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionNote, setRejectionNote] = useState('');
  const [reminded, setReminded] = useState([]);

  // Demo safety training status, stored with each KYC record.
  const getTrainingStatus = (record) =>
    record.safetyTrainingStatus || 'Not Started';

  const getFinalEligibility = (record) => {
    const overall = getOverallStatus(record);
    const blockers = getOnlineBlockers(record);
    const training = getTrainingStatus(record);

    if (overall === 'Rejected') return 'Not Eligible';

    if (overall !== 'Verified' || blockers.length > 0) {
      return 'Pending Verification';
    }

    if (training !== 'Completed') {
      return 'Training Pending';
    }

    return 'Eligible';
  };

  const updateTrainingStatus = (recordId, status) => {
    applyChange(recordId, record => ({
      ...record,
      safetyTrainingStatus: status
    }));

    logAction(
      currentUser,
      `Safety training marked ${status} for KYC ${recordId} (demo)`,
      'KYC'
    );
  };


  const resetRejection = () => {
    setRejectingDocument(null);
    setRejectionReason('');
    setRejectionNote('');
  };

  // Apply a change to a record, then recalculate its overall status
  const applyChange = (recordId, change) => {
    const finish = record => {
      const updated = change(record);
      return { ...updated, status: getOverallStatus(updated) };
    };

    setKycRecords(previous =>
      previous.map(record => (record.id === recordId ? finish(record) : record))
    );

    setSelectedKYC(previous =>
      previous && previous.id === recordId ? finish(previous) : previous
    );
  };

  const logReveal = record =>
    logAction(currentUser, `Viewed phone number of ${record.driver} (${record.id})`, 'Privacy');

  // Update individual document status
  const updateDocumentStatus = (recordId, doc, status, reason = '') => {
    applyChange(recordId, record => {
      const historyKey = `${doc.key}History`;
      const history = record[historyKey] || [];

      const updatedHistory =
        status === 'Rejected' || status === 'Approved'
          ? [
              ...history,
              {
                status,
                reason,
                by: currentUser?.name || 'Admin',
                date: new Date().toLocaleString()
              }
            ]
          : history;

      return {
        ...record,
        [doc.statusKey]: status,
        [doc.reasonKey]: status === 'Rejected' ? reason : '',
        [historyKey]: updatedHistory
      };
    });

    const driver = kycRecords.find(record => record.id === recordId)?.driver || recordId;
    logAction(
      currentUser,
      `${doc.name} marked ${status} for ${driver} (${recordId})${reason ? ` — ${reason}` : ''}`,
      'KYC'
    );

    resetRejection();
  };

  // Demo-only driver document resubmission
  const simulateDocumentResubmission = (recordId, doc) => {
    applyChange(recordId, record => {
      const historyKey = `${doc.key}History`;
      const history = record[historyKey] || [];

      return {
        ...record,
        [doc.key]: 'Uploaded',
        [doc.statusKey]: 'Resubmitted',
        [doc.reasonKey]: '',
        [historyKey]: [
          ...history,
          {
            status: 'Resubmitted',
            reason: 'Driver submitted a new document (demo simulation).',
            date: new Date().toLocaleString()
          }
        ]
      };
    });
  };

  // Status badge styling
  const getStatusClass = status => {
    if (status === 'Verified' || status === 'Approved') return 'kyc-verified';
    if (status === 'Rejected') return 'kyc-rejected';
    return 'kyc-pending';
  };

  // Search and filter
  const filteredRecords = kycRecords.filter(record => {
    const matchesSearch =
      record.driver.toLowerCase().includes(search.toLowerCase()) ||
      record.id.toLowerCase().includes(search.toLowerCase()) ||
      record.phone.includes(search);

    const matchesFilter = filter === 'All' || getOverallStatus(record) === filter;

    return matchesSearch && matchesFilter;
  });

  // Dashboard statistics
  const verified = kycRecords.filter(r => getOverallStatus(r) === 'Verified').length;
  const pending = kycRecords.filter(r =>
    ['Pending Review', 'Resubmitted'].includes(getOverallStatus(r))
  ).length;
  const awaiting = kycRecords.filter(r => getOverallStatus(r) === 'Awaiting Driver Upload').length;
  const rejected = kycRecords.filter(r => getOverallStatus(r) === 'Rejected').length;

  // Close review modal
  const closeReviewModal = () => {
    setSelectedKYC(null);
    setSelectedDocument(null);
    resetRejection();
  };

  const selectedRequired = selectedKYC ? getRequiredDocuments(selectedKYC) : [];
  const selectedOptional = selectedKYC ? getOptionalDocuments(selectedKYC) : [];
  const selectedBlockers = selectedKYC ? getOnlineBlockers(selectedKYC) : [];

  return (
    <div className="driver-kyc-page">

      <div className="kyc-page-heading">
        <div>
          <h2>Driver KYC Management</h2>
          <p>Review and manage driver identity verification.</p>
        </div>
      </div>

      {/* Statistics */}
      <div
        className="kyc-stats-grid"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}
      >

        <div className="kyc-stat-card">
          <FileText size={22} />
          <div>
            <h3>{kycRecords.length}</h3>
            <p>Total Applications</p>
          </div>
        </div>

        <div className="kyc-stat-card">
          <Clock size={22} />
          <div>
            <h3>{pending}</h3>
            <p>Pending Review</p>
          </div>
        </div>

        <div className="kyc-stat-card">
          <FileText size={22} />
          <div>
            <h3>{awaiting}</h3>
            <p>Awaiting Upload</p>
          </div>
        </div>

        <div className="kyc-stat-card">
          <CheckCircle size={22} />
          <div>
            <h3>{verified}</h3>
            <p>Verified Drivers</p>
          </div>
        </div>

        <div className="kyc-stat-card">
          <XCircle size={22} />
          <div>
            <h3>{rejected}</h3>
            <p>Rejected Applications</p>
          </div>
        </div>

      </div>

      {/* KYC Table */}
      <div className="kyc-table-panel">

        <div
          className="kyc-toolbar"
          style={{ display: 'flex', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}
        >

          <div className="kyc-search">
            <Search size={18} />

            <input
              type="text"
              placeholder="Search driver or KYC ID..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <select
            value={filter}
            style={{ width: 230, margin: 0 }}
            onChange={e => setFilter(e.target.value)}
          >
            <option value="All">All Applications</option>
            <option value="Awaiting Driver Upload">Awaiting Driver Upload</option>
            <option value="Pending Review">Pending Review</option>
            <option value="Resubmitted">Resubmitted</option>
            <option value="Verified">Verified</option>
            <option value="Rejected">Rejected</option>
          </select>

        </div>

        <div className="table-wrapper">

          <table>
            <thead>
              <tr>
                <th>KYC ID</th>
                <th>Driver</th>
                <th>Vehicle</th>
                <th>Documents</th>
                <th>Submitted</th>
                <th>Status</th>
               <th>Go Online</th>
<th>Final Eligibility</th>
<th>Action</th>
              </tr>
            </thead>

            <tbody>

              {filteredRecords.map(record => {
                const overallStatus = getOverallStatus(record);
                const required = getRequiredDocuments(record);
                const blockers = getOnlineBlockers(record);

                const uploadedCount = required.filter(
                  doc => record[doc.key] === 'Uploaded'
                ).length;

                const hasExpiryAlert = required.some(
                  doc => doc.hasExpiry && getExpiryState(record[`${doc.key}Expiry`])
                );

                return (
                  <tr key={record.id}>

                    <td>
                      <strong>{record.id}</strong>
                    </td>

                    <td>
                      <strong>{record.driver}</strong>
                      <small><MaskedValue value={record.phone} onReveal={() => logReveal(record)} /></small>
                      {hasExpiryAlert && (
                        <small style={{ color: '#b45309', fontWeight: 600 }}>⚠ Document expiry alert</small>
                      )}
                    </td>

                    <td>{record.vehicle}</td>

                    <td>
                      <span className="kyc-document-count">
                        {uploadedCount}/{required.length} Uploaded
                      </span>
                    </td>

                    <td>{record.date}</td>

                    <td>
                      <span className={`kyc-status ${getStatusClass(overallStatus)}`}>
                        {overallStatus}
                      </span>
                    </td>

                    <td>
                     {getFinalEligibility(record) === 'Eligible' ? (
                        <span className="kyc-status kyc-verified">Allowed</span>
                      ) : (
                        <span
                          className="kyc-status kyc-rejected"
                          title={blockers.join('\n')}
                        >
                          Blocked ({blockers.length})
                        </span>
                      )}
                    </td>


<td>
  <span className={`yr-kyc-eligibility ${
    getFinalEligibility(record) === 'Eligible'
      ? 'eligible'
      : getFinalEligibility(record) === 'Not Eligible'
        ? 'ineligible'
        : 'pending'
  }`}>
    {getFinalEligibility(record)}
  </span>
</td>


                    <td>
                      <button
                        className="kyc-view-button"
                        onClick={() => {
                          setSelectedKYC(record);
                          resetRejection();
                        }}
                      >
                        <Eye size={16} />
                        Review
                      </button>

                      {overallStatus === 'Awaiting Driver Upload' && (
                        <button
                          className="kyc-view-button"
                          style={{ marginLeft: 8 }}
                          disabled={reminded.includes(record.id)}
                          onClick={() => setReminded([...reminded, record.id])}
                        >
                          {reminded.includes(record.id) ? 'Reminded (demo)' : 'Send reminder'}
                        </button>
                      )}
                    </td>

                  </tr>
                );
              })}

              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan="9" className="kyc-empty">
                    No KYC applications found.
                  </td>
                </tr>
              )}

            </tbody>
          </table>

        </div>
      </div>

      {/* Review Modal */}
      {selectedKYC && (
        <div className="kyc-modal-overlay">

          <div className="kyc-modal">

            <div className="kyc-modal-header">
              <div>
                <h3>Driver KYC Review</h3>
                <p>{selectedKYC.id}</p>
              </div>

              <button onClick={closeReviewModal}>
                <X size={20} />
              </button>
            </div>

            <div className="kyc-driver-details">

              <p>
                <strong>Driver:</strong> {selectedKYC.driver}
              </p>

              <p>
                <strong>Phone:</strong> <MaskedValue value={selectedKYC.phone} onReveal={() => logReveal(selectedKYC)} />
              </p>

              <p>
                <strong>Vehicle:</strong> {selectedKYC.vehicle}
              </p>

              <p>
                <strong>Submitted:</strong> {selectedKYC.date}
              </p>

              <p>
                <strong>Overall KYC:</strong>{' '}
                <span className={`kyc-status ${getStatusClass(getOverallStatus(selectedKYC))}`}>
                  {getOverallStatus(selectedKYC)}
                </span>
              </p>

              <p>
                <strong>Can go online:</strong>{' '}
               {getFinalEligibility(selectedKYC) === 'Eligible' ? (
                  <span className="kyc-status kyc-verified">Yes</span>
                ) : (
                  <span className="kyc-status kyc-rejected">No</span>
                )}
              </p>

            </div>

<div className="yr-kyc-training-panel">
  <h4>Safety Training & Final Eligibility</h4>

  <div className="yr-kyc-training-grid">
    <div>
      <label>Safety Training Status</label>
      <select
        value={getTrainingStatus(selectedKYC)}
        onChange={(e) =>
          updateTrainingStatus(selectedKYC.id, e.target.value)
        }
      >
        <option value="Not Started">Not Started</option>
        <option value="Pending">Pending</option>
        <option value="Completed">Completed</option>
      </select>
    </div>

    <div>
      <label>Final Driver Eligibility</label>
      <strong className={`yr-kyc-eligibility ${
        getFinalEligibility(selectedKYC) === 'Eligible'
          ? 'eligible'
          : getFinalEligibility(selectedKYC) === 'Not Eligible'
            ? 'ineligible'
            : 'pending'
      }`}>
        {getFinalEligibility(selectedKYC)}
      </strong>
    </div>
  </div>

  <p className="yr-kyc-training-note">
    Demo training verification only. Eligibility requires
    verified KYC, no document blockers and completed safety training.
    Actual driver approval and online access must be enforced by the backend.
  </p>
</div>


            {/* Why the driver is blocked */}
            {selectedBlockers.length > 0 && (
              <div className="kyc-missing-alert">
                <strong>Driver cannot go online yet</strong>
                <ul>
                  {selectedBlockers.map(reason => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Missing Documents Alert */}
            {(() => {
              const missingDocuments = selectedRequired.filter(
                doc => selectedKYC[doc.key] !== 'Uploaded'
              );

              return missingDocuments.length > 0 ? (
                <div className="kyc-missing-alert">

                  <strong>Documents Required</strong>

                  <p>
                    Please ask the driver to upload the following
                    documents before KYC verification:
                  </p>

                  <ul>
                    {missingDocuments.map(doc => (
                      <li key={doc.key}>
                        Please upload your {doc.name}.
                      </li>
                    ))}
                  </ul>

                  <span>Awaiting Driver Upload</span>

                </div>
              ) : null;
            })()}

            <h4>Mandatory Document Verification ({selectedRequired.length} required)</h4>

            <div className="kyc-preview-grid">

              {[...selectedRequired, ...selectedOptional].map(doc => {
                const docStatus = getDocumentStatus(selectedKYC, doc);
                const docReason = getDocumentReason(selectedKYC, doc);
                const isUploaded = selectedKYC[doc.key] === 'Uploaded';
                const expiry = selectedKYC[`${doc.key}Expiry`];
                const expiryState = doc.hasExpiry ? getExpiryState(expiry) : '';

                const history = selectedKYC[`${doc.key}History`] || [];

                return (
                  <div className="kyc-preview-card" key={doc.key}>
                    <div className="yr-doc-kind">{selectedRequired.some(required => required.key === doc.key) ? "Mandatory" : "Optional"}</div>

                    {/* Demo Document */}
                    <div className="kyc-preview-document">

                      <div className="kyc-preview-document-header">
                        <span>YELLARIDE</span>
                        <span>{doc.icon}</span>
                      </div>

                      <div className="kyc-preview-document-body">
                        <small>{doc.type}</small>
                        <strong>{doc.name}</strong>
                        <span>{doc.number}</span>

                        <div className="kyc-demo-stamp">
                          DEMO PREVIEW
                        </div>
                      </div>

                    </div>

                    {/* Document Status */}
                    <div className="kyc-preview-card-footer">

                      <strong>{doc.name}</strong>

                      <span className={`kyc-status ${getStatusClass(docStatus)}`}>
                        {docStatus}
                      </span>

                    </div>

                    {/* Expiry Date */}
                    {isUploaded && doc.hasExpiry && expiry && (
                      <p
                        style={{
                          margin: '6px 0',
                          fontSize: 13,
                          fontWeight: 600,
                          color: expiryState ? '#b45309' : '#475569'
                        }}
                      >
                        Valid till {new Date(`${expiry}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                        {expiryState && ` · ${expiryState}`}
                      </p>
                    )}

                    {/* Preview Button */}
                    {isUploaded ? (
                      <button
                        className="kyc-view-button"
                        onClick={() => setSelectedDocument(doc)}
                      >
                        <Eye size={15} />
                        View Preview
                      </button>
                    ) : (
                      <div className="kyc-missing-document">

                        <strong>Document Not Uploaded</strong>

                        <p>
                          Please ask the driver to upload their {doc.name}.
                        </p>

                        <span>Awaiting Driver Upload</span>

                      </div>
                    )}

                    {/* Rejection Reason */}
                    {docStatus === 'Rejected' && docReason && (
                      <div className="kyc-rejection-display">

                        <strong>Latest Rejection Reason</strong>

                        <p>{docReason}</p>

                      </div>
                    )}

                    {/* Resubmission Simulation */}
                    {docStatus === 'Rejected' && (
                      <button
                        className="kyc-resubmit-button"
                        onClick={() =>
                          simulateDocumentResubmission(selectedKYC.id, doc)
                        }
                      >
                        <RefreshCw size={15} />
                        Simulate Driver Re-upload
                      </button>
                    )}

                    {/* Document History */}
                    {history.length > 0 && (
                      <div className="kyc-document-history">

                        <strong>Document History</strong>

                        {history.map((item, index) => (
                          <div className="kyc-history-item" key={index}>

                            <span>{item.status}</span>

                            <small>{item.date}{item.by ? ` · by ${item.by}` : ''}</small>

                            {item.reason && <p>{item.reason}</p>}

                          </div>
                        ))}

                      </div>
                    )}

                    {/* Actions */}
                    <div className="kyc-document-actions">

                      <button
                        className="kyc-approve-button"
                        disabled={
                          !isUploaded ||
                          expiryState === 'Expired' ||
                          docStatus === 'Approved' ||
                          docStatus === 'Rejected'
                        }
                        title={
                          !isUploaded
                            ? 'Document must be uploaded first'
                            : expiryState === 'Expired'
                              ? 'Document has expired'
                              : ''
                        }
                        onClick={() =>
                          updateDocumentStatus(selectedKYC.id, doc, 'Approved')
                        }
                      >
                        <CheckCircle size={15} />
                        Approve
                      </button>

                      <button
                        className="kyc-reject-button"
                        disabled={!isUploaded || docStatus === 'Rejected'}
                        title={!isUploaded ? 'Document must be uploaded first' : ''}
                        onClick={() => {
                          setRejectingDocument(doc.key);
                          setRejectionReason('');
                          setRejectionNote('');
                        }}
                      >
                        <XCircle size={15} />
                        Reject
                      </button>

                      <button
                        className="kyc-pending-button"
                        disabled={!isUploaded || docStatus === 'Pending'}
                        title={!isUploaded ? 'Document must be uploaded first' : ''}
                        onClick={() =>
                          updateDocumentStatus(selectedKYC.id, doc, 'Pending')
                        }
                      >
                        <Clock size={15} />
                        Pending
                      </button>

                    </div>

                    {!isUploaded && (
                      <div className="kyc-demo-note">
                        Upload this document before approving, rejecting
                        or changing its review status.
                      </div>
                    )}

                    {/* Rejection Form */}
                    {rejectingDocument === doc.key && (
                      <div className="kyc-rejection-form">

                        <h4>Reject {doc.name}</h4>

                        <select
                          value={rejectionReason}
                          onChange={e => setRejectionReason(e.target.value)}
                          style={{ width: '100%', marginBottom: 8 }}
                        >
                          <option value="">Select a reason...</option>
                          {rejectionReasons.map(reason => (
                            <option key={reason} value={reason}>{reason}</option>
                          ))}
                        </select>

                        <textarea
                          placeholder={
                            rejectionReason === OTHER_REASON
                              ? 'Note is required for "Other"...'
                              : 'Optional note for the driver...'
                          }
                          value={rejectionNote}
                          onChange={e => setRejectionNote(e.target.value)}
                          rows={2}
                        />

                        <div className="kyc-modal-actions">

                          <button
                            className="kyc-pending-button"
                            onClick={resetRejection}
                          >
                            Cancel
                          </button>

                          <button
                            className="kyc-reject-button"
                            disabled={
                              !rejectionReason ||
                              (rejectionReason === OTHER_REASON && !rejectionNote.trim())
                            }
                            onClick={() => {
                              const reason =
                                rejectionReason === OTHER_REASON
                                  ? rejectionNote.trim()
                                  : rejectionNote.trim()
                                    ? `${rejectionReason} — ${rejectionNote.trim()}`
                                    : rejectionReason;

                              updateDocumentStatus(selectedKYC.id, doc, 'Rejected', reason);
                            }}
                          >
                            Confirm Rejection
                          </button>

                        </div>

                      </div>
                    )}

                  </div>
                );
              })}

            </div>

            <p className="kyc-demo-note">
              Demo simulation only. Actual driver document uploads,
              notifications and verification will be connected through
              backend APIs later.
            </p>

            <div className="kyc-modal-actions">
  <button
    className="kyc-close-button"
    onClick={closeReviewModal}
  >
    Close Review
  </button>
</div>

          </div>
        </div>
      )}

      {/* Document Preview Modal */}
      {selectedDocument && (
        <div className="kyc-modal-overlay">

          <div className="kyc-modal">

            <div className="kyc-modal-header">
              <div>
                <h3>{selectedDocument.name}</h3>
                <p>Document Preview</p>
              </div>

              <button onClick={() => setSelectedDocument(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="kyc-preview-document">

              <div className="kyc-preview-document-header">
                <span>YELLARIDE</span>
                <span>{selectedDocument.icon}</span>
              </div>

              <div className="kyc-preview-document-body">
                <small>{selectedDocument.type}</small>
                <strong>{selectedDocument.name}</strong>
                <span>{selectedDocument.number}</span>

                <div className="kyc-demo-stamp">
                  DEMO PREVIEW
                </div>
              </div>

            </div>

            <p className="kyc-demo-note">
              This is a demo document preview. Actual uploaded documents
              will be connected to the backend later.
            </p>

            <button
  className="kyc-close-button"
  onClick={() => setSelectedDocument(null)}
>
  Close Preview
</button>

          </div>
        </div>
      )}

    </div>
  );
}
