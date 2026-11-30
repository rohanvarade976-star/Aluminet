/**
 * An error with an HTTP status, meant to be thrown from controllers and services and turned into a
 * JSON response by middleware/errorHandler.js.
 *
 *   throw new ApiError(404, 'Job not found');
 *   throw ApiError.badRequest('Search needs at least 2 characters');
 *
 * Its message is always safe to show to the client.
 */
class ApiError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    if (details !== undefined) this.details = details;
    Error.captureStackTrace?.(this, ApiError);
  }

  static badRequest(message = 'Bad request', details) { return new ApiError(400, message, details); }
  static unauthorized(message = 'Unauthorized') { return new ApiError(401, message); }
  static forbidden(message = 'Access denied') { return new ApiError(403, message); }
  static notFound(message = 'Not found') { return new ApiError(404, message); }
  static conflict(message = 'Conflict') { return new ApiError(409, message); }
}

module.exports = ApiError;
