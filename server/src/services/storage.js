/**
 * Avatar storage with swappable drivers.
 *
 *   saveAvatar({ buffer, mimetype, userId })  ->  Promise<string>  public URL of the saved image
 *   deleteAvatar(url)                          ->  Promise<void>    removes a previously saved image
 *   detectImageType(buffer)                    ->  'image/jpeg' | 'image/png' | 'image/webp' | null
 *
 * Drivers:
 *   local (default)  files in server/uploads/avatars, served at /uploads/avatars
 *   cloudinary       used only when STORAGE_DRIVER=cloudinary and CLOUDINARY_CLOUD_NAME,
 *                    CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET are all set. The `cloudinary`
 *                    package is loaded lazily, so local mode never needs it installed.
 *
 * deleteAvatar only touches images this service created (a local avatar file or a Cloudinary
 * avatar); any other URL is ignored.
 */
const fs = require('fs');
const path = require('path');
const { AVATARS_DIR } = require('../utils/uploadPaths');

const EXTENSIONS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const LOCAL_MARKER = '/uploads/avatars/';
const CLOUDINARY_FOLDER = 'aluminet/avatars';

// Look at the file's first bytes instead of trusting the client's Content-Type or file name
function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

// ── Driver selection ─────────────────────────────────────────────
let warnedMisconfigured = false;
function cloudinaryEnabled() {
  if (process.env.STORAGE_DRIVER !== 'cloudinary') return false;
  const ready = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'].every((k) => process.env[k]);
  if (!ready && !warnedMisconfigured) {
    warnedMisconfigured = true;
    console.warn('STORAGE_DRIVER=cloudinary but the CLOUDINARY_* variables are not all set: using local disk storage');
  }
  return ready;
}

let cloudinaryClient = null;
function getCloudinary() {
  if (!cloudinaryClient) {
    let pkg;
    try {
      pkg = require('cloudinary'); // lazy: only needed when the Cloudinary driver is in use
    } catch {
      throw new Error('STORAGE_DRIVER=cloudinary needs the "cloudinary" package. Run: cd server && npm install cloudinary');
    }
    cloudinaryClient = pkg.v2;
    cloudinaryClient.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }
  return cloudinaryClient;
}

// ── Local disk driver ────────────────────────────────────────────
const localDriver = {
  async save({ buffer, mimetype, userId }) {
    const name = `avatar-${userId}-${Date.now()}${EXTENSIONS[mimetype]}`;
    await fs.promises.writeFile(path.join(AVATARS_DIR, name), buffer);
    return `${process.env.SERVER_URL || 'http://localhost:5000'}${LOCAL_MARKER}${name}`;
  },

  async remove(url) {
    const at = url.indexOf(LOCAL_MARKER);
    if (at === -1) return;
    // basename() keeps the delete inside AVATARS_DIR whatever the stored URL says
    const name = path.basename(decodeURIComponent(url.slice(at + LOCAL_MARKER.length).split('?')[0]));
    if (!name) return;
    try {
      await fs.promises.unlink(path.join(AVATARS_DIR, name));
    } catch (err) {
      if (err.code !== 'ENOENT') console.warn('Could not delete old avatar:', err.message);
    }
  },
};

// ── Cloudinary driver ────────────────────────────────────────────
const cloudinaryDriver = {
  save({ buffer, userId }) {
    const cloudinary = getCloudinary();
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: CLOUDINARY_FOLDER,
          public_id: `avatar-${userId}-${Date.now()}`,
          resource_type: 'image',
          format: 'webp',
          transformation: [
            { width: 320, height: 320, crop: 'fill', gravity: 'face', quality: 'auto:eco' },
          ],
        },
        (err, result) => (err ? reject(err) : resolve(result.secure_url)),
      );
      stream.end(buffer);
    });
  },

  async remove(url) {
    // Only remove per-user uploads (aluminet/avatars/avatar-... or aluminet/profile-pics/user-...)
    // so shared or external assets are never accidentally destroyed.
    const match = /\/upload\/(?:v\d+\/)?(aluminet\/(?:avatars\/avatar-|profile-pics\/user-)[^./?]+)/.exec(url);
    if (!match) return;
    try {
      await getCloudinary().uploader.destroy(match[1], { resource_type: 'image' });
    } catch (err) {
      console.warn('Could not delete old Cloudinary profile picture:', err.message);
    }
  },
};

const driver = () => (cloudinaryEnabled() ? cloudinaryDriver : localDriver);

async function saveAvatar(file) {
  if (!EXTENSIONS[file?.mimetype]) throw new Error('Unsupported image type');
  return driver().save(file);
}

async function deleteAvatar(url) {
  if (!url || typeof url !== 'string') return;
  try {
    if (url.includes(LOCAL_MARKER)) return await localDriver.remove(url);
    if (/^https?:\/\/res\.cloudinary\.com\//.test(url) && cloudinaryEnabled()) return await cloudinaryDriver.remove(url);
  } catch (err) {
    console.warn('deleteAvatar failed:', err.message); // never fail a request over leftover file cleanup
  }
}

async function saveVerificationDoc({ filePath, mimetype, userId, field }) {
  const cloudinary = getCloudinary();
  const isPdf = mimetype === 'application/pdf' || /\.pdf$/i.test(filePath);
  const result = await cloudinary.uploader.upload(filePath, {
    folder: 'aluminet/verifications',
    public_id: `${field}-${userId}-${Date.now()}`,
    resource_type: isPdf ? 'raw' : 'image',
    ...(isPdf ? {} : { transformation: [{ width: 1600, crop: 'limit', quality: 'auto:good' }] }),
  });
  return result.secure_url;
}

module.exports = {
  saveAvatar,
  deleteAvatar,
  detectImageType,
  cloudinaryEnabled,
  saveVerificationDoc,
  MAX_AVATAR_BYTES: 2 * 1024 * 1024,
};
