import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  Smartphone,
  User,
  X,
} from 'lucide-react';
import type { DailyUsage, PaymentRequest, PlanTier, UserAccount } from '../types';
import {
  BILLING_CONFIG,
  buildUpiPaymentUri,
  isOwnerEmail,
  isValidUtr,
} from '../config/billing';
import {
  createOrderRef,
  getApprovedRequestForEmail,
  getLatestRequestForEmail,
} from '../services/billing';
import { triggerDownload } from '../utils/files';

interface UpgradeModalProps {
  account: UserAccount | null;
  plan: PlanTier;
  requests: PaymentRequest[];
  usage: DailyUsage;
  reason?: string | null;
  onClose: () => void;
  onOpenAuth: (tab: 'login' | 'register' | 'forgot' | 'change') => void;
  onSignOut: () => void;
  onSubmitPaymentRequest: (data: {
    email: string;
    payerName: string;
    orderRef: string;
    utr: string;
    note?: string;
  }) => { ok: boolean; error?: string };
  onOpenOwnerPanel: () => void;
  onNotify: (msg: string) => void;
}

export function UpgradeModal({
  account,
  plan,
  requests,
  usage,
  reason,
  onClose,
  onOpenAuth,
  onSignOut,
  onSubmitPaymentRequest,
  onOpenOwnerPanel,
  onNotify,
}: UpgradeModalProps) {
  const [orderRef] = useState(() => createOrderRef());
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [payerName, setPayerName] = useState(account?.name ?? '');
  const [utrInput, setUtrInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const isLifetimeLocked = plan === 'lifetime' || plan === 'owner';

  const upiUri = useMemo(
    () =>
      buildUpiPaymentUri({
        orderRef,
        amountInr: BILLING_CONFIG.premiumPriceInr,
        note: `MAYA Lifetime ${orderRef}`,
      }),
    [orderRef],
  );

  useEffect(() => {
    if (isLifetimeLocked) return;
    let active = true;
    QRCode.toDataURL(upiUri, {
      width: 220,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [upiUri, isLifetimeLocked]);

  const latestReq = useMemo(
    () => getLatestRequestForEmail(requests, account?.email),
    [requests, account?.email],
  );
  const approvedReq = useMemo(
    () => getApprovedRequestForEmail(requests, account?.email),
    [requests, account?.email],
  );

  const copyValue = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      onNotify(`${label} copied`);
      setTimeout(() => setCopiedKey(null), 1400);
    } catch {
      onNotify(`Could not copy ${label}`);
    }
  };

  const handlePaymentSubmit = () => {
    if (isLifetimeLocked) {
      setSubmitError('Already purchased — Lifetime Premium cannot be bought twice.');
      return;
    }
    if (!account) {
      setSubmitError('Please login or register first.');
      return;
    }
    if (!payerName.trim()) {
      setSubmitError('Enter the payer name shown in your UPI app.');
      return;
    }
    if (!isValidUtr(utrInput)) {
      setSubmitError('Enter a valid 12-digit numeric UPI UTR / Reference Number.');
      return;
    }
    setSubmitError('');
    const res = onSubmitPaymentRequest({
      email: account.email,
      payerName: payerName.trim(),
      orderRef,
      utr: utrInput.trim(),
      note: noteInput.trim(),
    });
    if (!res.ok) {
      setSubmitError(res.error || 'Could not submit request.');
      return;
    }
    setUtrInput('');
    setNoteInput('');
    onNotify('Payment submitted — awaiting owner approval');
  };

  const handleDownloadReceipt = () => {
    if (!approvedReq) return;
    const text = [
      'MAYA AI — LIFETIME PREMIUM RECEIPT',
      '===================================',
      `Status: VERIFIED & PERMANENT (No renewal)`,
      `Order Ref: ${approvedReq.orderRef}`,
      `Account Email: ${approvedReq.email}`,
      `Payer Name: ${approvedReq.payerName}`,
      `Amount Paid: ₹${approvedReq.amountInr} INR`,
      `Paid To UPI: ${approvedReq.upiId}`,
      `Verified UTR: ${approvedReq.utr}`,
      `Approved By: ${approvedReq.reviewedBy || BILLING_CONFIG.ownerEmail}`,
      `Approved On: ${new Date(approvedReq.reviewedAt || approvedReq.createdAt).toLocaleString()}`,
      '',
      'Note: One-time lifetime license. Re-purchase is permanently locked.',
    ].join('\n');
    triggerDownload(`maya-receipt-${approvedReq.orderRef}.txt`, text);
    onNotify('Receipt downloaded');
  };

  const mailtoOwnerHref = latestReq
    ? `mailto:${BILLING_CONFIG.ownerEmail}?subject=${encodeURIComponent(
        `MAYA Lifetime Payment Approval — ${latestReq.orderRef}`,
      )}&body=${encodeURIComponent(
        `Hello Owner,\n\nI have paid ₹${latestReq.amountInr} to ${latestReq.upiId} for MAYA Lifetime Premium.\n\nEmail: ${latestReq.email}\nName: ${latestReq.payerName}\nOrder Ref: ${latestReq.orderRef}\n12-digit UTR: ${latestReq.utr}\n\nPlease verify and approve my access.\nThank you!`,
      )}`
    : `mailto:${BILLING_CONFIG.ownerEmail}`;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="MAYA Plans & UPI Payment">
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            <Crown size={19} style={{ color: 'var(--amber)' }} />
            MAYA Plans &amp; Lifetime Premium
          </h2>
          <button type="button" className="icon-btn sm" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {reason && plan === 'free' && (
            <div className="status-banner warn">
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{reason}</span>
            </div>
          )}

          {/* Account Card */}
          <div className="account-card">
            {account ? (
              <div className="account-card-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <div className="account-avatar">
                    <User size={18} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span>{account.name}</span>
                      <span className={`plan-pill ${plan}`}>
                        {plan === 'owner'
                          ? 'Owner · Free Forever'
                          : plan === 'lifetime'
                            ? 'Lifetime Active (Permanent)'
                            : 'Free Plan'}
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {account.email}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {isOwnerEmail(account.email) && (
                    <button
                      id="btn-open-owner-from-upgrade"
                      type="button"
                      className="btn btn-primary sm"
                      onClick={() => {
                        onClose();
                        onOpenOwnerPanel();
                      }}
                    >
                      <ShieldCheck size={14} /> Owner Approvals
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary sm"
                    onClick={() => onOpenAuth('change')}
                  >
                    Password
                  </button>
                  <button type="button" className="btn btn-secondary sm" onClick={onSignOut}>
                    Logout
                  </button>
                </div>
              </div>
            ) : (
              <div className="account-card-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>
                    Login or Register to link your plan
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                    Ek baar ₹99 Lifetime plan approve ho jaane ke baad dobara kabhi buy nahi karna padega.
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    id="btn-upgrade-login"
                    type="button"
                    className="btn btn-secondary sm"
                    onClick={() => onOpenAuth('login')}
                  >
                    <LogIn size={14} /> Login
                  </button>
                  <button
                    id="btn-upgrade-register"
                    type="button"
                    className="btn btn-primary sm"
                    onClick={() => onOpenAuth('register')}
                  >
                    Register
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Plan Comparison Cards */}
          <div className="plan-grid">
            <div className={`plan-card ${plan === 'free' ? 'current' : ''}`}>
              <div className="plan-card-head">
                <div>
                  <div className="plan-name">Free Plan</div>
                  <div className="plan-price">
                    <strong>₹0</strong> <span>forever</span>
                  </div>
                </div>
                {plan === 'free' && <span className="model-tier-tag">Current</span>}
              </div>
              <ul className="plan-features">
                <li>{BILLING_CONFIG.freeLimits.dailyMessages} chat messages / day ({usage.messages} used today)</li>
                <li>MAYA 2.5 Flash &amp; 2.0 Flash models</li>
                <li>6 built-in Gems &amp; Prompt Library</li>
                <li>{BILLING_CONFIG.freeLimits.dailyImages} Image Studio generations / day ({usage.images} used)</li>
                <li>Up to {BILLING_CONFIG.freeLimits.maxMemories} Saved Info facts</li>
                <li>Markdown chat export</li>
              </ul>
            </div>

            <div className={`plan-card premium ${isLifetimeLocked ? 'current' : ''}`}>
              <div className="plan-card-head">
                <div>
                  <div className="plan-name">Lifetime Premium</div>
                  <div className="plan-price">
                    <strong>₹{BILLING_CONFIG.premiumPriceInr}</strong> <span>one-time · never again</span>
                  </div>
                </div>
                {isLifetimeLocked ? (
                  <span className="plan-pill lifetime">
                    <Lock size={11} /> Purchased
                  </span>
                ) : (
                  <span className="model-tier-tag">One-Time Only</span>
                )}
              </div>
              <ul className="plan-features">
                <li><strong>AI Assistant Pro</strong> (Email, Study, Code, Business, Hinglish)</li>
                <li><strong>Autonomous AI Agent</strong> (Multi-step Goal Planner &amp; Executor)</li>
                <li><strong>Unlimited</strong> daily chat &amp; <strong>MAYA 2.5 Pro</strong></li>
                <li><strong>Deep Research</strong> &amp; Google Search Grounding</li>
                <li><strong>Unlimited</strong> Image Studio, Custom Gems &amp; Canvas AI</li>
                <li><strong>JSON, PDF Print &amp; Full Backup</strong> export</li>
              </ul>
            </div>
          </div>

          {/* Permanent lock status for Owner */}
          {plan === 'owner' && (
            <div className="status-banner success" style={{ marginTop: 18 }}>
              <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Owner Free Access Permanently Active ({BILLING_CONFIG.ownerEmail})</strong>
                <div style={{ marginTop: 2 }}>
                  Payment disabled — Owner ko AI Assistant, AI Agent aur sabhi Premium features free forever hain.
                </div>
              </div>
            </div>
          )}

          {/* Permanent lock status for Lifetime buyers — NO re-purchase allowed */}
          {plan === 'lifetime' && (
            <div className="status-banner success" style={{ marginTop: 18, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Already Purchased — Lifetime Active (Permanent)</strong>
                  <div style={{ marginTop: 2 }}>
                    Aapka ₹99 Lifetime plan permanently locked hai — <strong>dobara payment karne ki zaroorat nahi aur re-purchase disabled hai.</strong>
                    {approvedReq && (
                      <>
                        <br />
                        Order <code>{approvedReq.orderRef}</code> · Verified UTR: <code>{approvedReq.utr}</code>
                      </>
                    )}
                  </div>
                </div>
              </div>
              {approvedReq && (
                <button type="button" className="btn btn-secondary sm" onClick={handleDownloadReceipt}>
                  <Download size={14} /> Receipt
                </button>
              )}
            </div>
          )}

          {/* Pending approval lock — NO duplicate submission */}
          {plan === 'free' && latestReq?.status === 'pending' && (
            <div className="status-banner warn" style={{ marginTop: 18 }}>
              <Clock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ flex: 1 }}>
                <strong>Payment Pending Owner Approval (Re-payment locked)</strong>
                <div style={{ marginTop: 4, lineHeight: 1.5 }}>
                  Order <code>{latestReq.orderRef}</code> · UTR <code>{latestReq.utr}</code> · ₹{latestReq.amountInr} to <code>{latestReq.upiId}</code>.
                  <br />
                  <em>No fake unlock:</em> Premium activates permanently only after <strong>{BILLING_CONFIG.ownerEmail}</strong> verifies receipt on <code>{latestReq.upiId}</code>.
                </div>
                <div style={{ marginTop: 10 }}>
                  <a href={mailtoOwnerHref} className="btn btn-secondary sm" style={{ textDecoration: 'none' }}>
                    <Mail size={14} /> Notify Owner ({BILLING_CONFIG.ownerEmail})
                  </a>
                </div>
              </div>
            </div>
          )}

          {plan === 'free' && latestReq?.status === 'rejected' && (
            <div className="status-banner error" style={{ marginTop: 18 }}>
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Previous payment request was rejected</strong>
                <div style={{ marginTop: 2 }}>
                  UTR <code>{latestReq.utr}</code> — {latestReq.rejectReason || 'Payment not found on UPI statement. Please verify your UTR and submit again.'}
                </div>
              </div>
            </div>
          )}

          {/* Real UPI QR Checkout — hidden permanently once Lifetime or Owner or Pending */}
          {!isLifetimeLocked && latestReq?.status !== 'pending' && (
            <div className="upi-checkout">
              <div className="upi-qr-col">
                <div className="upi-qr-frame">
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt={`UPI QR for ${BILLING_CONFIG.upiId} amount ₹${BILLING_CONFIG.premiumPriceInr}`} />
                  ) : (
                    <div className="upi-qr-fallback">Generating QR…</div>
                  )}
                </div>
                <div className="upi-qr-caption">
                  Scan with PhonePe, GPay, Paytm, or BHIM
                </div>
                <a href={upiUri} className="btn btn-primary sm" style={{ width: '100%', textDecoration: 'none' }}>
                  <Smartphone size={15} /> Pay ₹{BILLING_CONFIG.premiumPriceInr} via UPI App
                  <ExternalLink size={13} />
                </a>
              </div>

              <div className="upi-details-col">
                <div className="upi-section-title">
                  Original India UPI — ₹{BILLING_CONFIG.premiumPriceInr} One-Time Forever
                </div>

                <div className="upi-meta-row">
                  <span className="upi-meta-label">UPI ID</span>
                  <div className="upi-meta-val">
                    <code>{BILLING_CONFIG.upiId}</code>
                    <button
                      type="button"
                      className="btn btn-secondary sm"
                      onClick={() => void copyValue('upi', BILLING_CONFIG.upiId, 'UPI ID')}
                    >
                      {copiedKey === 'upi' ? <Check size={13} /> : <Copy size={13} />} Copy
                    </button>
                  </div>
                </div>

                <div className="upi-meta-row">
                  <span className="upi-meta-label">Amount</span>
                  <div className="upi-meta-val">
                    <strong>₹{BILLING_CONFIG.premiumPriceInr} INR</strong>
                    <span className="model-tier-tag">Order {orderRef}</span>
                  </div>
                </div>

                <div className="upi-form-divider" />

                <div className="field" style={{ marginBottom: 10 }}>
                  <label htmlFor="upi-payer-name">Payer Name (as on UPI app)</label>
                  <input
                    id="upi-payer-name"
                    className="input"
                    placeholder="e.g., Rahul Kumar"
                    value={payerName}
                    onChange={(e) => setPayerName(e.target.value)}
                  />
                </div>

                <div className="field" style={{ marginBottom: 10 }}>
                  <label htmlFor="upi-utr-input">12-Digit UTR / Transaction Reference Number</label>
                  <input
                    id="upi-utr-input"
                    className="input"
                    inputMode="numeric"
                    maxLength={12}
                    placeholder="e.g., 436128901234"
                    value={utrInput}
                    onChange={(e) => setUtrInput(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  />
                </div>

                <div className="field" style={{ marginBottom: 12 }}>
                  <label htmlFor="upi-note-input">Note (optional)</label>
                  <input
                    id="upi-note-input"
                    className="input"
                    placeholder="Any message for owner"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                  />
                </div>

                {submitError && (
                  <div className="status-banner error" style={{ marginBottom: 10 }}>
                    <span>{submitError}</span>
                  </div>
                )}

                <button
                  id="btn-submit-utr"
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  disabled={!account || utrInput.length !== 12}
                  onClick={handlePaymentSubmit}
                >
                  {account ? 'Submit UTR for Owner Approval' : 'Login / Register First'}
                </button>
              </div>
            </div>
          )}

          <div className="status-banner info" style={{ marginTop: 16, marginBottom: 0 }}>
            <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span style={{ fontSize: 12.5 }}>
              <strong>Security note:</strong> Local browser storage mode (single device). For real cross-device Auth, email password reset links, and tamper-proof payment locks across phones/PCs, connect Firebase Auth + Firestore.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
