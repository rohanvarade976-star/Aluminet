import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { userApi } from '../../api/services';
import useAuthStore from '../../store/authStore';
import { Camera, Save, X, Trash2, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import AvatarImage from '../../components/common/AvatarImage';

const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const AVATAR_SIZE = 400;

// Centered square crop, scaled to 400x400, as a JPEG blob (a white background replaces any transparency)
function cropToSquare(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = AVATAR_SIZE;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
      ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not process that image'))), 'image/jpeg', 0.9);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file could not be read as an image')); };
    img.src = url;
  });
}

export default function EditProfile() {
  const { user, updateUser } = useAuthStore();
  const navigate = useNavigate();
  const fileRef = useRef();
  const [loading, setLoading] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [form, setForm] = useState({
    name:           user?.name || '',
    bio:            user?.bio || '',
    department:     user?.department || '',
    graduationYear: user?.graduationYear || '',
    currentRole:    user?.currentRole || '',
    currentCompany: user?.currentCompany || '',
    location:       user?.location || '',
    linkedIn:       user?.linkedIn || '',
    github:         user?.github || '',
    skills:         (user?.skills || []).join(', '),
    interests:      (user?.interests || []).join(', '),
  });

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  // A picked photo waits here, cropped and previewed, until the user saves it
  const [pendingPhoto, setPendingPhoto] = useState(null); // { blob, preview }
  const [avatarError, setAvatarError] = useState('');

  const clearPending = () => setPendingPhoto(p => { if (p) URL.revokeObjectURL(p.preview); return null; });
  useEffect(() => () => { if (pendingPhoto) URL.revokeObjectURL(pendingPhoto.preview); }, [pendingPhoto]);

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // so picking the same file again still fires onChange
    if (!file) return;
    setAvatarError('');
    if (!AVATAR_TYPES.includes(file.type)) return setAvatarError('Only JPG, PNG and WebP images are allowed.');
    if (file.size > AVATAR_MAX_BYTES) return setAvatarError('Image must be 2 MB or smaller.');
    try {
      const blob = await cropToSquare(file);
      clearPending();
      setPendingPhoto({ blob, preview: URL.createObjectURL(blob) });
    } catch (err) {
      setAvatarError(err.message);
    }
  };

  const savePhoto = async () => {
    if (!pendingPhoto) return;
    const formData = new FormData();
    formData.append('avatar', pendingPhoto.blob, 'avatar.jpg');
    setAvatarLoading(true);
    setAvatarError('');
    try {
      const { data } = await userApi.uploadAvatar(formData);
      updateUser({ avatar: data.avatarUrl }); // sidebar, header and every other avatar read the store
      clearPending();
      toast.success('Profile photo updated!');
    } catch (err) {
      setAvatarError(err.response?.data?.error || 'Upload failed. Please try again.');
    } finally { setAvatarLoading(false); }
  };

  const removePhoto = async () => {
    setAvatarLoading(true);
    setAvatarError('');
    try {
      await userApi.removeAvatar();
      updateUser({ avatar: '' });
      clearPending();
      toast.success('Profile photo removed');
    } catch (err) {
      setAvatarError(err.response?.data?.error || 'Could not remove the photo.');
    } finally { setAvatarLoading(false); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        ...form,
        skills: form.skills.split(',').map(s => s.trim()).filter(Boolean),
        interests: form.interests.split(',').map(s => s.trim()).filter(Boolean),
        graduationYear: form.graduationYear ? Number(form.graduationYear) : undefined,
      };
      const { data } = await userApi.updateProfile(payload);
      updateUser({
        name: form.name,
        bio: form.bio,
        department: form.department,
        graduationYear: form.graduationYear,
        currentRole: form.currentRole,
        currentCompany: form.currentCompany,
        location: form.location,
        skills: typeof form.skills === 'string'
          ? form.skills.split(',').map(s => s.trim()).filter(Boolean)
          : form.skills,
        interests: typeof form.interests === 'string'
          ? form.interests.split(',').map(s => s.trim()).filter(Boolean)
          : form.interests,
        linkedIn: form.linkedIn,
        github: form.github,
      });
      toast.success('Profile updated!');
      navigate(`/profile/${user._id}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Update failed');
    } finally { setLoading(false); }
  };

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Edit Profile</h1>
        <p className="text-gray-500 mt-1 dark:text-slate-400">Keep your profile updated to get better mentor matches</p>
      </div>

      {/* Avatar */}
      <div className="card p-5 mb-5 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="relative flex-shrink-0">
          <div className="w-24 h-24 rounded-2xl bg-primary-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden">
            {pendingPhoto
              ? <img src={pendingPhoto.preview} alt="New profile photo preview" className="w-full h-full object-cover" />
              : <AvatarImage src={user?.avatar} name={user?.name} fallbackClassName="text-primary-700 dark:text-primary-300 font-bold text-3xl" />}
          </div>
          <button type="button" onClick={() => fileRef.current?.click()} disabled={avatarLoading} title="Choose a photo"
            className="absolute -bottom-1 -right-1 w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center text-white shadow-md hover:bg-primary-700 transition-all disabled:opacity-50">
            <Camera className="w-4 h-4" />
          </button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleAvatarChange} />
        </div>
        <div className="min-w-0">
          <p className="font-medium text-gray-800 dark:text-slate-100">{user?.name}</p>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5 capitalize">{user?.role}</p>

          {pendingPhoto ? (
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <button type="button" onClick={savePhoto} disabled={avatarLoading} className="btn-primary text-sm inline-flex items-center gap-1.5">
                <Check className="w-4 h-4" /> {avatarLoading ? 'Uploading…' : 'Save photo'}
              </button>
              <button type="button" onClick={clearPending} disabled={avatarLoading} className="btn-secondary text-sm">Cancel</button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <button type="button" onClick={() => fileRef.current?.click()} disabled={avatarLoading} className="btn-secondary text-sm inline-flex items-center gap-1.5">
                <Camera className="w-4 h-4" /> {user?.avatar ? 'Change photo' : 'Upload photo'}
              </button>
              {user?.avatar && (
                <button type="button" onClick={removePhoto} disabled={avatarLoading}
                  className="text-sm font-semibold text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1.5 disabled:opacity-50">
                  <Trash2 className="w-4 h-4" /> Remove photo
                </button>
              )}
            </div>
          )}
          <p className="text-xs text-gray-400 dark:text-slate-500 mt-2">JPG, PNG or WebP, up to 2 MB. It is cropped to a square.</p>
          {avatarError && <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400 mt-1.5">{avatarError}</p>}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        {/* Basic info */}
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1 dark:text-slate-200">Full Name</label>
            <input required className="input" value={form.name} onChange={e => set('name', e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1 dark:text-slate-200">Department</label>
            <input className="input" placeholder="Computer Engineering" value={form.department} onChange={e => set('department', e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1 dark:text-slate-200">Graduation Year</label>
            <input type="number" className="input" placeholder="2025" min={2000} max={2035}
              value={form.graduationYear} onChange={e => set('graduationYear', e.target.value)} />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1 dark:text-slate-200">Bio</label>
          <textarea className="input resize-none" rows={3} maxLength={500}
            placeholder="Tell mentors and students a bit about yourself…"
            value={form.bio} onChange={e => set('bio', e.target.value)} />
          <p className="text-xs text-gray-400 text-right mt-0.5">{form.bio.length}/500</p>
        </div>

        {user?.role === 'alumni' && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 dark:text-slate-200">Current Role</label>
              <input className="input" placeholder="Software Engineer" value={form.currentRole} onChange={e => set('currentRole', e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 dark:text-slate-200">Company</label>
              <input className="input" placeholder="Google" value={form.currentCompany} onChange={e => set('currentCompany', e.target.value)} />
            </div>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1 dark:text-slate-200">Location</label>
          <input className="input" placeholder="Bangalore, India" value={form.location} onChange={e => set('location', e.target.value)} />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1 dark:text-slate-200">
            Skills <span className="text-gray-400 font-normal">(comma separated)</span>
          </label>
          <input className="input" placeholder="React, Node.js, Python, Machine Learning"
            value={form.skills} onChange={e => set('skills', e.target.value)} />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1 dark:text-slate-200">
            Interests <span className="text-gray-400 font-normal">(comma separated)</span>
          </label>
          <input className="input" placeholder="Web Development, AI, Startups, Open Source"
            value={form.interests} onChange={e => set('interests', e.target.value)} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1 dark:text-slate-200">LinkedIn URL</label>
            <input type="url" className="input" placeholder="https://linkedin.com/in/username"
              value={form.linkedIn} onChange={e => set('linkedIn', e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1 dark:text-slate-200">GitHub URL</label>
            <input type="url" className="input" placeholder="https://github.com/username"
              value={form.github} onChange={e => set('github', e.target.value)} />
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={() => navigate(-1)} className="btn-secondary flex-1 flex items-center justify-center gap-2">
            <X className="w-4 h-4" /> Cancel
          </button>
          <button type="submit" disabled={loading} className="btn-primary flex-1 flex items-center justify-center gap-2">
            <Save className="w-4 h-4" /> {loading ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
