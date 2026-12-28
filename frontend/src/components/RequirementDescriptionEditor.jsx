import React, { useRef, useMemo, useState, useEffect } from 'react';
import RequirementAIBadge from './RequirementAIBadge';
import { useAIAudit } from '../context/AIAuditContext';

function escapeRegex(string) {
  return string.replace(/[/\-\\^$*+?.()|[\]{}]/g, '\\$&');
}

export default function RequirementDescriptionEditor({
  projectId,
  sectionId,
  sectionTitle,
  requirement,
  parentCandidates = [],
  onChange,
  onApplySuggestion,
  readOnly = false
}) {
  const { getAuditResult } = useAIAudit();
  const backdropRef = useRef(null);
  const textareaRef = useRef(null);

  const propValue = requirement?.description || '';
  const [localValue, setLocalValue] = useState(propValue);
  const lastEmittedRef = useRef(propValue);
  const latestLocalRef = useRef(propValue);
  const onChangeRef = useRef(onChange);
  const debounceTimerRef = useRef(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Sync external updates (e.g., AI rewrite or section switch) without interrupting active typing
  useEffect(() => {
    if (propValue !== lastEmittedRef.current) {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      lastEmittedRef.current = propValue;
      latestLocalRef.current = propValue;
      setLocalValue(propValue);
    }
  }, [propValue, requirement?.reqId]);

  const flushPendingChange = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
      const valToCommit = latestLocalRef.current;
      if (valToCommit !== lastEmittedRef.current) {
        lastEmittedRef.current = valToCommit;
        onChangeRef.current?.(valToCommit);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
        const valToCommit = latestLocalRef.current;
        if (valToCommit !== lastEmittedRef.current) {
          lastEmittedRef.current = valToCommit;
          onChangeRef.current?.(valToCommit);
        }
      }
    };
  }, []);

  const handleTextChange = (e) => {
    if (readOnly) return;
    const nextVal = e.target.value;
    latestLocalRef.current = nextVal;
    setLocalValue(nextVal);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      lastEmittedRef.current = nextVal;
      onChangeRef.current?.(nextVal);
    }, 180);
  };

  const value = localValue;
  const cachedAudit = getAuditResult(projectId, sectionId, requirement?.reqId);

  // Extract all flagged words from audit issues
  const flaggedWords = useMemo(() => {
    const issues = cachedAudit?.issues || [];
    return issues
      .map(i => i.flaggedWord)
      .filter(w => w && w !== 'None' && w.trim().length > 1);
  }, [cachedAudit]);

  // Handle synchronized scrolling between textarea and highlight backdrop
  const handleScroll = (e) => {
    if (backdropRef.current) {
      backdropRef.current.scrollTop = e.target.scrollTop;
      backdropRef.current.scrollLeft = e.target.scrollLeft;
    }
  };

  // Render backdrop text with wavy squiggly underline on flagged words
  const renderBackdrop = () => {
    if (!flaggedWords.length || !value) {
      return <span className="text-transparent">{value || ' '}</span>;
    }

    try {
      const pattern = new RegExp(`(\\b(?:${flaggedWords.map(escapeRegex).join('|')})\\b)`, 'gi');
      const parts = value.split(pattern);

      return parts.map((part, index) => {
        const isMatch = flaggedWords.some(
          w => w.toLowerCase() === part.toLowerCase()
        );

        if (isMatch) {
          return (
            <mark
              key={index}
              className="bg-amber-200/50 dark:bg-amber-900/50 text-transparent underline decoration-wavy decoration-amber-500 font-semibold rounded-xs"
            >
              {part}
            </mark>
          );
        }
        return (
          <span key={index} className="text-transparent">
            {part}
          </span>
        );
      });
    } catch {
      return <span className="text-transparent">{value}</span>;
    }
  };

  return (
    <div className="relative w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 transition focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-200">
      {/* 1. Underlying Highlight Mirror: renders the exact wavy squiggly underline under ambiguous words */}
      <div
        ref={backdropRef}
        aria-hidden="true"
        className="absolute inset-0 p-2.5 pr-10 text-sm leading-snug whitespace-pre-wrap break-words overflow-hidden pointer-events-none select-none font-normal"
        style={{ font: 'inherit', boxSizing: 'border-box' }}
      >
        {renderBackdrop()}
      </div>

      {/* 2. Interactive Textarea: transparent background so underlines shine directly beneath the words */}
      <textarea
        ref={textareaRef}
        value={value}
        onChange={handleTextChange}
        onBlur={flushPendingChange}
        readOnly={readOnly}
        onScroll={handleScroll}
        placeholder={readOnly ? 'Section in read-only mode...' : 'Requirement description...'}
        className={`w-full relative z-10 bg-transparent p-2.5 pr-10 text-sm focus:outline-none min-h-[46px] resize-y leading-snug ${
          readOnly ? 'cursor-not-allowed text-slate-500 dark:text-slate-400' : 'text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500'
        }`}
        style={{ font: 'inherit', boxSizing: 'border-box' }}
      />

      {/* 3. Sleek Corner Widget: strictly in the corner, never covers text */}
      <div className="absolute right-2.5 bottom-2.5 z-20 pointer-events-auto">
        <RequirementAIBadge
          projectId={projectId}
          sectionId={sectionId}
          sectionTitle={sectionTitle}
          requirement={requirement}
          parentCandidates={parentCandidates}
          onApplySuggestion={onApplySuggestion}
        />
      </div>
    </div>
  );
}
