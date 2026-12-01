import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle, Upload, Clock, XCircle, Shield, AlertTriangle, FileCheck, Paperclip } from 'lucide-react';
import { verificationApi } from '../api';
import { myVerificationQuery } from '../queries';
import { qk } from '../../../lib/queryKeys';
import useAuthStore from '../../auth/store';
import toast from 'react-hot-toast';
import PageContainer from '../../../components/ui/PageContainer';
import PageHeader from '../../../components/ui/PageHeader';

export default function VerifyMe() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [files, setFiles] = useState({});

  // Cached: your status shows at once on a revisit and refreshes quietly
  const statusQ = useQuery(myVerificationQuery());
  const verif = statusQ.data || null;
  const loading = statusQ.isPending;

  // Submitting puts you in the admin queue, so the admin lists and the pending count refetch
  const submit = useMutation({
    mutationFn: (form) => verificationApi.submit(form).then(r => r.data),
    onSuccess: (data) => {
      queryClient.setQueryData(qk.verification.mine(), data.verif);
      queryClient.invalidateQueries({ queryKey: [...qk.admin.all(), 'verifications'] });
      queryClient.invalidateQueries({ queryKey: qk.admin.stats() });
      toast.success('Documents submitted! Admin will review within 24-48 hours.');
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Submission failed'),
  });
  const submitting = submit.isPending;

  const handleSubmit = (e) => {
    e.preventDefault();
    const form = new FormData();
    Object.entries(files).forEach(([k,v]) => form.append(k,v));
    submit.mutate(form);
  };

  const FileUpload = ({ name, label, required }) => (
    <div>
      <label className="label">{label}{required && <span className="text-danger-500 ml-0.5">*</span>}</label>
      <div className={`relative border-2 border-dashed rounded-xl p-4 transition-all cursor-pointer ${files[name] ? 'border-success-400 bg-success-50 dark:bg-success-500/10' : 'border-slate-200 hover:border-primary-300 hover:bg-primary-50/30 dark:border-slate-700'}`}>
        <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="absolute inset-0 opacity-0 cursor-pointer"
          onChange={e => setFiles(f => ({ ...f, [name]: e.target.files[0] }))} />
        <div className="flex items-center gap-3">
          {files[name] ? <FileCheck className="w-5 h-5 text-success-600 flex-shrink-0 dark:text-success-400" /> : <Upload className="w-5 h-5 text-slate-400 flex-shrink-0" />}
          <div>
            <p className={`text-sm font-medium ${files[name] ? 'text-success-700 dark:text-success-300' : 'text-slate-600 dark:text-slate-300'}`}>{files[name] ? files[name].name : 'Click to upload or drag here'}</p>
            <p className="text-xs text-slate-400 mt-0.5">PDF, JPG, PNG · Max 10MB</p>
          </div>
        </div>
      </div>
    </div>
  );

  if (loading) return (
    <PageContainer>
      <div className="skeleton h-8 w-48 mb-4 rounded-xl" />
      <div className="skeleton h-32 rounded-2xl mb-4" />
      <div className="skeleton h-64 rounded-2xl" />
    </PageContainer>
  );

  const status = verif?.status || 'none';
  const statusConfig = {
    none:     { icon: Shield,       color: 'bg-slate-50 border-slate-200 dark:bg-slate-800/50 dark:border-slate-700',   iconColor: 'text-slate-400',   title: 'Not submitted yet',   desc: 'Submit your documents to get verified' },
    pending:  { icon: Clock,        color: 'bg-primary-50 border-primary-200 dark:bg-primary-500/10 dark:border-primary-500/30',     iconColor: 'text-primary-500 dark:text-primary-400',    title: 'Under Review',        desc: 'Admin is reviewing your documents (24-48 hours)' },
    approved: { icon: CheckCircle,  color: 'bg-success-50 border-success-200 dark:bg-success-500/10 dark:border-success-500/30', iconColor: 'text-success-600 dark:text-success-400', title: 'Verified Account ✅', desc: 'You have full access to all AlumiNet features' },
    rejected: { icon: XCircle,      color: 'bg-danger-50 border-danger-200',  iconColor: 'text-danger-600',  title: 'Verification Rejected', desc: verif?.reviewNote || 'Please resubmit with correct documents' },
  };
  const sc = statusConfig[status];

  return (
    <PageContainer>
      <PageHeader icon={Shield} title="Account Verification" subtitle="Verify your identity to unlock all platform features" />

      {/* Status */}
      <div className={`card p-5 mb-6 border-2 ${sc.color}`}>
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${sc.color} flex-shrink-0`}>
            <sc.icon className={`w-6 h-6 ${sc.iconColor}`} />
          </div>
          <div>
            <p className="font-bold text-slate-900 text-lg dark:text-white">{sc.title}</p>
            <p className="text-slate-500 text-sm mt-0.5 dark:text-slate-400">{sc.desc}</p>
          </div>
        </div>
      </div>

      {/* Benefits */}
      {status === 'none' && (
        <div className="card p-5 mb-6">
          <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2 dark:text-slate-100"><AlertTriangle className="w-4 h-4 text-warning-500" /> Why verify your account?</h3>
          <div className="grid grid-cols-2 gap-3">
            {['Access all mentorship features','Post in the forum','RSVP to events','Get AI mentor matches','Verified badge on profile','Direct messaging with alumni'].map(b => (
              <div key={b} className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                <CheckCircle className="w-4 h-4 text-primary-500 flex-shrink-0 dark:text-primary-400" />{b}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Upload form */}
      {(status === 'none' || status === 'rejected') && (
        <form onSubmit={handleSubmit} className="card p-6 space-y-5 max-w-3xl">
          <h3 className="section-title flex items-center gap-2"><Paperclip className="w-4 h-4" />{user?.role === 'student' ? 'Upload Student ID Card' : 'Upload Verification Documents'}</h3>
          {user?.role === 'student' && <FileUpload name="collegeId" label="College ID Card" required />}
          {user?.role === 'alumni' && (<>
            <FileUpload name="degree" label="Degree Certificate" required />
            <FileUpload name="offerLetter" label="Offer Letter or Employment Proof (optional)" />
          </>)}
          <button type="submit" disabled={submitting || Object.keys(files).length === 0} className="btn-primary w-full">
            {submitting ? 'Submitting…' : 'Submit for Verification'}
          </button>
          <p className="text-xs text-slate-400 text-center">Documents are reviewed within 24-48 hours. Files are securely stored.</p>
        </form>
      )}
    </PageContainer>
  );
}
