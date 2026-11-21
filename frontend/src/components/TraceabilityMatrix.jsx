import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  ArrowRight, ExternalLink, AlertTriangle, CheckCircle, Cpu, Code, 
  Activity, ShieldAlert, FileText, Table as TableIcon, GitMerge, 
  Link as LinkIcon, Search, RefreshCw, X, Edit3, Check, Info,
  BookOpen, HelpCircle, Printer
} from 'lucide-react';
import { printRtmPdf } from '../utils/rtmPdfExport';

const getCategory = (reqId, sectionId = '', sectionTitle = '') => {
  const upper = (reqId || '').toUpperCase();
  if (upper.startsWith('BR_') || upper.startsWith('BR')) return 'BR';
  if (upper.startsWith('STR_') || upper.startsWith('STR') || upper.startsWith('UC_') || upper.startsWith('UC')) return 'STR';
  if (upper.startsWith('SYR_') || upper.startsWith('SYR') || upper.startsWith('SYS_') || upper.startsWith('SYS') || upper.startsWith('FR_') || upper.startsWith('FR')) return 'SYR';
  if (upper.startsWith('HR_') || upper.startsWith('HR')) return 'HR';
  if (upper.startsWith('SWR_') || upper.startsWith('SWR') || upper.startsWith('SR_') || upper.startsWith('SR')) return 'SWR';

  // Section ID or Section Title Fallback
  const sId = String(sectionId || '');
  const sTitle = String(sectionTitle || '').toLowerCase();
  if (sId.startsWith('3.') || sId === '3' || sTitle.includes('business')) return 'BR';
  if (sId.startsWith('4.') || sId === '4' || sTitle.includes('stakeholder') || sTitle.includes('user')) return 'STR';
  if (sId.startsWith('5.') || sId === '5' || sTitle.includes('system')) {
    if (sTitle.includes('hardware') || upper.includes('HR')) return 'HR';
    return 'SYR';
  }
  if (sId.startsWith('6.') || sId === '6' || sTitle.includes('software')) return 'SWR';

  return 'OTHER';
};

const getCategoryName = (cat) => {
  switch (cat) {
    case 'BR': return 'Business Requirement (BR)';
    case 'STR': return 'Stakeholder Requirement (UC)';
    case 'SYR': return 'System Requirement (FR)';
    case 'HR': return 'Hardware Requirement (HR)';
    case 'SWR': return 'Software Requirement (SR)';
    default: return 'Other';
  }
};

// Reusable placeholder slot for unlinked or unreachable branches in Flow View
const EmptyTraceSlot = ({ label = 'No linked requirement', hint = 'Unconnected path' }) => (
  <div className="h-full min-h-[90px] w-full border border-dashed border-slate-300 dark:border-slate-700 rounded-xl flex flex-col items-center justify-center p-3 text-center bg-slate-50/80 dark:bg-slate-800/40">
    <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400 mb-1" />
    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">{label}</span>
    <span className="text-[10px] text-slate-500 dark:text-slate-400 italic mt-0.5">{hint}</span>
  </div>
);

