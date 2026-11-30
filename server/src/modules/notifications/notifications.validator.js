const validate = require('../../middleware/validate');

// /notifications/:id. An id that cannot be a notification id is a plain "not found".
const notificationIdParam = validate.idParam('Notification not found');

module.exports = { notificationIdParam };
