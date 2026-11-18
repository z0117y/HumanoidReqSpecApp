import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Check, 
  X, 
  RefreshCw, 
  Layers, 
  FileText, 
  History
} from 'lucide-react';

export default function AIChangeIntelligenceModal({
  isOpen,
  onClose,
  targetVersion = 'v1.1',
  previousVersion = 'v1.0',
  diffAnalysis = {},
  aiResult = null,
  isLoading = false,
  onReanalyze,
  onApply
}) {
  const [useDetailedSections, setUseDetailedSections] = useState(false);
  const [editableSectionsChanged, setEditableSectionsChanged] = useState(
    aiResult?.sectionsChangedShort || ''
  );
  const [editableChangelog, setEditableChangelog] = useState(
    aiResult?.changelogDescription || ''
  );

  // Synchronize state when aiResult updates
  useEffect(() => {
    if (aiResult) {
      setEditableSectionsChanged(
        useDetailedSections
          ? (aiResult.sectionsChangedDetailed || aiResult.sectionsChangedShort || '')
          : (aiResult.sectionsChangedShort || '')
      );
      setEditableChangelog(aiResult.changelogDescription || '');
    }
  }, [aiResult, useDetailedSections]);

  const handleToggleDetailed = (detailed) => {
    setUseDetailedSections(detailed);
    if (aiResult) {
      setEditableSectionsChanged(
        detailed 
          ? (aiResult.sectionsChangedDetailed || aiResult.sectionsChangedShort || '')
          : (aiResult.sectionsChangedShort || '')
      );
    }
  };

  const handleSaveAndApply = () => {
    onApply({
      sectionsChanged: editableSectionsChanged,
      changelogDescription: editableChangelog,
      bullets: aiResult?.highlightBullets || []
    });
    onClose();
  };

  if (!isOpen) return null;

  const diffs = diffAnalysis?.diffs || [];

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[99999] flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 text-slate-800 dark:text-slate-100 max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-xl">
              <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                AI Change Summary
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Review detected section updates before applying to tables.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Detected Diffs */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-500" />
              Edited Sections ({diffs.length})
            </span>
            <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
              Version: {targetVersion}
            </span>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-3 max-h-40 overflow-y-auto space-y-2">
            {isLoading ? (
              <div className="py-5 flex items-center justify-center gap-2 text-slate-400 text-xs">
                <RefreshCw className="w-4 h-4 animate-spin text-indigo-500" />
                <span>Analyzing document changes...</span>
              </div>
            ) : diffs.length > 0 ? (
              diffs.map((d, i) => (
                <div key={i} className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs space-y-1">
                  <div className="flex items-center justify-between font-bold text-slate-800 dark:text-slate-100">
                    <span>Section {d.sectionId}: {d.sectionTitle}</span>
                  </div>
                  {d.changes && d.changes.length > 0 && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {d.changes.join(', ')}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="text-xs text-slate-400 italic py-2 text-center">
                No custom modifications detected (all sections at default template baseline).
              </div>
            )}
          </div>
        </div>

        {/* Output Fields */}
        <div className="space-y-3 pt-1">
          {/* Table 1.1 Field */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-indigo-500" />
                Table 1.1: Sections Changed in this Version
              </label>
              <div className="flex items-center gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleToggleDetailed(false)}
                  className={`px-2 py-0.5 rounded-md font-semibold transition cursor-pointer ${
                    !useDetailedSections 
                      ? 'bg-indigo-600 text-white shadow-2xs' 
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  Short
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleDetailed(true)}
                  className={`px-2 py-0.5 rounded-md font-semibold transition cursor-pointer ${
                    useDetailedSections 
                      ? 'bg-indigo-600 text-white shadow-2xs' 
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  Detailed
                </button>
              </div>
            </div>
            <input
              type="text"
              value={editableSectionsChanged}
              onChange={(e) => setEditableSectionsChanged(e.target.value)}
              placeholder="e.g. Section 3.6.1, Section 3.6.2"
              className="w-full text-xs font-semibold text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 outline-none focus:border-indigo-500"
            />
          </div>

          {/* Table 1.2 Field */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-indigo-500" />
              Table 1.2: Description of Changes
            </label>
            <textarea
              rows={2}
              value={editableChangelog}
              onChange={(e) => setEditableChangelog(e.target.value)}
              placeholder="Summary of changes..."
              className="w-full text-xs font-medium text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 outline-none focus:border-indigo-500 resize-none leading-relaxed"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onReanalyze}
            disabled={isLoading}
            className="px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 bg-slate-100 dark:bg-slate-800 rounded-xl transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Re-scan</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveAndApply}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Apply to Tables</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
