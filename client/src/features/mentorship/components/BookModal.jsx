import { useState } from 'react';
import { X, Calendar, Clock, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';
import { useBookSession } from '../hooks';
import { toLocalDateTimeInput } from '../sessionTime';

// "Request a Session" dialog, used by the alumni list, an alumnus's profile and the student dashboard
export default function BookModal({ mentor, onClose }) {
  const [form, setForm] = useState({ title: '', description: '', scheduledAt: '', duration: 60 });
  const booking = useBookSession(); // refreshes the sessions lists and the dashboard summary
  const loading = booking.isPending;

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      mentorId: mentor._id,
      title: form.title.trim(),
      description: form.description.trim(),
      duration: form.duration,
      ...(form.scheduledAt ? { scheduledAt: new Date(form.scheduledAt).toISOString() } : {}),
    };
    booking.mutate(payload, {
      onSuccess: () => {
        toast.success('Session request sent! You can coordinate the exact time with the alumnus in chat.');
        onClose();
      },
      onError: (err) => toast.error(err.response?.data?.error || 'Request failed'),
    });
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-900 dark:border dark:border-slate-800 dark:text-slate-100 rounded-3xl p-6 w-full max-w-md shadow-xl animate-scale-in max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Request a Session</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">with {mentor.name}{mentor.currentRole ? ` · ${mentor.currentRole}` : ''}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-400 hover:text-slate-600 transition-all dark:hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-primary-50/70 dark:bg-primary-500/10 border border-primary-100 dark:border-primary-500/20 mb-4 text-xs text-primary-800 dark:text-primary-200 leading-relaxed">
          <MessageSquare className="w-4 h-4 text-primary-600 dark:text-primary-400 flex-shrink-0 mt-0.5" />
          <span>
            Date &amp; time are optional. You and the alumnus can mutually decide the best slot in chat — they&apos;ll confirm the final time and share the meeting link.
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Session Title</label>
            <input required className="input" placeholder="e.g. Career guidance for ML roles"
              value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
          </div>
          <div>
            <label className="label">What do you want to discuss?</label>
            <textarea className="input resize-none" rows={3} placeholder="Describe topics you'd like to cover..."
              value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Preferred Time <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input type="datetime-local" className="input"
                min={toLocalDateTimeInput(new Date())}
                value={form.scheduledAt} onChange={e => setForm(f => ({ ...f, scheduledAt: e.target.value }))} />
            </div>
            <div>
              <label className="label flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Duration</label>
              <select className="input" value={form.duration} onChange={e => setForm(f => ({ ...f, duration: Number(e.target.value) }))}>
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>1 hour</option>
                <option value={90}>1.5 hours</option>
              </select>
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">
              {loading ? 'Sending…' : 'Send Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
