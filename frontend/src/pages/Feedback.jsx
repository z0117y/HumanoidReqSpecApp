import React, { useState } from 'react';
import { Star, Send, CheckCircle2, MessageSquare, Zap, Layout, Layers, Loader2 } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useDialog } from '../context/DialogContext';

// ── Reusable Star Rating ────────────────────────────────────────────
function StarRating({ value, onChange, size = 'md' }) {
  const [hovered, setHovered] = useState(0);
  const sz = size === 'lg' ? 'w-9 h-9' : 'w-6 h-6';
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          onMouseEnter={() => setHovered(n)}
          onMouseLeave={() => setHovered(0)}
          className="focus:outline-none transition-transform hover:scale-110"
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
        >
          <Star
            className={`${sz} transition-colors ${
              n <= (hovered || value)
                ? 'fill-amber-400 text-amber-400'
                : 'text-gray-300'
            }`}
          />
        </button>
      ))}
    </div>
  );
}

// ── Category Row ────────────────────────────────────────────────────
function CategoryRow({ icon, label, description, value, onChange }) {
  const Icon = icon;
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 border-b border-gray-100 dark:border-slate-800 last:border-0">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-slate-800 flex items-center justify-center flex-shrink-0 mt-0.5">
          <Icon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-800 dark:text-slate-100">{label}</p>
          <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">{description}</p>
        </div>
      </div>
      <StarRating value={value} onChange={onChange} />
    </div>
  );
}

// ── Sentiment Pill ──────────────────────────────────────────────────
const SENTIMENTS = [
  { emoji: '😞', label: 'Frustrated' },
  { emoji: '😐', label: 'Neutral'    },
  { emoji: '🙂', label: 'Satisfied'  },
  { emoji: '😄', label: 'Delighted'  },
];

