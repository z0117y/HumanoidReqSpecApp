import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { useAIAudit } from '../context/AIAuditContext';
import { getAuthHeaders } from '../utils/authHeaders';

const BACKEND_URL = (
  import.meta.env.VITE_BACKEND_URL || 
  (import.meta.env.PROD ? 'https://humanoidreqspecapp.onrender.com' : 'http://localhost:5000')
).replace(/\/+$/, '');

// Blank left in a rewrite for the user to fill in (same text as in the backend)
const hasBlankValue = (text) => (text || '').toLowerCase().includes('[value]');

export default function RequirementAIBadge({
  projectId,
  sectionId,
  sectionTitle,
  requirement,
  parentCandidates = [],
  onApplySuggestion
}) {
  const { saveAuditResult, getAuditResult, removeAuditResult } = useAIAudit();

  const [status, setStatus] = useState('idle'); // 'idle' | 'scanning' | 'clean' | 'suggestions'
  const [auditData, setAuditData] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [popoverPos, setPopoverPos] = useState({ top: 0, left: 0, openUpward: false });

  const [recheckCount, setRecheckCount] = useState(0);

  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const desc = (requirement?.description || '').trim();
  const currentVnV = requirement?.vv || '';
  const currentLink = requirement?.linkage || '';
  const reqId = requirement?.reqId || '';

  // Load cached audit on mount
  useEffect(() => {
    if (!reqId || desc.length < 8) {
      setStatus('idle');
      setAuditData(null);
      if (reqId && typeof removeAuditResult === 'function') {
        removeAuditResult(projectId, sectionId, reqId);
      }
      return;
    }

    const cached = getAuditResult(projectId, sectionId, reqId);
    if (cached) {
      if (
        (cached.isCompliant && (!cached.issues || cached.issues.length === 0)) ||
        (cached.suggestedRewrite && !hasBlankValue(desc) && desc.trim() === cached.suggestedRewrite.trim())
      ) {
        setStatus('clean');
        setAuditData({ isCompliant: true, issues: [], suggestedRewrite: '' });
        if (typeof removeAuditResult === 'function') {
          removeAuditResult(projectId, sectionId, reqId);
        }
      } else {
        setAuditData(cached);
        setStatus('suggestions');
      }
    }
  }, [projectId, sectionId, reqId]);

  // Debounced auto-scan
  useEffect(() => {
    if (!desc || desc.length < 8) {
      setStatus('idle');
      setAuditData(null);
      if (reqId && typeof removeAuditResult === 'function') {
        removeAuditResult(projectId, sectionId, reqId);
      }
      return;
    }

    const cached = getAuditResult(projectId, sectionId, reqId);
    if (cached && cached.suggestedRewrite && !hasBlankValue(desc) && desc.trim() === cached.suggestedRewrite.trim()) {
      setStatus('clean');
      setAuditData({ isCompliant: true, issues: [], suggestedRewrite: '' });
      if (typeof removeAuditResult === 'function') {
        removeAuditResult(projectId, sectionId, reqId);
      }
      return;
    }

    setStatus('scanning');

    const timer = setTimeout(async () => {
      try {
        const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
        const response = await fetch(`${BACKEND_URL}/api/agent/scan-requirement`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            sectionId,
            sectionTitle,
            requirement,
            parentCandidates
          })
        });

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data = await response.json();

        if (data.isCompliant && (!data.issues || data.issues.length === 0)) {
          setStatus('clean');
          setAuditData({ provider: data.provider, isCompliant: true, issues: [], suggestedRewrite: '' });
          if (typeof removeAuditResult === 'function') {
            removeAuditResult(projectId, sectionId, reqId);
          }
        } else {
          setAuditData(data);
          saveAuditResult({
            projectId,
            sectionId,
            sectionTitle,
            requirement,
            auditData: data
          });
          setStatus('suggestions');
        }
      } catch (err) {
        console.warn('[RequirementAIBadge] scan error:', err);
        setStatus('idle');
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [desc, currentVnV, currentLink, sectionId, reqId, projectId, recheckCount]);

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverWidth = 440;
    const popoverHeight = 360;

    let left = rect.left - 200;
    if (left + popoverWidth > window.innerWidth - 16) {
      left = Math.max(16, window.innerWidth - popoverWidth - 16);
    }
    if (left < 16) left = 16;

    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < popoverHeight && rect.top > popoverHeight;
    const top = openUpward ? rect.top - 8 : rect.bottom + 8;

    setPopoverPos({ top, left, openUpward });
  };

  const handleToggle = (e) => {
    e?.stopPropagation();
    if (!isOpen) {
      updatePosition();
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('resize', updatePosition);
      window.addEventListener('scroll', updatePosition, true);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen]);

  const handleApply = () => {
    if (!auditData) return;
    onApplySuggestion({
      description: auditData.suggestedRewrite || requirement.description,
      vv: auditData.suggestedVnV || requirement.vv,
      linkage: auditData.suggestedParentLink || requirement.linkage
    });
    if (typeof removeAuditResult === 'function') {
      removeAuditResult(projectId, sectionId, reqId);
    }
    if (hasBlankValue(auditData.suggestedRewrite)) {
      // The rewrite has a blank, so it is checked again instead of being shown as correct
      setStatus('scanning');
      setAuditData(null);
    } else {
      setStatus('clean');
      setAuditData({ isCompliant: true, issues: [], suggestedRewrite: '' });
    }
    setIsOpen(false);
  };

  const handleCheckAgain = () => {
    setIsOpen(false);
    setRecheckCount(count => count + 1);
  };

  const issueCount = auditData?.issues?.length || 0;
  const usedBackupRules = auditData?.provider === 'heuristic_fallback';

  return (
    <>
      {/* Corner Status Pill: Strictly 24px, never pushes or overlaps sentence */}
      <div className="relative inline-flex items-center select-none">
        {status === 'scanning' && (
          <span
            className="flex items-center justify-center w-6 h-6 rounded-full bg-indigo-50/90 dark:bg-indigo-950/90 text-indigo-500 border border-indigo-200/80 dark:border-indigo-800 shadow-2xs animate-pulse"
            title="HumanoidReqSpec Copilot verifying IEEE 29148..."
          >
            <Sparkles className="w-3.5 h-3.5 animate-spin" />
          </span>
        )}

        {status === 'clean' && (
          <button
            ref={triggerRef}
            type="button"
            onClick={handleToggle}
            className={`flex items-center justify-center w-6 h-6 rounded-full border hover:scale-110 transition shadow-2xs cursor-pointer ${
              usedBackupRules
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-300 dark:border-slate-600'
                : 'bg-emerald-50/90 dark:bg-emerald-950/90 text-emerald-600 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-800'
            }`}
            title={usedBackupRules ? 'Basic check only. Click for details' : 'ISO/IEC/IEEE 29148 Compliant'}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
          </button>
        )}

        {status === 'suggestions' && (
          <button
            ref={triggerRef}
            type="button"
            onClick={handleToggle}
            className="flex items-center gap-1 px-1.5 h-6 rounded-full bg-amber-50 dark:bg-amber-950/90 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700 hover:scale-105 transition shadow-2xs cursor-pointer animate-in fade-in"
            title={`Click to view suggestions`}
          >
            <Sparkles className="w-3 h-3 text-amber-500 animate-pulse" />
            <span className="text-[10px] font-bold leading-none">{issueCount || 1}</span>
          </button>
        )}
      </div>

      {/* Floating Popover via Portal */}
      {isOpen && auditData && createPortal(
        <div
          ref={popoverRef}
          style={{
            position: 'fixed',
            top: popoverPos.openUpward ? 'auto' : `${popoverPos.top}px`,
            bottom: popoverPos.openUpward ? `${window.innerHeight - popoverPos.top}px` : 'auto',
            left: `${popoverPos.left}px`,
            zIndex: 999999
          }}
          className="w-[450px] max-w-[92vw] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-4 space-y-3 text-xs text-slate-800 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-md"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-slate-800 dark:text-white text-xs">HumanoidReqSpec Quality Audit</h4>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  ISO/IEC/IEEE 29148 Standard Check
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Number of issues found */}
          <div className="flex justify-between items-center text-[11px]">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Issues Found</span>
            <span className={`font-bold ${issueCount === 0 ? 'text-emerald-500' : 'text-amber-500'}`}>
              {issueCount}
            </span>
          </div>

          {/* Shown when the online AI did not answer and the backup rules were used */}
          {usedBackupRules && (
            <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2.5">
              <p className="text-[11px] leading-relaxed">
                <span className="font-bold">Basic check only.</span> The online AI did not answer, so some issues may be missed.
              </p>
              <button
                type="button"
                onClick={handleCheckAgain}
                className="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition cursor-pointer"
              >
                Check Again
              </button>
            </div>
          )}

          {/* Compliant zero-issue confirmation */}
          {issueCount === 0 && !usedBackupRules && (
            <div className="p-3 rounded-xl border border-emerald-200/90 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="text-[11px] leading-relaxed">
                <span className="font-bold">Specification Clean &amp; Verifiable.</span> This requirement satisfies ISO/IEC/IEEE 29148 standards and EARS syntax with zero quality defects.
              </div>
            </div>
          )}

          {/* Issues with Wavy Underline on the flagged word */}
          {auditData.issues && auditData.issues.length > 0 && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {auditData.issues.map((iss, i) => {
                const isLevel = iss.type === 'level_mismatch' || 
                  /appropriate for (system|software|business|stakeholder)|belongs in section|level mismatch|should focus on the 'what'/i.test(iss.message || '');
                return (
                  <div
                    key={i}
                    className={`p-2 rounded-xl border space-y-0.5 ${
                      isLevel
                        ? 'border-purple-200/80 dark:border-purple-900/60 bg-purple-50/50 dark:bg-purple-950/30 text-purple-900 dark:text-purple-200'
                        : 'border-amber-200/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <AlertTriangle className={`w-3.5 h-3.5 shrink-0 ${isLevel ? 'text-purple-600 dark:text-purple-400' : 'text-amber-600 dark:text-amber-400'}`} />
                      <span className="font-bold text-[10px] uppercase tracking-wider">
                        {isLevel ? 'Level Mismatch' :
                         iss.type === 'ambiguity' ? 'Ambiguous Term' : 
                         iss.type === 'vv_mismatch' ? 'V&V Mismatch' :
                         iss.type === 'completeness' ? 'Missing Information' : 'Traceability Gap'}
                      </span>
                      {iss.flaggedWord && iss.flaggedWord !== 'None' && (
                        <span className={`ml-auto font-mono text-[10px] px-1.5 py-0.5 rounded font-bold underline decoration-wavy ${
                          isLevel
                            ? 'bg-purple-200/70 dark:bg-purple-900 text-purple-950 dark:text-purple-100 decoration-purple-500'
                            : 'bg-amber-200/70 dark:bg-amber-900 text-amber-950 dark:text-amber-100 decoration-amber-500'
                        }`}>
                          "{iss.flaggedWord}"
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                      {iss.message}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Level Fit Recommendation Banner */}
          {(() => {
            const levelIssue = auditData.issues?.find(iss => 
              iss.type === 'level_mismatch' || 
              /appropriate for (system|software|business|stakeholder)|belongs in section|level mismatch|should focus on the 'what'/i.test(iss.message || '')
            );
            const effectiveSuggestedLevel = auditData.suggestedLevel || (
              levelIssue?.message?.toLowerCase().includes('software') ? 'Section 6 (Software Requirements Specification)' :
              levelIssue?.message?.toLowerCase().includes('system') ? 'Section 5 (System Requirements Specification)' :
              levelIssue?.message?.toLowerCase().includes('business') ? 'Section 3 (Business Requirements Specification)' :
              levelIssue?.message?.toLowerCase().includes('stakeholder') ? 'Section 4 (Stakeholder Requirements Specification)' :
              null
            );
            const effectiveStatus = auditData.levelFitStatus || (
              levelIssue?.message?.toLowerCase().includes('rather than the \'how\'') || levelIssue?.message?.toLowerCase().includes('derived from')
                ? 'Belongs to Another Level'
                : 'Level Mismatch'
            );

            if (!effectiveSuggestedLevel && !auditData.suggestedLevel && (!auditData.levelFitStatus || auditData.levelFitStatus === 'Fits Current Level')) {
              return null;
            }

            return (
              <div className="p-2.5 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50/70 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-between">
                  <span>Specification Level:</span>
                  <span className="px-1.5 py-0.5 rounded bg-purple-200/80 dark:bg-purple-900 font-mono text-[9px]">
                    {effectiveStatus}
                  </span>
                </div>
                {effectiveSuggestedLevel && (
                  <div className="text-[11px]">
                    Recommended Level: <span className="font-bold text-purple-700 dark:text-purple-300">{effectiveSuggestedLevel}</span>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Proposed EARS Rewrite */}
          {auditData.suggestedRewrite && auditData.suggestedRewrite !== requirement.description && (
            <div className="space-y-1.5 p-2.5 rounded-xl border border-indigo-100 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/30">
              <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                Proposed Formal IEEE Rewrite (EARS syntax):
              </div>
              <p className="text-xs text-slate-800 dark:text-slate-100 font-medium leading-relaxed italic bg-white dark:bg-slate-800 p-2 rounded-lg border border-indigo-100 dark:border-indigo-800">
                "{auditData.suggestedRewrite}"
              </p>
              {hasBlankValue(auditData.suggestedRewrite) && (
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Replace <span className="font-mono font-bold">[value]</span> with the real value for your project.
                </p>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Dismiss
            </button>
            {auditData.suggestedRewrite && auditData.suggestedRewrite !== requirement.description && (
              <button
                type="button"
                onClick={handleApply}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 active:scale-95 transition shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Apply Rewrite</span>
              </button>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
