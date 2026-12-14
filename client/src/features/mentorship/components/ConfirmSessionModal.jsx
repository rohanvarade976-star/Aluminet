import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Calendar, Clock, Video, Sparkles, MessageSquare, FileText } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { useUpdateSession } from '../hooks';
import useAuthStore from '../../auth/store';
import AvatarImage from '../../../components/ui/AvatarImage';
import { getDmRoomId, toLocalDateTimeInput } from '../sessionTime';

// Alumni modal to confirm a pending request (setting mutually agreed date/time & meeting link)
// or reschedule / update the meeting link of an already confirmed session.
export default function ConfirmSessionModal({ session, mode = 'confirm', onClose, onSaved }) {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const updateSession = useUpdateSession();

  const existingDate = session.scheduledAt ? new Date(session.scheduledAt) : null;
  const initialDate = existingDate && existingDate > new Date() ? toLocalDateTimeInput(existingDate) : '';

  const [form, setForm] = useState({
    scheduledAt: initialDate,
    duration: session.duration || 60,
    meetLink: session.meetLink || '',
    notes: session.notes || '',
  });

  const isConfirm = mode === 'confirm';
  const student = session.mentee;
  const roomId = getDmRoomId(user?._id, student?._id);

  const generateLink = () => {
    const code = String(session._id || Date.now()).slice(-8);
    const link = `https://meet.jit.si/AlumiNet-${code}`;
    setForm((f) => ({ ...f, meetLink: link }));
    toast.success('Instant video room link generated');
  };

  const handleChatFirst = () => {
    if (!roomId) return;
    onClose();
    navigate(`/chat/${roomId}`);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.scheduledAt) {
      toast.error('Please pick a mutually agreed date and time');
      return;
    }
    const chosen = new Date(form.scheduledAt);
    if (Number.isNaN(chosen.getTime()) || chosen <= new Date()) {
      toast.error('Scheduled time must be in the future');
      return;
    }
    const trimmedLink = form.meetLink.trim();
    if (!trimmedLink) {
      toast.error('Please add a meeting link or click Generate Link');
      return;
    }
    if (!/^https?:\/\/.+/i.test(trimmedLink)) {
      toast.error('Meeting link must start with https:// or http://');
      return;
    }

    const patch = {
      ...(isConfirm ? { status: 'confirmed' } : {}),
      scheduledAt: chosen.toISOString(),
      duration: Number(form.duration),
      meetLink: trimmedLink,
      notes: form.notes.trim(),
    };

    updateSession.mutate(
      { id: session._id, patch },
      {
        onSuccess: (res) => {
          toast.success(
            isConfirm
              ? 'Session confirmed! Date, time & meeting link sent to student.'
              : 'Session schedule and meeting link updated!'
          );
          onSaved?.(res?.data?.session || { ...session, ...patch });
          onClose();
        },
        onError: (err) => toast.error(err.response?.data?.error || 'Could not update session'),
      }
    );
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-900 dark:border dark:border-slate-800 dark:text-slate-100 rounded-3xl p-5 sm:p-6 w-full max-w-lg shadow-2xl animate-scale-in max-h-[90dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {isConfirm ? 'Confirm & Schedule Session' : 'Reschedule & Edit Link'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Set the mutually agreed time and share the video call link.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-400 hover:text-slate-600 transition-all dark:hover:text-slate-200"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Student & Request Summary */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-100 dark:bg-primary-500/20 flex items-center justify-center overflow-hidden flex-shrink-0">
              <AvatarImage src={student?.avatar} name={student?.name} fallbackClassName="text-primary-700 font-bold text-xs dark:text-primary-300" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{session.title}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Requested by <span className="font-semibold text-slate-700 dark:text-slate-200">{student?.name || 'Student'}</span>
              </p>
            </div>
            {roomId && (
              <button
                type="button"
                onClick={handleChatFirst}
                className="btn-secondary btn-sm flex-shrink-0"
                title="Discuss time in chat first"
              >
                <MessageSquare className="w-3.5 h-3.5" /> Chat
              </button>
            )}
          </div>
          {session.description && (
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-2.5 pt-2.5 border-t border-slate-200/60 dark:border-slate-700/60 leading-relaxed">
              {session.description}
            </p>
          )}
          <p className="text-[11px] text-primary-600 dark:text-primary-400 font-medium mt-2">
            {session.scheduledAt
              ? `Student's preferred time: ${format(new Date(session.scheduledAt), 'EEE, MMM d · h:mm a')}`
              : 'No time proposed yet — pick a time after discussing in chat.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-primary-500" /> Final Date & Time
              </label>
              <input
                required
                type="datetime-local"
                className="input"
                min={toLocalDateTimeInput(new Date())}
                value={form.scheduledAt}
                onChange={(e) => setForm((f) => ({ ...f, scheduledAt: e.target.value }))}
              />
            </div>
            <div>
              <label className="label flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-primary-500" /> Duration
              </label>
              <select
                className="input"
                value={form.duration}
                onChange={(e) => setForm((f) => ({ ...f, duration: Number(e.target.value) }))}
              >
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>1 hour</option>
                <option value={90}>1.5 hours</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="label !mb-0 flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-primary-500" /> Meeting Link
              </label>
              <button
                type="button"
                onClick={generateLink}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-600 dark:text-primary-400 hover:underline"
              >
                <Sparkles className="w-3 h-3" /> Generate Meet Link
              </button>
            </div>
            <input
              required
              type="url"
              className="input"
              placeholder="https://meet.google.com/... or click Generate"
              value={form.meetLink}
              onChange={(e) => setForm((f) => ({ ...f, meetLink: e.target.value }))}
            />
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
              Paste a Google Meet / Zoom URL, or generate an instant AlumiNet video room.
            </p>
          </div>

          <div>
            <label className="label flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-400" /> Notes for Student (Optional)
            </label>
            <textarea
              className="input resize-none"
              rows={2}
              placeholder="e.g. Please share your resume link before we meet..."
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">
              Cancel
            </button>
            <button type="submit" disabled={updateSession.isPending} className="btn-primary flex-1">
              {updateSession.isPending
                ? 'Saving…'
                : isConfirm
                  ? 'Confirm & Send Link'
                  : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
