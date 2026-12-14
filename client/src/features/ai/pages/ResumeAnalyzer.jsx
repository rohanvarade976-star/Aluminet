import { useState, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { aiApi } from '../api';
import { savedResumeQuery } from '../queries';
import { qk } from '../../../lib/queryKeys';
import { FileText, Upload, CheckCircle, AlertCircle, Lightbulb, Target, TrendingUp, Loader, RefreshCw, ShieldCheck, Tags } from 'lucide-react';
import PageContainer from '../../../components/ui/PageContainer';
import PageHeader from '../../../components/ui/PageHeader';

export default function ResumeAnalyzer() {
  const [file, setFile] = useState(null);
  const queryClient = useQueryClient();
  const [replacing, setReplacing] = useState(false); // "Analyze another": show the upload form again
  // The last analysis is saved on the server and cached, so it is there when you come back
  const saved = useQuery(savedResumeQuery());
  const raw = saved.data?.analysis || saved.data;
  const analysis = !replacing && raw && raw.overallScore !== undefined ? raw : null;
  const [drag, setDrag] = useState(false);
  const fileRef = useRef();

  const handleFile = (f) => {
    if (f && (f.type === 'application/pdf' || f.type === 'text/plain')) setFile(f);
    else toast.error('Please upload a PDF or TXT file');
  };

  const analyzeMutation = useMutation({
    mutationFn: (form) => aiApi.analyzeResume(form).then(r => r.data),
    onSuccess: (data) => {
      queryClient.setQueryData(qk.ai.resume(), data.analysis); // the new analysis replaces the saved one
      setReplacing(false);
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Analysis failed. Please try again.'),
  });
  const loading = analyzeMutation.isPending;
  const analyze = () => {
    if (!file) return;
    const form = new FormData();
    form.append('resume', file);
    analyzeMutation.mutate(form);
  };

  const scoreColor = (s) => s >= 80 ? 'text-success-600 dark:text-success-400' : s >= 60 ? 'text-warning-600' : 'text-danger-600';
  const scoreRing = (s) => s >= 80 ? '#16a34a' : s >= 60 ? '#d97706' : '#dc2626';

  return (
    <PageContainer>
      <PageHeader icon={FileText} title="AI Resume Analyzer" subtitle="Upload your resume for instant AI-powered feedback and improvement tips" />

      {!analysis && (
        <>
          <div onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)}
            onDrop={e=>{e.preventDefault();setDrag(false);handleFile(e.dataTransfer.files[0])}}
            onClick={()=>fileRef.current?.click()}
            className={`card border-2 border-dashed p-8 sm:p-14 text-center cursor-pointer transition-all ${drag ? 'border-primary-400 bg-primary-50 dark:bg-primary-500/10' : 'border-slate-200 hover:border-primary-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'}`}>
            <input ref={fileRef} type="file" accept=".pdf,.txt" className="hidden" onChange={e=>handleFile(e.target.files[0])} />
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 ${file ? 'bg-primary-50 dark:bg-primary-500/10' : 'bg-slate-100 dark:bg-slate-800'}`}>
              <Upload className={`w-8 h-8 ${file ? 'text-primary-600 dark:text-primary-400' : 'text-slate-400'}`} />
            </div>
            {file ? (
              <div><p className="font-semibold text-slate-900 dark:text-white">{file.name}</p><p className="text-slate-400 text-sm mt-1">{(file.size/1024).toFixed(0)} KB · Click to change</p></div>
            ) : (
              <div><p className="font-semibold text-slate-700 dark:text-slate-200">Drop your resume here or click to browse</p><p className="text-slate-400 text-sm mt-1">Supports PDF and TXT files up to 10MB</p></div>
            )}
          </div>
          {file && (
            <button onClick={analyze} disabled={loading} className="btn-primary w-full mt-4">
              {loading ? <><Loader className="w-4 h-4 animate-spin" /> Analyzing with AI...</> : <><FileText className="w-4 h-4" /> Analyze My Resume</>}
            </button>
          )}
        </>
      )}

      {analysis && (
        <div className="space-y-4 sm:space-y-5 animate-fade-in">
          {/* Score */}
          <div className="card p-4 sm:p-6">
            <div className="flex items-center gap-4 sm:gap-6">
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 flex-shrink-0">
                <svg className="w-20 h-20 sm:w-24 sm:h-24 -rotate-90" viewBox="0 0 36 36">
                  <circle cx="18" cy="18" r="15.9" fill="none" className="stroke-slate-100 dark:stroke-slate-800" strokeWidth="3" />
                  <circle cx="18" cy="18" r="15.9" fill="none" strokeWidth="3" stroke={scoreRing(analysis.overallScore)}
                    strokeDasharray={`${analysis.overallScore} ${100 - analysis.overallScore}`} strokeLinecap="round" />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center flex-col">
                  <span className={`text-xl sm:text-2xl font-extrabold tabular-nums ${scoreColor(analysis.overallScore)}`}>{analysis.overallScore}</span>
                  <span className="text-[10px] sm:text-[11px] font-medium text-slate-400">/100</span>
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">Resume Score</h2>
                  {analysis.atsScore != null && (
                    <span className="badge-primary text-[11px] sm:text-xs">ATS Fit: {analysis.atsScore}%</span>
                  )}
                </div>
                {analysis.summary && (
                  <p className="hidden sm:block text-slate-500 text-sm leading-relaxed dark:text-slate-400">{analysis.summary}</p>
                )}
                <button onClick={() => { setReplacing(true); setFile(null); }} className="btn-secondary btn-sm sm:btn mt-2 sm:mt-3">
                  <RefreshCw className="w-3.5 h-3.5" /> Analyze Another
                </button>
              </div>
            </div>
            {analysis.summary && (
              <p className="sm:hidden text-slate-500 text-xs leading-relaxed dark:text-slate-400 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                {analysis.summary}
              </p>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="card p-5">
              <h3 className="font-semibold text-slate-800 mb-3 flex items-center gap-2 dark:text-slate-100"><CheckCircle className="w-4 h-4 text-success-600 dark:text-success-400" /> Strengths</h3>
              <ul className="space-y-2">
                {analysis.strengths?.map((s,i)=><li key={i} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300"><span className="w-1.5 h-1.5 bg-success-500 rounded-full mt-1.5 flex-shrink-0"/>{s}</li>)}
              </ul>
            </div>
            <div className="card p-5">
              <h3 className="font-semibold text-slate-800 mb-3 flex items-center gap-2 dark:text-slate-100"><AlertCircle className="w-4 h-4 text-danger-500" /> Areas to Improve</h3>
              <ul className="space-y-2">
                {analysis.weaknesses?.map((w,i)=><li key={i} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300"><span className="w-1.5 h-1.5 bg-danger-500 rounded-full mt-1.5 flex-shrink-0"/>{w}</li>)}
              </ul>
            </div>
            <div className="card p-5">
              <h3 className="font-semibold text-slate-800 mb-3 flex items-center gap-2 dark:text-slate-100"><Lightbulb className="w-4 h-4 text-warning-500" /> Actionable Suggestions</h3>
              <ul className="space-y-2">
                {analysis.suggestions?.map((s,i)=><li key={i} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300"><span className="text-primary-600 font-bold flex-shrink-0 text-xs w-4 dark:text-primary-400">{i+1}.</span>{s}</li>)}
              </ul>
            </div>
            <div className="card p-5">
              <h3 className="font-semibold text-slate-800 mb-3 flex items-center gap-2 dark:text-slate-100"><Target className="w-4 h-4 text-primary-600 dark:text-primary-400" /> Skills to Learn</h3>
              <div className="flex flex-wrap gap-1.5 mb-4">
                {analysis.missingSkills?.map(s=><span key={s} className="badge bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300">{s}</span>)}
              </div>
              <h3 className="font-semibold text-slate-800 mb-2 flex items-center gap-2 dark:text-slate-100"><TrendingUp className="w-4 h-4 text-primary-600 dark:text-primary-400" /> Recommended Roles</h3>
              <div className="flex flex-wrap gap-1.5">
                {analysis.recommendedRoles?.map(r=><span key={r} className="badge-primary">{r}</span>)}
              </div>
            </div>
          </div>

          {/* ATS Optimization & Keywords */}
          {(analysis.atsScore != null || analysis.keywordsFound?.length > 0 || analysis.keywordsMissing?.length > 0) && (
            <div className="card p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-slate-800 flex items-center gap-2 dark:text-slate-100">
                    <ShieldCheck className="w-4 h-4 text-primary-600 dark:text-primary-400" /> ATS Compatibility &amp; Keywords
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Add missing role keywords naturally into your project &amp; experience bullets to raise your ATS score.
                  </p>
                </div>
                {analysis.atsScore != null && (
                  <span className="text-sm font-bold text-primary-600 dark:text-primary-400 tabular-nums flex-shrink-0">
                    ATS Fit: {analysis.atsScore}%
                  </span>
                )}
              </div>

              {analysis.atsScore != null && (
                <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      analysis.atsScore >= 80 ? 'bg-emerald-500' : analysis.atsScore >= 60 ? 'bg-amber-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${analysis.atsScore}%` }}
                  />
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-500" /> Keywords Detected
                  </p>
                  {analysis.keywordsFound?.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.keywordsFound.map(k => (
                        <span key={k} className="badge-success text-xs">{k}</span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">Re-analyze to extract detected ATS keywords.</p>
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
                    <Tags className="w-3.5 h-3.5 text-amber-500" /> Missing ATS Keywords to Add
                  </p>
                  {analysis.keywordsMissing?.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.keywordsMissing.map(k => (
                        <span key={k} className="badge-warning text-xs">+ {k}</span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">No major keyword gaps flagged.</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </PageContainer>
  );
}
