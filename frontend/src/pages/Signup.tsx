import { Link } from 'react-router';
import { useState, type SubmitEvent } from 'react';
import { signUp, MIN_PASSWORD_LENGTH } from '../lib/auth';
import '../styles/auth.css';

export default function Signup() {
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting) return;

    const formData = new FormData(event.currentTarget);
    setMessage('');
    setSubmitting(true);

    try {
      const signUpAttempt = await signUp({
        email: String(formData.get('email')),
        password: String(formData.get('password')),
        name: String(formData.get('name')),
      });

      if (signUpAttempt.status === 'error') {
        setMessage(signUpAttempt.message);
      } else if (signUpAttempt.status === 'confirm_email') {
        setMessage('Check your email to confirm your account.');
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
        <h1 className="auth__title">Watch your habits heat{' '}up.</h1>
        <p className="auth__lede">
          Track daily, weekly and monthly goals on a heatmap — and let a friend
          keep you honest.
        </p>
      </div>

      <form
        className="form"
        id="signup-form"
        method="post"
        onSubmit={handleSubmit}
      >
        <div className="field">
          <label className="field__label" htmlFor="su-name">
            Name
          </label>
          <input
            className="input"
            id="su-name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="What friends call you"
            required
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="su-email">
            Email
          </label>
          <input
            className="input"
            id="su-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="su-password">
            Password
          </label>
          <input
            className="input"
            id="su-password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            minLength={MIN_PASSWORD_LENGTH}
            required
          />
        </div>

        <button
          className="btn btn--primary"
          type="submit"
          disabled={submitting}
        >
          Create account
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
