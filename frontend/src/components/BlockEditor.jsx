import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import JoditEditorComponent from './JoditEditorComponent';
import { Info, Plus, Trash2, Image, Upload, X, Table as TableIcon, CheckCircle2, Circle, BookOpen, HelpCircle } from 'lucide-react';
import { guidelinesDB, getSectionGuideline } from '../utils/guidelines';
import { useAuth } from '../context/AuthContext';
const LinkageDropdown = ({ value, options, onChange }) => {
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

  const openDropdown = () => {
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
        className="w-full border border-slate-200 dark:border-slate-700 rounded-md p-2.5 text-sm bg-white dark:bg-slate-800 cursor-pointer hover:border-indigo-400 focus:ring-1 focus:ring-indigo-200 text-slate-700 dark:text-slate-200 flex justify-between items-center"
        onClick={openDropdown}
      >
        <span className="truncate font-medium">{selectedOpt ? selectedOpt.value : 'None'}</span>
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
  onOpenHandbook
}) {
  const { user } = useAuth();
  const currentUserDisplayName = user?.user_metadata?.username || user?.user_metadata?.full_name || user?.name || user?.email?.split('@')[0] || 'Team Member';
  const [selectedText, setSelectedText] = useState('');
  const [showFigureModal, setShowFigureModal] = useState(false);
  const [figureImage, setFigureImage] = useState(null);
  const [figureCaption, setFigureCaption] = useState('');
  const [figureError, setFigureError] = useState('');

  // Table with Caption Modal States
  const [showTableModal, setShowTableModal] = useState(false);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [tableCaption, setTableCaption] = useState('');
  const [tableError, setTableError] = useState('');
  
  // Find the currently active block
  const activeBlockIndex = blocks.findIndex(b => b.id === activeSectionId);
  const activeBlock = blocks[activeBlockIndex];

  if (!activeBlock) return null;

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

  const handleUpdateBlock = (field, value) => {
    let finalVal = value;
    if (field === 'content') {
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
    const newReqs = [...currentReqs];
    newReqs[index] = { ...newReqs[index], [field]: value };
    handleUpdateBlock('requirements', newReqs);
  };

  const handleDeleteRequirement = (index) => {
    const currentReqs = activeBlock.requirements || [];
    const newReqs = currentReqs.filter((_, i) => i !== index);
    handleUpdateBlock('requirements', newReqs);
  };

  const generateNextId = (parentId, siblings) => {
    if (siblings.length === 0) return `${parentId}.1`;
    const lastId = siblings[siblings.length - 1].id;
    const parts = lastId.split('.');
    const lastNum = parseInt(parts[parts.length - 1], 10);
    parts[parts.length - 1] = (lastNum + 1).toString();
    return parts.join('.');
  };

  const handleAddSubBlock = () => {
    const parentDepth = activeBlock.id.split('.').length;
    if (parentDepth >= 4) {
      alert("Maximum nesting depth reached.");
      return;
    }

    const children = blocks.filter(b => b.id.startsWith(activeBlock.id + '.') && b.id.split('.').length === parentDepth + 1);
    const newId = generateNextId(activeBlock.id, children);
    
    const newBlock = {
      id: newId,
      title: 'New Subsection',
      requirement: '',
      reqId: '',
      linkage: '',
      content: '',
      createdBy: currentUserDisplayName,
      createdById: user?.id || null,
      createdAt: new Date().toISOString()
    };

    const insertIndex = children.length > 0 
      ? blocks.indexOf(children[children.length - 1]) + 1 
      : activeBlockIndex + 1;

    const updated = [...blocks];
    updated.splice(insertIndex, 0, newBlock);
    setBlocks(updated);
    setActiveSectionId(newId);
  };

  const handleAddSiblingBlock = () => {
    const parts = activeBlock.id.split('.');
    const parentId = parts.slice(0, -1).join('.');
    const depth = parts.length;
    
    let siblings = [];
    if (depth === 2) { 
        siblings = blocks.filter(b => b.id.split('.').length === 2);
    } else {
        siblings = blocks.filter(b => b.id.startsWith(parentId + '.') && b.id.split('.').length === depth);
    }

    const newId = generateNextId(depth === 2 ? parts[0] : parentId, siblings);
    
    const newBlock = {
      id: newId,
      title: 'New Section',
      requirement: '',
      reqId: '',
      linkage: '',
      content: '',
      createdBy: currentUserDisplayName,
      createdById: user?.id || null,
      createdAt: new Date().toISOString()
    };

    const insertIndex = blocks.indexOf(siblings[siblings.length - 1]) + 1;
    const updated = [...blocks];
    updated.splice(insertIndex, 0, newBlock);
    setBlocks(updated);
    setActiveSectionId(newId);
  };

  return (
    <div className="space-y-6">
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
            <button
              type="button"
              onClick={() => onToggleSectionStatus && onToggleSectionStatus(activeBlock.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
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
          {/* Section Guideline Container (Always Visible with Icon on the Left) */}
          {getSectionGuideline(activeBlock.id, activeBlock.title) ? (
            <div className="bg-indigo-50/60 dark:bg-indigo-950/50 border border-indigo-200/70 dark:border-indigo-800/70 rounded-2xl p-4 flex items-start gap-3.5 text-xs text-indigo-950 dark:text-indigo-100 leading-relaxed shadow-xs">
              <div className="p-2 bg-indigo-100 dark:bg-indigo-900/80 border border-indigo-200 dark:border-indigo-700 rounded-xl text-indigo-700 dark:text-indigo-300 shadow-2xs flex items-center justify-center shrink-0 mt-0.5">
                <Info className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-indigo-900 dark:text-indigo-200 text-xs mb-1 uppercase tracking-wider flex items-center gap-1.5">
                  Section Guideline
                </div>
                <p className="font-normal text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed text-xs">
                  {getSectionGuideline(activeBlock.id, activeBlock.title)}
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
                className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-semibold flex items-center bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 px-3 py-1.5 rounded-lg transition"
              >
                <Plus className="w-4 h-4 mr-1" /> Add Requirement
              </button>
            </div>
            {activeBlock.requirements && activeBlock.requirements.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs">
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs border-b border-slate-200 dark:border-slate-700 uppercase tracking-wider">
                    <tr>
                      <th className="p-3 w-[15%]">Req ID</th>
                      <th className="p-3 w-[40%]">Description</th>
                      <th className="p-3 w-[15%]">Priority</th>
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
                      <th className="p-3 w-[15%]">Linkage</th>
                      <th className="p-3 w-10 text-center"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                    {activeBlock.requirements.map((req, idx) => (
                      <tr key={idx} className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="p-2.5 align-top">
                          <input type="text" className="w-full border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 outline-none font-bold text-indigo-700 dark:text-indigo-400 bg-slate-50/50 dark:bg-slate-800" value={req.reqId} onChange={(e) => handleUpdateRequirement(idx, 'reqId', e.target.value)} />
                        </td>
                        <td className="p-2.5 align-top">
                          <textarea className="w-full border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 outline-none min-h-[46px] resize-y text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 leading-snug bg-white dark:bg-slate-800" placeholder="Requirement description..." value={req.description} onChange={(e) => handleUpdateRequirement(idx, 'description', e.target.value)} />
                        </td>
                        <td className="p-2.5 align-top">
                          <select className="w-full border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 outline-none bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium" value={req.priority} onChange={(e) => handleUpdateRequirement(idx, 'priority', e.target.value)}>
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                          </select>
                        </td>
                        <td className="p-2.5 align-top">
                          <select 
                            className="w-full border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 outline-none bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium" 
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
                            value={req.linkage} 
                            options={allReqs.filter(r => r.reqId !== req.reqId).map(r => ({ value: r.reqId, description: r.description }))}
                            onChange={(val) => handleUpdateRequirement(idx, 'linkage', val)}
                          />
                        </td>
                        <td className="p-2.5 align-top text-center">
                          <button onClick={() => handleDeleteRequirement(idx)} className="text-slate-400 dark:text-slate-500 hover:text-red-500 dark:hover:text-red-400 transition p-2 mt-0.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>

          {/* Diagram / Figure & Table Action Header */}
          <div className="flex justify-end items-center gap-2 mt-4 mb-2">
            <button
              type="button"
              onClick={() => {
                setShowTableModal(true);
                setTableRows(3);
                setTableCols(3);
                setTableCaption('');
                setTableError('');
              }}
              className="text-sm text-emerald-600 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 font-semibold flex items-center bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 px-3 py-1.5 rounded-lg transition cursor-pointer shadow-2xs"
              title="Insert a structured table with an automated table number and required caption"
            >
              <TableIcon className="w-4 h-4 mr-1.5 text-emerald-500" /> Add Table with Caption
            </button>
            <button
              type="button"
              onClick={() => {
                setShowFigureModal(true);
                setFigureImage(null);
                setFigureCaption('');
                setFigureError('');
              }}
              className="text-sm text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 font-semibold flex items-center bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 px-3 py-1.5 rounded-lg transition cursor-pointer shadow-2xs"
              title="Insert a diagram (e.g. Use Case diagram) with an automated figure number and caption"
            >
              <Image className="w-4 h-4 mr-1.5 text-indigo-500" /> Add Diagram / Figure with Caption
            </button>
          </div>

          {/* Nested List Guide Tip Banner */}
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-3 py-1.5 rounded-lg mb-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">List shortcut:</span>
            <span>Press <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded font-mono font-semibold text-slate-800 dark:text-slate-200 text-xs">Tab</kbd> to indent / nest a list item, or <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded font-mono font-semibold text-slate-800 dark:text-slate-200 text-xs">Shift+Tab</kbd> to un-indent.</span>
          </div>

          {/* Jodit Rich Text Editor */}
          <JoditEditorComponent
            value={activeBlock.content || ''}
            onChange={(val) => handleUpdateBlock('content', val)}
            placeholder="Start typing section content..."
            onTextSelect={setSelectedText}
          />

          {/* Sticky Floating Highlight Selection Banner (Dynamic expansion: expands horizontally first up to threshold, then vertically) */}
          {selectedText && (() => {
            const textLen = (selectedText || '').trim().length;
            // Base width needed for badge (~85px) + 4 buttons + dismiss (~390px) + gaps/padding (~65px) + text breathing room (~120px) = 660px
            // Horizontal expansion: grows dynamically up to 1100px threshold
            const computedWidth = Math.min(1100, Math.max(660, Math.round(580 + textLen * 7.5)));

            return createPortal(
              <div 
                onMouseDown={(e) => e.stopPropagation()}
                style={{
                  width: `min(94vw, ${computedWidth}px)`,
                  maxWidth: 'min(94vw, 1100px)'
                }}
                className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] flex flex-col md:flex-row md:items-center justify-between bg-slate-900/95 backdrop-blur-md text-white rounded-2xl p-3 sm:px-5 sm:py-3.5 shadow-2xl border border-slate-700/80 animate-fade-in-up gap-3.5 transition-all duration-200"
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <span className="bg-indigo-600 text-[10px] uppercase font-bold px-2 py-0.5 rounded-md text-white tracking-wider shrink-0 shadow-xs mt-1">
                    Selected
                  </span>
                  <div 
                    className="text-xs text-indigo-100 font-medium bg-slate-800/90 border border-slate-700/80 px-3.5 py-2 rounded-xl max-h-32 overflow-y-auto custom-scrollbar break-words whitespace-normal min-w-[120px] flex-1 leading-relaxed" 
                    title={selectedText}
                  >
                    &ldquo;{selectedText}&rdquo;
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0 self-end md:self-center">
                  {/* 1. Compliance */}
                  <button
                    type="button"
                    onClick={() => {
                      onOpenGlossaryModal(selectedText, 'compliance');
                      setSelectedText('');
                    }}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition duration-200 cursor-pointer shadow-xs flex items-center gap-1"
                  >
                    <span>+</span> Compliance
                  </button>
                  {/* 2. Guidance */}
                  <button
                    type="button"
                    onClick={() => {
                      onOpenGlossaryModal(selectedText, 'guidance');
                      setSelectedText('');
                    }}
                    className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition duration-200 cursor-pointer shadow-xs flex items-center gap-1"
                  >
                    <span>+</span> Guidance
                  </button>
                  {/* 3. Terms */}
                  <button
                    type="button"
                    onClick={() => {
                      onOpenGlossaryModal(selectedText, 'term');
                      setSelectedText('');
                    }}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition duration-200 cursor-pointer shadow-xs flex items-center gap-1"
                  >
                    <span>+</span> Terms
                  </button>
                  {/* 4. Acronym */}
                  <button
                    type="button"
                    onClick={() => {
                      onOpenGlossaryModal(selectedText, 'acronym');
                      setSelectedText('');
                    }}
                    className="px-3 py-1.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-bold transition duration-200 cursor-pointer shadow-xs flex items-center gap-1"
                  >
                    <span>+</span> Acronym
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedText('')}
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
          className="flex items-center px-4 py-2 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg text-sm font-medium text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-700 transition shadow-sm"
        >
          <Plus className="w-4 h-4 mr-1" /> Add Section
        </button>
        {activeBlock.id.split('.').length < 4 && (
          <button 
            onClick={handleAddSubBlock}
            className="flex items-center px-4 py-2 bg-[#EEF2F6] dark:bg-slate-800 text-blue-700 dark:text-blue-400 border border-transparent dark:border-slate-700 rounded-lg text-sm font-medium hover:bg-blue-100 dark:hover:bg-slate-700 transition shadow-sm"
          >
            <Plus className="w-4 h-4 mr-1" /> Add Subsection
          </button>
        )}
      </div>

      {/* Insert Diagram / Figure with Caption Modal */}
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
                  onPaste={(e) => {
                    const items = e.clipboardData?.items;
                    if (items) {
                      for (let i = 0; i < items.length; i++) {
                        if (items[i].type.indexOf('image') !== -1) {
                          const blob = items[i].getAsFile();
                          const reader = new FileReader();
                          reader.onload = (event) => setFigureImage(event.target.result);
                          reader.readAsDataURL(blob);
                          break;
                        }
                      }
                    }
                  }}
                  tabIndex={0}
                  className="border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 rounded-xl p-4 text-center cursor-pointer transition bg-slate-50/50 dark:bg-slate-800/40 focus:outline-indigo-500"
                >
                  {figureImage ? (
                    <div className="space-y-2">
                      <img src={figureImage} alt="Preview" className="max-h-48 mx-auto rounded-lg shadow-xs border border-slate-200 dark:border-slate-700" />
                      <button 
                        type="button" 
                        onClick={(e) => { e.stopPropagation(); setFigureImage(null); }}
                        className="text-xs text-red-600 dark:text-red-400 hover:text-red-700 underline font-medium"
                      >
                        Remove &amp; select another
                      </button>
                    </div>
                  ) : (
                    <label className="cursor-pointer block space-y-2 py-4">
                      <Upload className="w-8 h-8 text-indigo-400 mx-auto" />
                      <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">Click to select image file, or click here and press Ctrl+V</div>
                      <div className="text-xs text-slate-400 dark:text-slate-500">PNG, JPG, WebP, SVG supported</div>
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = (event) => setFigureImage(event.target.result);
                            reader.readAsDataURL(file);
                          }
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
                  Will be labeled as: <span className="font-semibold text-indigo-600 dark:text-indigo-400">Figure {activeBlock.id}.{(activeBlock.content?.match(/<figure|<img/gi) || []).length + 1}: {figureCaption || '(Caption)'}</span>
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
                  if (!figureImage) {
                    setFigureError('Please upload or paste an image first.');
                    return;
                  }
                  const figIndex = (activeBlock.content?.match(/<figure|<img/gi) || []).length + 1;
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
      {/* Add Table with Caption Modal */}
      {showTableModal && createPortal(
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[99999] flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 text-slate-800 dark:text-slate-100">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <TableIcon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Add Table with Caption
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
                  if (!tableCaption.trim()) {
                    setTableError('Please provide a caption for the table.');
                    return;
                  }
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
