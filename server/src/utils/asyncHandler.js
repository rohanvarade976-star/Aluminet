/**
 * Wraps an async route handler so a rejected promise or a thrown error reaches Express's error
 * handling (middleware/errorHandler.js) instead of becoming an unhandled rejection.
 *
 *   router.get('/:id', protect, asyncHandler(async (req, res) => { ... }));
 */
const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

module.exports = asyncHandler;
