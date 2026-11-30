/**
 * Central error handler: every error ends up as { error: "<message>" } with an HTTP status.
 *
 *   - status: err.statusCode (ApiError) or err.status (body-parser, multer wrappers), default 500
 *   - 4xx: the error's own message is shown (it is meant for the client)
 *   - 5xx: the real message in development; "Internal server error" in production (unless it is an ApiError)
 *   - the stack trace is only ever logged on the server, never sent
 */
const isProduction = () => process.env.NODE_ENV === 'production';

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err.headers) res.set(err.headers); // for example Retry-After on a 429
  const status = Number(err.statusCode || err.status) || 500;
  const serverError = status >= 500;

  // Server faults get the full stack in the log; expected 4xx errors only a one-line note, and only in development
  if (serverError) console.error(err.stack || err);
  else if (!isProduction() && process.env.NODE_ENV !== 'test') console.warn(`${status} ${err.message}`);

  // An ApiError's message is written for the client, so it is shown even for a 5xx
  const message = serverError && isProduction() && err.name !== 'ApiError'
    ? 'Internal server error'
    : (err.message || 'Internal server error');

  const body = { error: message };
  if (err.details !== undefined && !serverError) body.details = err.details;

  res.status(status).json(body);
}

module.exports = errorHandler;
