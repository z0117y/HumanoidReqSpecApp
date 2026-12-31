import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import JoditEditorComponent from './JoditEditorComponent';
import { Info, Plus, Trash2, Image, Upload, X, Table as TableIcon, CheckCircle2, Circle, BookOpen, HelpCircle, Sparkles, Check, Lock, MessageSquare, MessageSquarePlus } from 'lucide-react';
import { getSectionGuideline } from '../utils/guidelines';
import { useAuth } from '../context/AuthContext';
import RequirementDescriptionEditor from './RequirementDescriptionEditor';
import { getStandardTableSkeleton } from '../utils/standardTableSkeletons';
import { getStandardSectionId } from '../templateSchema';
import { useAIAudit } from '../context/AIAuditContext';
import { useDialog } from '../context/DialogContext';
const LinkageDropdown = ({ value, options, onChange, isRoot = false, disabled = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const dropdownRef = useRef(null);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0 });

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target) && 
          dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const handleScroll = () => setIsOpen(false);
    if (isOpen) {
      window.addEventListener('scroll', handleScroll, true);
    }
    return () => window.removeEventListener('scroll', handleScroll, true);
  }, [isOpen]);

  if (isRoot) {
    return (
      <div 
        className="w-full border border-slate-200/80 dark:border-slate-800 rounded-md p-2 text-xs bg-slate-50/80 dark:bg-slate-800/40 text-slate-400 dark:text-slate-500 italic flex items-center justify-between select-none cursor-not-allowed"
        title="Business Requirements are root specifications and do not link to parents"
      >
        <span className="truncate">Root (No Parent)</span>
        <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700/80 text-slate-600 dark:text-slate-300 ml-1 shrink-0">Root</span>
      </div>
    );
  }

  const openDropdown = () => {
    if (disabled) return;
    if (!isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setPos({
        top: rect.bottom + 4,
        left: rect.left,
        width: Math.max(rect.width, 280)
      });
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  const selectedOpt = options.find(o => o.value === value);

  return (
    <>
      <div 
        ref={containerRef}
        className={`w-full border border-slate-200 dark:border-slate-700 rounded-md p-2.5 text-sm ${disabled ? 'bg-slate-100 dark:bg-slate-800/60 opacity-60 cursor-not-allowed' : 'bg-white dark:bg-slate-800 cursor-pointer hover:border-indigo-400 focus:ring-1 focus:ring-indigo-200'} text-slate-700 dark:text-slate-200 flex justify-between items-center`}
        onClick={openDropdown}
      >
        <span className="truncate font-medium">{selectedOpt ? selectedOpt.value : (value || 'None')}</span>
        <span className="text-xs text-slate-400 ml-2">▼</span>
      </div>
      
      {isOpen && createPortal(
        <div 
          ref={dropdownRef}
          style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width, zIndex: 9999 }}
          className="max-h-60 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl p-1 animate-in fade-in zoom-in duration-100"
        >
          <div className="p-2 text-sm text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer rounded-md transition-colors" onClick={() => {onChange(''); setIsOpen(false)}}>None</div>
          {options.map(opt => (
            <div 
              key={opt.value} 
              className={`p-2.5 text-sm cursor-pointer rounded-md hover:bg-indigo-50 dark:hover:bg-slate-800 border-b border-slate-50 dark:border-slate-800 last:border-0 transition-colors ${value === opt.value ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-100 dark:border-indigo-900' : ''}`}
              onClick={() => { onChange(opt.value); setIsOpen(false); }}
            >
              <div className={`font-bold mb-1 ${value === opt.value ? 'text-indigo-700 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-200'}`}>{opt.value}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 whitespace-normal leading-relaxed">{opt.description || <span className="italic text-slate-300 dark:text-slate-600">No description</span>}</div>
            </div>
          ))}
        </div>,
        document.body
      )}
    </>
  );
};

