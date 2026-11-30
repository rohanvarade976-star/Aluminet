const validate = require('../../middleware/validate');

// /achievements/:userId. An id that cannot be a user id is a plain "not found".
const userIdParam = validate.idParam('User not found', 'userId');

module.exports = { userIdParam };
