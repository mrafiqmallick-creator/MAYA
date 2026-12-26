import { useMemo, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import type { PaymentRequest, PaymentRequestStatus } from '../types';
import { BILLING_CONFIG, isValidEmail, normalizeEmail } from '../config/billing';
import { sha256Hex } from '../services/billing';
import { triggerDownload } from '../utils/files';

interface OwnerApprovalModalProps {
  requests: PaymentRequest[];
  ownerPasscodeHash?: string | null;
  onClose: () => void;
  onApprove: (requestId: string) => void;
  onReject: (requestId: string, reason: string) => void;
  onRevoke: (requestId: string) => void;
  onManualGrant: (email: string, payerName: string, note: string) => void;
  onSetOwnerPasscode: (hash: string | null) => void;
  onNotify: (msg: string) => void;
}

type FilterTab = 'pending' | 'approved' | 'rejected' | 'all';

export function OwnerApprovalModal({
  requests,
  ownerPasscodeHash,
  onClose,
  onApprove,
  onReject,
  onRevoke,
  onManualGrant,
  onSetOwnerPasscode,
  onNotify,
}: OwnerApprovalModalProps) {
  const [unlocked, setUnlocked] = useState(!ownerPasscodeHash);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [newPin, setNewPin] = useState('');
  const [filter, setFilter] = useState<FilterTab>('pending');
  const [query, setQuery] = useState('');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const [grantEmail, setGrantEmail] = useState('');
  const [grantName, setGrantName] = useState('');
  const [grantNote, setGrantNote] = useState('');

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const pending = requests.filter((r) => r.status === 'pending').length;
    const approved = requests.filter((r) => r.status === 'approved').length;
    const rejected = requests.filter((r) => r.status === 'rejected' || r.status === 'revoked').length;
    const revenue = requests
      .filter((r) => r.status === 'approved')
      .reduce((acc, r) => acc + (r.amountInr || 0), 0);
    return { pending, approved, rejected, total: requests.length, revenue };
  }, [requests]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...requests]
      .sort((a, b) => b.createdAt - a.createdAt)
      .filter((r) => {
        if (filter === 'pending' && r.status !== 'pending') return false;
        if (filter === 'approved' && r.status !== 'approved') return false;
        if (filter === 'rejected' && r.status !== 'rejected' && r.status !== 'revoked') return false;
        if (!q) return true;
        return (
          r.email.toLowerCase().includes(q) ||
          r.utr.toLowerCase().includes(q) ||
          r.orderRef.toLowerCase().includes(q) ||
          r.payerName.toLowerCase().includes(q)
        );
      });
  }, [filter, query, requests]);

  const handleUnlock = async () => {
    if (!ownerPasscodeHash) {
      setUnlocked(true);
      return;
    }
    const h = await sha256Hex(pinInput.trim());
    if (h === ownerPasscodeHash) {
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('Incorrect passcode.');
    }
  };

  const handleSetPasscode = async () => {
    const clean = newPin.trim();
    if (clean.length < 4) {
      onNotify('Passcode must be at least 4 characters');
      return;
    }
    const h = await sha256Hex(clean);
    onSetOwnerPasscode(h);
    setNewPin('');
    onNotify('Owner passcode enabled for this browser');
  };

  const handleCopyUtr = async (id: string, utr: string) => {
    try {
      await navigator.clipboard.writeText(utr);
      setCopiedId(id);
      onNotify('UTR copied');
      setTimeout(() => setCopiedId(null), 1400);
    } catch {
      onNotify('Could not copy UTR');
    }
  };

  const handleManualGrant = () => {
    const cleanEmail = normalizeEmail(grantEmail);
    if (!isValidEmail(cleanEmail)) {
      onNotify('Enter a valid email to grant access');
      return;
    }
    onManualGrant(cleanEmail, grantName.trim() || cleanEmail.split('@')[0], grantNote.trim() || 'Manual owner grant');
    setGrantEmail('');
    setGrantName('');
    setGrantNote('');
    onNotify(`Granted Lifetime Premium to ${cleanEmail}`);
  };

  const handleExportCsv = () => {
    const header = ['OrderRef', 'Email', 'PayerName', 'UTR', 'AmountINR', 'UPI_ID', 'Status', 'CreatedAt', 'ReviewedAt', 'Note'];
    const rows = requests.map((r) =>
      [
        r.orderRef,
        r.email,
        r.payerName,
        r.utr,
        r.amountInr,
        r.upiId,
        r.status,
        new Date(r.createdAt).toISOString(),
        r.reviewedAt ? new Date(r.reviewedAt).toISOString() : '',
        (r.note || r.rejectReason || '').replace(/[\r\n,]/g, ' '),
      ].join(','),
    );
    triggerDownload(
      `maya-upi-payments-${new Date().toISOString().slice(0, 10)}.csv`,
      [header.join(','), ...rows].join('\n'),
      'text/csv;charset=utf-8',
    );
    onNotify('Exported payment records CSV');
  };

  const statusBadge = (s: PaymentRequestStatus) => {
    if (s === 'approved') return <span className="plan-pill lifetime">Approved</span>;
    if (s === 'pending') return <span className="plan-pill pending">Pending</span>;
    if (s === 'rejected') return <span className="plan-pill rejected">Rejected</span>;
    return <span className="plan-pill rejected">Revoked</span>;
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Owner Approval Panel">
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            <ShieldCheck size={19} style={{ color: 'var(--success)' }} />
            Owner Approval Panel
            <span className="model-tier-tag">{BILLING_CONFIG.ownerEmail}</span>
          </h2>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            {unlocked && requests.length > 0 && (
              <button type="button" className="btn btn-secondary sm" onClick={handleExportCsv}>
                <Download size={14} /> CSV
              </button>
            )}
            <button type="button" className="icon-btn sm" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {!unlocked ? (
            <div style={{ maxWidth: 360, margin: '36px auto', textAlign: 'center' }}>
              <Lock size={34} style={{ color: 'var(--accent)', marginBottom: 12 }} />
              <h3 style={{ marginBottom: 6 }}>Owner Panel Locked</h3>
              <p className="field-hint" style={{ marginBottom: 16 }}>
                Enter your owner passcode to review and approve UPI payments.
              </p>
              <div className="input-row">
                <input
                  type="password"
                  className="input"
                  placeholder="Enter passcode"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleUnlock();
                  }}
                />
                <button type="button" className="btn btn-primary" onClick={() => void handleUnlock()}>
                  Unlock
                </button>
              </div>
              {pinError && <div style={{ color: 'var(--danger)', fontSize: 12.5, marginTop: 8 }}>{pinError}</div>}
            </div>
          ) : (
            <>
              {/* Summary Metrics */}
              <div className="owner-stats-grid">
                <div className="owner-stat">
                  <span className="owner-stat-label">Pending Review</span>
                  <strong className="owner-stat-val">{counts.pending}</strong>
                </div>
                <div className="owner-stat">
                  <span className="owner-stat-label">Approved Users</span>
                  <strong className="owner-stat-val">{counts.approved}</strong>
                </div>
                <div className="owner-stat">
                  <span className="owner-stat-label">Rejected / Revoked</span>
                  <strong className="owner-stat-val">{counts.rejected}</strong>
                </div>
                <div className="owner-stat">
                  <span className="owner-stat-label">Verified UPI Revenue</span>
                  <strong className="owner-stat-val">₹{counts.revenue}</strong>
                </div>
              </div>

              {/* Manual Grant Access */}
              <div className="owner-grant-box">
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
                  Manual Grant Lifetime Premium (₹99 verified externally)
                </div>
                <div className="owner-grant-row">
                  <input
                    id="owner-grant-email"
                    className="input"
                    type="email"
                    placeholder="user@email.com"
                    value={grantEmail}
                    onChange={(e) => setGrantEmail(e.target.value)}
                  />
                  <input
                    className="input"
                    placeholder="Name (optional)"
                    value={grantName}
                    onChange={(e) => setGrantName(e.target.value)}
                  />
                  <input
                    className="input"
                    placeholder="Ref / UTR note"
                    value={grantNote}
                    onChange={(e) => setGrantNote(e.target.value)}
                  />
                  <button
                    id="btn-owner-manual-grant"
                    type="button"
                    className="btn btn-primary sm"
                    disabled={!grantEmail.trim()}
                    onClick={handleManualGrant}
                  >
                    <Plus size={14} /> Grant
                  </button>
                </div>
              </div>

              {/* Filter + Search */}
              <div className="owner-toolbar">
                <div className="cat-pills" style={{ marginBottom: 0 }}>
                  {(['pending', 'approved', 'rejected', 'all'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`cat-pill ${filter === t ? 'active' : ''}`}
                      onClick={() => setFilter(t)}
                    >
                      {t === 'pending'
                        ? `Pending (${counts.pending})`
                        : t === 'approved'
                          ? `Approved (${counts.approved})`
                          : t === 'rejected'
                            ? `Rejected (${counts.rejected})`
                            : `All (${counts.total})`}
                    </button>
                  ))}
                </div>
                <div className="owner-search-wrap">
                  <Search size={14} style={{ color: 'var(--text-muted)' }} />
                  <input
                    placeholder="Search email, UTR, order…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
              </div>

              {/* Request list */}
              {filtered.length === 0 ? (
                <div style={{ padding: '28px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13.5 }}>
                  No payment requests in this view yet.
                </div>
              ) : (
                <div className="owner-list">
                  {filtered.map((req) => (
                    <div key={req.id} className="owner-req-card">
                      <div className="owner-req-top">
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <strong>{req.email}</strong>
                            {statusBadge(req.status)}
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                            {req.payerName} · Order <code>{req.orderRef}</code> · {new Date(req.createdAt).toLocaleString()}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 700, fontSize: 15 }}>₹{req.amountInr}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{req.upiId}</div>
                        </div>
                      </div>

                      <div className="owner-req-utr">
                        <span>
                          UTR: <code style={{ fontWeight: 600 }}>{req.utr}</code>
                        </span>
                        <button
                          type="button"
                          className="btn btn-secondary sm"
                          onClick={() => void handleCopyUtr(req.id, req.utr)}
                        >
                          {copiedId === req.id ? <Check size={12} /> : <Copy size={12} />} Copy UTR
                        </button>
                        {req.note && (
                          <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                            Note: {req.note}
                          </span>
                        )}
                      </div>

                      {req.rejectReason && (
                        <div style={{ fontSize: 12.5, color: 'var(--danger)' }}>
                          Reason: {req.rejectReason}
                        </div>
                      )}

                      {rejectingId === req.id ? (
                        <div className="input-row" style={{ marginTop: 6 }}>
                          <input
                            className="input"
                            placeholder="Reason (e.g., UTR not found in PhonePe statement)"
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                          />
                          <button
                            type="button"
                            className="btn btn-danger sm"
                            onClick={() => {
                              onReject(req.id, rejectReason.trim() || 'Payment could not be verified on UPI statement.');
                              setRejectingId(null);
                              setRejectReason('');
                            }}
                          >
                            Confirm Reject
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary sm"
                            onClick={() => {
                              setRejectingId(null);
                              setRejectReason('');
                            }}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="owner-req-actions">
                          {req.status === 'pending' && (
                            <>
                              <button
                                id={`btn-approve-${req.id}`}
                                type="button"
                                className="btn btn-primary sm"
                                onClick={() => onApprove(req.id)}
                              >
                                <CheckCircle2 size={14} /> Verify &amp; Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger sm"
                                onClick={() => setRejectingId(req.id)}
                              >
                                <XCircle size={14} /> Reject
                              </button>
                            </>
                          )}
                          {req.status === 'approved' && (
                            <button
                              type="button"
                              className="btn btn-danger sm"
                              onClick={() => onRevoke(req.id)}
                            >
                              <Ban size={14} /> Revoke Access
                            </button>
                          )}
                          {(req.status === 'rejected' || req.status === 'revoked') && (
                            <button
                              type="button"
                              className="btn btn-secondary sm"
                              onClick={() => onApprove(req.id)}
                            >
                              <CheckCircle2 size={14} /> Approve Now
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Optional local passcode guard */}
              <div style={{ borderTop: '1px solid var(--border-subtle)', marginTop: 20, paddingTop: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Optional Owner Passcode (Local Browser Lock)
                </div>
                <div className="input-row">
                  <input
                    className="input"
                    type="password"
                    placeholder={ownerPasscodeHash ? 'Set new passcode' : 'Protect Owner Panel with a passcode'}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    style={{ maxWidth: 280 }}
                  />
                  <button type="button" className="btn btn-secondary sm" onClick={() => void handleSetPasscode()}>
                    {ownerPasscodeHash ? 'Update Passcode' : 'Enable Passcode'}
                  </button>
                  {ownerPasscodeHash && (
                    <button
                      type="button"
                      className="btn btn-danger sm"
                      onClick={() => {
                        onSetOwnerPasscode(null);
                        onNotify('Owner passcode removed');
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
