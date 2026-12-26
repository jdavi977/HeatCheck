import { Link } from 'react-router';
import '../styles/auth.css';
import { useState, type SubmitEvent } from 'react';
import { logIn } from '../lib/auth';

export default function Login() {
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting) return;

    const formData = new FormData(event.currentTarget);
    setMessage('');
    setSubmitting(true);

    try {
      const loginAttempt = await logIn({
        email: String(formData.get('email')),
        password: String(formData.get('password')),
      });

      if (loginAttempt.status === 'error') {
        setMessage(loginAttempt.message);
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
        <Link className="pill-link" to="/signup">
          Sign up
        </Link>
      </header>

      <div className="auth__intro">
        <h1 className="auth__title">Welcome back</h1>
        <p className="auth__lede">
          Log in to pick up where your streaks left off.
        </p>
      </div>

      <form
        className="form"
        id="login-form"
        method="post"
        onSubmit={handleSubmit}
      >
        <div className="field">
          <label className="field__label" htmlFor="li-email">
            Email
          </label>
          <input
            className="input"
            id="li-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="li-password">
            Password
          </label>
          <input
            className="input"
            id="li-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
          <Link className="field__link" to="/forgot-password">
            Forgot password?
          </Link>
        </div>

        <button
          className="btn btn--primary"
          type="submit"
          disabled={submitting}
        >
          Log in
        </button>
        {message && (
          <p className="form__message" role="alert">
            {message}
          </p>
        )}
      </form>

      <p className="divider">New here?</p>
      <Link className="btn btn--outline" to="/signup">
        Create an account
      </Link>
    </main>
  );
}
