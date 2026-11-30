// Multer setup for resumes. They are saved to uploads/private, which is never served statically.
// Upload problems (wrong type, too big) become clear 400 responses instead of a 500.
const multer = require('multer');
const { PRIVATE_DIR } = require('../../utils/uploadPaths');

const ALLOWED_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, PRIVATE_DIR),
    filename: (req, file, cb) => {
      const safe = file.originalname.replace(/[^a-zA-Z0-9.]/g, '_');
      cb(null, `resume-${Date.now()}-${safe}`);
    },
  }),
  limits: { fileSize: MAX_FILE_BYTES },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(Object.assign(new Error('Only PDF and DOCX files allowed'), { status: 400 }), false);
  },
}).single('resume');

const resumeUpload = (req, res, next) => {
  upload(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Resume must be 5 MB or smaller' });
    if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
    return res.status(err.status || 500).json({ error: err.message });
  });
};

module.exports = { resumeUpload };
