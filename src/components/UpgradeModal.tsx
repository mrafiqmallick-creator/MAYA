import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  ExternalLink,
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
  isValidEmail,
  isValidUtr,
  normalizeEmail,
} from '../config/billing';
import { createOrderRef, getLatestRequestForEmail } from '../services/billing';

interface UpgradeModalProps {
  account: UserAccount | null;
  plan: PlanTier;
  requests: PaymentRequest[];
  usage: DailyUsage;
  reason?: string | null;
  onClose: () => void;
  onSignIn: (account: UserAccount) => void;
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
  onSignIn,
  onSignOut,
  onSubmitPaymentRequest,
  onOpenOwnerPanel,
  onNotify,
}: UpgradeModalProps) {
  const [emailInput, setEmailInput] = useState(account?.email ?? '');
  const [nameInput, setNameInput] = useState(account?.name ?? '');
  const [authError, setAuthError] = useState('');

  const [orderRef] = useState(() => createOrderRef());
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [payerName, setPayerName] = useState(account?.name ?? '');
  const [utrInput, setUtrInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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
  }, [upiUri]);

  const latestReq = useMemo(
    () => getLatestRequestForEmail(requests, account?.email),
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

  const handleSignInSubmit = () => {
    const cleanEmail = normalizeEmail(emailInput);
    if (!isValidEmail(cleanEmail)) {
      setAuthError('Please enter a valid email address.');
      return;
    }
    const cleanName = nameInput.trim() || cleanEmail.split('@')[0];
    setAuthError('');
    setPayerName(cleanName);
    onSignIn({ email: cleanEmail, name: cleanName, signedInAt: Date.now() });
    if (isOwnerEmail(cleanEmail)) {
      onNotify('Owner account verified — Free Lifetime access unlocked');
    } else {
      onNotify(`Signed in as ${cleanEmail}`);
    }
  };

  const handlePaymentSubmit = () => {
    if (!account) {
      setSubmitError('Please sign in with your email first.');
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

          {/* Account bar */}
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
                            ? 'Lifetime Premium'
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
                  <button type="button" className="btn btn-secondary sm" onClick={onSignOut}>
                    Switch Email
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>
                  Sign in with your email to link your plan
                </div>
                <p className="field-hint" style={{ marginBottom: 12 }}>
                  Owner (<code>{BILLING_CONFIG.ownerEmail}</code>) automatically gets free forever access &amp; approval controls.
                </p>
                <div className="account-signin-grid">
                  <input
                    id="billing-email-input"
                    className="input"
                    type="email"
                    placeholder="your@email.com"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSignInSubmit();
                    }}
                  />
                  <input
                    id="billing-name-input"
                    className="input"
                    placeholder="Your name (optional)"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSignInSubmit();
                    }}
                  />
                  <button id="btn-billing-signin" type="button" className="btn btn-primary" onClick={handleSignInSubmit}>
                    Continue
                  </button>
                </div>
                {authError && (
                  <div style={{ color: 'var(--danger)', fontSize: 12.5, marginTop: 8 }}>{authError}</div>
                )}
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

            <div className={`plan-card premium ${plan !== 'free' ? 'current' : ''}`}>
              <div className="plan-card-head">
                <div>
                  <div className="plan-name">Lifetime Premium</div>
                  <div className="plan-price">
                    <strong>₹{BILLING_CONFIG.premiumPriceInr}</strong> <span>one-time · lifetime</span>
                  </div>
                </div>
                {plan !== 'free' ? (
                  <span className="plan-pill lifetime">Active</span>
                ) : (
                  <span className="model-tier-tag">No renewal</span>
                )}
              </div>
              <ul className="plan-features">
                <li><strong>Unlimited</strong> daily chat &amp; messages</li>
                <li><strong>MAYA 2.5 Pro</strong> + Deep Thinking mode</li>
                <li><strong>Deep Research</strong> &amp; Google Search Grounding</li>
                <li><strong>Unlimited</strong> Image Studio &amp; Custom Gems</li>
                <li><strong>Unlimited</strong> Canvas AI Refine &amp; Saved Info</li>
                <li><strong>JSON, PDF Print &amp; Full Backup</strong> export</li>
              </ul>
            </div>
          </div>

          {/* Status-specific section */}
          {plan === 'owner' && (
            <div className="status-banner success" style={{ marginTop: 18 }}>
              <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Owner Free Access Active ({BILLING_CONFIG.ownerEmail})</strong>
                <div style={{ marginTop: 2 }}>
                  Aapko lifetime sabhi Premium features free hain. UPI payment requests verify &amp; approve karne ke liye <strong>Owner Approvals</strong> panel kholein.
                </div>
              </div>
            </div>
          )}

          {plan === 'lifetime' && (
            <div className="status-banner success" style={{ marginTop: 18 }}>
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Lifetime Premium Approved!</strong>
                <div style={{ marginTop: 2 }}>
                  Thank you! Your account has permanent access to all MAYA Pro features.
                  {latestReq?.utr && (
                    <> Verified UTR: <code>{latestReq.utr}</code></>
                  )}
                </div>
              </div>
            </div>
          )}

          {plan === 'free' && latestReq?.status === 'pending' && (
            <div className="status-banner warn" style={{ marginTop: 18 }}>
              <Clock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ flex: 1 }}>
                <strong>Payment Pending Owner Approval</strong>
                <div style={{ marginTop: 4, lineHeight: 1.5 }}>
                  Order <code>{latestReq.orderRef}</code> · UTR <code>{latestReq.utr}</code> · ₹{latestReq.amountInr} to <code>{latestReq.upiId}</code>.
                  <br />
                  <em>No fake unlock:</em> Premium unlocks only after <strong>{BILLING_CONFIG.ownerEmail}</strong> verifies the payment in their UPI app and clicks Approve.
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

          {/* Real India UPI Payment Section (when Free & not currently pending) */}
          {plan === 'free' && latestReq?.status !== 'pending' && (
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
                  Original India UPI Payment — ₹{BILLING_CONFIG.premiumPriceInr} Lifetime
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
                  <p className="field-hint">
                    Copy the exact 12-digit UTR from PhonePe / GPay / Paytm receipt after paying ₹99.
                  </p>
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
                  Submit UTR for Owner Approval
                </button>

                <p className="field-hint" style={{ marginTop: 10 }}>
                  <strong>Zero Fake Payment:</strong> Submitting a UTR does <em>not</em> unlock Premium automatically. Access activates only after <code>{BILLING_CONFIG.ownerEmail}</code> verifies receipt on <code>{BILLING_CONFIG.upiId}</code>.
                </p>
              </div>
            </div>
          )}

          <div className="status-banner info" style={{ marginTop: 16, marginBottom: 0 }}>
            <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span style={{ fontSize: 12.5 }}>
              <strong>Security note:</strong> Currently this runs in local browser storage (single-device). For real multi-user production payments across phones/PCs, connect Firebase Auth + Firestore (or Razorpay/Cashfree webhook verification) so approvals and ownership are enforced server-side.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
