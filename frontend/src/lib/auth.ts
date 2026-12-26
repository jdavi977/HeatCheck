/**
 * lib/auth.ts - the auth module (service layer).
 *
 * CONTRACT
 *   signUp({ email, password, name, redirectTo? })            -> AuthResult
 *   logIn({ email, password })                                -> AuthResult
 *   requestPasswordReset({ email, redirectTo })               -> AuthResult
 *                                    ('confirm_email' on success: "check your email")
 *   updatePassword(password)                                  -> AuthResult
 *                                    ('signed_in' on success; needs a session, e.g. the
 *                                     recovery session from the reset link)
 *
 *   AuthResult is exactly one of:
 *     { status: 'signed_in' }              user is signed in (session exists)
 *     { status: 'confirm_email' }          account created or already exists, but
 *                                          there is no session yet; ask the user to
 *                                          check their email
 *     { status: 'error', message: string } friendly text, safe to show the user
 *
 * RULES
 *   - Never throws. Every failure comes back as { status: 'error' }.
 *   - Knows about Supabase only. No React, no routing.
 *     The page decides where to navigate. The one browser API used is Intl,
 *     to read the user's timezone at sign-up.
 *   - The database trigger (handle_new_user) creates the profiles row from the
 *     user metadata sent below. This module never writes to the database; it
 *     only calls display_name_available to check the name is free.
 *   - Validation here is a sanity check only. The real authority on password
 *     rules is the Supabase Auth settings. Keep MIN_PASSWORD_LENGTH in sync with
 *     the "Minimum password length" setting in the dashboard.
 *   - Uses the publishable key client only. Never import a secret key here.
 */
import type { AuthError } from '@supabase/supabase-js';
// ASSUMPTION: supabase.ts exports the client as a named export called `supabase`.
// If yours is a default export or has another name, change this one line.
import { supabase } from './supabase';

export const MIN_PASSWORD_LENGTH = 8;
const MAX_NAME_LENGTH = 50;
const MAX_PASSWORD_BYTES = 72;

export type AuthResult =
  | { status: 'signed_in' }
  | { status: 'confirm_email' }
  | { status: 'error'; message: string };

export interface SignUpInput {
  email: string;
  password: string;
  /** Display name. Required: blank after trimming is an error. */
  name: string;
  /** Where the confirmation link sends the user. Must be an allowed redirect URL. */
  redirectTo?: string;
}

export interface LogInInput {
  email: string;
  password: string;
}

export interface PasswordResetInput {
  email: string;
  /** The page the reset link opens. Must be an allowed redirect URL. */
  redirectTo: string;
}

const GENERIC_ERROR = 'Something went wrong. Please try again.';

/** Turn a Supabase AuthError into text that is safe to show to a user. */
function friendlyMessage(error: AuthError): string {
  switch (error.code) {
    case 'weak_password':
      return `Please choose a stronger password (at least ${MIN_PASSWORD_LENGTH} characters).`;
    case 'user_already_exists':
      return 'An account with that email may already exist. Try logging in instead.';
    case 'invalid_credentials':
      // Deliberately vague: do not reveal whether the email exists.
      return 'Invalid email or password.';
    case 'email_not_confirmed':
      return 'Please confirm your email address before logging in.';
    case 'same_password':
      return 'Your new password must be different from your old one.';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return GENERIC_ERROR;
  }
}

function fail(message: string): AuthResult {
  return { status: 'error', message };
}

export async function signUp(input: SignUpInput): Promise<AuthResult> {
  const email = input.email.trim();

  const problem = emailVerification(email);
  if (problem !== null) return fail(problem);

  const passwordIssue = passwordProblem(input.password);
  if (passwordIssue !== null) return fail(passwordIssue);

  const name = input.name.trim();

  if (!name) return fail('Please enter your name.');
  if (name.length > MAX_NAME_LENGTH) {
    return fail(`Name must be ${MAX_NAME_LENGTH} characters or fewer.`);
  }

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  try {
    // Names are unique (see the display_name_available function). Checked first so the user gets
    // a clear message; if someone takes the name in between, signUp fails with GENERIC_ERROR.
    const { data: available, error: nameError } = await supabase.rpc(
      'display_name_available',
      { p_name: name },
    );
    if (nameError) return fail(GENERIC_ERROR);
    if (!available) return fail('That name is taken. Please choose another.');

    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        // These keys are read by the handle_new_user trigger. Keep them in sync.
        data: {
          display_name: name,
          timezone: timezone,
        },
        emailRedirectTo: input.redirectTo,
      },
    });

    if (error) return fail(friendlyMessage(error));

    // With "Confirm email" on, a user comes back but session is null. For an
    // already-registered email Supabase returns an obfuscated user the same way,
    // so we show the same message and never reveal whether the account existed.
    return data.session ? { status: 'signed_in' } : { status: 'confirm_email' };
  } catch {
    return fail(GENERIC_ERROR);
  }
}

export async function logIn(input: LogInInput): Promise<AuthResult> {
  const email = input.email.trim();

  const problem = emailVerification(email);
  if (problem !== null) return fail(problem);

  const password = input.password;
  if (!password) return fail('Please enter your password.');

  try {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: password,
    });
    if (error) return fail(friendlyMessage(error));
    return { status: 'signed_in' };
  } catch {
    return fail(GENERIC_ERROR);
  }
}

export async function requestPasswordReset(
  input: PasswordResetInput,
): Promise<AuthResult> {
  const email = input.email.trim();

  const problem = emailVerification(email);
  if (problem !== null) return fail(problem);

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: input.redirectTo,
    });
    if (error) return fail(friendlyMessage(error));
    // Supabase answers the same whether or not the email has an account, so the
    // page must word its message the same way ("if an account exists...").
    return { status: 'confirm_email' };
  } catch {
    return fail(GENERIC_ERROR);
  }
}

export async function updatePassword(password: string): Promise<AuthResult> {
  const problem = passwordProblem(password);
  if (problem !== null) return fail(problem);

  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return fail(friendlyMessage(error));
    return { status: 'signed_in' };
  } catch {
    return fail(GENERIC_ERROR);
  }
}

function passwordProblem(password: string) {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) {
    return 'Password is too long.';
  }
  return null;
}

function emailVerification(email: string) {
  // catches ""
  if (!email) return 'Please enter your email address.';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Please enter a valid email address.';
  }
  return null;
}
