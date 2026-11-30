// Multer setup for profile photos: the image is held in memory and handed to services/storage.js,
// which decides where it lives. Upload problems become clear 400 responses instead of a 500.
const multer = require('multer');
const { MAX_AVATAR_BYTES } = require('../../services/storage');

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) return cb(null, true);
    cb(Object.assign(new Error('Only JPG, PNG and WebP images are allowed'), { status: 400 }));
  },
});

const avatarUpload = (req, res, next) => {
  upload.single('avatar')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Image must be 2 MB or smaller' });
    if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
    return res.status(err.status || 500).json({ error: err.message });
  });
};

module.exports = { avatarUpload };
