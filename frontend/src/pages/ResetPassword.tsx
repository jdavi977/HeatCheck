/**
 * The page the password-reset email links to.
 *
 * The link signs the user in with a short-lived recovery session (supabase-js
 * reads it from the URL on load), so this route sits OUTSIDE both route guards:
 * PublicOnly would bounce the now-signed-in user to Home, and RequireAuth would
 * send an expired link to the login page with no explanation.
 *
 *   checking   -> placeholder
 *   no session -> the link was invalid, expired or already used
 *   session    -> choose a new password
 */
import { Link, useNavigate } from 'react-router';
import { useState, type SubmitEvent } from 'react';
import { useAuth, DEFAULT_PATH } from '../auth/AuthContext';
import { updatePassword, MIN_PASSWORD_LENGTH } from '../lib/auth';
import '../styles/auth.css';

export default function ResetPassword() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting) return;

    const formData = new FormData(event.currentTarget);
    const password = String(formData.get('password'));
    setMessage('');

    if (password !== String(formData.get('confirm'))) {
      setMessage('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await updatePassword(password);
      if (result.status === 'error') {
        setMessage(result.message);
      } else {
        navigate(DEFAULT_PATH, { replace: true });
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (session === undefined) {
    return (
      <div className="auth-checking" role="status" aria-live="polite">
        Loading…
      </div>
    );
  }

  return (
    <main className="auth">
      <header className="auth__top">
        <Link className="logo" to="/">
          <span className="logo__mark">
            <span className="c1"></span>
            <span className="c3"></span>
            <span className="c2"></span>
            <span className="c4"></span>
            <span className="c2"></span>
            <span className="c4"></span>
            <span className="c3"></span>
            <span className="c4"></span>
            <span className="c1"></span>
          </span>
          <span className="logo__word">Heatmap</span>
        </Link>
      </header>

      {session === null ? (
        <>
          <div className="auth__intro">
            <h1 className="auth__title">This link has expired</h1>
            <p className="auth__lede">
              Reset links work once and only for a short time. Request a new one
              to choose your password.
            </p>
          </div>
          <Link className="btn btn--primary" to="/forgot-password">
            Send a new link
          </Link>
        </>
      ) : (
        <>
          <div className="auth__intro">
            <h1 className="auth__title">Choose a new password</h1>
          </div>

          <form
            className="form"
            id="reset-password-form"
            method="post"
            onSubmit={handleSubmit}
          >
            <div className="field">
              <label className="field__label" htmlFor="rp-password">
                New password
              </label>
              <input
                className="input"
                id="rp-password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                minLength={MIN_PASSWORD_LENGTH}
                required
              />
            </div>

            <div className="field">
              <label className="field__label" htmlFor="rp-confirm">
                Confirm new password
              </label>
              <input
                className="input"
                id="rp-confirm"
                name="confirm"
                type="password"
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                required
              />
            </div>

            <button
              className="btn btn--primary"
              type="submit"
              disabled={submitting}
            >
              Update password
            </button>
            {message && (
              <p className="form__message" role="alert">
                {message}
              </p>
            )}
          </form>
        </>
      )}
    </main>
  );
}
