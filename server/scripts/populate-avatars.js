/**
 * Uploads curated studio-lit Indian professional headshots to Cloudinary
 * and assigns gender-matched profile photos to all demo users in MongoDB.
 *
 * Run from server/:
 *   node scripts/populate-avatars.js
 */
require('../src/config/env');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;
const User = require('../src/modules/users/users.model');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const ARTIFACT_DIR = 'C:/Users/Rohan/.gemini/antigravity/brain/472a5b96-8a1b-4a77-afbd-08af9d2e9d12';

const MALE_SOURCES = [
  { id: 'indian-male-1',  file: path.join(ARTIFACT_DIR, 'indian_m1_1797147904710.jpg') },
  { id: 'indian-male-2',  file: path.join(ARTIFACT_DIR, 'indian_m2_1797147903231.jpg') },
  { id: 'indian-male-3',  file: path.join(ARTIFACT_DIR, 'indian_m3_1797147903680.jpg') },
  { id: 'indian-male-4',  file: path.join(ARTIFACT_DIR, 'indian_student_headshot_1797147947567.jpg') },
  { id: 'indian-male-5',  file: path.join(ARTIFACT_DIR, 'unique_m_05_1797262835130.jpg') },
  { id: 'indian-male-6',  file: path.join(ARTIFACT_DIR, 'unique_m_06_1797262834512.jpg') },
  { id: 'indian-male-7',  file: path.join(ARTIFACT_DIR, 'unique_m_07_jpg_1797262880199.jpg') },
  { id: 'indian-male-8',  file: path.join(ARTIFACT_DIR, 'unique_m_08_1797262875596.jpg') },
  { id: 'indian-male-9',  file: path.join(ARTIFACT_DIR, 'unique_m_09_jpg_1797262882003.jpg') },
  { id: 'indian-male-10', file: path.join(ARTIFACT_DIR, 'unique_m_10_jpg_1797262911656.jpg') },
  { id: 'indian-male-11', file: path.join(ARTIFACT_DIR, 'unique_m_11_jpg_1797262920574.jpg') },
  { id: 'indian-male-12', file: path.join(ARTIFACT_DIR, 'unique_m_12_jpg_1797262912548.jpg') },
];

const FEMALE_SOURCES = [
  { id: 'indian-female-1', file: path.join(ARTIFACT_DIR, 'linkedin_headshot_ml_engineer_1797147932838.jpg') },
  { id: 'indian-female-2', file: path.join(ARTIFACT_DIR, 'cloud_architect_headshot_1797147933397.jpg') },
  { id: 'indian-female-3', file: path.join(ARTIFACT_DIR, 'indian_f3_1797147907800.jpg') },
  { id: 'indian-female-4', file: path.join(ARTIFACT_DIR, 'indian_female_pm_headshot_1797147949425.jpg') },
  { id: 'indian-female-5', file: path.join(ARTIFACT_DIR, 'unique_f_05_1797262776773.jpg') },
  { id: 'indian-female-6', file: path.join(ARTIFACT_DIR, 'unique_f_06_jpg_1797262777482.jpg') },
  { id: 'indian-female-7', file: path.join(ARTIFACT_DIR, 'unique_f_09_jpg_1797262777208.jpg') },
  { id: 'indian-female-8', file: path.join(ARTIFACT_DIR, 'unique_f_10_1797262779883.jpg') },
  { id: 'indian-female-9', file: path.join(ARTIFACT_DIR, 'unique_f_12_1797262777688.jpg') },
];

