// Multer setup for verification documents. They are saved to uploads/private, which is never served
// statically. Upload problems (wrong type, too big) become clear 400 responses instead of a 500.
const multer = require('multer');
const { PRIVATE_DIR } = require('../../utils/uploadPaths');

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

// multer v2 API
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, PRIVATE_DIR),
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9.]/g, '_');
    cb(null, `${Date.now()}-${safe}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (ALLOWED_TYPES.includes(file.mimetype)) cb(null, true);
  else cb(Object.assign(new Error('Only JPG, PNG and PDF files are allowed'), { status: 400 }), false);
};

const upload = multer({ storage, fileFilter, limits: { fileSize: MAX_FILE_BYTES } }).fields([
  { name: 'collegeId', maxCount: 1 },
  { name: 'degree', maxCount: 1 },
  { name: 'offerLetter', maxCount: 1 },
]);

const uploadMiddleware = (req, res, next) => {
  upload(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Each file must be 10 MB or smaller' });
    if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
    return res.status(err.status || 500).json({ error: err.message });
  });
};

module.exports = { uploadMiddleware };
