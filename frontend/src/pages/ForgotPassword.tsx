import { Link } from 'react-router';
import { useState, type SubmitEvent } from 'react';
import { requestPasswordReset } from '../lib/auth';
import '../styles/auth.css';

// Where the emailed link lands. Includes Vite's base path (e.g. /HeatCheck/).
// This exact URL must be in Supabase's allowed redirect URLs.
const RESET_URL = `${window.location.origin}${import.meta.env.BASE_URL}reset-password`;

export default function ForgotPassword() {
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting) return;

    const formData = new FormData(event.currentTarget);
    setMessage('');
    setSubmitting(true);

    try {
      const result = await requestPasswordReset({
        email: String(formData.get('email')),
        redirectTo: RESET_URL,
      });

      if (result.status === 'error') {
        setMessage(result.message);
      } else {
        // Same wording either way: never reveal whether the account exists.
        setMessage(
          "If an account exists for that email, we've sent a link to reset your password.",
        );
      }
    } finally {
      setSubmitting(false);
    }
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
        <Link className="pill-link" to="/login">
          Log in
        </Link>
      </header>

      <div className="auth__intro">
        <h1 className="auth__title">Forgot your password?</h1>
        <p className="auth__lede">
          Enter your email and we'll send you a link to choose a new one.
        </p>
      </div>

      <form
        className="form"
        id="forgot-password-form"
        method="post"
        onSubmit={handleSubmit}
      >
        <div className="field">
          <label className="field__label" htmlFor="fp-email">
            Email
          </label>
          <input
            className="input"
            id="fp-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
        </div>

        <button
          className="btn btn--primary"
          type="submit"
          disabled={submitting}
        >
          Send reset link
        </button>
        {message && (
          <p className="form__message" role="alert">
            {message}
          </p>
        )}
      </form>
    </main>
  );
}