// Explicit assignments for featured alumni & students so top matches and visible cards never repeat
const PINNED_PORTRAIT = {
  'Rahul Mehta': 'indian-male-1',
  'Amit Verma': 'indian-male-2',
  'Karan Khanna': 'indian-male-3',
  'Vikram Singh': 'indian-male-5',
  "David D'Souza": 'indian-male-6',
  'Tariq Khan': 'indian-male-7',
  'Rohan Das': 'indian-male-8',
  'Arjun Nair': 'indian-male-9',
  'Siddharth Kulkarni': 'indian-male-10',
  'Manish Gupta': 'indian-male-11',
  'Nikhil Joshi': 'indian-male-12',
  'Aarav Kulkarni': 'indian-male-4',
  'Sneha Desai': 'indian-female-1',
  'Maya Kulkarni': 'indian-female-2',
  'Anjali Patel': 'indian-female-4',
  'Ritu Rani': 'indian-female-5',
  'Pooja Iyer': 'indian-female-6',
  'Simran Kaur': 'indian-female-7',
  'Neha Joshi': 'indian-female-8',
  'Divya Rao': 'indian-female-9',
  'Priya Sharma': 'indian-female-3',
};

const GENDER_BY_NAME = {
  'Sneha Desai': 'female', 'Maya Kulkarni': 'female', 'Anjali Patel': 'female',
  'Ritu Rani': 'female', 'Pooja Iyer': 'female', 'Simran Kaur': 'female',
  'Neha Joshi': 'female', 'Divya Rao': 'female', 'Isha Bansal': 'female',
  'Aditi Deshmukh': 'female', 'Shruti Menon': 'female', 'Kavya Reddy': 'female',
  'Rahul Mehta': 'male', 'Amit Verma': 'male', 'Karan Khanna': 'male',
  'Vikram Singh': 'male', "David D'Souza": 'male', 'Tariq Khan': 'male',
  'Rohan Das': 'male', 'Arjun Nair': 'male', 'Siddharth Kulkarni': 'male',
  'Manish Gupta': 'male', 'Nikhil Joshi': 'male', 'Gaurav Pawar': 'male',
  'Harsh Trivedi': 'male',
  'Priya Sharma': 'female', 'Neha Kapoor': 'female', 'Ananya Joshi': 'female',
  'Siddhi Patil': 'female', 'Meera Nair': 'female', 'Tanvi Bhosale': 'female',
  'Zoya Sheikh': 'female',
  'Aarav Kulkarni': 'male', 'Rohit Pawar': 'male', 'Yash Deshpande': 'male',
  'Karthik Iyer': 'male', 'Aditya Rane': 'male', 'Omkar Jadhav': 'male',
  'Aluminet Admin': 'male', 'Aluminet Moderator': 'female',
};

async function run() {
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    throw new Error('Cloudinary env variables are missing in server/.env');
  }

  const sourceById = Object.fromEntries([...MALE_SOURCES, ...FEMALE_SOURCES].map((s) => [s.id, s.file]));
  for (const [id, filePath] of Object.entries(sourceById)) {
    if (!fs.existsSync(filePath)) throw new Error(`Missing portrait file (${id}): ${filePath}`);
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const users = await User.find({}).sort({ role: 1, name: 1 });

  let mIdx = 0;
  let fIdx = 0;
  let totalBytes = 0;

  // Assign each user their own dedicated, lightweight 320x320 WebP profile picture in Cloudinary
  for (const user of users) {
    const pinned = PINNED_PORTRAIT[user.name];
    let key = pinned;
    if (!key) {
      const gender = GENDER_BY_NAME[user.name] || 'male';
      const list = gender === 'female' ? FEMALE_SOURCES : MALE_SOURCES;
      key = gender === 'female' ? list[fIdx++ % list.length].id : list[mIdx++ % list.length].id;
    }

    const res = await cloudinary.uploader.upload(sourceById[key], {
      folder: 'aluminet/profile-pics',
      public_id: `user-${user._id}`,
      overwrite: true,
      resource_type: 'image',
      format: 'webp',
      transformation: [{ width: 320, height: 320, crop: 'fill', gravity: 'face', quality: 'auto:eco' }],
    });
    totalBytes += res.bytes || 0;
    await User.updateOne({ _id: user._id }, { $set: { avatar: res.secure_url } });
    console.log(`Uploaded ${user.name} -> ${res.secure_url} (${Math.round((res.bytes || 0) / 1024)} KB)`);
  }

  const avgKb = users.length ? Math.round(totalBytes / users.length / 1024) : 0;
  console.log(`Updated all ${users.length} users with separate WebP profile pictures (avg ${avgKb} KB each)!`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});
