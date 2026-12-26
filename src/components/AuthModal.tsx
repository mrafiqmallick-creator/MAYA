import { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { AuthUserRecord, UserAccount } from '../types';
import { BILLING_CONFIG, isOwnerEmail } from '../config/billing';
import {
  SECURITY_QUESTIONS,
  changePasswordForUser,
  findUserByEmail,
  loginUser,
  registerUser,
  resetPasswordWithAnswer,
} from '../services/auth';

export type AuthTab = 'login' | 'register' | 'forgot' | 'change';

interface AuthModalProps {
  initialTab?: AuthTab;
  users: AuthUserRecord[];
  currentAccount: UserAccount | null;
  onClose: () => void;
  onRegisterSuccess: (record: AuthUserRecord, account: UserAccount) => void;
  onLoginSuccess: (account: UserAccount) => void;
  onUserUpdated: (updated: AuthUserRecord) => void;
  onNotify: (msg: string) => void;
}

export function AuthModal({
  initialTab = 'login',
  users,
  currentAccount,
  onClose,
  onRegisterSuccess,
  onLoginSuccess,
  onUserUpdated,
  onNotify,
}: AuthModalProps) {
  const [tab, setTab] = useState<AuthTab>(initialTab);
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  // Login fields
  const [loginEmail, setLoginEmail] = useState(currentAccount?.email ?? '');
  const [loginPass, setLoginPass] = useState('');

  // Register fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regQuestion, setRegQuestion] = useState<string>(SECURITY_QUESTIONS[0]);
  const [regAnswer, setRegAnswer] = useState('');

  // Forgot fields
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotUser, setForgotUser] = useState<AuthUserRecord | null>(null);
  const [forgotAnswer, setForgotAnswer] = useState('');
  const [forgotNewPass, setForgotNewPass] = useState('');
  const [forgotConfirm, setForgotConfirm] = useState('');

  // Change password fields
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newConfirm, setNewConfirm] = useState('');

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setError('');
    setSuccess('');
  };

  const handleLogin = async () => {
    setError('');
    setSuccess('');
    setBusy(true);
    const res = await loginUser(users, { email: loginEmail, password: loginPass });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onLoginSuccess(res.account);
    onNotify(
      isOwnerEmail(res.account.email)
        ? 'Owner signed in — Free Forever access unlocked'
        : `Welcome back, ${res.account.name}!`,
    );
    onClose();
  };

  const handleRegister = async () => {
    setError('');
    setSuccess('');
    if (regPass !== regConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    const res = await registerUser(users, {
      name: regName,
      email: regEmail,
      password: regPass,
      securityQuestion: regQuestion,
      securityAnswer: regAnswer,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onRegisterSuccess(res.record, res.account);
    onNotify(
      isOwnerEmail(res.account.email)
        ? 'Owner account registered — Free Forever access active'
        : 'Account created successfully!',
    );
    onClose();
  };

  const handleLookupForgot = () => {
    setError('');
    setSuccess('');
    const found = findUserByEmail(users, forgotEmail);
    if (!found) {
      setForgotUser(null);
      setError('No registered account found for this email in this browser.');
      return;
    }
    setForgotUser(found);
  };

  const handleResetPassword = async () => {
    if (!forgotUser) return;
    setError('');
    setSuccess('');
    if (forgotNewPass !== forgotConfirm) {
      setError('New passwords do not match.');
      return;
    }
    setBusy(true);
    const res = await resetPasswordWithAnswer(users, {
      email: forgotUser.email,
      securityAnswer: forgotAnswer,
      newPassword: forgotNewPass,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onUserUpdated(res.updatedUser);
    setSuccess('Password reset successfully! You can now sign in with your new password.');
    setLoginEmail(forgotUser.email);
    setLoginPass('');
    setForgotUser(null);
    setForgotAnswer('');
    setForgotNewPass('');
    setForgotConfirm('');
    onNotify('Password updated — please sign in');
  };

  const handleChangePassword = async () => {
    if (!currentAccount) return;
    setError('');
    setSuccess('');
    if (newPass !== newConfirm) {
      setError('New passwords do not match.');
      return;
    }
    setBusy(true);
    const res = await changePasswordForUser(users, {
      email: currentAccount.email,
      currentPassword: curPass,
      newPassword: newPass,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onUserUpdated(res.updatedUser);
    setCurPass('');
    setNewPass('');
    setNewConfirm('');
    setSuccess('Password changed successfully.');
    onNotify('Password changed');
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Account Authentication">
      <div className="modal narrow" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            {tab === 'login' && <><LogIn size={18} style={{ color: 'var(--accent)' }} /> Sign In</>}
            {tab === 'register' && <><UserPlus size={18} style={{ color: 'var(--accent)' }} /> Create Account</>}
            {tab === 'forgot' && <><KeyRound size={18} style={{ color: 'var(--accent)' }} /> Forgot Password</>}
            {tab === 'change' && <><ShieldCheck size={18} style={{ color: 'var(--accent)' }} /> Change Password</>}
          </h2>
          <button type="button" className="icon-btn sm" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {tab !== 'change' && (
            <div className="auth-tabs" role="tablist">
              <button
                id="auth-tab-login"
                type="button"
                className={tab === 'login' ? 'active' : ''}
                onClick={() => switchTab('login')}
                role="tab"
                aria-selected={tab === 'login'}
              >
                Login
              </button>
              <button
                id="auth-tab-register"
                type="button"
                className={tab === 'register' ? 'active' : ''}
                onClick={() => switchTab('register')}
                role="tab"
                aria-selected={tab === 'register'}
              >
                Register
              </button>
              <button
                id="auth-tab-forgot"
                type="button"
                className={tab === 'forgot' ? 'active' : ''}
                onClick={() => switchTab('forgot')}
                role="tab"
                aria-selected={tab === 'forgot'}
              >
                Forgot?
              </button>
            </div>
          )}

          {error && (
            <div className="status-banner error" style={{ marginBottom: 14 }}>
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="status-banner success" style={{ marginBottom: 14 }}>
              <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{success}</span>
            </div>
          )}

          {tab === 'login' && (
            <div>
              <div className="field">
                <label htmlFor="auth-login-email">Email</label>
                <input
                  id="auth-login-email"
                  className="input"
                  type="email"
                  placeholder="you@example.com"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="auth-login-pass">Password</label>
                <div className="input-row">
                  <input
                    id="auth-login-pass"
                    className="input"
                    type={showPass ? 'text' : 'password'}
                    placeholder="Enter your password"
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleLogin();
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary sm"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <button
                id="btn-auth-login-submit"
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                disabled={busy}
                onClick={() => void handleLogin()}
              >
                {busy ? 'Signing in…' : 'Sign In'}
              </button>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, fontSize: 13 }}>
                <button type="button" className="text-link-btn" onClick={() => switchTab('forgot')}>
                  Forgot password?
                </button>
                <button type="button" className="text-link-btn" onClick={() => switchTab('register')}>
                  New user? Register
                </button>
              </div>
            </div>
          )}

          {tab === 'register' && (
            <div>
              <div className="field">
                <label htmlFor="auth-reg-name">Full Name</label>
                <input
                  id="auth-reg-name"
                  className="input"
                  placeholder="e.g., Rahul Kumar"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="auth-reg-email">Email</label>
                <input
                  id="auth-reg-email"
                  className="input"
                  type="email"
                  placeholder="you@example.com"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                />
                {regEmail.trim().toLowerCase() === BILLING_CONFIG.ownerEmail.toLowerCase() && (
                  <p className="field-hint" style={{ color: 'var(--success)' }}>
                    Owner email detected — Free Forever + Approval Panel unlocked automatically.
                  </p>
                )}
              </div>
              <div className="field-two-col">
                <div className="field">
                  <label htmlFor="auth-reg-pass">Password</label>
                  <input
                    id="auth-reg-pass"
                    className="input"
                    type={showPass ? 'text' : 'password'}
                    placeholder="Min 6 chars"
                    value={regPass}
                    onChange={(e) => setRegPass(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="auth-reg-confirm">Confirm Password</label>
                  <input
                    id="auth-reg-confirm"
                    className="input"
                    type={showPass ? 'text' : 'password'}
                    placeholder="Re-enter password"
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="auth-reg-sq">Security Question (for Forgot Password)</label>
                <select
                  id="auth-reg-sq"
                  className="select"
                  value={regQuestion}
                  onChange={(e) => setRegQuestion(e.target.value)}
                >
                  {SECURITY_QUESTIONS.map((q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="auth-reg-sa">Security Answer</label>
                <input
                  id="auth-reg-sa"
                  className="input"
                  placeholder="Used only if you forget your password"
                  value={regAnswer}
                  onChange={(e) => setRegAnswer(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleRegister();
                  }}
                />
              </div>
              <button
                id="btn-auth-reg-submit"
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                disabled={busy}
                onClick={() => void handleRegister()}
              >
                {busy ? 'Creating account…' : 'Create Account'}
              </button>
            </div>
          )}

          {tab === 'forgot' && (
            <div>
              {!forgotUser ? (
                <>
                  <p className="field-hint" style={{ marginBottom: 12 }}>
                    Enter your registered email to verify your security question and reset your password.
                  </p>
                  <div className="field">
                    <label htmlFor="auth-forgot-email">Registered Email</label>
                    <input
                      id="auth-forgot-email"
                      className="input"
                      type="email"
                      placeholder="you@example.com"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleLookupForgot();
                      }}
                    />
                  </div>
                  <button
                    id="btn-auth-forgot-find"
                    type="button"
                    className="btn btn-primary"
                    style={{ width: '100%' }}
                    onClick={handleLookupForgot}
                  >
                    Find Account
                  </button>
                </>
              ) : (
                <>
                  <div className="status-banner info" style={{ marginBottom: 12 }}>
                    <span>
                      <strong>Security Question for {forgotUser.email}:</strong>
                      <br />
                      {forgotUser.securityQuestion}
                    </span>
                  </div>
                  <div className="field">
                    <label htmlFor="auth-forgot-ans">Your Answer</label>
                    <input
                      id="auth-forgot-ans"
                      className="input"
                      placeholder="Enter your saved answer"
                      value={forgotAnswer}
                      onChange={(e) => setForgotAnswer(e.target.value)}
                    />
                  </div>
                  <div className="field-two-col">
                    <div className="field">
                      <label htmlFor="auth-forgot-new">New Password</label>
                      <input
                        id="auth-forgot-new"
                        className="input"
                        type={showPass ? 'text' : 'password'}
                        placeholder="Min 6 chars"
                        value={forgotNewPass}
                        onChange={(e) => setForgotNewPass(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="auth-forgot-confirm">Confirm New</label>
                      <input
                        id="auth-forgot-confirm"
                        className="input"
                        type={showPass ? 'text' : 'password'}
                        placeholder="Repeat password"
                        value={forgotConfirm}
                        onChange={(e) => setForgotConfirm(e.target.value)}
                      />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setForgotUser(null)}
                    >
                      Back
                    </button>
                    <button
                      id="btn-auth-forgot-reset"
                      type="button"
                      className="btn btn-primary"
                      style={{ flex: 1 }}
                      disabled={busy}
                      onClick={() => void handleResetPassword()}
                    >
                      {busy ? 'Resetting…' : 'Reset Password'}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'change' && currentAccount && (
            <div>
              <div className="field">
                <label htmlFor="auth-cur-pass">Current Password</label>
                <input
                  id="auth-cur-pass"
                  className="input"
                  type={showPass ? 'text' : 'password'}
                  value={curPass}
                  onChange={(e) => setCurPass(e.target.value)}
                />
              </div>
              <div className="field-two-col">
                <div className="field">
                  <label htmlFor="auth-new-pass">New Password</label>
                  <input
                    id="auth-new-pass"
                    className="input"
                    type={showPass ? 'text' : 'password'}
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="auth-new-confirm">Confirm New</label>
                  <input
                    id="auth-new-confirm"
                    className="input"
                    type={showPass ? 'text' : 'password'}
                    value={newConfirm}
                    onChange={(e) => setNewConfirm(e.target.value)}
                  />
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                disabled={busy}
                onClick={() => void handleChangePassword()}
              >
                {busy ? 'Updating…' : 'Update Password'}
              </button>
            </div>
          )}

          <p className="field-hint" style={{ marginTop: 14, textAlign: 'center' }}>
            Passwords &amp; recovery answers are stored as salted SHA-256 hashes locally in this browser. Connect Firebase Auth for real email OTP &amp; cross-device sync.
          </p>
        </div>
      </div>
    </div>
  );
}