export default function BlockEditor({ 
  blocks, 
  setBlocks, 
  activeSectionId, 
  setActiveSectionId, 
  projectBlocks, 
  activeTab, 
  onOpenGlossaryModal,
  sectionStatusMap,
  onToggleSectionStatus,
  onOpenHandbook,
  projectId,
  saveStatus,
  isSectionLocked = false,
  lockHolder = null,
  isLeader = false,
  onOverrideLock,
  reviewCommentsMap = {},
  onOpenCommentsModal
}) {
  const { user } = useAuth();
  const { showAlert } = useDialog();
  const currentUserDisplayName = user?.user_metadata?.username || user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || 'Author';
  const { removeAuditResult } = useAIAudit();
  const editorContainerRef = useRef(null);
  const floatingToolbarRef = useRef(null);
  const [selectedText, setSelectedText] = useState('');
  const [selectionCoords, setSelectionCoords] = useState(null);
  const [selectedReqId, setSelectedReqId] = useState(null);

  const handleTextSelect = (text, coords) => {
    if (text && text.trim()) {
      setSelectedText(text.trim());
      if (coords) setSelectionCoords(coords);
    }
  };

  const computeFloatingPos = (coords) => {
    if (!coords) return { top: 0, left: 0 };
    // Position floating right above or right next to selection (Google Docs style)
    let top = coords.top - 44;
    let left = coords.right + 10;

    // If overflowing right edge of viewport, place above or centered over selection
    if (left + 130 > window.innerWidth) {
      left = Math.max(16, coords.left + (coords.width / 2) - 55);
    }
    // If overflowing top edge of viewport, place below selection
    if (top < 16) {
      top = coords.bottom + 10;
    }
    left = Math.max(16, Math.min(window.innerWidth - 130, left));
    top = Math.max(16, Math.min(window.innerHeight - 60, top));

    return { top, left };
  };

  const handleOpenReviewNoteFromHighlight = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!selectedText) return;

    if (onOpenCommentsModal) {
      const isReq = !!selectedReqId;
      onOpenCommentsModal({
        targetId: isReq ? selectedReqId : activeBlock.id,
        targetTitle: isReq 
          ? `Requirement ${selectedReqId}` 
          : `Section ${activeBlock.displayNumber || activeBlock.id}: ${activeBlock.title}`,
        targetContext: selectedText,
        targetType: isReq ? 'requirement' : 'section'
      });
    }

    setSelectedText('');
    setSelectionCoords(null);
    setSelectedReqId(null);
  };

  // Universal text selection listener across the entire BlockEditor
  useEffect(() => {
    const handleContainerSelection = () => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) return;

      const text = selection.toString().trim();
      if (!text || text.length < 2) return;

      const container = editorContainerRef.current;
      if (!container || !selection.anchorNode) return;

      if (container.contains(selection.anchorNode)) {
        try {
          if (selection.rangeCount > 0) {
            const range = selection.getRangeAt(0);
            const rect = range.getBoundingClientRect();
            if (rect && (rect.width > 0 || rect.height > 0)) {
              let targetReqId = null;
              let curr = selection.anchorNode;
              while (curr && curr !== container) {
                if (curr.getAttribute && curr.getAttribute('data-req-id')) {
                  targetReqId = curr.getAttribute('data-req-id');
                  break;
                }
                curr = curr.parentNode;
              }

              setSelectedText(text);
              setSelectedReqId(targetReqId);
              setSelectionCoords({
                top: rect.top,
                bottom: rect.bottom,
                left: rect.left,
                right: rect.right,
                width: rect.width,
                height: rect.height
              });
            }
          }
        } catch {
          /* ignore selection range error */
        }
      }
    };

    document.addEventListener('mouseup', handleContainerSelection);
    return () => document.removeEventListener('mouseup', handleContainerSelection);
  }, []);

  // Dismiss floating toolbar when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (floatingToolbarRef.current && floatingToolbarRef.current.contains(e.target)) {
        return;
      }
      setTimeout(() => {
        const selection = window.getSelection();
        if (!selection || selection.isCollapsed || !selection.toString().trim()) {
          setSelectedText('');
          setSelectionCoords(null);
          setSelectedReqId(null);
        }
      }, 150);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);
  const [showFigureModal, setShowFigureModal] = useState(false);
  const [figureImage, setFigureImage] = useState(null);
  const [figureCaption, setFigureCaption] = useState('');
  const [figureError, setFigureError] = useState('');
  const isInsertingFigureRef = useRef(false);

  const loadFigureBlob = (blob) => {
    if (!blob) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setFigureImage(event.target.result);
      setFigureError('');
    };
    reader.readAsDataURL(blob);
  };

  useEffect(() => {
    if (!showFigureModal) return;
    const handleModalPaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const blob = items[i].getAsFile();
          if (blob) {
            e.preventDefault();
            loadFigureBlob(blob);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handleModalPaste);
    return () => window.removeEventListener('paste', handleModalPaste);
  }, [showFigureModal]);

  // Table Modal States
  const [showTableModal, setShowTableModal] = useState(false);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [tableCaption, setTableCaption] = useState('');
  const [tableError, setTableError] = useState('');
  const isInsertingTableRef = useRef(false);
  
  // Find the currently active block
  const activeBlockIndex = blocks.findIndex(b => b.id === activeSectionId);
  const activeBlock = blocks[activeBlockIndex];

  if (!activeBlock) return null;

  const standardSectionId = getStandardSectionId(activeTab, activeBlock);
  const standardSkeleton = getStandardTableSkeleton(standardSectionId);
  const sectionGuideline = getSectionGuideline(standardSectionId, activeBlock.title);
  const strippedContent = (activeBlock?.content || '').replace(/<[^>]*>/g, '').trim();
  const isEditorEmpty = strippedContent === '' && !activeBlock?.content?.includes('<table') && !activeBlock?.content?.includes('<img');

  const enforceMediaCaptions = (html, blockId) => {
    if (!html) return html;
    const hasBareImg = html.includes('<img') && !html.includes('<figure');
    const hasBareTable = html.includes('<table') && !html.includes('<caption');
    if (!hasBareImg && !hasBareTable) return html;

    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      let changed = false;

      // 1. Bare img
      const imgs = doc.querySelectorAll('img');
      let figIdx = 1;
      imgs.forEach(img => {
        if (!img.closest('figure')) {
          changed = true;
          const figure = doc.createElement('figure');
          figure.className = 'srs-figure';
          figure.setAttribute('style', 'text-align: center; margin: 24px 0; page-break-inside: avoid;');
          
          const figcaption = doc.createElement('figcaption');
          figcaption.setAttribute('style', 'margin-top: 10px; font-size: 10.5pt; font-weight: bold; color: inherit; font-style: italic;');
          figcaption.textContent = `Figure ${blockId}.${figIdx}. Image Caption (Click to edit)`;

          img.parentNode.insertBefore(figure, img);
          figure.appendChild(img);
          figure.appendChild(figcaption);
        }
        figIdx++;
      });

      // 2. Bare table
      const tables = doc.querySelectorAll('table');
      let tblIdx = 1;
      tables.forEach(tbl => {
        if (!tbl.querySelector('caption')) {
          changed = true;
          const caption = doc.createElement('caption');
          caption.setAttribute('style', 'caption-side: top; text-align: left; font-size: 10.5pt; font-weight: bold; color: inherit; padding-bottom: 8px; font-style: italic;');
          caption.textContent = `Table ${blockId}.${tblIdx}. Specification Table (Click to edit)`;
          tbl.insertBefore(caption, tbl.firstChild);
        }
        tblIdx++;
      });

      if (changed) {
        return doc.body.innerHTML;
      }
    } catch (e) {
      console.error('Error enforcing media captions:', e);
    }
    return html;
  };

  const handleUpdateBlock = (field, value, { autoSave = false } = {}) => {
    if (isSectionLocked) return;
    let finalVal = value;
    // Captions are added when the user leaves the editor; adding them while typing would move the cursor
    if (field === 'content' && !autoSave) {
      finalVal = enforceMediaCaptions(value, activeBlock.id);
    }
    const newBlocks = [...blocks];
    newBlocks[activeBlockIndex] = { ...activeBlock, [field]: finalVal };
    setBlocks(newBlocks);
  };

  const allReqs = Object.values(projectBlocks || {}).flat().flatMap(b => b.requirements || []).filter(r => r.reqId);

  const getReqPrefix = () => {
    if (!activeTab) return 'REQ';
    if (activeTab.includes('Business')) return 'BR';
    if (activeTab.includes('Stakeholder')) return 'STR';
    if (activeTab.includes('System')) {
      const title = activeBlock.title.toLowerCase();
      if (title.includes('hardware') || title.includes('head') || title.includes('body') || title.includes('arms') || title.includes('mobile base')) {
        return 'HR';
      }
      if (title.includes('software')) return 'SWR';
      return 'SYR';
    }
    if (activeTab.includes('Software')) return 'SWR';
    return 'REQ';
  };

  // Strict 4-level traceability hierarchy
  // Level 1: Business Requirements (BR) -> ROOT (no parents)
  // Level 2: Stakeholder Requirements (STR) -> Parent must be BR
  // Level 3: System / Hardware Requirements (SYR / HR) -> Parent must be STR
  // Level 4: Software Requirements (SWR) -> Parent must be SYR / HR
  const getParentCandidatesForReq = (req) => {
    const reqId = req?.reqId || '';
    const isBusiness = reqId.startsWith('BR_') || (activeTab && activeTab.includes('Business'));
    if (isBusiness) {
      return []; // Level 1 requirements are root and have no parents
    }

    const isStakeholder = reqId.startsWith('STR_') || (activeTab && activeTab.includes('Stakeholder'));
    if (isStakeholder) {
      return allReqs.filter(r => r.reqId && r.reqId.startsWith('BR_'));
    }

    const isSystemOrHardware = reqId.startsWith('SYR_') || reqId.startsWith('HR_') || (activeTab && activeTab.includes('System'));
    if (isSystemOrHardware) {
      return allReqs.filter(r => r.reqId && (r.reqId.startsWith('STR_') || r.reqId.startsWith('BR_')));
    }

    const isSoftware = reqId.startsWith('SWR_') || (activeTab && activeTab.includes('Software'));
    if (isSoftware) {
      return allReqs.filter(r => r.reqId && (r.reqId.startsWith('SYR_') || r.reqId.startsWith('HR_') || r.reqId.startsWith('STR_')));
    }

    const prefix = reqId.split('_')[0];
    return allReqs.filter(r => r.reqId !== reqId && !r.reqId.startsWith(prefix));
  };


  const handleAddRequirement = () => {
    const currentReqs = activeBlock.requirements || [];
    const prefix = getReqPrefix();
    
    // Find the max number for this prefix globally to increment safely
    const prefixReqs = allReqs.filter(r => r.reqId.startsWith(`${prefix}_`));
    const maxNum = prefixReqs.reduce((max, r) => {
      const parts = r.reqId.split('_');
      if (parts.length > 1) {
        const num = parseInt(parts[1], 10);
        if (!isNaN(num) && num > max) return num;
      }
      return max;
    }, 0);

    const newReqId = `${prefix}_${maxNum + 1}`;
    const newReq = { reqId: newReqId, description: '', priority: 'Medium', vv: 'A: Inspection', linkage: '' };
    handleUpdateBlock('requirements', [...currentReqs, newReq]);
  };

  const handleUpdateRequirement = (index, field, value) => {
    const currentReqs = activeBlock.requirements || [];
    const targetReq = currentReqs[index];
    if (field === 'description' && targetReq?.reqId && targetReq.description !== value) {
      if (typeof removeAuditResult === 'function') {
        removeAuditResult(projectId, activeBlock.id, targetReq.reqId);
      }
    }
    const newReqs = [...currentReqs];
    newReqs[index] = { ...newReqs[index], [field]: value };
    handleUpdateBlock('requirements', newReqs);
  };

  const handleDeleteRequirement = (index) => {
    const currentReqs = activeBlock.requirements || [];
    const targetReq = currentReqs[index];
    if (targetReq?.reqId && typeof removeAuditResult === 'function') {
      removeAuditResult(projectId, activeBlock.id, targetReq.reqId);
    }
    const newReqs = currentReqs.filter((_, i) => i !== index);
    handleUpdateBlock('requirements', newReqs);
  };

  const generateNextId = (parentPrefix, existingItems) => {
    if (!existingItems || existingItems.length === 0) {
      return parentPrefix ? `${parentPrefix}.1` : '1';
    }

    let maxSuffix = 0;
    existingItems.forEach(item => {
      const parts = item.id.split('.');
      const suffix = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(suffix) && suffix > maxSuffix) {
        maxSuffix = suffix;
      }
    });

    const nextSuffix = maxSuffix + 1;
    return parentPrefix ? `${parentPrefix}.${nextSuffix}` : `${nextSuffix}`;
  };

  const handleAddSubBlock = () => {
    if (!activeBlock) return;
    const parentDepth = activeBlock.id.split('.').length;
    if (parentDepth >= 4) {
      showAlert({
        type: 'warning',
        title: 'Maximum Section Depth Reached',
        message: 'Subsections can only be nested up to 4 levels deep (for example, 3.1.1.1).',
      });
      return;
    }

    const directChildren = blocks.filter(b => 
      b.id.startsWith(activeBlock.id + '.') && 
      b.id.split('.').length === parentDepth + 1
    );
    const newId = generateNextId(activeBlock.id, directChildren);
    
    const newBlock = {
      id: newId,
      title: 'New Subsection',
      requirement: '',
      reqId: '',
      linkage: '',
      content: '',
      requirements: [],
      isDefault: false,
      createdBy: currentUserDisplayName,
      createdById: user?.id || null,
      createdAt: new Date().toISOString()
    };

    // Find the last descendant of activeBlock to insert after the entire subtree
    let lastIndex = activeBlockIndex;
    for (let i = activeBlockIndex + 1; i < blocks.length; i++) {
      if (blocks[i].id.startsWith(activeBlock.id + '.')) {
        lastIndex = i;
      } else {
        break;
      }
    }
    const insertIndex = lastIndex + 1;

    const updated = [...blocks];
    updated.splice(insertIndex, 0, newBlock);
    setBlocks(updated);
    setActiveSectionId(newId);
  };

  const handleAddSiblingBlock = () => {
    if (!activeBlock) return;
    const parts = activeBlock.id.split('.');
    const depth = parts.length;
    const parentPrefix = parts.slice(0, -1).join('.');
    const siblingPrefix = parentPrefix ? `${parentPrefix}.` : '';
    const activeSiblingNum = parseInt(parts[depth - 1], 10);
    const newSiblingNum = (isNaN(activeSiblingNum) ? 0 : activeSiblingNum) + 1;
    const newId = `${siblingPrefix}${newSiblingNum}`;

    // Shift every sibling at this level >= newSiblingNum (and all of their descendants) up by +1
    const shiftedBlocks = blocks.map(b => {
      const bParts = String(b.id || '').split('.');
      if (bParts.length < depth) return b;
      const bParent = bParts.slice(0, depth - 1).join('.');
      if (bParent !== parentPrefix) return b;
      const segNum = parseInt(bParts[depth - 1], 10);
      if (isNaN(segNum) || segNum < newSiblingNum) return b;
      const nextParts = [...bParts];
      nextParts[depth - 1] = String(segNum + 1);
      return { ...b, id: nextParts.join('.') };
    });

    const newBlock = {
      id: newId,
      title: 'New Section',
      requirement: '',
      reqId: '',
      linkage: '',
      content: '',
      requirements: [],
      isDefault: false,
      createdBy: currentUserDisplayName,
      createdById: user?.id || null,
      createdAt: new Date().toISOString()
    };

    // Insert right after activeBlock and all of its descendants
    let lastIndex = activeBlockIndex;
    for (let i = activeBlockIndex + 1; i < shiftedBlocks.length; i++) {
      if (shiftedBlocks[i].id.startsWith(activeBlock.id + '.')) {
        lastIndex = i;
      } else {
        break;
      }
    }
    const insertIndex = lastIndex + 1;

    const updated = [...shiftedBlocks];
    updated.splice(insertIndex, 0, newBlock);
    setBlocks(updated);
    setActiveSectionId(newId);
  };

  return (
    <div ref={editorContainerRef} className="space-y-6">
      {/* Section Lock Alert Banner (Approach 1: Presence & Soft-Locking) */}
      {isSectionLocked && lockHolder && (
        <div className="bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-100 shadow-xs animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/80 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 shadow-2xs">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <span>Section In Use by {lockHolder?.userName || 'Team Member'}</span>
                <span className="text-[10px] uppercase font-extrabold px-1.5 py-0.5 rounded bg-amber-200/80 dark:bg-amber-800 text-amber-800 dark:text-amber-200">
                  Read-Only Mode
                </span>
              </div>
              <p className="text-amber-700 dark:text-amber-300 text-xs mt-0.5">
                {lockHolder?.userName || 'Another user'} is currently viewing/editing this section. Edits are locked to prevent conflicting overwrites.
              </p>
            </div>
          </div>
          {isLeader && onOverrideLock && (
            <button
              type="button"
              onClick={() => onOverrideLock(activeBlock.id, lockHolder?.userId)}
              className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs transition cursor-pointer shadow-xs shrink-0"
              title="Project Leader: Release lock and take over editing"
            >
              Take Over Edit
            </button>
          )}
        </div>
      )}

      <div className="border border-gray-300 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 shadow-sm transition-colors">
        
        {/* Block Header */}
        <div className="bg-[#F8F9FA] dark:bg-slate-800/80 px-4 py-3 flex justify-between items-center border-b border-gray-300 dark:border-slate-800 transition-colors">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-bold text-gray-800 dark:text-white text-sm">
              {activeBlock.displayNumber || activeBlock.id} {activeBlock.title}
            </span>
            {activeBlock.displayNumber && activeBlock.displayNumber !== activeBlock.id && (
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" title={`Original template ID: ${activeBlock.id}`}>
                Orig. {activeBlock.id}
              </span>
            )}
            {activeBlock.createdBy && (
              <span className="text-[10px] text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700">
                By {activeBlock.createdBy}
              </span>
            )}
            {sectionStatusMap && sectionStatusMap[activeBlock.id]?.isDone && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shadow-2xs">
                <CheckCircle2 className="w-3 h-3" /> Done
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            {/* Section Level Review Notes */}
            {onOpenCommentsModal && (() => {
              const secComments = (reviewCommentsMap && reviewCommentsMap[activeBlock.id]) || [];
              const hasOpen = secComments.some(c => c.status !== 'resolved');
              return (
                <button
                  type="button"
                  onClick={() => onOpenCommentsModal({
                    targetId: activeBlock.id,
                    targetTitle: `Section ${activeBlock.displayNumber || activeBlock.id}: ${activeBlock.title}`,
                    targetContext: activeBlock.content ? activeBlock.content.replace(/<[^>]*>/g, '').slice(0, 150) : 'Section content',
                    targetType: 'section'
                  })}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    secComments.length > 0
                      ? (hasOpen
                          ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800 shadow-2xs'
                          : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 shadow-2xs')
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-300 shadow-2xs'
                  }`}
                  title="Open Section Comments"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Comments {secComments.length > 0 ? `(${secComments.length})` : ''}</span>
                </button>
              );
            })()}

            {saveStatus && (
              saveStatus === 'saving' ? (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping inline-block" />
                  <span>Saving...</span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 transition-colors">
                  <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 stroke-[2.5]" />
                  <span>Saved</span>
                </div>
              )
            )}
            <button
              type="button"
              disabled={isSectionLocked}
              onClick={() => onToggleSectionStatus && onToggleSectionStatus(activeBlock.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                sectionStatusMap && sectionStatusMap[activeBlock.id]?.isDone
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 shadow-2xs'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white shadow-2xs'
              }`}
              title={sectionStatusMap && sectionStatusMap[activeBlock.id]?.isDone ? "Mark as In Progress / Undone" : "Mark this section as Completed"}
            >
              {sectionStatusMap && sectionStatusMap[activeBlock.id]?.isDone ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Completed ✓</span>
                </>
              ) : (
                <>
                  <Circle className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                  <span>Mark as Done</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {/* Section Guideline Content (Centered vertically in y-axis) */}
          {sectionGuideline ? (
            <div className="bg-indigo-50/60 dark:bg-indigo-950/50 border border-indigo-200/70 dark:border-indigo-800/70 rounded-2xl py-2.5 px-4 flex items-center gap-3.5 text-xs text-indigo-950 dark:text-indigo-100 leading-relaxed shadow-xs">
              <div className="p-2 bg-indigo-100 dark:bg-indigo-900/80 border border-indigo-200 dark:border-indigo-700 rounded-xl text-indigo-700 dark:text-indigo-300 shadow-2xs flex items-center justify-center shrink-0">
                <Info className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0 flex items-center">
                <p className="font-normal text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed text-xs m-0">
                  {sectionGuideline}
                </p>
              </div>
            </div>
          ) : null}

          {/* Requirements Table */}
          <div className="space-y-2.5">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2.5">
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">Requirements</label>
              </div>
              <button 
                onClick={handleAddRequirement}
                disabled={isSectionLocked}
                className="text-sm text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 font-semibold flex items-center bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 px-3 py-1.5 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4 mr-1" /> Add Requirement
              </button>
            </div>
            {activeBlock.requirements && activeBlock.requirements.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs">
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs border-b border-slate-200 dark:border-slate-700 uppercase tracking-wider">
                    <tr>
                      <th className="p-3 w-[14%]">Req ID</th>
                      <th className="p-3 w-[36%]">Description</th>
                      <th className="p-3 w-[14%]">Priority</th>
                      <th className="p-3 w-[15%]">
                        <div className="flex items-center gap-1.5">
                          <span>V&amp;V</span>
                          {onOpenHandbook && (
                            <button
                              type="button"
                              onClick={() => onOpenHandbook('appendixB')}
                              className="text-slate-400 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer"
                              title="Open Appendix B: Verification & Validation Methods (ISO 13482)"
                            >
                              <HelpCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </th>
                      <th className="p-3 w-[13%]">Linkage</th>
                      <th className="p-3 w-16 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                    {activeBlock.requirements.map((req, idx) => {
                      const parentCandidatesForReq = getParentCandidatesForReq(req);
                      const isBusinessReq = (req?.reqId || '').startsWith('BR_') || (activeTab && activeTab.includes('Business'));

                      return (
                        <tr key={idx} data-req-id={req.reqId} className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/50 transition-colors">
                          <td className="p-2.5 align-top">
                            <input 
                              type="text" 
                              disabled={isSectionLocked}
                              className="w-full border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 outline-none font-bold text-indigo-700 dark:text-indigo-400 bg-slate-50/50 dark:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed" 
                              value={req.reqId} 
                              onChange={(e) => handleUpdateRequirement(idx, 'reqId', e.target.value)} 
                            />
                          </td>
                          <td className="p-2.5 align-top">
                            <RequirementDescriptionEditor
                              projectId={projectId}
                              sectionId={activeBlock.id}
                              sectionTitle={activeBlock.title}
                              requirement={req}
                              parentCandidates={parentCandidatesForReq.map(r => r.reqId)}
                              readOnly={isSectionLocked}
                              onChange={(val) => handleUpdateRequirement(idx, 'description', val)}
                              onApplySuggestion={({ description, vv, linkage }) => {
                                if (isSectionLocked) return;
                                if (req?.reqId && typeof removeAuditResult === 'function') {
                                  removeAuditResult(projectId, activeBlock.id, req.reqId);
                                }
                                const currentReqs = activeBlock.requirements || [];
                                const newReqs = [...currentReqs];
                                newReqs[idx] = { 
                                  ...newReqs[idx], 
                                  description: description || newReqs[idx].description,
                                  vv: vv || newReqs[idx].vv,
                                  linkage: linkage !== undefined ? linkage : newReqs[idx].linkage
                                };
                                handleUpdateBlock('requirements', newReqs);
                              }}
                            />
                          </td>
                          <td className="p-2.5 align-top">
                            <select 
                              disabled={isSectionLocked}
                              className="w-full border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 outline-none bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium disabled:opacity-60 disabled:cursor-not-allowed" 
                              value={req.priority} 
                              onChange={(e) => handleUpdateRequirement(idx, 'priority', e.target.value)}
                            >
                              <option value="High">High</option>
                              <option value="Medium">Medium</option>
                              <option value="Low">Low</option>
                            </select>
                          </td>
                          <td className="p-2.5 align-top">
                            <select 
                              disabled={isSectionLocked}
                              className="w-full border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 outline-none bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium disabled:opacity-60 disabled:cursor-not-allowed" 
                              value={req.vv} 
                              onChange={(e) => handleUpdateRequirement(idx, 'vv', e.target.value)}
                            >
                              <option value="">Select V&amp;V...</option>
                              <option value="A: Inspection">A: Inspection</option>
                              <option value="B: Practical tests">B: Practical tests</option>
                              <option value="C: Measurement">C: Measurement</option>
                              <option value="D: Observation during operation">D: Observation during operation</option>
                              <option value="E: Examination of circuit diagrams">E: Examination of circuit diagrams</option>
                              <option value="F: Examination of software">F: Examination of software</option>
                              <option value="G: Review of task-based risk-assessment">G: Review of task-based risk-assessment</option>
                              <option value="H: Examination of layout drawings">H: Examination of layout drawings</option>
                              {/* Fallback for existing custom values */}
                              {req.vv && !['A: Inspection', 'B: Practical tests', 'C: Measurement', 'D: Observation during operation', 'E: Examination of circuit diagrams', 'F: Examination of software', 'G: Review of task-based risk-assessment', 'H: Examination of layout drawings'].includes(req.vv) && (
                                <option value={req.vv}>{req.vv}</option>
                              )}
                            </select>
                          </td>
                          <td className="p-2.5 align-top">
                            <LinkageDropdown 
                              value={isBusinessReq ? '' : req.linkage} 
                              isRoot={isBusinessReq}
                              disabled={isSectionLocked}
                              options={parentCandidatesForReq.map(r => ({ value: r.reqId, description: r.description }))}
                              onChange={(val) => handleUpdateRequirement(idx, 'linkage', val)}
                            />
                          </td>
                          <td className="p-2.5 align-top text-center">
                            <div className="flex items-center justify-center gap-1">
                              {onOpenCommentsModal && (() => {
                                const reqComments = (reviewCommentsMap && reviewCommentsMap[req.reqId]) || [];
                                const hasOpen = reqComments.some(c => c.status !== 'resolved');
                                return (
                                  <button
                                    type="button"
                                    disabled={isSectionLocked}
                                    onClick={() => onOpenCommentsModal({
                                      targetId: req.reqId,
                                      targetTitle: `Requirement ${req.reqId} (${req.priority})`,
                                      targetContext: req.description,
                                      targetType: 'requirement'
                                    })}
                                    className={`p-1.5 rounded-lg border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                      reqComments.length > 0
                                        ? (hasOpen
                                            ? 'bg-amber-50 dark:bg-amber-950/70 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                                            : 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300')
                                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-indigo-600 hover:border-indigo-300'
                                    }`}
                                    title={`Comments for ${req.reqId} (${reqComments.length} comment${reqComments.length === 1 ? '' : 's'})`}
                                  >
                                    <MessageSquare className="w-4 h-4" />
                                  </button>
                                );
                              })()}
                              <button 
                                type="button"
                                disabled={isSectionLocked}
                                onClick={() => handleDeleteRequirement(idx)} 
                                className="text-slate-400 dark:text-slate-500 hover:text-red-500 dark:hover:text-red-400 transition p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-40 disabled:cursor-not-allowed"
                                title="Delete Requirement"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>

          {/* Diagram / Figure & Table Action Header */}
          <div className="flex justify-end items-center gap-2 mt-1 mb-2">
            <button
              type="button"
              disabled={isSectionLocked}
              onClick={() => {
                setShowTableModal(true);
                setTableRows(3);
                setTableCols(3);
                setTableCaption(standardSkeleton ? (standardSkeleton.caption || standardSkeleton.title) : '');
                setTableError('');
              }}
              className="text-sm text-emerald-600 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 font-semibold flex items-center bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 px-3 py-1.5 rounded-lg transition cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
              title="Insert a structured table with an automated table number and caption"
            >
              <TableIcon className="w-4 h-4 mr-1.5 text-emerald-500" /> Add Table
            </button>
            <button
              type="button"
              disabled={isSectionLocked}
              onClick={() => {
                setShowFigureModal(true);
                setFigureImage(null);
                setFigureCaption('');
                setFigureError('');
              }}
              className="text-sm text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 font-semibold flex items-center bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 px-3 py-1.5 rounded-lg transition cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
              title="Insert a diagram (e.g. Use Case diagram) with an automated figure number and caption"
            >
              <Image className="w-4 h-4 mr-1.5 text-indigo-500" /> Add Diagram / Figure
            </button>
          </div>

          {/* Nested List Guide Tip Banner */}
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-3 py-1.5 rounded-lg mb-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">List shortcut:</span>
            <span>Press <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded font-mono font-semibold text-slate-800 dark:text-slate-200 text-xs">Tab</kbd> to indent / nest a list item, or <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded font-mono font-semibold text-slate-800 dark:text-slate-200 text-xs">Shift+Tab</kbd> to un-indent.</span>
          </div>

          {/* Smart Restore Standard Table Skeleton Prompt when section content is empty */}
          {isEditorEmpty && standardSkeleton && (
            <div className="flex items-center justify-between gap-3 text-xs bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60 text-indigo-900 dark:text-indigo-200 px-3.5 py-2.5 rounded-xl mb-2 animate-fade-in-up transition-all">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span className="truncate">
                  Looking for the standard layout? Section {activeBlock.id} has a pre-formatted template: <strong className="font-semibold text-indigo-700 dark:text-indigo-300">{standardSkeleton.title}</strong>
                </span>
              </div>
              <button
                type="button"
                disabled={isSectionLocked}
                onClick={() => handleUpdateBlock('content', standardSkeleton.html)}
                className="shrink-0 font-bold text-xs bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg transition shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title="Restore the standard humanoid specification table skeleton"
              >
                <Plus className="w-3.5 h-3.5" /> Restore Table Skeleton
              </button>
            </div>
          )}

          {/* Jodit Rich Text Editor */}
          <JoditEditorComponent
            value={activeBlock.content || ''}
            onChange={(val, options) => handleUpdateBlock('content', val, options)}
            sectionId={`${activeTab}|${activeSectionId}`}
            placeholder="Start typing section content..."
            onTextSelect={handleTextSelect}
            readOnly={isSectionLocked}
          />



          {/* 1. Google Docs-Style Floating Comment Button beside Selected Sentence */}
          {selectedText && selectionCoords && onOpenCommentsModal && createPortal(
            <div 
              ref={floatingToolbarRef}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              style={{
                position: 'fixed',
                top: `${computeFloatingPos(selectionCoords).top}px`,
                left: `${computeFloatingPos(selectionCoords).left}px`,
                zIndex: 99999
              }}
              className="animate-in fade-in zoom-in-95 duration-150 select-none"
            >
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                onClick={handleOpenReviewNoteFromHighlight}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white rounded-full text-xs font-bold shadow-xl hover:shadow-indigo-500/30 border border-indigo-400/50 cursor-pointer transition-all hover:scale-105"
                title="Add Comment on highlighted sentence (Google Docs style)"
              >
                <MessageSquarePlus className="w-4 h-4 text-white stroke-[2.5]" />
                <span>Comment</span>
              </button>
            </div>,
            document.body
          )}

          {/* 2. Sticky Bottom Floating Selection Banner for Table Extractions (Previous Implementation Style) */}
          {selectedText && (() => {
            const textLen = (selectedText || '').trim().length;
            const computedWidth = Math.min(960, Math.max(540, Math.round(480 + textLen * 6)));

            return createPortal(
              <div 
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                style={{
                  width: `min(94vw, ${computedWidth}px)`,
                  maxWidth: 'min(94vw, 960px)'
                }}
                className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] flex flex-col sm:flex-row sm:items-center justify-between bg-slate-900/95 backdrop-blur-md text-white rounded-2xl p-3 sm:px-4 sm:py-3 shadow-2xl border border-slate-700/80 animate-fade-in-up gap-3 transition-all duration-200 select-none"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="bg-indigo-600 text-[10px] uppercase font-bold px-2 py-0.5 rounded-md text-white tracking-wider shrink-0 shadow-xs">
                    Selected
                  </span>
                  <div 
                    className="text-xs text-indigo-100 font-medium bg-slate-800/90 border border-slate-700/80 px-3 py-1.5 rounded-xl max-h-24 overflow-y-auto custom-scrollbar break-words whitespace-normal min-w-[100px] flex-1 leading-relaxed" 
                    title={selectedText}
                  >
                    &ldquo;{selectedText}&rdquo;
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center">
                  {/* 1. Compliance */}
                  <button
                    type="button"
                    onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                    onClick={() => {
                      onOpenGlossaryModal(selectedText, 'compliance');
                      setSelectedText('');
                      setSelectionCoords(null);
                      setSelectedReqId(null);
                    }}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition duration-200 cursor-pointer shadow-xs flex items-center gap-1"
                    title="Add selected text to Compliance list"
                  >
                    <span>+</span> Compliance
                  </button>
                  {/* 2. Guidance */}
                  <button
                    type="button"
                    onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                    onClick={() => {
                      onOpenGlossaryModal(selectedText, 'guidance');
                      setSelectedText('');
                      setSelectionCoords(null);
                      setSelectedReqId(null);
                    }}
                    className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition duration-200 cursor-pointer shadow-xs flex items-center gap-1"
                    title="Add selected text to Guidance list"
                  >
                    <span>+</span> Guidance
                  </button>
                  {/* 3. Terms */}
                  <button
                    type="button"
                    onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                    onClick={() => {
                      onOpenGlossaryModal(selectedText, 'term');
                      setSelectedText('');
                      setSelectionCoords(null);
                      setSelectedReqId(null);
                    }}
                    className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition duration-200 cursor-pointer shadow-xs flex items-center gap-1"
                    title="Add selected text to Terms & Definitions"
                  >
                    <span>+</span> Terms
                  </button>
                  {/* 4. Acronym */}
                  <button
                    type="button"
                    onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                    onClick={() => {
                      onOpenGlossaryModal(selectedText, 'acronym');
                      setSelectedText('');
                      setSelectionCoords(null);
                      setSelectedReqId(null);
                    }}
                    className="px-3 py-1.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-bold transition duration-200 cursor-pointer shadow-xs flex items-center gap-1"
                    title="Add selected text to Acronyms list"
                  >
                    <span>+</span> Acronym
                  </button>
                  {/* Dismiss (X) */}
                  <button
                    type="button"
                    onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                    onClick={() => {
                      setSelectedText('');
                      setSelectionCoords(null);
                      setSelectedReqId(null);
                    }}
                    className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition duration-200 cursor-pointer ml-1"
                    title="Dismiss Highlight"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>,
              document.body
            );
          })()}


        </div>
      </div>

      {/* Action Buttons to Append Hierarchy */}
      <div className="flex space-x-3 pt-4">
        <button 
          onClick={handleAddSiblingBlock}
          disabled={isSectionLocked}
          className="flex items-center px-4 py-2 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg text-sm font-medium text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-700 transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Plus className="w-4 h-4 mr-1" /> Add Section
        </button>
        {activeBlock.id.split('.').length < 4 && (
          <button 
            onClick={handleAddSubBlock}
            disabled={isSectionLocked}
            className="flex items-center px-4 py-2 bg-indigo-50 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-slate-700 rounded-lg text-sm font-medium hover:bg-indigo-100 dark:hover:bg-slate-700 transition shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4 mr-1" /> Add Subsection
          </button>
        )}
      </div>

      {/* Insert Diagram / Figure Modal */}
      {showFigureModal && createPortal(
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-[99999] p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 dark:border-slate-800 space-y-5 text-slate-800 dark:text-slate-100">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded-lg">
                  <Image className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 dark:text-white text-sm">Insert Diagram / Figure</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Add an image (e.g. Use Case Diagram) with a formal caption</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setShowFigureModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* File upload or paste */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Figure Image (Upload file or paste screenshot with Ctrl+V)
                </label>
                <div 
                  className="border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 rounded-xl p-4 text-center transition bg-slate-50/50 dark:bg-slate-800/40"
                >
                  {figureImage ? (
                    <div className="space-y-2">
                      <img src={figureImage} alt="Preview" className="max-h-48 mx-auto rounded-lg shadow-xs border border-slate-200 dark:border-slate-700" />
                      <button 
                        type="button" 
                        onClick={(e) => { e.stopPropagation(); setFigureImage(null); }}
                        className="text-xs text-red-600 dark:text-red-400 hover:text-red-700 underline font-medium cursor-pointer"
                      >
                        Remove &amp; select another
                      </button>
                    </div>
                  ) : (
                    <label className="cursor-pointer block space-y-2 py-4">
                      <Upload className="w-8 h-8 text-indigo-400 mx-auto" />
                      <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                        Click here to select an image, or press <kbd className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-[10px] font-mono">Ctrl+V</kbd> anywhere to paste
                      </div>
                      <div className="text-xs text-slate-400 dark:text-slate-500">PNG, JPG, WebP, SVG supported</div>
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) loadFigureBlob(file);
                          e.target.value = '';
                        }} 
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* Caption */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Figure Caption / Title
                </label>
                <input 
                  type="text"
                  className="w-full border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 bg-white dark:bg-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 outline-none"
                  placeholder="e.g., Use Case Diagram for Tourist Guide Robot"
                  value={figureCaption}
                  onChange={(e) => setFigureCaption(e.target.value)}
                />
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                  Will be labeled as: <span className="font-semibold text-indigo-600 dark:text-indigo-400">Figure {activeBlock.id}.{(activeBlock.content?.match(/<img/gi) || []).length + 1}: {figureCaption || '(Caption)'}</span>
                </p>
              </div>

              {figureError && (
                <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 p-2 rounded-lg">{figureError}</div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowFigureModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isInsertingFigureRef.current) return;
                  if (!figureImage) {
                    setFigureError('Please upload or paste an image first.');
                    return;
                  }
                  isInsertingFigureRef.current = true;
                  try {
                    const figIndex = (activeBlock.content?.match(/<img/gi) || []).length + 1;
                    const figNum = `${activeBlock.id}.${figIndex}`;
                    const cap = figureCaption.trim() || 'Diagram';
                    const figHtml = `<p><br></p><figure class="srs-figure" data-caption="${cap}" data-figure-num="Figure ${figNum}" style="text-align: center; margin: 24px 0; page-break-inside: avoid;">
  <img src="${figureImage}" alt="${cap}" style="max-width: 95%; max-height: 480px; height: auto; border: 1px solid #cbd5e1; border-radius: 6px; padding: 4px; background: #fff; box-shadow: 0 2px 4px rgba(0,0,0,0.06); display: inline-block;" />
  <figcaption style="margin-top: 10px; font-size: 10.5pt; font-weight: bold; color: inherit; font-style: italic;">
    Figure ${figNum}. ${cap}
  </figcaption>
</figure><p><br></p>`;
                    handleUpdateBlock('content', (activeBlock.content || '') + figHtml);
                    setShowFigureModal(false);
                    setFigureImage(null);
                    setFigureCaption('');
                    setFigureError('');
                  } finally {
                    setTimeout(() => { isInsertingFigureRef.current = false; }, 300);
                  }
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Insert Figure
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      {/* Add Table Modal */}
      {showTableModal && createPortal(
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[99999] flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 text-slate-800 dark:text-slate-100">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <TableIcon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Add Table
              </h3>
              <button 
                type="button" 
                onClick={() => setShowTableModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Recommended Standard Skeleton Card */}
              {standardSkeleton && (
                <div className="p-3.5 bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-500" /> Recommended For Section {activeBlock.id}
                    </span>
                    <span className="text-[10px] bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200 font-mono px-2 py-0.5 rounded-md font-semibold">
                      {standardSkeleton.tableNum}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {standardSkeleton.title}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {standardSkeleton.description}
                  </p>
                  <div className="pt-1 flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Columns: <span className="font-medium text-slate-700 dark:text-slate-300">{standardSkeleton.columns.join(' | ')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (isInsertingTableRef.current) return;
                        isInsertingTableRef.current = true;
                        try {
                          const currentContent = activeBlock.content || '';
                          const newContent = currentContent ? `${currentContent}<p><br></p>${standardSkeleton.html}` : standardSkeleton.html;
                          handleUpdateBlock('content', newContent);
                          setShowTableModal(false);
                          setTableCaption('');
                          setTableError('');
                        } finally {
                          setTimeout(() => { isInsertingTableRef.current = false; }, 300);
                        }
                      }}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" /> Insert Standard Skeleton
                    </button>
                  </div>
                </div>
              )}

              {standardSkeleton && (
                <div className="relative flex py-1 items-center">
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-800"></div>
                  <span className="flex-shrink mx-3 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Or Create Custom Blank Table</span>
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-800"></div>
                </div>
              )}

              {/* Caption (REQUIRED) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Table Caption / Title <span className="text-rose-500">*</span>
                </label>
                <input 
                  type="text"
                  className="w-full border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 bg-white dark:bg-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-200 outline-none"
                  placeholder="e.g., Actuator Response Characteristics"
                  value={tableCaption}
                  onChange={(e) => setTableCaption(e.target.value)}
                  autoFocus
                />
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                  Will be indexed as: <span className="font-semibold text-emerald-600 dark:text-emerald-400">Table {activeBlock.id}.{(activeBlock.content?.match(/<table/gi) || []).length + (activeBlock.requirements?.length > 0 ? 2 : 1)}: {tableCaption || '(Required Caption)'}</span>
                </p>
              </div>

              {/* Rows & Columns */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Columns</label>
                  <input 
                    type="number"
                    min="1"
                    max="10"
                    value={tableCols}
                    onChange={(e) => setTableCols(Math.max(1, Math.min(10, parseInt(e.target.value, 10) || 1)))}
                    className="w-full border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-xs text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Rows</label>
                  <input 
                    type="number"
                    min="1"
                    max="20"
                    value={tableRows}
                    onChange={(e) => setTableRows(Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1)))}
                    className="w-full border border-slate-200 dark:border-slate-700 rounded-xl p-2 text-xs text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {tableError && (
                <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 p-2 rounded-lg">{tableError}</div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowTableModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isInsertingTableRef.current) return;
                  if (!tableCaption.trim()) {
                    setTableError('Please provide a caption for the table.');
                    return;
                  }
                  isInsertingTableRef.current = true;
                  try {
                    const existingTableCount = (activeBlock.content?.match(/<table/gi) || []).length;
                    const reqOffset = activeBlock.requirements?.length > 0 ? 2 : 1;
                    const tblIdx = existingTableCount + reqOffset;
                    const tblNum = `${activeBlock.id}.${tblIdx}`;
                    const cap = tableCaption.trim();

                    let headersHtml = '';
                    for (let c = 1; c <= tableCols; c++) {
                      headersHtml += `<th style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: bold; text-align: left;">Header ${c}</th>`;
                    }

                    let rowsHtml = '';
                    for (let r = 1; r <= tableRows; r++) {
                      rowsHtml += '<tr>';
                      for (let c = 1; c <= tableCols; c++) {
                        rowsHtml += `<td style="border: 1px solid #cbd5e1; padding: 8px 12px;">Row ${r}, Col ${c}</td>`;
                      }
                      rowsHtml += '</tr>';
                    }

                    const tableHtml = `<p><br></p><table class="srs-table" data-caption="${cap}" data-table-num="Table ${tblNum}" style="width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 10pt; border: 1px solid #cbd5e1;">
  <caption style="caption-side: top; text-align: left; font-size: 10.5pt; font-weight: bold; color: inherit; padding-bottom: 8px; font-style: italic;">
    Table ${tblNum}. ${cap}
  </caption>
  <thead>
    <tr>
      ${headersHtml}
    </tr>
  </thead>
  <tbody>
    ${rowsHtml}
  </tbody>
</table><p><br></p>`;

                    handleUpdateBlock('content', (activeBlock.content || '') + tableHtml);
                    setShowTableModal(false);
                    setTableCaption('');
                    setTableError('');
                  } finally {
                    setTimeout(() => { isInsertingTableRef.current = false; }, 300);
                  }
                }}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Insert Table
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
