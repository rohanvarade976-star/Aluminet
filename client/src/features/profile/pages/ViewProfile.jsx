import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { profileQuery } from '../queries';
import BookModal from '../../mentorship/components/BookModal';
import useAuthStore from '../../auth/store';
import PageSkeleton from '../../../components/ui/PageSkeleton';
import { MapPin, Briefcase, GraduationCap, Edit, Github, Linkedin, CalendarDays, Award, MessageSquare, BadgeCheck, Camera, X, ZoomIn } from 'lucide-react';
import AvatarImage from '../../../components/ui/AvatarImage';
import PageContainer from '../../../components/ui/PageContainer';

export default function ViewProfile() {
  const { id } = useParams();
  const { user: currentUser } = useAuthStore();
  // Cached per person: a profile you saw before shows at once and refreshes quietly
  const { data: profile, isPending: loading } = useQuery(profileQuery(id));
  const [photoOpen, setPhotoOpen] = useState(false);
  const [bookingMentor, setBookingMentor] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!photoOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') setPhotoOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [photoOpen]);

  const handleMessage = () => {
    const ids = [currentUser._id, profile._id].sort();
    const roomId = `${ids[0]}_${ids[1]}`;
    navigate(`/chat/${roomId}`);
  };

  if (loading) return <PageSkeleton />;
  if (!profile) return <PageContainer className="text-center text-slate-500 dark:text-slate-400">User not found.</PageContainer>;

  const isOwnProfile = currentUser?._id === id;

  return (
    <PageContainer>
      <div className="grid lg:grid-cols-3 gap-6">
        
        {/* ── Left Column: Main Profile Info ── */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card overflow-hidden">
            {/* Banner */}
            <div className="h-36 relative" style={{ background: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)' }}>
              <div className="absolute inset-0 bg-dot-pattern opacity-20" />
            </div>
            
            <div className="px-6 pb-6 relative z-10">
              {/* Avatar & Actions */}
              <div className="flex items-end justify-between flex-wrap gap-3 -mt-12 mb-5">
                <button
                  type="button"
                  onClick={() => profile.avatar && setPhotoOpen(true)}
                  disabled={!profile.avatar}
                  title={profile.avatar ? 'Click to view full photo' : undefined}
                  className={`group relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-4 border-white dark:border-slate-800 bg-primary-100 flex items-center justify-center overflow-hidden shadow-lg ring-4 ring-primary-500/10 ${profile.avatar ? 'cursor-zoom-in' : 'cursor-default'}`}
                >
                  <AvatarImage src={profile.avatar} name={profile.name} fallbackClassName="text-primary-700 font-bold text-3xl dark:text-primary-300" />
                  {profile.avatar && (
                    <span className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                      <ZoomIn className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100 transition-all" />
                    </span>
                  )}
                </button>
                <div className="flex flex-wrap gap-2 pb-1">
                  {isOwnProfile && !profile.avatar && (
                    <Link to="/profile/edit" className="btn-secondary btn-sm">
                      <Camera className="w-3.5 h-3.5" /> Upload photo
                    </Link>
                  )}
                  {isOwnProfile && (
                    <Link to="/profile/edit" className="btn-secondary btn-sm">
                      <Edit className="w-3.5 h-3.5" /> Edit Profile
                    </Link>
                  )}
                  {!isOwnProfile && profile.role === 'alumni' && currentUser?.role === 'student' && (
                    <button onClick={() => setBookingMentor(profile)} className="btn-primary btn-sm">
                      Request Session
                    </button>
                  )}
                  {!isOwnProfile && (
                    <button onClick={handleMessage} className="btn-secondary btn-sm">
                      <MessageSquare className="w-3.5 h-3.5" /> Message
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{profile.name}</h1>
                  <span className={`badge capitalize text-[11px] py-0.5 ${
                    profile.role === 'alumni' ? 'badge-success'
                    : profile.role === 'admin' ? 'badge-danger'
                    : 'badge-primary'}`}>
                    {profile.role}
                  </span>
                  {profile.isVerified && (
                    <span className="badge bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 text-[11px] py-0.5 ring-1 ring-primary-200"><BadgeCheck className="w-3 h-3" /> Verified</span>
                  )}
                </div>

                <div className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                  {(profile.currentRole || profile.currentCompany) && (
                    <p className="flex items-center gap-2 font-medium">
                      <Briefcase className="w-4 h-4 text-primary-500 dark:text-primary-400" />
                      {profile.currentRole}{profile.currentCompany && ` @ ${profile.currentCompany}`}
                    </p>
                  )}
                  {profile.department && (
                    <p className="flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-primary-500 dark:text-primary-400" />
                      {profile.department}{profile.graduationYear && ` · Class of ${profile.graduationYear}`}
                    </p>
                  )}
                  {profile.location && (
                    <p className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-slate-400" /> {profile.location}
                    </p>
                  )}
                </div>

                {profile.bio && (
                  <div className="mt-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700/50">
                    <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">{profile.bio}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Socials & Basic Info */}
          <div className="grid grid-cols-2 gap-4">
             {profile.linkedIn && (
              <a href={profile.linkedIn} target="_blank" rel="noreferrer" className="card-hover p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-900/20 flex items-center justify-center">
                  <Linkedin className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-white">LinkedIn</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">View profile</p>
                </div>
              </a>
            )}
            {profile.github && (
              <a href={profile.github} target="_blank" rel="noreferrer" className="card-hover p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
                  <Github className="w-5 h-5 text-slate-700 dark:text-white" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-white">GitHub</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">View projects</p>
                </div>
              </a>
            )}
          </div>
        </div>

        {/* ── Right Column: Stats & Charts ── */}
        <div className="lg:col-span-1 space-y-6">
          
          {/* Points Card */}
          <div className="card-glass relative overflow-hidden p-6 text-center"
               style={{ background: 'linear-gradient(135deg, rgba(79, 70, 229, 0.1), rgba(124, 58, 237, 0.1))' }}>
            <div className="w-12 h-12 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-3 shadow-sm ring-4 ring-primary-500/20">
              <Award className="w-6 h-6 text-amber-500 dark:text-amber-400" />
            </div>
            <h3 className="text-3xl font-black text-slate-800 dark:text-white">{profile.points || 0}</h3>
            <p className="text-xs font-bold text-primary-600 uppercase tracking-widest mt-1 dark:text-primary-400">Total Points</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">Active community member</p>
          </div>


          {/* Tags */}
          {profile.skills?.length > 0 && (
            <div className="card p-5">
              <h2 className="font-bold text-slate-800 dark:text-white mb-3">Core Skills</h2>
              <div className="flex flex-wrap gap-2">
                {profile.skills.map(skill => (
                  <span key={skill} className="badge-primary text-xs">{skill}</span>
                ))}
              </div>
            </div>
          )}

          {profile.interests?.length > 0 && (
            <div className="card p-5">
              <h2 className="font-bold text-slate-800 dark:text-white mb-3">Interests</h2>
              <div className="flex flex-wrap gap-2">
                {profile.interests.map(interest => (
                  <span key={interest} className="badge-gray text-xs">{interest}</span>
                ))}
              </div>
            </div>
          )}
        </div>

      </div>

      {/* Full-size Profile Photo Lightbox */}
      {photoOpen && profile.avatar && (
        <div
          className="fixed inset-0 z-[90] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setPhotoOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`${profile.name} profile photo`}
        >
          <div
            className="relative max-w-md w-full flex flex-col items-center animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPhotoOpen(false)}
              aria-label="Close photo"
              className="absolute -top-12 right-0 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center backdrop-blur-md border border-white/15 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="w-72 h-72 sm:w-96 sm:h-96 rounded-3xl overflow-hidden shadow-2xl ring-4 ring-white/15 bg-slate-900">
              <img
                src={profile.avatar}
                alt={profile.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="mt-4 text-center">
              <p className="text-white font-bold text-base">{profile.name}</p>
              {(profile.currentRole || profile.currentCompany) && (
                <p className="text-slate-300 text-xs mt-0.5">
                  {profile.currentRole}{profile.currentCompany ? ` @ ${profile.currentCompany}` : ''}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
      {bookingMentor && <BookModal mentor={bookingMentor} onClose={() => setBookingMentor(null)} />}
    </PageContainer>
  );
}
