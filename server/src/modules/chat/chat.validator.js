const { query } = require('express-validator');
const validate = require('../../middleware/validate');

// /chat/messages/:id. An id that cannot be a message id is a plain "not found".
// (/chat/rooms/:room has no rule: any room name is simply checked against the access rules, so a
// room the caller may not use is a 403 whatever it looks like.)
const messageIdParam = validate.idParam('Message not found');

// GET /chat/rooms/:room?before=<messageId>&limit=30
const historyRules = [
  query('before').optional().isMongoId().withMessage('before must be a message id'),
];

module.exports = { messageIdParam, historyRules };
