/**
 * Turns express-validator results into a 400 response with clear messages.
 * Put it after the validation rules on a route:
 *
 *   router.post('/', createJobRules, validate, controller.createJob);
 *
 * Response: { error: "Job title is required; Company is required", details: [{ field, message }] }
 *
 * A rule can ask for another status by passing an object to withMessage, for example
 * .withMessage({ status: 404, message: 'Job not found' }) for an unknown :id.
 */
const { validationResult, param } = require('express-validator');
const ApiError = require('../utils/ApiError');

const textOf = (msg) => (msg && typeof msg === 'object' ? msg.message : msg);

function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array({ onlyFirstError: true }); // one message per field
  const status = errors.map((e) => e.msg?.status).find(Boolean) || 400;
  const details = errors.map((e) => ({ field: e.path, message: textOf(e.msg) }));
  // A 404 keeps the plain { error } body it always had; only real validation failures list the fields
  next(new ApiError(status, details.map((d) => d.message).join('; '), status === 400 ? details : undefined));
}

// Rules for a Mongo id in the URL. An id that cannot be one is a plain 404 with the given message.
//   router.get('/:id', protect, validate.idParam('Job not found'), validate, controller.getJob);
validate.idParam = (notFoundMessage, name = 'id') => [
  param(name).isMongoId().withMessage({ status: 404, message: notFoundMessage }),
];

module.exports = validate;