// ── Main Page ───────────────────────────────────────────────────────
export default function Feedback() {
  const { user } = useAuth();
  const { showError } = useDialog();
  const [overall, setOverall]       = useState(0);
  const [usability, setUsability]   = useState(0);
  const [design, setDesign]         = useState(0);
  const [features, setFeatures]     = useState(0);
  const [sentiment, setSentiment]   = useState('');
  const [comments, setComments]     = useState('');
  const [name, setName]             = useState('');
  const [submitted, setSubmitted]   = useState(false);
  const [errors, setErrors]         = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const e = {};
    if (!overall)   e.overall   = 'Please give an overall rating.';
    if (!usability) e.usability = 'Please rate usability.';
    if (!design)    e.design    = 'Please rate the design.';
    if (!features)  e.features  = 'Please rate the features.';
    if (!sentiment) e.sentiment = 'Please choose a sentiment.';
    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('feedback')
        .insert([{
          user_id: user?.id || null,
          name: name || user?.name || 'Anonymous',
          overall_rating: overall,
          usability_rating: usability,
          design_rating: design,
          features_rating: features,
          sentiment: sentiment,
          feedback_text: comments
        }]);

      if (error) throw error;
      setSubmitted(true);
    } catch (err) {
      console.error('Error submitting feedback:', err);
      showError(err, 'Unable to Submit Feedback', 'We could not send your feedback right now. Please try again in a moment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-2xl mx-auto flex flex-col items-center justify-center py-24 px-4 text-center animate-fade-in-up">
        <div className="w-20 h-20 rounded-full bg-green-100 dark:bg-emerald-950/60 border border-green-200 dark:border-emerald-800 flex items-center justify-center mb-6 shadow-sm">
          <CheckCircle2 className="w-10 h-10 text-green-500 dark:text-emerald-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Thank you, {name || 'friend'}!</h2>
        <p className="text-gray-500 dark:text-slate-400 text-sm max-w-sm">
          Your feedback has been received. We truly appreciate your time and will use your input to make HumanoidReqSpecApp even better.
        </p>
        <button
          onClick={() => {
            setSubmitted(false);
            setOverall(0); setUsability(0); setDesign(0); setFeatures(0);
            setSentiment(''); setComments(''); setName(''); setErrors({});
          }}
          className="mt-8 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-sm font-semibold rounded-full shadow hover:shadow-md transition-all hover:from-blue-700 hover:to-indigo-700 cursor-pointer"
        >
          Submit Another
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-20 animate-fade-in-up">

      {/* Page header */}
      <div className="flex items-center space-x-4 mb-2">
        <button
          onClick={() => window.history.back()}
          className="p-2 bg-white dark:bg-slate-800 text-gray-600 dark:text-slate-300 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700 transition flex items-center justify-center text-sm font-medium cursor-pointer"
        >
          <span className="mr-1">←</span> Back
        </button>
        <div>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-white tracking-tight">Share Feedback</h2>
          <p className="text-sm text-gray-500 dark:text-slate-400">Help us improve HumanoidReqSpecApp</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">

        {/* ── Overall Rating Card ─────────────────────────────── */}
        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-gray-200 dark:border-slate-800 overflow-hidden">
          <div className="p-6 bg-gradient-to-r from-blue-600 to-indigo-600 flex flex-col items-center text-center">
            <MessageSquare className="w-8 h-8 text-white/80 mb-2" />
            <h3 className="text-lg font-bold !text-white" style={{ color: '#ffffff' }}>Overall Experience</h3>
            <p className="text-blue-100 text-xs mt-1 mb-4">How would you rate your overall experience?</p>
            <StarRating value={overall} onChange={(v) => { setOverall(v); setErrors(p => ({ ...p, overall: '' })); }} size="lg" />
            {errors.overall && <p className="text-red-200 text-xs mt-2">{errors.overall}</p>}
          </div>
        </div>

        {/* ── Category Ratings ────────────────────────────────── */}
        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-gray-200 dark:border-slate-800 p-6">
          <h4 className="text-sm font-bold text-gray-800 dark:text-slate-100 uppercase tracking-wider mb-1">Rate by Category</h4>
          <p className="text-xs text-gray-500 dark:text-slate-400 mb-3">Tell us more about specific aspects.</p>

          <CategoryRow
            icon={Zap}
            label="Usability"
            description="How easy was it to navigate and use?"
            value={usability}
            onChange={(v) => { setUsability(v); setErrors(p => ({ ...p, usability: '' })); }}
          />
          {errors.usability && <p className="text-red-500 text-xs -mt-2 mb-1 pl-12">{errors.usability}</p>}

          <CategoryRow
            icon={Layout}
            label="Design & Aesthetics"
            description="How visually appealing is the interface?"
            value={design}
            onChange={(v) => { setDesign(v); setErrors(p => ({ ...p, design: '' })); }}
          />
          {errors.design && <p className="text-red-500 text-xs -mt-2 mb-1 pl-12">{errors.design}</p>}

          <CategoryRow
            icon={Layers}
            label="Features & Functionality"
            description="Does the app meet your workflow needs?"
            value={features}
            onChange={(v) => { setFeatures(v); setErrors(p => ({ ...p, features: '' })); }}
          />
          {errors.features && <p className="text-red-500 text-xs -mt-2 pl-12">{errors.features}</p>}
        </div>

        {/* ── Sentiment Picker ─────────────────────────────────── */}
        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-gray-200 dark:border-slate-800 p-6">
          <h4 className="text-sm font-bold text-gray-800 dark:text-slate-100 uppercase tracking-wider mb-1">How do you feel?</h4>
          <p className="text-xs text-gray-500 dark:text-slate-400 mb-4">Pick the emoji that best captures your mood.</p>
          <div className="grid grid-cols-4 gap-3">
            {SENTIMENTS.map(({ emoji, label }) => (
              <button
                key={label}
                type="button"
                onClick={() => { setSentiment(label); setErrors(p => ({ ...p, sentiment: '' })); }}
                className={`flex flex-col items-center gap-1.5 py-3 rounded-xl border-2 transition-all text-xs font-medium focus:outline-none cursor-pointer
                  ${sentiment === label
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 shadow-xs'
                    : 'border-gray-200 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:border-gray-300 dark:hover:border-slate-600 hover:bg-gray-50 dark:hover:bg-slate-800'
                  }`}
              >
                <span className="text-2xl leading-none">{emoji}</span>
                {label}
              </button>
            ))}
          </div>
          {errors.sentiment && <p className="text-red-500 text-xs mt-2">{errors.sentiment}</p>}
        </div>

        {/* ── Text Feedback ───────────────────────────────────── */}
        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-gray-200 dark:border-slate-800 p-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1.5">
              Your Name <span className="font-normal text-gray-400 dark:text-slate-500">(optional)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Ahmad Razif"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg px-3 py-2.5 text-sm placeholder-gray-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1.5">
              Additional Comments <span className="font-normal text-gray-400 dark:text-slate-500">(optional)</span>
            </label>
            <textarea
              rows={4}
              placeholder="Share your thoughts, suggestions, or report any issues…"
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg px-3 py-2.5 text-sm placeholder-gray-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
            />
          </div>
        </div>

        {/* ── Submit ──────────────────────────────────────────── */}
        <div className="flex justify-end">
          <button
            type="submit"
            id="feedback-submit-btn"
            disabled={isSubmitting}
            className="flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-sm font-semibold rounded-full shadow-md hover:shadow-lg hover:from-blue-700 hover:to-indigo-700 transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                Submit Feedback
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