// Reusable requirement card for Flow View with high-contrast colored borders, full multiline text wrapping, and connector cues
const ReqCard = ({ req, onNavigate, onEditLink }) => {
  if (!req) return null;

  const cat = getCategory(req.reqId, req._sectionId, req._sectionTitle);

  // High contrast category styles for both Light and Dark mode
  const catStyles = {
    BR: {
      border: 'border-2 border-blue-500 dark:border-blue-400',
      bg: 'bg-white dark:bg-slate-800',
      badge: 'bg-blue-100 dark:bg-blue-950/90 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-700',
      shadow: 'shadow-sm'
    },
    STR: {
      border: 'border-2 border-indigo-500 dark:border-indigo-400',
      bg: 'bg-white dark:bg-slate-800',
      badge: 'bg-indigo-100 dark:bg-indigo-950/90 text-indigo-800 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-700',
      shadow: 'shadow-sm'
    },
    SYR: {
      border: 'border-2 border-emerald-500 dark:border-emerald-400',
      bg: 'bg-white dark:bg-slate-800',
      badge: 'bg-emerald-100 dark:bg-emerald-950/90 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700',
      shadow: 'shadow-sm'
    },
    HR: {
      border: 'border-2 border-amber-500 dark:border-amber-400',
      bg: 'bg-white dark:bg-slate-800',
      badge: 'bg-amber-100 dark:bg-amber-950/90 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700',
      shadow: 'shadow-sm'
    },
    SWR: {
      border: 'border-2 border-rose-500 dark:border-rose-400',
      bg: 'bg-white dark:bg-slate-800',
      badge: 'bg-rose-100 dark:bg-rose-950/90 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-700',
      shadow: 'shadow-sm'
    }
  }[cat] || {
    border: 'border-2 border-slate-300 dark:border-slate-600',
    bg: 'bg-white dark:bg-slate-800',
    badge: 'bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700',
    shadow: 'shadow-sm'
  };
  
  return (
    <div className={`group relative ${catStyles.border} ${catStyles.bg} rounded-xl p-3.5 ${catStyles.shadow} transition duration-200 flex flex-col justify-between min-h-[110px]`}>
      <div>
        <div className="flex justify-between items-start gap-1.5 mb-2">
          <span className={`px-2.5 py-0.5 rounded-md text-xs font-extrabold tracking-wide uppercase font-mono shadow-xs ${catStyles.badge}`}>
            {req.reqId}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {onEditLink && (
              <button
                type="button"
                onClick={() => onEditLink(req)}
                title="Edit Linkage & V&V"
                className="text-slate-400 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 transition p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <LinkIcon className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate(req._sectionId)}
              title={`Go to section ${req._sectionId}`}
              className="text-slate-400 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 transition p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-800 dark:text-slate-100 font-semibold whitespace-normal break-words mb-2.5 leading-relaxed">
          {req.description || <span className="italic text-slate-400 dark:text-slate-500">No description provided</span>}
        </p>
      </div>

      <div className="pt-2 border-t border-slate-100 dark:border-slate-700/80 mt-auto space-y-1">
        {(req.vv || req.v_and_v) && (
          <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
            <span className="font-bold text-slate-700 dark:text-slate-200 shrink-0">V&amp;V:</span>
            <span className="text-slate-600 dark:text-slate-300 font-medium whitespace-normal break-words" title={req.vv || req.v_and_v}>
              {req.vv || req.v_and_v}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-600 dark:text-slate-400">Sec {req._sectionId}</span>
        </div>
      </div>
    </div>
  );
};

// Orthogonal Branch Connector with Sharp Arrowhead physically touching requirement cards
const BranchConnector = ({ 
  type = 'stem', // 'parent-stem' | 'child-branch'
  siblingIndex = 0, 
  totalSiblings = 1,
  color = 'blue' // 'blue' | 'indigo' | 'emerald'
}) => {
  const colorMap = {
    blue: {
      line: 'bg-blue-500 dark:bg-blue-400',
      arrow: 'border-l-blue-600 dark:border-l-blue-400'
    },
    indigo: {
      line: 'bg-indigo-500 dark:bg-indigo-400',
      arrow: 'border-l-indigo-600 dark:border-l-indigo-400'
    },
    emerald: {
      line: 'bg-emerald-500 dark:bg-emerald-400',
      arrow: 'border-l-emerald-600 dark:border-l-emerald-400'
    }
  }[color] || {
    line: 'bg-slate-400 dark:bg-slate-500',
    arrow: 'border-l-slate-600 dark:border-l-slate-400'
  };

  if (type === 'parent-stem') {
    return (
      <div className="absolute right-0 top-1/2 -translate-y-1/2 w-4 h-[2.5px] pointer-events-none z-10 flex items-center">
        <div className={`w-full h-full ${colorMap.line} rounded-full`} />
      </div>
    );
  }

  if (type === 'child-branch') {
    return (
      <div className="absolute left-0 top-0 bottom-0 w-4 pointer-events-none z-10">
        {/* Vertical trunk line along the column seam */}
        {totalSiblings > 1 && siblingIndex === 0 && (
          <div className={`absolute left-0 top-1/2 bottom-0 w-[2.5px] ${colorMap.line}`} />
        )}
        {totalSiblings > 1 && siblingIndex > 0 && siblingIndex < totalSiblings - 1 && (
          <div className={`absolute left-0 top-0 bottom-0 w-[2.5px] ${colorMap.line}`} />
        )}
        {totalSiblings > 1 && siblingIndex === totalSiblings - 1 && (
          <div className={`absolute left-0 top-0 h-1/2 w-[2.5px] ${colorMap.line}`} />
        )}

        {/* Horizontal branch extending from seam to the card */}
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-[2.5px] flex items-center">
          <div className={`w-full h-full ${colorMap.line}`} />
        </div>

        {/* Sharp Arrowhead touching the card's left edge */}
        <div 
          className={`absolute right-0 top-1/2 -translate-y-1/2 w-0 h-0 border-y-[5px] border-y-transparent border-l-[7px] ${colorMap.arrow}`} 
        />
      </div>
    );
  }

  return null;
};

export default function TraceabilityMatrix({ 
  projectBlocks, 
  projectName = 'Project',
  project,
  docMeta,
  onNavigateToSection, 
  onUpdateRequirementLinkage,
  onSeedHtgMatrix,
  onOpenHandbook
}) {
  const [viewMode, setViewMode] = useState('table'); // Default to formal SRS document table view
  const [searchQuery, setSearchQuery] = useState('');
  const [editingReq, setEditingReq] = useState(null);
  const [editLinkageValue, setEditLinkageValue] = useState('');
  const [editVvValue, setEditVvValue] = useState('');
  const [diagFilter, setDiagFilter] = useState('all'); // 'all' | 'unlinked' | 'broken' | 'uncovered' | 'vv'
  const [showOnlyLinked, setShowOnlyLinked] = useState(true);

  // Extract all requirements from projectBlocks
  const allReqs = useMemo(() => {
    return Object.values(projectBlocks || {})
      .flat()
      .flatMap(b => (b.requirements || []).map(r => ({
        ...r,
        _sectionId: b.id,
        _sectionTitle: b.title
      })))
      .filter(r => r.reqId);
  }, [projectBlocks]);

  // Group by category with enhanced resolution
  const brs = useMemo(() => allReqs.filter(r => getCategory(r.reqId, r._sectionId, r._sectionTitle) === 'BR'), [allReqs]);
  const strs = useMemo(() => allReqs.filter(r => getCategory(r.reqId, r._sectionId, r._sectionTitle) === 'STR'), [allReqs]);
  const syrs = useMemo(() => allReqs.filter(r => getCategory(r.reqId, r._sectionId, r._sectionTitle) === 'SYR'), [allReqs]);
  const hrs = useMemo(() => allReqs.filter(r => getCategory(r.reqId, r._sectionId, r._sectionTitle) === 'HR'), [allReqs]);
  const swrs = useMemo(() => allReqs.filter(r => getCategory(r.reqId, r._sectionId, r._sectionTitle) === 'SWR'), [allReqs]);

  // Filtered BRs for Interactive Flow View: hides unlinked orphan BRs when showOnlyLinked is active
  const flowBrs = useMemo(() => {
    if (!showOnlyLinked) return brs;
    return brs.filter(br => {
      const childStrs = strs.filter(s => s.linkage === br.reqId);
      const directSyrs = syrs.filter(s => s.linkage === br.reqId);
      return childStrs.length > 0 || directSyrs.length > 0;
    });
  }, [brs, strs, syrs, showOnlyLinked]);

  // Track which requirement IDs have been mapped in the primary matrix
  const visited = new Set();
  const markVisited = (req) => {
    if (req) visited.add(req.reqId);
  };

  // Comprehensive Diagnostics Evaluation
  // Non-BR requirements that should have an upward parent linkage
  const downstreamReqs = useMemo(() => allReqs.filter(r => getCategory(r.reqId, r._sectionId, r._sectionTitle) !== 'BR'), [allReqs]);

  // 1. Unlinked Upward (No linkage specified)
  const unlinkedReqs = useMemo(() => downstreamReqs.filter(r => !r.linkage || !r.linkage.trim()), [downstreamReqs]);

  // 2. Broken / Dangling Linkage (Linkage specified, but target reqId does not exist anywhere in project)
  const brokenLinkageReqs = useMemo(() => allReqs.filter(r => {
    if (!r.linkage || !r.linkage.trim()) return false;
    return !allReqs.some(p => p.reqId === r.linkage.trim());
  }), [allReqs]);

  // 3. Uncovered Business Goals (BRs with 0 downstream child requirements linking to them)
  const uncoveredBrs = useMemo(() => brs.filter(b => {
    return !allReqs.some(ch => ch.linkage && ch.linkage.trim() === b.reqId);
  }), [brs, allReqs]);

  // 4. Missing V&V method
  const missingVvReqs = useMemo(() => allReqs.filter(r => {
    const val = r.vv || r.v_and_v;
    return !val || (typeof val === 'string' && !val.trim());
  }), [allReqs]);

  // Total issues (traceability links + V&V completeness)
  const totalIssuesCount = unlinkedReqs.length + brokenLinkageReqs.length + uncoveredBrs.length + missingVvReqs.length;

  const filteredDiagnosticsItems = useMemo(() => {
    const items = [];
    if (diagFilter === 'all' || diagFilter === 'unlinked') {
      unlinkedReqs.forEach(r => items.push({ reqId: r.reqId, _sectionId: r._sectionId, description: r.description, type: 'unlinked', req: r }));
    }
    if (diagFilter === 'all' || diagFilter === 'broken') {
      brokenLinkageReqs.forEach(r => items.push({ reqId: r.reqId, _sectionId: r._sectionId, description: r.description, type: 'broken', req: r }));
    }
    if (diagFilter === 'all' || diagFilter === 'uncovered') {
      uncoveredBrs.forEach(r => items.push({ reqId: r.reqId, _sectionId: r._sectionId, description: r.description, type: 'uncovered', req: r }));
    }
    if (diagFilter === 'all' || diagFilter === 'vv') {
      missingVvReqs.forEach(r => items.push({ reqId: r.reqId, _sectionId: r._sectionId, description: r.description, type: 'vv', req: r }));
    }
    return items;
  }, [diagFilter, unlinkedReqs, brokenLinkageReqs, uncoveredBrs, missingVvReqs]);

  // Build the complete 17-column flat rows for Table View
  const rtmTableRows = useMemo(() => {
    const rows = [];
    brs.forEach(br => {
      const childStrs = strs.filter(s => s.linkage === br.reqId);
      const directSyrs = syrs.filter(s => s.linkage === br.reqId);

      if (childStrs.length === 0 && directSyrs.length === 0) {
        if (!showOnlyLinked) {
          rows.push({ br, str: null, syr: null, hr: null, sr: null });
        }
        return;
      }

      childStrs.forEach(str => {
        const childSyrs = syrs.filter(s => s.linkage === str.reqId);
        if (childSyrs.length === 0) {
          rows.push({ br, str, syr: null, hr: null, sr: null });
          return;
        }

        childSyrs.forEach(syr => {
          const childHrs = hrs.filter(h => h.linkage === syr.reqId);
          const childSwrs = swrs.filter(s => s.linkage === syr.reqId);
          const maxLinks = Math.max(childHrs.length, childSwrs.length, 1);

          for (let i = 0; i < maxLinks; i++) {
            rows.push({
              br,
              str,
              syr,
              hr: childHrs[i] || null,
              sr: childSwrs[i] || null
            });
          }
        });
      });

      directSyrs.forEach(syr => {
        const dummyStr = { reqId: 'Direct', description: 'Direct Trace to BR' };
        const childHrs = hrs.filter(h => h.linkage === syr.reqId);
        const childSwrs = swrs.filter(s => s.linkage === syr.reqId);
        const maxLinks = Math.max(childHrs.length, childSwrs.length, 1);

        for (let i = 0; i < maxLinks; i++) {
          rows.push({
            br,
            str: dummyStr,
            syr,
            hr: childHrs[i] || null,
            sr: childSwrs[i] || null
          });
        }
      });
    });

    // When showOnlyLinked is false, also include requirements that aren't mapped through BRs
    if (!showOnlyLinked) {
      const mappedStrs = new Set();
      const mappedSyrs = new Set();
      const mappedHrs = new Set();
      const mappedSrs = new Set();
      rows.forEach(r => {
        if (r.str?.reqId) mappedStrs.add(r.str.reqId);
        if (r.syr?.reqId) mappedSyrs.add(r.syr.reqId);
        if (r.hr?.reqId) mappedHrs.add(r.hr.reqId);
        if (r.sr?.reqId) mappedSrs.add(r.sr.reqId);
      });

      strs.filter(s => !mappedStrs.has(s.reqId)).forEach(s => {
        rows.push({ br: null, str: s, syr: null, hr: null, sr: null });
      });
      syrs.filter(s => !mappedSyrs.has(s.reqId)).forEach(s => {
        rows.push({ br: null, str: null, syr: s, hr: null, sr: null });
      });
      hrs.filter(h => !mappedHrs.has(h.reqId)).forEach(h => {
        rows.push({ br: null, str: null, syr: null, hr: h, sr: null });
      });
      swrs.filter(s => !mappedSrs.has(s.reqId)).forEach(s => {
        rows.push({ br: null, str: null, syr: null, hr: null, sr: s });
      });
    }

    // If search query is entered, filter rows
    if (!searchQuery.trim()) return rows;
    const q = searchQuery.toLowerCase();
    return rows.filter(r => {
      return (
        r.br?.reqId?.toLowerCase().includes(q) ||
        r.br?.description?.toLowerCase().includes(q) ||
        r.str?.reqId?.toLowerCase().includes(q) ||
        r.str?.description?.toLowerCase().includes(q) ||
        r.syr?.reqId?.toLowerCase().includes(q) ||
        r.syr?.description?.toLowerCase().includes(q) ||
        r.hr?.reqId?.toLowerCase().includes(q) ||
        r.hr?.description?.toLowerCase().includes(q) ||
        r.sr?.reqId?.toLowerCase().includes(q) ||
        r.sr?.description?.toLowerCase().includes(q)
      );
    });
  }, [brs, strs, syrs, hrs, swrs, searchQuery, showOnlyLinked]);

  // Open Edit Link Modal
  const handleOpenEditLink = (req) => {
    setEditingReq(req);
    setEditLinkageValue(req.linkage || '');
    setEditVvValue(req.vv || req.v_and_v || '');
  };

  // Save Linkage
  const handleSaveLinkage = async () => {
    if (!editingReq) return;
    if (onUpdateRequirementLinkage) {
      await onUpdateRequirementLinkage(editingReq.reqId, editLinkageValue, editVvValue);
    }
    setEditingReq(null);
  };

  // Group all available parent requirements across the project cleanly by section
  const availableParentsGrouped = useMemo(() => {
    if (!editingReq) return [];
    const others = allReqs.filter(r => r.reqId !== editingReq.reqId);
    
    return [
      { label: 'Business Requirements (BR - Section 3)', items: others.filter(r => getCategory(r.reqId, r._sectionId, r._sectionTitle) === 'BR') },
      { label: 'Stakeholder Requirements (STR/UC - Section 4)', items: others.filter(r => getCategory(r.reqId, r._sectionId, r._sectionTitle) === 'STR') },
      { label: 'System Requirements (SYR/FR - Section 5)', items: others.filter(r => getCategory(r.reqId, r._sectionId, r._sectionTitle) === 'SYR') },
      { label: 'Hardware Requirements (HR - Section 5)', items: others.filter(r => getCategory(r.reqId, r._sectionId, r._sectionTitle) === 'HR') },
      { label: 'Software Requirements (SWR/SR - Section 6)', items: others.filter(r => getCategory(r.reqId, r._sectionId, r._sectionTitle) === 'SWR') },
      { label: 'Other Requirements', items: others.filter(r => getCategory(r.reqId, r._sectionId, r._sectionTitle) === 'OTHER') },
    ].filter(grp => grp.items.length > 0);
  }, [editingReq, allReqs]);

  return (
    <div className="space-y-6 w-full animate-fade-in-up">
      {/* Top Action Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50 dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
        {/* Left: View Mode Toggle & Title */}
        <div className="flex items-center gap-3">
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-1 rounded-xl flex items-center shadow-xs">
            <button
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'table' 
                  ? 'bg-indigo-600 text-white shadow-xs' 
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              Formal SRS Matrix (Table 2.1)
            </button>
            <button
              onClick={() => setViewMode('flow')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'flow' 
                  ? 'bg-indigo-600 text-white shadow-xs' 
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <GitMerge className="w-3.5 h-3.5" />
              Interactive Flow View
            </button>
          </div>
        </div>

        {/* Right: Search Filter, Export PDF & Reference Seed Button */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search requirements in matrix..."
              className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-7 py-1.5 text-xs text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 w-64 shadow-xs"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            onClick={() => printRtmPdf({ project, projectBlocks, docMeta })}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer select-none"
            title="Export / Print Table 2.1 RTM as Landscape PDF (exact match of report)"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>

          {onSeedHtgMatrix && (
            <button
              onClick={onSeedHtgMatrix}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
              title="Synchronize and reload matrix with current project requirements and linkages"
            >
              <RefreshCw className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              Sync Matrix with Project Requirements
            </button>
          )}
        </div>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
        {[
          { label: 'Business Req (BR)', count: brs.length, bg: 'bg-blue-50/70 border-blue-100 dark:bg-blue-950/30 dark:border-blue-900/50', text: 'text-blue-700 dark:text-blue-300', icon: FileText },
          { label: 'Stakeholder Req (UC)', count: strs.length, bg: 'bg-indigo-50/70 border-indigo-100 dark:bg-indigo-950/30 dark:border-indigo-900/50', text: 'text-indigo-700 dark:text-indigo-300', icon: Activity },
          { label: 'System Req (FR)', count: syrs.length, bg: 'bg-emerald-50/70 border-emerald-100 dark:bg-emerald-950/30 dark:border-emerald-900/50', text: 'text-emerald-700 dark:text-emerald-300', icon: CheckCircle },
          { label: 'Hardware Req (HR)', count: hrs.length, bg: 'bg-amber-50/70 border-amber-100 dark:bg-amber-950/30 dark:border-amber-900/50', text: 'text-amber-700 dark:text-amber-300', icon: Cpu },
          { label: 'Software Req (SR)', count: swrs.length, bg: 'bg-rose-50/70 border-rose-100 dark:bg-rose-950/30 dark:border-rose-900/50', text: 'text-rose-700 dark:text-rose-300', icon: Code }
        ].map((item, idx) => (
          <div key={idx} className={`p-3.5 border rounded-2xl shadow-xs ${item.bg} flex items-center justify-between`}>
            <div>
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{item.label}</div>
              <div className={`text-xl font-bold mt-0.5 ${item.text}`}>{item.count}</div>
            </div>
            <item.icon className={`w-7 h-7 opacity-30 ${item.text}`} />
          </div>
        ))}
      </div>

      {/* Diagnostics / Missing Links Panel */}
      <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Traceability Compliance Diagnostics</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Automated verification of upward linkages, parent integrity, and requirement coverage.</p>
            </div>
          </div>
          <div>
            {allReqs.length === 0 ? (
              <span className="px-3 py-1 text-xs font-bold rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                0 Requirements
              </span>
            ) : totalIssuesCount > 0 ? (
              <span className="px-3 py-1 text-xs font-bold rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                {totalIssuesCount} Issue{totalIssuesCount > 1 ? 's' : ''} Detected
              </span>
            ) : (
              <span className="px-3 py-1 text-xs font-bold rounded-full bg-green-50 dark:bg-emerald-950/40 text-green-700 dark:text-emerald-300 border border-green-200 dark:border-emerald-800 flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-green-600 dark:text-emerald-400" />
                100% Traceability Verified
              </span>
            )}
          </div>
        </div>

        {allReqs.length === 0 ? (
          <div className="flex items-center gap-3 bg-white dark:bg-slate-800 p-4 border border-indigo-100 dark:border-indigo-900/50 rounded-xl text-slate-700 dark:text-slate-300 text-xs shadow-xs">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-lg shrink-0">
              <Info className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-slate-800 dark:text-slate-100 text-sm">No requirements created yet</span>
              <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                Add requirements in your specification sections (BusinessRS, StakeholderRS, SystemRS, or SoftwareRS) to begin evaluating bidirectional traceability.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDiagFilter('all')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  diagFilter === 'all'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                All Issues ({totalIssuesCount})
              </button>
              <button
                type="button"
                onClick={() => setDiagFilter('unlinked')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  diagFilter === 'unlinked'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                Missing Upward Trace ({unlinkedReqs.length})
              </button>
              <button
                type="button"
                onClick={() => setDiagFilter('broken')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  diagFilter === 'broken'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                Broken References ({brokenLinkageReqs.length})
              </button>
              <button
                type="button"
                onClick={() => setDiagFilter('uncovered')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  diagFilter === 'uncovered'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                Uncovered Business Goals ({uncoveredBrs.length})
              </button>
              <button
                type="button"
                onClick={() => setDiagFilter('vv')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  diagFilter === 'vv'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                Missing V&amp;V ({missingVvReqs.length})
              </button>
            </div>

            {/* Filtered Results */}
            {filteredDiagnosticsItems.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[260px] overflow-y-auto pr-1">
                {filteredDiagnosticsItems.map((item, idx) => (
                  <div 
                    key={`${item.reqId}-${item.type}-${idx}`} 
                    className={`flex gap-3 p-3.5 border rounded-xl items-start shadow-xs transition ${
                      item.type === 'broken' ? 'border-rose-200 bg-rose-50/10 dark:border-rose-900/50 dark:bg-rose-950/20' :
                      item.type === 'unlinked' ? 'border-amber-200 bg-amber-50/10 dark:border-amber-900/50 dark:bg-amber-950/20' :
                      item.type === 'uncovered' ? 'border-blue-200 bg-blue-50/10 dark:border-blue-900/50 dark:bg-blue-950/20' :
                      'border-purple-200 bg-purple-50/10 dark:border-purple-900/50 dark:bg-purple-950/20'
                    } bg-white dark:bg-slate-800`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {item.type === 'broken' && <AlertTriangle className="w-4 h-4 text-rose-500" />}
                      {item.type === 'unlinked' && <AlertTriangle className="w-4 h-4 text-amber-500" />}
                      {item.type === 'uncovered' && <FileText className="w-4 h-4 text-blue-500" />}
                      {item.type === 'vv' && <ShieldAlert className="w-4 h-4 text-purple-500" />}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-xs font-bold font-mono px-2 py-0.5 rounded ${
                            item.type === 'broken' ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60' :
                            item.type === 'unlinked' ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/60' :
                            item.type === 'uncovered' ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60' :
                            'bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-900/60'
                          }`}>
                            {item.reqId}
                          </span>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">Section {item._sectionId}</span>
                        </div>

                        {item.type === 'uncovered' ? (
                          <button
                            type="button"
                            onClick={() => onNavigateToSection(item._sectionId)}
                            className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 font-bold flex items-center gap-0.5 cursor-pointer"
                          >
                            <span>Open Section</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenEditLink(item.req)}
                            className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 font-bold flex items-center gap-0.5 cursor-pointer"
                          >
                            <span>{item.type === 'vv' ? 'Add V&V' : 'Fix Linkage'}</span>
                            <LinkIcon className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      <p className="text-xs text-slate-700 dark:text-slate-200 line-clamp-2 leading-relaxed font-medium">
                        {item.description || <span className="text-slate-400 dark:text-slate-500 italic">No description</span>}
                      </p>

                      <div className="text-[11px] font-semibold flex items-center gap-1">
                        {item.type === 'unlinked' && <span className="text-amber-700 dark:text-amber-400">&bull; Missing upward parent linkage</span>}
                        {item.type === 'broken' && <span className="text-rose-700 dark:text-rose-400">&bull; Broken link: Parent &quot;{item.req?.linkage}&quot; not found in project</span>}
                        {item.type === 'uncovered' && <span className="text-blue-700 dark:text-blue-400">&bull; Uncovered goal: 0 downstream requirements implementing this Business Requirement</span>}
                        {item.type === 'vv' && <span className="text-purple-700 dark:text-purple-400">&bull; Missing Verification &amp; Validation (V&amp;V) method</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : totalIssuesCount === 0 ? (
              <div className="flex items-center gap-3 bg-emerald-50/50 dark:bg-emerald-950/30 p-4 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-300 shadow-xs font-medium text-xs">
                <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <span className="font-bold text-emerald-950 dark:text-emerald-200">Complete end-to-end alignment verified!</span>
                  <p className="text-emerald-700 dark:text-emerald-400 mt-0.5">
                    100% of Stakeholder, System, Hardware, and Software requirements have valid upward parent traces, complete V&amp;V methods assigned, and all Business Requirements are covered downstream.
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-800/80 p-6 rounded-xl border border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400 shadow-xs">
                No issues found under this category.
              </div>
            )}
          </>
        )}
      </div>

      {/* VIEW 1: Formal SRS Matrix Table (Table 2.1) */}
      {viewMode === 'table' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col p-6 space-y-4">
          {/* Header controls bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Formal Specification Document View</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowOnlyLinked(!showOnlyLinked)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  showOnlyLinked
                    ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
                title={showOnlyLinked ? 'Click to show all requirements including unlinked orphans' : 'Click to hide solitary unlinked requirements'}
              >
                <Check className={`w-3.5 h-3.5 ${showOnlyLinked ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-300 dark:text-slate-600'}`} />
                Traced Chains Only
              </button>
              <div className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                Showing {rtmTableRows.length} mapped traces
              </div>
            </div>
          </div>

          {/* Document Section 2 Header */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-800 pb-1">
              <span>{project?.name || projectName || 'Humanoid Tourist Guide'} - Requirement Specification</span>
              <span>Version {project?.docVersion || project?.version || 'v2.0'}</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white uppercase tracking-tight">
              2. REQUIREMENT TRACEABILITY MATRIX (RTM)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              The RTM table below shows the traceability between the business requirements, stakeholder/user requirements, system requirements, hardware requirements and software requirements. The traceability ensures that all relevant requirements are aligned. The RTM table also shows the verification and validation (V&amp;V) method that will be used to ensure that each requirement will be met.
            </p>
          </div>

          {/* HTG Metadata Header Block */}
          <div className="overflow-x-auto">
            <table 
              className="w-full text-xs border border-slate-400 dark:border-slate-600 border-collapse" 
              style={{ tableLayout: 'fixed', minWidth: '1200px' }}
            >
              <thead>
                <tr>
                  <th colSpan="4" className="bg-slate-200 dark:bg-slate-800 py-1.5 px-3 text-center font-extrabold text-slate-900 dark:text-slate-100 uppercase tracking-wider border border-slate-400 dark:border-slate-600 text-[11px]">
                    REQUIREMENTS TRACEABILITY MATRIX
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-slate-900 text-[11px] leading-tight">
                <tr>
                  <td style={{ width: '16%' }} className="font-bold bg-slate-50 dark:bg-slate-800/80 p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200">Project name:</td>
                  <td style={{ width: '34%' }} className="p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200 font-medium">{project?.name || projectName || '-'}</td>
                  <td style={{ width: '16%' }} className="font-bold bg-slate-50 dark:bg-slate-800/80 p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200">Written by:</td>
                  <td style={{ width: '34%' }} className="p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200 font-medium">{project?.writtenBy || '-'}</td>
                </tr>
                <tr>
                  <td className="font-bold bg-slate-50 dark:bg-slate-800/80 p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200">Name of humanoid robot:</td>
                  <td className="p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200 font-medium">{project?.humanoidName || '-'}</td>
                  <td className="font-bold bg-slate-50 dark:bg-slate-800/80 p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200">Date written:</td>
                  <td className="p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200 font-medium">{docMeta?.dateWritten || project?.dateWritten || project?.releaseDate || '-'}</td>
                </tr>
                <tr>
                  <td className="font-bold bg-slate-50 dark:bg-slate-800/80 p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200">Document version number:</td>
                  <td className="p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200 font-medium">{project?.docVersion || project?.version || 'v2.0'}</td>
                  <td className="font-bold bg-slate-50 dark:bg-slate-800/80 p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200">Reviewed by:</td>
                  <td className="p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200 font-medium">{project?.reviewedBy || '-'}</td>
                </tr>
                <tr>
                  <td className="font-bold bg-slate-50 dark:bg-slate-800/80 p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200">Release Date:</td>
                  <td className="p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200 font-medium">{project?.releaseDate || '-'}</td>
                  <td className="font-bold bg-slate-50 dark:bg-slate-800/80 p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200">Date reviewed:</td>
                  <td className="p-1.5 border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200 font-medium">{docMeta?.dateReviewed || project?.dateReviewed || '-'}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Table Caption */}
          <div className="text-xs font-semibold italic text-slate-700 dark:text-slate-300 pt-1">
            Table 2.1: Requirements Traceability Matrix
          </div>

          {/* Formal 17-Column Table */}
          <div className="overflow-x-auto border border-slate-400 dark:border-slate-600 rounded">
            <table 
              className="w-full text-left border-collapse" 
              style={{ minWidth: '1350px', tableLayout: 'fixed', fontSize: '11px', lineHeight: '1.3' }}
            >
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 text-[10.5px] font-bold text-slate-900 dark:text-slate-100">
                  <th style={{ width: '4.5%' }} className="p-1.5 text-center border border-slate-400 dark:border-slate-600">BR_ID</th>
                  <th style={{ width: '10.5%' }} className="p-1.5 border border-slate-400 dark:border-slate-600">BR</th>
                  <th style={{ width: '4.5%' }} className="p-1 text-center border border-slate-400 dark:border-slate-600">Priority</th>
                  <th style={{ width: '5.5%' }} className="p-1.5 border border-slate-400 dark:border-slate-600">V&amp;V</th>
                  <th style={{ width: '4.5%' }} className="p-1.5 text-center border border-slate-400 dark:border-slate-600">UC_ID</th>
                  <th style={{ width: '6.5%' }} className="p-1.5 border border-slate-400 dark:border-slate-600">Stakeholder</th>
                  <th style={{ width: '10.5%' }} className="p-1.5 border border-slate-400 dark:border-slate-600">UC</th>
                  <th style={{ width: '5.5%' }} className="p-1.5 border border-slate-400 dark:border-slate-600">V&amp;V</th>
                  <th style={{ width: '4.5%' }} className="p-1.5 text-center border border-slate-400 dark:border-slate-600">FR_ID</th>
                  <th style={{ width: '11%' }} className="p-1.5 border border-slate-400 dark:border-slate-600">FR</th>
                  <th style={{ width: '5.5%' }} className="p-1.5 border border-slate-400 dark:border-slate-600">V&amp;V</th>
                  <th style={{ width: '4.5%' }} className="p-1.5 text-center border border-slate-400 dark:border-slate-600">HR_ID</th>
                  <th style={{ width: '10.5%' }} className="p-1.5 border border-slate-400 dark:border-slate-600">HR</th>
                  <th style={{ width: '5%' }} className="p-1.5 border border-slate-400 dark:border-slate-600">V&amp;V</th>
                  <th style={{ width: '4.5%' }} className="p-1.5 text-center border border-slate-400 dark:border-slate-600">SR_ID</th>
                  <th style={{ width: '10.5%' }} className="p-1.5 border border-slate-400 dark:border-slate-600">SR</th>
                  <th style={{ width: '5%' }} className="p-1.5 border border-slate-400 dark:border-slate-600">V&amp;V</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-slate-900 text-[11px]">
                {rtmTableRows.length > 0 ? (
                  rtmTableRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-indigo-50/20 dark:hover:bg-indigo-950/20 transition duration-150">
                      {/* BR */}
                      <td className="p-1.5 text-center font-bold text-blue-900 dark:text-blue-300 font-mono align-top border border-slate-400 dark:border-slate-600">
                        {row.br?.reqId || '-'}
                      </td>
                      <td className="p-1.5 text-slate-900 dark:text-slate-100 align-top break-words border border-slate-400 dark:border-slate-600">
                        {row.br?.description || '-'}
                      </td>
                      <td className="p-1 text-center font-bold text-slate-900 dark:text-slate-100 align-top border border-slate-400 dark:border-slate-600">
                        {row.br?.priority || 'High'}
                      </td>
                      <td className="p-1.5 text-slate-800 dark:text-slate-200 align-top break-words border border-slate-400 dark:border-slate-600">
                        {row.br?.vv || row.br?.v_and_v || 'User acceptance'}
                      </td>

                      {/* STR / UC */}
                      <td className="p-1.5 text-center font-bold text-indigo-900 dark:text-indigo-300 font-mono align-top border border-slate-400 dark:border-slate-600">
                        {row.str?.reqId || '—'}
                      </td>
                      <td className="p-1.5 text-slate-800 dark:text-slate-200 align-top break-words border border-slate-400 dark:border-slate-600">
                        {row.str ? (row.str.stakeholder || (row.str.description?.includes('(') ? row.str.description.match(/\((.*?)\)/)?.[1] : '—') || '—') : '—'}
                      </td>
                      <td className="p-1.5 text-slate-900 dark:text-slate-100 align-top break-words border border-slate-400 dark:border-slate-600">
                        {row.str ? (row.str.description || '—').replace(/\(.*?\)/, '').trim() || '—' : '—'}
                      </td>
                      <td className="p-1.5 text-slate-800 dark:text-slate-200 align-top break-words border border-slate-400 dark:border-slate-600">
                        {row.str ? (row.str.vv || row.str.v_and_v || '—') : '—'}
                      </td>

                      {/* SYR / FR */}
                      <td className="p-1.5 text-center font-bold text-emerald-900 dark:text-emerald-300 font-mono align-top border border-slate-400 dark:border-slate-600">
                        {row.syr?.reqId || '—'}
                      </td>
                      <td className="p-1.5 text-slate-900 dark:text-slate-100 align-top break-words border border-slate-400 dark:border-slate-600">
                        {row.syr ? (row.syr.description || '—') : '—'}
                      </td>
                      <td className="p-1.5 text-slate-800 dark:text-slate-200 align-top break-words border border-slate-400 dark:border-slate-600">
                        {row.syr ? (row.syr.vv || row.syr.v_and_v || '—') : '—'}
                      </td>

                      {/* HR */}
                      <td className="p-1.5 text-center font-bold text-amber-900 dark:text-amber-300 font-mono align-top border border-slate-400 dark:border-slate-600">
                        {row.hr?.reqId || '—'}
                      </td>
                      <td className="p-1.5 text-slate-900 dark:text-slate-100 align-top break-words border border-slate-400 dark:border-slate-600">
                        {row.hr ? (row.hr.description || '—') : '—'}
                      </td>
                      <td className="p-1.5 text-slate-800 dark:text-slate-200 align-top break-words border border-slate-400 dark:border-slate-600">
                        {row.hr ? (row.hr.vv || row.hr.v_and_v || '—') : '—'}
                      </td>

                      {/* SR */}
                      <td className="p-1.5 text-center font-bold text-rose-900 dark:text-rose-300 font-mono align-top border border-slate-400 dark:border-slate-600">
                        {row.sr?.reqId || '—'}
                      </td>
                      <td className="p-1.5 text-slate-900 dark:text-slate-100 align-top break-words border border-slate-400 dark:border-slate-600">
                        {row.sr ? (row.sr.description || '—') : '—'}
                      </td>
                      <td className="p-1.5 text-slate-800 dark:text-slate-200 align-top break-words border border-slate-400 dark:border-slate-600">
                        {row.sr ? (row.sr.vv || row.sr.v_and_v || '—') : '—'}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="17" className="py-12 text-center text-slate-500 dark:text-slate-400 font-medium italic text-sm">
                      No matching requirement linkages found. Click &quot;Sync Matrix with Project Requirements&quot; to reload traces or configure linkages across specification sections.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: Interactive Flow Graph */}
      {viewMode === 'flow' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col">
          {/* Flow View Header Bar */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Figure 2.1: Interactive Requirements Traceability Flow</h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 flex items-center gap-1">
                  <span>Pipeline</span>
                  <ArrowRight className="w-3 h-3 stroke-[2.5]" />
                </span>
              </div>
              {/* Visual Pipeline Bar */}
              <div className="flex items-center flex-wrap gap-1.5 text-[11px] font-bold mt-1.5">
                <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">1. Business Goals</span>
                <span className="text-blue-500 dark:text-blue-400 font-extrabold">&rarr;</span>
                <span className="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">2. Stakeholder Needs</span>
                <span className="text-indigo-500 dark:text-indigo-400 font-extrabold">&rarr;</span>
                <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">3. System Functions</span>
                <span className="text-emerald-500 dark:text-emerald-400 font-extrabold">&rarr;</span>
                <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded border border-slate-300 dark:border-slate-700">
                  <span className="text-amber-800 dark:text-amber-300">4. Hardware</span>
                  <span className="text-slate-400">&amp;</span>
                  <span className="text-rose-800 dark:text-rose-300">5. Software</span>
                  <span className="text-[9.5px] text-slate-500 dark:text-slate-400 font-normal">(Parallel Branches)</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowOnlyLinked(!showOnlyLinked)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  showOnlyLinked
                    ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
                title={showOnlyLinked ? 'Click to show all requirements including unlinked ones' : 'Click to hide unlinked requirements'}
              >
                <Check className={`w-3.5 h-3.5 ${showOnlyLinked ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-300 dark:text-slate-600'}`} />
                Traced Chains Only
              </button>
              <div className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                Showing {flowBrs.length} traced {flowBrs.length === 1 ? 'goal' : 'goals'}
              </div>
            </div>
          </div>

          {/* Table Headers */}
          <div className="grid grid-cols-5 gap-0 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs font-bold uppercase tracking-wider text-center divide-x divide-slate-200 dark:divide-slate-800">
            <div className="py-3.5 px-3 flex items-center justify-between bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-300">
              <div className="flex items-center gap-1.5 mx-auto">
                <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>1. Business (BR)</span>
              </div>
              <div className="w-5 h-5 rounded-full bg-blue-200/80 dark:bg-blue-900/80 text-blue-700 dark:text-blue-200 flex items-center justify-center shrink-0">
                <ArrowRight className="w-3.5 h-3.5 stroke-[3]" />
              </div>
            </div>
            <div className="py-3.5 px-3 flex items-center justify-between bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-300">
              <div className="flex items-center gap-1.5 mx-auto">
                <Activity className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>2. Stakeholder (UC)</span>
              </div>
              <div className="w-5 h-5 rounded-full bg-indigo-200/80 dark:bg-indigo-900/80 text-indigo-700 dark:text-indigo-200 flex items-center justify-center shrink-0">
                <ArrowRight className="w-3.5 h-3.5 stroke-[3]" />
              </div>
            </div>
            <div className="py-3.5 px-3 flex items-center justify-between bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300">
              <div className="flex items-center gap-1.5 mx-auto">
                <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>3. System (FR)</span>
              </div>
              <div className="w-5 h-5 rounded-full bg-emerald-200/80 dark:bg-emerald-900/80 text-emerald-700 dark:text-emerald-200 flex items-center justify-center shrink-0">
                <ArrowRight className="w-3.5 h-3.5 stroke-[3]" />
              </div>
            </div>
            <div className="py-3.5 px-3 flex items-center justify-center gap-1.5 bg-amber-50/70 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300">
              <Cpu className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>4. Hardware (HR)</span>
            </div>
            <div className="py-3.5 px-3 flex items-center justify-center gap-1.5 bg-rose-50/70 dark:bg-rose-950/40 text-rose-900 dark:text-rose-300">
              <Code className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>5. Software (SR)</span>
            </div>
          </div>

          {/* Content Rows */}
          <div className="flex flex-col divide-y divide-slate-200 dark:divide-slate-800 max-h-[650px] overflow-y-auto hide-scrollbar">
            {flowBrs.length > 0 ? (
              flowBrs.map(br => {
                markVisited(br);
                const childStrs = strs.filter(s => s.linkage === br.reqId);
                const directSyrs = syrs.filter(s => s.linkage === br.reqId);
                
                return (
                  <div key={br.reqId} className="flex divide-x divide-slate-100 dark:divide-slate-800 hover:bg-slate-50/30 dark:hover:bg-slate-800/30 transition">
                    {/* BR Card Column */}
                    <div className="w-1/5 p-4 flex flex-col justify-center border-r border-slate-100 dark:border-slate-800 relative">
                      <ReqCard req={br} onNavigate={onNavigateToSection} onEditLink={handleOpenEditLink} />
                      {(childStrs.length > 0 || directSyrs.length > 0) && (
                        <BranchConnector type="parent-stem" color="blue" />
                      )}
                    </div>
                    
                    {/* Downstream Content */}
                    <div className="w-4/5 flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
                      {childStrs.length === 0 && directSyrs.length === 0 ? (
                        <div className="flex flex-1 divide-x divide-slate-100 dark:divide-slate-800">
                          <div className="w-1/4 p-4 flex flex-col items-center justify-center border-r border-slate-100 dark:border-slate-800 text-center">
                            <EmptyTraceSlot label="No Linked Stakeholder Req" hint="Requires UC / STR trace" />
                          </div>
                          <div className="w-1/4 p-4 flex flex-col items-center justify-center border-r border-slate-100 dark:border-slate-800 text-center">
                            <EmptyTraceSlot label="Unreachable System Level" hint="Requires STR parent" />
                          </div>
                          <div className="w-2/4 flex divide-x divide-slate-100 dark:divide-slate-800">
                            <div className="w-1/2 p-4 flex flex-col items-center justify-center text-center">
                              <EmptyTraceSlot label="Unreachable Hardware" hint="Requires FR parent" />
                            </div>
                            <div className="w-1/2 p-4 flex flex-col items-center justify-center text-center">
                              <EmptyTraceSlot label="Unreachable Software" hint="Requires FR parent" />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <>
                          {childStrs.map((str, strIdx) => {
                            markVisited(str);
                            const childSyrs = syrs.filter(s => s.linkage === str.reqId);
                            
                            return (
                              <div key={str.reqId} className="flex flex-1 divide-x divide-slate-100 dark:divide-slate-800">
                                <div className="w-1/4 p-4 flex flex-col justify-center border-r border-slate-100 dark:border-slate-800 relative">
                                  <BranchConnector type="child-branch" siblingIndex={strIdx} totalSiblings={childStrs.length} color="blue" />
                                  <ReqCard req={str} onNavigate={onNavigateToSection} onEditLink={handleOpenEditLink} />
                                  {childSyrs.length > 0 && (
                                    <BranchConnector type="parent-stem" color="indigo" />
                                  )}
                                </div>
                                
                                <div className="w-3/4 flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
                                  {childSyrs.length === 0 ? (
                                    <div className="flex flex-1 divide-x divide-slate-100 dark:divide-slate-800">
                                      <div className="w-1/3 p-4 flex flex-col items-center justify-center border-r border-slate-100 dark:border-slate-800 text-center">
                                        <EmptyTraceSlot label="No Linked System Req" hint="Requires FR / SYR trace" />
                                      </div>
                                      <div className="w-2/3 flex divide-x divide-slate-100 dark:divide-slate-800">
                                        <div className="w-1/2 p-4 flex flex-col items-center justify-center text-center">
                                          <EmptyTraceSlot label="Unreachable Hardware" hint="Requires FR parent" />
                                        </div>
                                        <div className="w-1/2 p-4 flex flex-col items-center justify-center text-center">
                                          <EmptyTraceSlot label="Unreachable Software" hint="Requires FR parent" />
                                        </div>
                                      </div>
                                    </div>
                                  ) : (
                                    childSyrs.map((syr, syrIdx) => {
                                      markVisited(syr);
                                      const childHrs = hrs.filter(h => h.linkage === syr.reqId);
                                      const childSwrs = swrs.filter(s => s.linkage === syr.reqId);
                                      const maxItems = Math.max(childHrs.length, childSwrs.length, 1);
                                      const leaves = [];
                                      for (let i = 0; i < maxItems; i++) {
                                        leaves.push({ hr: childHrs[i] || null, swr: childSwrs[i] || null });
                                      }
                                      
                                      return (
                                        <div key={syr.reqId} className="flex flex-1 divide-x divide-slate-100 dark:divide-slate-800">
                                          <div className="w-1/3 p-4 flex flex-col justify-center border-r border-slate-100 dark:border-slate-800 relative">
                                            <BranchConnector type="child-branch" siblingIndex={syrIdx} totalSiblings={childSyrs.length} color="indigo" />
                                            <ReqCard req={syr} onNavigate={onNavigateToSection} onEditLink={handleOpenEditLink} />
                                            {(childHrs.length > 0 || childSwrs.length > 0) && (
                                              <BranchConnector type="parent-stem" color="emerald" />
                                            )}
                                          </div>
                                          
                                          <div className="w-2/3 flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
                                            {leaves.map((leaf, leafIdx) => {
                                              if (leaf.hr) markVisited(leaf.hr);
                                              if (leaf.swr) markVisited(leaf.swr);
                                              return (
                                                <div key={leafIdx} className="flex flex-1 divide-x divide-slate-100 dark:divide-slate-800">
                                                  <div className="w-1/2 p-4 flex flex-col justify-center border-r border-slate-100 dark:border-slate-800 relative">
                                                    {leaf.hr ? (
                                                      <>
                                                        <BranchConnector type="child-branch" siblingIndex={leafIdx} totalSiblings={leaves.length} color="emerald" />
                                                        <ReqCard req={leaf.hr} onNavigate={onNavigateToSection} onEditLink={handleOpenEditLink} />
                                                      </>
                                                    ) : (
                                                      <EmptyTraceSlot label="No Hardware Trace" hint="Pure software or general function" />
                                                    )}
                                                  </div>
                                                  <div className="w-1/2 p-4 flex flex-col justify-center relative">
                                                    {leaf.swr ? (
                                                      <div className="flex flex-col justify-center">
                                                        <ReqCard req={leaf.swr} onNavigate={onNavigateToSection} onEditLink={handleOpenEditLink} />
                                                      </div>
                                                    ) : (
                                                      <EmptyTraceSlot label="No Software Trace" hint="Pure hardware or manual function" />
                                                    )}
                                                  </div>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      );
                                    })
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-12 text-slate-400 dark:text-slate-500 text-sm p-6">
                <p className="font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {showOnlyLinked ? 'No fully traced requirement chains found.' : 'No Business Requirements defined yet.'}
                </p>
                <p className="text-xs max-w-md mx-auto">
                  {showOnlyLinked 
                    ? 'Unlinked requirements are hidden to keep the flow view clean. Toggle "Traced Chains Only" above to see all nodes or use the Compliance Diagnostics panel to configure parent linkages.'
                    : 'Add Business Requirements in Section 3 to start building end-to-end traceability.'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}



      {/* Edit Linkage Modal */}
      {editingReq && createPortal(
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-5 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-xl">
                  <GitMerge className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">
                    Configure Traceability Linkage
                  </h3>
                  <p className="text-[11px] text-slate-400 font-mono">
                    {editingReq.reqId} ({editingReq._sectionTitle || 'Requirement'})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingReq(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Requirement Statement
                </label>
                <div className="bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 italic">
                  &ldquo;{editingReq.description || 'No description provided'}&rdquo;
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Upward Parent Requirement (Linkage)
                </label>
                <select
                  value={editLinkageValue}
                  onChange={(e) => setEditLinkageValue(e.target.value)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition"
                >
                  <option value="">-- No Linkage (Top-Level Requirement) --</option>
                  {availableParentsGrouped.map(grp => (
                    <optgroup key={grp.label} label={grp.label}>
                      {grp.items.map(p => (
                        <option key={p.reqId} value={p.reqId}>
                          {p.reqId} — {p.description ? (p.description.length > 80 ? p.description.slice(0, 80) + '...' : p.description) : 'No description'}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Select the upstream requirement that this requirement directly fulfills or implements.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Verification &amp; Validation (V&amp;V) Method
                  </label>
                  {onOpenHandbook && (
                    <button
                      type="button"
                      onClick={() => onOpenHandbook('appendixB')}
                      className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <HelpCircle className="w-3 h-3" />
                      View Appendix B Guide
                    </button>
                  )}
                </div>
                <select
                  value={editVvValue}
                  onChange={(e) => setEditVvValue(e.target.value)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition"
                >
                  <option value="">Select standard V&amp;V method...</option>
                  <option value="A: Inspection">A: Inspection</option>
                  <option value="B: Practical tests">B: Practical tests</option>
                  <option value="C: Measurement">C: Measurement</option>
                  <option value="D: Observation during operation">D: Observation during operation</option>
                  <option value="E: Examination of circuit diagrams">E: Examination of circuit diagrams</option>
                  <option value="F: Examination of software">F: Examination of software</option>
                  <option value="G: Review of task-based risk-assessment">G: Review of task-based risk-assessment</option>
                  <option value="H: Examination of layout drawings">H: Examination of layout drawings</option>
                  {editVvValue && !['A: Inspection', 'B: Practical tests', 'C: Measurement', 'D: Observation during operation', 'E: Examination of circuit diagrams', 'F: Examination of software', 'G: Review of task-based risk-assessment', 'H: Examination of layout drawings'].includes(editVvValue) && (
                    <option value={editVvValue}>{editVvValue}</option>
                  )}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditingReq(null)}
                className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveLinkage}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Traceability</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
