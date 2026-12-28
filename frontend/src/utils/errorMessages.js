/**
 * Maps technical API, network, database, or runtime errors into clear,
 * non-technical messages suitable for end users.
 */

const TECHNICAL_PATTERNS = [
  [/email not confirmed|email_not_verified/i, 'Your email address has not been verified yet. Please check your inbox or spam folder to activate your account.'],
  [/invalid login credentials|invalid grant|invalid_credentials/i, 'Incorrect email/username or password. Please check your details and try again.'],
  [/already registered|already been registered|already in use|user already exists|23505|unique constraint/i, 'An account or record with this information already exists.'],
  [/failed to fetch|networkerror|network request failed|load failed|err_connection|econnrefused|enotfound|offline/i, 'Unable to reach the server right now. Please check your internet connection or wait a moment and try again.'],
  [/timed out|timeout|aborted|503|service unavailable|warming up/i, 'The server is taking a moment to respond. Please wait a few seconds and try again.'],
  [/too many requests|rate limit|429|only request this after/i, 'Too many attempts in a short time. Please wait a moment before trying again.'],
  [/jwt|401|unauthorized|not authenticated|session expired|refresh token|auth session missing/i, 'Your sign-in session has expired. Please sign in again and retry.'],
  [/403|forbidden|row-level security|rls|permission denied|insufficient_privilege|42501/i, 'You do not have permission to perform this action. Please contact the Project Leader if access is needed.'],
  [/invalid input syntax|invalid uuid|22p02/i, 'The requested item link appears invalid or no longer exists. Please return to the Dashboard and open the project again.'],
  [/pgrst|postgres|postgrest|supabase|sql|syntax error|foreign key|23503/i, 'We could not save or load your changes right now. Please try again in a moment.'],
  [/referenceerror|typeerror|is not defined|cannot read propert|cannot set propert|unexpected token|json/i, 'Something unexpected happened on this screen. Please try again, or refresh the page if the problem continues.'],
  [/password.*weak|password.*short|at least 6 characters|at least 8 characters/i, 'Please choose a stronger password (at least 8 characters with uppercase, lowercase, number, and symbol).'],
];

const INTERNAL_LEAK_RE = /(https?:\/\/|localhost:\d+|\bhttp error\b|\berror code\b|\bpgrst\d*\b|\bpostgres\b|\bsupabase\b|\breferenceerror\b|\btypeerror\b|\bsyntaxerror\b|\bstack\b|\bat \w+ \(|\.jsx?:|\bsql\b|\bcolumn \w+|\brelation ["'`]|\bconstraint\b|\bis not defined\b|\bcannot read\b|\buuid\b)/i;

/**
 * Return a non-technical message safe to show to any user.
 */
export function toFriendlyError(err, fallback = 'Something went wrong. Please try again.') {
  const raw = typeof err === 'string'
    ? err
    : (err?.message || err?.error_description || err?.msg || '');
  const trimmed = String(raw || '').trim();
  if (!trimmed) return fallback;

  for (const [pattern, friendly] of TECHNICAL_PATTERNS) {
    if (pattern.test(trimmed)) {
      return friendly;
    }
  }

  // Reject anything that still looks like an internal/developer error string
  if (INTERNAL_LEAK_RE.test(trimmed) || trimmed.length > 220) {
    return fallback;
  }

  return trimmed;
}
