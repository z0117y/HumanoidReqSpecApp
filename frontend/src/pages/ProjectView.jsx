import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Info, Plus, Edit, Trash2, AlertTriangle, MessageSquare,
  Folder, Building2, Cpu, Tag, Calendar, User, Users, 
  FileText, CheckCircle2, Clock, Search, HelpCircle, 
  BookOpen, Layers, ShieldCheck, Award, History, Stamp, Save, Check, RefreshCw, X,
  Sliders, Type, FileDown, Printer, FileCode, Ban, RotateCcw, Pencil, Lock, Sparkles, Bot
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDialog } from '../context/DialogContext';
import { toFriendlyError } from '../utils/errorMessages';
import BlockEditor from '../components/BlockEditor';
import TraceabilityMatrix from '../components/TraceabilityMatrix';
import { blockTemplates, isDefaultSection } from '../templateSchema';
import { guidelinesDB } from '../utils/guidelines';
import { getStandardTableSkeleton } from '../utils/standardTableSkeletons';
import { supabase } from '../supabaseClient';
import SignatureModal from '../components/SignatureModal';
import { allApproversSigned, resolveProjectStatus } from '../utils/projectStatus';
import TemplateHandbook, { TemplateHandbookModal } from '../components/TemplateHandbook';
import AICopilotDrawer from '../components/AICopilotDrawer';
import { useAIAudit } from '../context/AIAuditContext';
import { 
  createVersionSnapshot, 
  computeVersionDiff, 
  loadVersionSnapshots, 
  saveVersionSnapshot,
  isSectionUserEdited 
} from '../utils/versionDiffEngine';
import AIChangeIntelligenceModal from '../components/AIChangeIntelligenceModal';
import ReviewCommentsModal from '../components/ReviewCommentsModal';
import { isUuid, extractUuid, getProjectSlug, resolveProjectByIdentifier } from '../utils/slugUtils';
import { parseAuthorshipEntries, verifyAuthorshipEntries } from '../utils/profileSearch';
import { getAuthHeaders } from '../utils/authHeaders';
import { createSectionClaim, flattenPresenceState, getSectionLockHolder, sectionFingerprint } from '../utils/sectionLock';
import { buildHtmlDocument, calculateDocumentPages, getPrintViewportDimensionsMm, paginatePrintDocument } from '../utils/documentHtmlGenerator';

// ── Helpers and Predefined Constants ──────────────────────────────────────
const BACKEND_URL = (
  import.meta.env.VITE_BACKEND_URL || 
  (import.meta.env.PROD ? 'https://humanoidreqspecapp.onrender.com' : 'http://localhost:5000')
).replace(/\/+$/, '');
const PREDEFINED_ORDER = [
  'Business Requirements Specification',
  'Stakeholder Requirements Specification',
  'System Requirements Specification',
  'Software Requirements Specification'
];

const mapToBlockKey = (tab) => {
  if (!tab) return '';
  if (tab.includes('Business')) return 'BusinessRS';
  if (tab.includes('Stakeholder')) return 'StakeholderRS';
  if (tab.includes('System')) return 'SystemRS';
  if (tab.includes('Software')) return 'SoftwareRS';
  return tab;
};

const calculateVersionOptions = (currentVersion = 'v1.0') => {
  const clean = (currentVersion || '1.0').trim().replace(/^[vV]/, '');
  const parts = clean.split('.').map(p => parseInt(p, 10));
  const major = !isNaN(parts[0]) ? parts[0] : 1;
  const minor = parts.length > 1 && !isNaN(parts[1]) ? parts[1] : 0;
  const patch = parts.length > 2 && !isNaN(parts[2]) ? parts[2] : null;

  const majorVer = `v${major + 1}.0`;
  const minorVer = `v${major}.${minor + 1}`;
  const patchVer = patch !== null ? `v${major}.${minor}.${patch + 1}` : `v${major}.${minor}.1`;

  return [
    { type: 'Major', version: majorVer, label: `Major (${majorVer})` },
    { type: 'Minor', version: minorVer, label: `Minor (${minorVer})` },
    { type: 'Patch', version: patchVer, label: `Patch (${patchVer})` }
  ];
};

const formatTabName = (tab) => {
  if (!tab) return '';
  if (tab.includes('Business')) return 'Business Requirements Specification';
  if (tab.includes('Stakeholder')) return 'Stakeholder Requirements Specification';
  if (tab.includes('System')) return 'System Requirements Specification';
  if (tab.includes('Software')) return 'Software Requirements Specification';
  return tab;
};

// Calculate sequential display numbers for active blocks in a tab.
// Disabled sections do not consume active numbers; active sections shift accordingly.
// E.g. If 3.2 is disabled, 3.3 becomes 3.2, 3.4 becomes 3.3, and 3.4.1 becomes 3.3.1.
export function calculateDisplayNumbers(blocks) {
  if (!Array.isArray(blocks) || blocks.length === 0) return [];

  const displayMap = new Map();
  const counterMap = new Map(); // parentPrefix -> count of active children

  return blocks.map(block => {
    const origParts = String(block.id || '').split('.');
    const depth = origParts.length;

    if (block.disabled) {
      displayMap.set(block.id, block.id);
      return {
        ...block,
        displayNumber: block.id,
        origId: block.id
      };
    }

    if (depth === 1) {
      const counter = (counterMap.get('') || 0) + 1;
      counterMap.set('', counter);
      const computed = String(counter);
      displayMap.set(block.id, computed);
      return {
        ...block,
        displayNumber: computed,
        origId: block.id
      };
    }

    const origParentId = origParts.slice(0, -1).join('.');
    const parentDisplay = displayMap.get(origParentId) || origParentId;
    const counter = (counterMap.get(origParentId) || 0) + 1;
    counterMap.set(origParentId, counter);

    const computed = `${parentDisplay}.${counter}`;
    displayMap.set(block.id, computed);

    return {
      ...block,
      displayNumber: computed,
      origId: block.id
    };
  });
}

// â”€â”€ Renumber sections after a deletion â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// After removing `deletedId` from `blocks`, walk through every entry whose
// parent path matches and resequence the last segment numerically.
function renumberBlocks(blocks, deletedId) {
  const parts = deletedId.split('.');
  const parentPrefix = parts.slice(0, -1).join('.');  // e.g. '4.1' for '4.1.2'
  const depth = parts.length;                          // e.g. 3

  const siblingPrefix = parentPrefix ? parentPrefix + '.' : '';
  const deletedSiblingNum = parseInt(parts[parts.length - 1], 10);

  // Map from old id â†’ new id for every affected sibling block
  const idMap = new Map();

  let counter = deletedSiblingNum;
  blocks.forEach(b => {
    const bParts = b.id.split('.');
    if (bParts.length === depth) {
      const bParent = bParts.slice(0, -1).join('.');
      if (bParent === parentPrefix) {
        const bNum = parseInt(bParts[bParts.length - 1], 10);
        if (bNum >= deletedSiblingNum) {
          idMap.set(b.id, siblingPrefix + counter);
          counter++;
        }
      }
    }
  });

  // Propagate renames to descendants of renamed siblings
  const extraMap = new Map();
  idMap.forEach((newParent, oldParent) => {
    blocks.forEach(b => {
      if (b.id.startsWith(oldParent + '.')) {
        extraMap.set(b.id, newParent + b.id.slice(oldParent.length));
      }
    });
  });

  const fullMap = new Map([...idMap, ...extraMap]);
  return blocks.map(b => fullMap.has(b.id) ? { ...b, id: fullMap.get(b.id) } : b);
}


// Deterministic numeric section ordering ('3.1' -> '3.1.1' -> '3.2' -> ... -> '3.10')
const compareSectionIds = (a, b) => {
  const pa = String(a || '').split('.').map(n => parseInt(n, 10));
  const pb = String(b || '').split('.').map(n => parseInt(n, 10));
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const na = Number.isNaN(pa[i]) ? -1 : pa[i];
    const nb = Number.isNaN(pb[i]) ? -1 : pb[i];
    if (na !== nb) return na - nb;
  }
  return String(a || '').localeCompare(String(b || ''));
};

const isBlockDefault = (tab, block) => {
  if (!block) return false;
  if (typeof block.isDefault === 'boolean') return block.isDefault;
  return isDefaultSection(tab, block.id);
};

// Check which requirements are dependent on this requirement being deleted
function getDownstreamImpactedRequirements(reqId, projectBlocks) {
  const allReqs = Object.values(projectBlocks || {})
    .flat()
    .flatMap(b => (b.requirements || []).map(r => ({
      ...r,
      _sectionId: b.id,
      _sectionTitle: b.title
    })))
    .filter(r => r.reqId);

  const impacted = [];
  const queue = [reqId];
  const visited = new Set();

  while (queue.length > 0) {
    const currentId = queue.shift();
    if (visited.has(currentId)) continue;
    visited.add(currentId);

    // Find any requirements that link to the current one
    const children = allReqs.filter(r => r.linkage === currentId);
    children.forEach(child => {
      if (!visited.has(child.reqId)) {
        impacted.push(child);
        queue.push(child.reqId);
      }
    });
  }

  return impacted;
}

const getCategory = (reqId) => {
  if (!reqId) return null;
  const upper = reqId.toUpperCase();
  if (upper.startsWith('BR_') || upper.startsWith('BR')) return 'BR';
  if (upper.startsWith('STR_') || upper.startsWith('STR') || upper.startsWith('UC_') || upper.startsWith('UC')) return 'STR';
  if (upper.startsWith('SYR_') || upper.startsWith('SYR') || upper.startsWith('SYS_') || upper.startsWith('SYS') || upper.startsWith('FR_') || upper.startsWith('FR')) return 'SYR';
  if (upper.startsWith('HR_') || upper.startsWith('HR')) return 'HR';
  if (upper.startsWith('SWR_') || upper.startsWith('SWR') || upper.startsWith('SR_') || upper.startsWith('SR')) return 'SWR';
  return 'OTHER';
};

const getCategoryName = (cat) => {
  switch (cat) {
    case 'BR': return 'Business Requirement';
    case 'STR': return 'Stakeholder Requirement';
    case 'SYR': return 'System Requirement';
    case 'HR': return 'Hardware Requirement';
    case 'SWR': return 'Software Requirement';
    default: return 'Other';
  }
};

const renderAuthorshipBadges = (rawStr, entries) => {
  const list = Array.isArray(entries) && entries.length > 0
    ? entries
    : (rawStr || '').split(', ').map(s => s.trim()).filter(Boolean).map(name => ({ name, verified: null }));
  if (list.length === 0) return '-';
  return (
    <div className="flex flex-wrap gap-1.5">
      {list.map((item, idx) => (
        <span
          key={`${item.name}-${idx}`}
          title={
            item.verified === true
              ? `Verified registered user${item.email ? ` (${item.email})` : ''}`
              : item.verified === false
                ? 'External / self-typed name (not linked to a registered account)'
                : item.name
          }
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${
            item.verified === true
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
              : item.verified === false
                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
          }`}
        >
          <span>{item.name}</span>
          {item.verified === false && (
            <span className="text-[9px] font-bold uppercase tracking-wide px-1 rounded bg-amber-100 dark:bg-amber-900/70 text-amber-700 dark:text-amber-300">
              External
            </span>
          )}
        </span>
      ))}
    </div>
  );
};

export default function ProjectView() {
  const { id: routeIdentifier } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showAlert, showError, showConfirm } = useDialog();
  const [resolvedId, setResolvedId] = useState(() => extractUuid(routeIdentifier) || (isUuid(routeIdentifier) ? routeIdentifier : null));
  const [project, setProject] = useState(null);
  const id = project?.project_id || resolvedId || extractUuid(routeIdentifier) || (isUuid(routeIdentifier) ? routeIdentifier : null);
  const [loadingProject, setLoadingProject] = useState(true);
  // 'loading': the newest sections are still downloading, so nothing may be changed or exported yet
  const [workspaceStatus, setWorkspaceStatus] = useState('loading'); // 'loading' | 'ready' | 'failed'
  const workspaceReady = workspaceStatus === 'ready';
  const [projectLoadError, setProjectLoadError] = useState(null);
  const [activeTab, setActiveTab] = useState('Project Details');
  const [activeSectionId, setActiveSectionId] = useState(null);
  const [viewMode, setViewMode] = useState('editor'); // 'editor', 'preview-section', 'preview-all'
  const [confirmDeleteId, setConfirmDeleteId] = useState(null); // id pending deletion confirm
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [printingPdf, setPrintingPdf] = useState(false);
  const [exportModal, setExportModal] = useState({
    isOpen: false,
    type: null, // 'docx' | 'pdf' | 'print'
    title: '',
    controller: null
  });
  
  // This holds the actual live blocks for the current tab.
  const [tabBlocks, setTabBlocks] = useState([]);
  const [projectBlocks, setProjectBlocks] = useState({});
  const tabSaveTimerRef = useRef({});
  const pendingTabSaveRef = useRef({});
  const tabSaveChainRef = useRef(Promise.resolve());
  const persistedSectionUuidsRef = useRef({});
  // Last version of each section known to be in the database: { [docSectionUuid]: fingerprint }
  const savedSectionsRef = useRef({});
  const rememberSavedSections = (blocks) => {
    (blocks || []).forEach(b => {
      if (b.docSectionUuid) savedSectionsRef.current[b.docSectionUuid] = sectionFingerprint(b);
    });
  };

  // Dynamically renumbered blocks where disabled sections shift active numbers sequentially
  const processedTabBlocks = useMemo(() => {
    return calculateDisplayNumbers(tabBlocks);
  }, [tabBlocks]);

  // Glossary, Acronyms, and References states
  const [glossaryList, setGlossaryList] = useState([]);
  const [acronymsList, setAcronymsList] = useState([]);
  const [complianceList, setComplianceList] = useState([]);
  const [guidanceList, setGuidanceList] = useState([]);
  const [activeGlossarySubTab, setActiveGlossarySubTab] = useState('compliance');
  const [glossarySearchQuery, setGlossarySearchQuery] = useState('');

  // Add Entry Modal state for 1.5, 1.6, 1.7
  const [addEntryModal, setAddEntryModal] = useState({
    open: false,
    type: 'compliance', // 'compliance' | 'guidance' | 'term' | 'acronym'
    key: '',
    value: ''
  });

  // Modal and Elicitation States
  const [glossaryModalData, setGlossaryModalData] = useState(null); // { text: '...', type: 'term'|'acronym'|'compliance'|'guidance' }
  const [handbookModalSection, setHandbookModalSection] = useState(null); // 'about' | 'introduction' | 'appendixA' | 'appendixB' | null
  const { 
    getProjectIssues, 
    removeAuditResult,
    syncAuditsWithBlocks,
    isCopilotOpen, 
    setIsCopilotOpen, 
    copilotInitialTab, 
    setCopilotInitialTab 
  } = useAIAudit();
  const projectIssues = getProjectIssues(id, projectBlocks);
  const totalProjectIssuesCount = projectIssues.length;

  // Synchronize audits with active project blocks to permanently purge stale/deleted/corrected issues
  useEffect(() => {
    if (id && projectBlocks && Object.keys(projectBlocks).length > 0 && typeof syncAuditsWithBlocks === 'function') {
      syncAuditsWithBlocks(id, projectBlocks);
    }
  }, [id, projectBlocks, syncAuditsWithBlocks]);

  // Flush any debounced tab block saves on tab change or unmount
  useEffect(() => {
    return () => {
      Object.keys(pendingTabSaveRef.current || {}).forEach((k) => {
        flushTabSave(k);
      });
    };
  }, [activeTab]);

  // Ensure copilot drawer is closed when navigating away from project view
  useEffect(() => {
    return () => {
      setIsCopilotOpen(false);
    };
  }, [setIsCopilotOpen]);

  const handleNavigateToSection = (sectionId) => {
    let targetTab = null;
    for (const key of Object.keys(projectBlocks)) {
      if (projectBlocks[key]?.some(b => b.id === sectionId)) {
        targetTab = key;
        break;
      }
    }
    if (targetTab) {
      setActiveTab(formatTabName(targetTab));
      setActiveSectionId(sectionId);
      setViewMode('editor');
    }
  };

  const handleApplyAIFix = (sectionId, reqId, newDescOrFixData, newVnV, newLink) => {
    const isObj = newDescOrFixData && typeof newDescOrFixData === 'object';
    const finalDesc = isObj ? newDescOrFixData.suggestedRewrite : newDescOrFixData;
    const finalVnV = isObj ? newDescOrFixData.suggestedVnV : newVnV;
    const finalLink = isObj ? newDescOrFixData.suggestedParentLink : newLink;

    if (isBlockedByLock(sectionId)) return;
    if (typeof removeAuditResult === 'function') {
      removeAuditResult(id, sectionId, reqId);
    }
    setProjectBlocks(prev => {
      const next = { ...prev };
      for (const tabKey of Object.keys(next)) {
        const blocksList = next[tabKey] || [];
        const blockIdx = blocksList.findIndex(b => b.id === sectionId);
        if (blockIdx !== -1) {
          const targetBlock = blocksList[blockIdx];
          const updatedReqs = (targetBlock.requirements || []).map(r => {
            if (r.reqId === reqId) {
              return {
                ...r,
                description: finalDesc || r.description,
                vv: finalVnV || r.vv,
                linkage: finalLink !== undefined ? finalLink : r.linkage
              };
            }
            return r;
          });
          const newBlocksList = [...blocksList];
          newBlocksList[blockIdx] = { ...targetBlock, requirements: updatedReqs };
          next[tabKey] = newBlocksList;
          
          const currentTabKey = mapToBlockKey(activeTab);
          if (currentTabKey === tabKey) {
            setTabBlocks(newBlocksList);
          }
          break;
        }
      }
      return next;
    });
  };

  const handleOpenHandbook = (section = 'about') => {
    setHandbookModalSection(section);
  };


  // Add Requirement Inline Row State
  const [newReq, setNewReq] = useState({ sectionId: '', description: '', priority: 'Medium', vv: '', linkage: '' });
  const [showAddReqRow, setShowAddReqRow] = useState(false);
  // Editing requirement state: { sectionId, reqIndex } or null
  const [editingReq, setEditingReq] = useState(null);
  const [editReqData, setEditReqData] = useState({});
  const [pendingDeleteReq, setPendingDeleteReq] = useState(null); // { sectionId, reqId }
  const [impactedReqsList, setImpactedReqsList] = useState([]);
  const [exportOptions, setExportOptions] = useState({
    details: true,
    glossary: true,
    rtm: true,
    BusinessRS: true,
    StakeholderRS: true,
    SystemRS: true,
    SoftwareRS: true,
    renumberConsecutively: true
  });

  // Export formatting states (Microsoft Word standard defaults)
  const [exportMarginPreset, setExportMarginPreset] = useState('normal'); // 'normal' (1.0"), 'narrow' (0.5"), 'moderate', 'wide'
  const [exportFontSize, setExportFontSize] = useState(11); // 10, 11, 12
  const [exportFontFamily, setExportFontFamily] = useState('Calibri'); // 'Calibri', 'Times New Roman', 'Arial', 'Segoe UI', 'Georgia'
  const [exportSignatureScale] = useState('large'); // 'normal', 'large', 'xlarge'
  const [previewZoomImage, setPreviewZoomImage] = useState(null); // { url, title }

  const isLeader = project?.role === 'Project Leader';

  // Quick section search state for sidebar
  const [sectionSearchQuery, setSectionSearchQuery] = useState('');

  // Real-time Save Status Indicator ('saving' | 'saved')
  const [saveStatus, setSaveStatus] = useState('saved');
  const saveTimeoutRef = useRef(null);

  const notifySaveSuccess = () => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => setSaveStatus('saved'), 500);
  };

  // Table 1.1 Document Identification Details States
  const [docMeta, setDocMeta] = useState({
    dateWritten: '',
    dateReviewed: '',
    docStatus: 'Draft',
    sectionsChanged: ''
  });
  const [isReloadingSections, setIsReloadingSections] = useState(false);
  const [isEditingSectionsChanged, setIsEditingSectionsChanged] = useState(false);

  // Table 1.2 Document Revision History States
  const [revisionHistory, setRevisionHistory] = useState([]);
  const [isRevisionModalOpen, setIsRevisionModalOpen] = useState(false);
  const [editingRevisionIndex, setEditingRevisionIndex] = useState(null);
  const [revisionFormData, setRevisionFormData] = useState({
    version: '',
    description: '',
    date: '',
    approvedBy: '',
    revisedBy: ''
  });

  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);
  const [selectedApproverIndex, setSelectedApproverIndex] = useState(null);

  // AI Change Intelligence & Version Diff States
  const [isAIChangeModalOpen, setIsAIChangeModalOpen] = useState(false);
  const [isAIChangeLoading, setIsAIChangeLoading] = useState(false);
  const [aiDiffAnalysis, setAiDiffAnalysis] = useState(null);
  const [aiChangeResult, setAiChangeResult] = useState(null);
  const [versionSnapshots, setVersionSnapshots] = useState({});
  const [aiModalTargetVersion, setAiModalTargetVersion] = useState('v1.1');
  const [aiModalPreviousVersion, setAiModalPreviousVersion] = useState('v1.0');

  // Section Disabling & Custom Section Title Editing States
  const [disableModalData, setDisableModalData] = useState({ open: false, blockId: '', blockTitle: '' });
  const [disableReason, setDisableReason] = useState('');
  const [disabledSectionsMap, setDisabledSectionsMap] = useState({});
  const [sectionStatusMap, setSectionStatusMap] = useState({});
  const [customSectionsMeta, setCustomSectionsMeta] = useState({});
  const [editingSectionId, setEditingSectionId] = useState(null);
  const [editingSectionTitle, setEditingSectionTitle] = useState('');

  // Approach 1: Real-time Presence & Soft Locking States
  const [activePresences, setActivePresences] = useState([]);
  const presenceChannelRef = useRef(null);
  const [sectionClaims, setSectionClaims] = useState([]);
  const sectionClaimsRef = useRef([]);
  const [presenceReady, setPresenceReady] = useState(false);
  const myClaimRef = useRef({ key: null });
  const trackPresenceRef = useRef(null);
  const overrideReceivedRef = useRef(null);
  const releaseWaitersRef = useRef({});
  const [yieldedSection, setYieldedSection] = useState(null); // section just handed to a Leader
  const [refreshedSectionKey, setRefreshedSectionKey] = useState(null);
  const [teamSeen, setTeamSeen] = useState(false);

  // Inline Requirement Review Comments States
  const [reviewCommentsMap, setReviewCommentsMap] = useState({});
  const [commentModalData, setCommentModalData] = useState(null); // { targetId, targetTitle, targetContext, targetType }

  const parseApprovers = (approversStr) => {
    if (!approversStr) return [];
    try {
      const parsed = JSON.parse(approversStr);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return (approversStr || '').split(', ').map((str, idx) => {
        const match = str.match(/(.*?)\s*\((.*)\)/);
        if (match) {
          return {
            id: idx,
            name: match[1].trim(),
            signature: match[2].trim(),
            chop: null,
            signedAt: null
          };
        }
        return {
          id: idx,
          name: str.trim(),
          signature: '',
          chop: null,
          signedAt: null
        };
      });
    }
    return [];
  };

  const handleSaveSignature = async (saveData) => {
    const list = parseApprovers(project?.approvers);
    if (selectedApproverIndex !== null && list[selectedApproverIndex]) {
      const todayStr = new Date().toISOString().split('T')[0];
      if (typeof saveData === 'object' && saveData !== null) {
        if (saveData.signature) list[selectedApproverIndex].signature = saveData.signature;
        if (saveData.chop) list[selectedApproverIndex].chop = saveData.chop;
        list[selectedApproverIndex].signedAt = saveData.signedAt || todayStr;
      } else {
        list[selectedApproverIndex].signature = saveData;
        list[selectedApproverIndex].signedAt = todayStr;
      }
      const updatedApproversStr = JSON.stringify(list);
      
      try {
        let updateErr = null;
        const { error: rpcError } = await supabase.rpc('update_project_approvers', {
          p_project_id: id,
          p_approvers: updatedApproversStr
        });
        if (rpcError) {
          // Fallback for pre-migration DB where RPC is not yet installed
          const { error } = await supabase
            .from('projects')
            .update({ approvers: updatedApproversStr })
            .eq('project_id', id);
          updateErr = error;
        }

        if (updateErr) throw updateErr;

        // Auto-update dateReviewed and docStatus if applicable
        const allSigned = allApproversSigned(list);
        const updatedMeta = {
          ...docMeta,
          dateReviewed: todayStr,
          docStatus: allSigned ? 'Final' : docMeta.docStatus
        };
        await saveDocMeta(updatedMeta);

        // Only a Leader may update the project record. When a Member signs last, the
        // page still shows Final because resolveProjectStatus reads docStatus.
        const newStatus = allSigned ? resolveProjectStatus(project?.status, 'Final') : project?.status;
        if (isLeader && newStatus !== project?.status) {
          const { error: statusError } = await supabase
            .from('projects')
            .update({ status: newStatus })
            .eq('project_id', id);
          if (statusError) console.warn('Could not update the project status after signing:', statusError);
        }

        setProject(prev => prev ? { ...prev, approvers: updatedApproversStr, status: newStatus } : null);
        showAlert({
          type: 'success',
          title: 'Document Signed',
          message: 'Your signature and stamp have been saved.',
        });
      } catch (err) {
        console.error("Error signing document:", err);
        showError(err, 'Unable to Save Signature', 'We could not save your signature right now. Please try again.');
      }
    }
  };

  useEffect(() => {
    // Helper to apply all workspace states
    const applyWorkspaceState = (bundle) => {
      if (!bundle) return;
      if (bundle.project) setProject(bundle.project);
      if (bundle.projectBlocks) setProjectBlocks(bundle.projectBlocks);
      if (bundle.disabledSectionsMap) setDisabledSectionsMap(bundle.disabledSectionsMap);
      if (bundle.sectionStatusMap) setSectionStatusMap(bundle.sectionStatusMap);
      if (bundle.customSectionsMeta) setCustomSectionsMeta(bundle.customSectionsMeta);
      if (bundle.glossaryList) setGlossaryList(bundle.glossaryList);
      if (bundle.acronymsList) setAcronymsList(bundle.acronymsList);
      if (bundle.complianceList) setComplianceList(bundle.complianceList);
      if (bundle.guidanceList) setGuidanceList(bundle.guidanceList);
      if (bundle.reviewCommentsMap) setReviewCommentsMap(bundle.reviewCommentsMap);
      if (bundle.versionSnapshots) setVersionSnapshots(bundle.versionSnapshots);
      if (bundle.revisionHistory) setRevisionHistory(bundle.revisionHistory);
      if (bundle.docMeta) setDocMeta(bundle.docMeta);
    };

    const loadProjectData = async () => {
      let hasLoadedFromCache = false;
      setWorkspaceStatus('loading');

      // 0. Resolve identifier (UUID or hybrid slug like <title>--<uuid>)
      let currentProjectId = extractUuid(routeIdentifier) || (isUuid(routeIdentifier) ? routeIdentifier : null);
      let initialProjData = null;

      if (!currentProjectId) {
        // Resolve slug to real project
        const { data: resolvedProj, error: resolveErr } = await resolveProjectByIdentifier(routeIdentifier, supabase, user?.id, user?.email);
        if (resolveErr || !resolvedProj) {
          setProjectLoadError(`Project "${routeIdentifier}" not found. Please verify the URL or check your dashboard.`);
          setLoadingProject(false);
          return;
        }
        currentProjectId = resolvedProj.project_id;
        initialProjData = resolvedProj;
        setResolvedId(currentProjectId);
      }

      // 0b. SWR Instant Hydration: load from sessionStorage cache immediately (0ms render!)
      try {
        const cachedRaw = sessionStorage.getItem(`project_ws_cache_${currentProjectId}`) || 
                          sessionStorage.getItem(`project_ws_cache_${routeIdentifier}`);
        if (cachedRaw) {
          const cachedBundle = JSON.parse(cachedRaw);
          if (cachedBundle && cachedBundle.project && cachedBundle.projectBlocks) {
            applyWorkspaceState(cachedBundle);
            setLoadingProject(false);
            hasLoadedFromCache = true;
          }
        }
      } catch (e) {
        console.debug('Cache hydration note:', e);
      }

      try {
        // 1. Start every query together. The sections hold all text and pictures and are by far the
        // largest part, so the page does not wait for them before showing the project details.
        const sectionsPromise = supabase
          .from('document_sections').select('*').eq('project_id', currentProjectId).order('section_id')
          .then(result => result);
        const [
          projResult,
          { data: membersData, error: membersError },
          { data: dbReqs, error: reqsError },
          { data: dbSetup, error: setupError },
          { data: allProjectsData }
        ] = await Promise.all([
          initialProjData 
            ? Promise.resolve({ data: initialProjData, error: null }) 
            : supabase.from('projects').select('*').eq('project_id', currentProjectId).single(),
          supabase.from('project_members').select('*, profiles(username, email)').eq('project_id', currentProjectId),
          supabase.from('requirements').select('*').eq('project_id', currentProjectId),
          supabase.from('document_setup').select('*').eq('project_id', currentProjectId).order('created_at'),
          supabase.from('projects').select('project_id, project_name, humanoid_name')
        ]);

        const projData = projResult.data;
        const projError = projResult.error;

        if (projError) throw projError;
        if (membersError) throw membersError;
        if (reqsError) throw reqsError;
        if (setupError) throw setupError;

        if (!resolvedId) {
          setResolvedId(projData.project_id);
        }

        // Canonical URL Sync: Update address bar to human-readable slug
        try {
          const canonicalSlug = getProjectSlug(projData, allProjectsData || [projData]);
          if (canonicalSlug) {
            const canonicalPath = `/project/${canonicalSlug}`;
            if (window.location.pathname !== canonicalPath) {
              window.history.replaceState(null, '', canonicalPath);
            }
          }
        } catch (slugErr) {
          console.debug('URL slug sync notice:', slugErr);
        }

        // Fast resolution of creator profile (0ms if creator is user or already in membersData)
        let creatorProfile = null;
        if (projData.created_by) {
          if (projData.created_by === user?.id) {
            creatorProfile = {
              username: user?.user_metadata?.username || user?.user_metadata?.name || user?.name || user?.email?.split('@')[0] || 'Leader',
              email: user?.email || ''
            };
          } else {
            const matchedCreator = membersData?.find(m => m.user_id === projData.created_by);
            if (matchedCreator?.profiles) {
              creatorProfile = matchedCreator.profiles;
            }
          }
        }

        // Determine user role and membership authorization
        const matchedMember = membersData?.find(m => m.user_id === user?.id);
        const isCreator = projData.created_by === user?.id;
        const isMember = Boolean(matchedMember);

        // Security Guard: Prevent unauthorized users who are neither creator nor assigned members
        if (!isCreator && !isMember) {
          setProjectLoadError("Access Restricted: You are not an assigned team member of this project. Please contact the Project Leader to invite your account.");
          setLoadingProject(false);
          return;
        }

        const role = (projData.created_by === user?.id) ? 'Project Leader' : (matchedMember?.role === 'Leader' ? 'Project Leader' : 'Project Member');

        const teamList = (membersData || []).map(m => ({
          name: m.profiles?.username || m.profiles?.email?.split('@')[0] || 'Unknown',
          email: m.profiles?.email || '',
          role: m.role
        }));

        if (creatorProfile) {
          const creatorEmail = creatorProfile.email;
          const hasCreator = teamList.some(m => m.email.toLowerCase() === creatorEmail.toLowerCase());
          if (!hasCreator) {
            teamList.unshift({
              name: creatorProfile.username || creatorEmail.split('@')[0] || 'Leader',
              email: creatorEmail,
              role: 'Leader'
            });
          }
        }

        const formattedProj = {
          ...projData,
          _id: projData.project_id,
          name: projData.project_name,
          humanoidName: projData.humanoid_name,
          docVersion: projData.doc_version,
          releaseDate: projData.release_date,
          writtenBy: projData.written_by,
          reviewedBy: projData.reviewed_by,
          approvers: projData.approvers,
          role: role,
          selectedReqTypes: projData.active_req_types || [],
          team: teamList
        };

        const readSetupValue = (key) => {
          try {
            return JSON.parse((dbSetup || []).find(item => item.key === key)?.value || 'null');
          } catch {
            return null;
          }
        };
        const earlyDocMeta = readSetupValue('__DOC_META__');
        const writerEntries = parseAuthorshipEntries(projData.written_by, earlyDocMeta?.writerEntries);
        const reviewerEntries = parseAuthorshipEntries(projData.reviewed_by, earlyDocMeta?.reviewerEntries);
        const verifiedPeoplePromise = Promise.all([
          verifyAuthorshipEntries(writerEntries),
          verifyAuthorshipEntries(reviewerEntries)
        ]);
        verifiedPeoplePromise.catch(() => {}); // reported where it is awaited below

        // Show the project details now; editing stays locked until the sections have arrived
        if (!hasLoadedFromCache) {
          applyWorkspaceState({
            project: formattedProj,
            docMeta: {
              dateWritten: earlyDocMeta?.dateWritten || projData.release_date || '',
              dateReviewed: earlyDocMeta?.dateReviewed || '',
              docStatus: earlyDocMeta?.docStatus || 'Draft',
              sectionsChanged: earlyDocMeta?.sectionsChanged || '',
              writerEntries,
              reviewerEntries
            },
            revisionHistory: readSetupValue('__REVISION_HISTORY__') || []
          });
          setLoadingProject(false);
        }

        const { data: dbSections, error: sectionsError } = await sectionsPromise;
        // Without this check a failed download looks like an empty project and the template is added again
        if (sectionsError) throw sectionsError;

        // Reconstruct projectBlocks
        const rebuiltBlocks = {};
        const reqsGrouped = {};

        let allSections = dbSections ? [...dbSections] : [];
        allSections.sort((a, b) => compareSectionIds(a.section_id, b.section_id));
        const activeReqTypes = projData.active_req_types || [];
        const requiredKeys = activeReqTypes.map(mapToBlockKey);

        const sectionsToInsert = [];
        const rawReqTabsLocal = projData.active_req_types || PREDEFINED_ORDER;
        const reqTabsLocal = rawReqTabsLocal.map(formatTabName).sort((a, b) => PREDEFINED_ORDER.indexOf(a) - PREDEFINED_ORDER.indexOf(b));

        requiredKeys.forEach(key => {
          const tabName = formatTabName(key);
          const indexInReqTabs = reqTabsLocal.indexOf(tabName);
          if (indexInReqTabs === -1) return;
          const targetPrefix = String(3 + indexInReqTabs);

          const templateBlocks = blockTemplates[key] || [];
          const originalPrefix = templateBlocks[0]?.id?.split('.')[0];

          templateBlocks.forEach(b => {
            let blockId = b.id;
            if (originalPrefix && b.id.startsWith(originalPrefix)) {
              blockId = targetPrefix + b.id.substring(originalPrefix.length);
            }

            // Check by section_id OR shifted template title so inserted custom sections don't trigger duplicate re-seeds
            const normalizedTemplateTitle = (b.title || '').trim().toLowerCase();
            const exists = allSections.some(
              s =>
                s.section_type === key &&
                (s.section_id === blockId ||
                  (normalizedTemplateTitle && (s.title || '').trim().toLowerCase() === normalizedTemplateTitle))
            );
            if (!exists) {
              const newSectionObj = {
                project_id: id,
                section_type: key,
                section_id: blockId,
                title: b.title,
                content: b.content || '',
                is_default: true,
                created_by: user?.id || null
              };
              sectionsToInsert.push(newSectionObj);
              // Pre-populate in allSections in-memory so UI renders full template without waiting!
              allSections.push(newSectionObj);
            }
          });
        });
        allSections.sort((a, b) => compareSectionIds(a.section_id, b.section_id));

        // Non-blocking background auto-seeding
        if (sectionsToInsert.length > 0) {
          supabase
            .from('document_sections')
            .insert(sectionsToInsert)
            .select()
            .then(({ data, error }) => {
              // Remember the new sections so the first save does not write all of them again
              (data || []).forEach(row => {
                persistedSectionUuidsRef.current[row.section_type] = {
                  ...(persistedSectionUuidsRef.current[row.section_type] || {}),
                  [row.section_id]: row.doc_section
                };
                rememberSavedSections([{ docSectionUuid: row.doc_section, id: row.section_id, title: row.title, content: row.content }]);
              });
              if (error && (error.message?.includes('is_default') || error.message?.includes('created_by'))) {
                const fallbackRows = sectionsToInsert.map(s => ({
                  project_id: s.project_id,
                  section_type: s.section_type,
                  section_id: s.section_id,
                  title: s.title,
                  content: s.content
                }));
                return supabase.from('document_sections').insert(fallbackRows).select();
              }
              if (error) console.debug('Background section seeding note:', error.message);
            })
            .catch(err => console.debug('Background section seeding error:', err));
        }

        const sectionIdMap = {};
        allSections.forEach(s => {
          if (s.doc_section) sectionIdMap[s.doc_section] = s.section_id;
        });
        
        (dbReqs || []).forEach(r => {
          const hierarchicalSectionId = sectionIdMap[r.section_id];
          if (hierarchicalSectionId) {
            const path = `${r.section_type}:${hierarchicalSectionId}`;
            if (!reqsGrouped[path]) reqsGrouped[path] = [];
            reqsGrouped[path].push({
              reqId: r.req_id,
              description: r.description,
              priority: r.priority,
              vv: r.v_and_v || r.vv || '',
              linkage: r.linkage
            });
          }
        });

        // Check disabled sections and custom section authors from dbSetup
        let loadedDisabledSections = {};
        let loadedSectionStatus = {};
        let loadedCustomSectionsMeta = {};
        (dbSetup || []).forEach(item => {
          if (item.entry_type === 'Guidance' && item.key === '__DISABLED_SECTIONS__') {
            try {
              loadedDisabledSections = JSON.parse(item.value) || {};
            } catch { /* ignore invalid cache */ }
          }
          if (item.entry_type === 'Guidance' && item.key === '__SECTION_STATUS__') {
            try {
              loadedSectionStatus = JSON.parse(item.value) || {};
            } catch { /* ignore invalid cache */ }
          }
          if (item.entry_type === 'Guidance' && item.key === '__CUSTOM_SECTIONS_META__') {
            try {
              loadedCustomSectionsMeta = JSON.parse(item.value) || {};
            } catch { /* ignore invalid cache */ }
          }
        });

        allSections.forEach(s => {
          if (!rebuiltBlocks[s.section_type]) rebuiltBlocks[s.section_type] = [];
          
          const path = `${s.section_type}:${s.section_id}`;
          const disInfo = loadedDisabledSections[path];
          const statusInfo = loadedSectionStatus[path] || loadedSectionStatus[s.section_id];
          const customMeta = loadedCustomSectionsMeta[path] || loadedCustomSectionsMeta[s.section_id];

          const fallbackIsDefault =
            isDefaultSection(formatTabName(s.section_type), s.section_id) ||
            (blockTemplates[s.section_type] || []).some(
              tb => (tb.title || '').trim().toLowerCase() === (s.title || '').trim().toLowerCase()
            );

          rebuiltBlocks[s.section_type].push({
            docSectionUuid: s.doc_section || null,
            id: s.section_id,
            title: s.title,
            content: s.content || '',
            requirements: reqsGrouped[path] || [],
            isDefault: typeof s.is_default === 'boolean' ? s.is_default : fallbackIsDefault,
            createdBy: customMeta?.createdBy || (typeof s.created_by === 'string' && !isUuid(s.created_by) ? s.created_by : null),
            createdById: (isUuid(s.created_by) ? s.created_by : null) || customMeta?.createdById || s.created_by_id || null,
            createdAt: customMeta?.createdAt || null,
            disabled: !!disInfo?.disabled,
            disabledBy: disInfo?.disabledBy || null,
            disabledById: disInfo?.disabledById || null,
            disabledReason: disInfo?.disabledReason || null,
            disabledAt: disInfo?.disabledAt || null,
            isDone: !!statusInfo?.isDone,
            markedBy: statusInfo?.markedBy || null,
            markedAt: statusInfo?.markedAt || null,
            remark: statusInfo?.remark || ''
          });
        });

        // Load setup lists
        const glossaryList = [];
        const acronymsList = [];
        const complianceList = [];
        const guidanceList = [];
        const revHistoryList = [];
        let loadedDocMeta = null;
        let loadedSnapshots = null;
        let loadedReqComments = {};

        // Load local cache first so offline/fresh comments are instantly available
        try {
          const cachedComments = localStorage.getItem(`project_comments_${id}`);
          if (cachedComments) {
            loadedReqComments = JSON.parse(cachedComments) || {};
          }
        } catch { /* ignore invalid cache */ }

        (dbSetup || []).forEach(item => {
          if (item.key && item.key.startsWith('__')) {
            if (item.key === '__REVISION_HISTORY__') {
              try {
                const parsed = JSON.parse(item.value);
                if (Array.isArray(parsed)) revHistoryList.push(...parsed);
              } catch { /* ignore invalid cache */ }
            } else if (item.key === '__DOC_META__') {
              try {
                loadedDocMeta = JSON.parse(item.value);
              } catch { /* ignore invalid cache */ }
            } else if (item.key === '__VERSION_SNAPSHOTS__') {
              try {
                loadedSnapshots = typeof item.value === 'string' ? JSON.parse(item.value) : item.value;
              } catch { /* ignore invalid cache */ }
            } else if (item.key === '__REQ_COMMENTS__') {
              try {
                const dbComments = typeof item.value === 'string' ? JSON.parse(item.value) : item.value;
                if (dbComments && typeof dbComments === 'object') {
                  loadedReqComments = { ...loadedReqComments, ...dbComments };
                }
              } catch { /* ignore invalid cache */ }
            }
            return;
          }

          if (item.entry_type === 'Glossary') {
            glossaryList.push({ id: item.setup_id || item.id, term: item.key, definition: item.value });
          } else if (item.entry_type === 'Acronym') {
            acronymsList.push({ id: item.setup_id || item.id, acronym: item.key, definition: item.value });
          } else if (item.entry_type === 'Compliance') {
            complianceList.push({ id: item.setup_id || item.id, standardId: item.key, title: item.value });
          } else if (item.entry_type === 'Guidance') {
            guidanceList.push({ id: item.setup_id || item.id, guidanceId: item.key, title: item.value });
          }
        });

        let finalSnapshots = loadedSnapshots;
        if (!finalSnapshots || Object.keys(finalSnapshots).length === 0) {
          const initVer = projData.doc_version || 'v1.0';
          const initSnap = createVersionSnapshot(rebuiltBlocks, initVer);
          finalSnapshots = { [initVer]: initSnap };
          saveVersionSnapshot(supabase, id, initVer, initSnap, finalSnapshots);
        }

        const cleanAuthor = projData.written_by || user?.user_metadata?.username || user?.user_metadata?.full_name || user?.name || user?.email?.split('@')[0] || 'System Author';
        const cleanApprover = projData.approvers 
          ? projData.approvers.replace(/\s*\([^)]*\)/g, '').trim() 
          : 'Pending Review';

        const defaultRevisions = [
          {
            version: projData.doc_version || 'v1.0',
            description: 'Initial baseline requirements specification release.',
            date: projData.release_date || new Date().toISOString().split('T')[0],
            approvedBy: cleanApprover || 'Pending Review',
            revisedBy: cleanAuthor
          }
        ];
        const finalRevisions = revHistoryList.length > 0 ? revHistoryList : defaultRevisions;

        const parsedApps = parseApprovers(projData.approvers);
        const anySigned = parsedApps.some(a => a.signature && a.signature !== 'Pending');
        const allSigned = parsedApps.length > 0 && parsedApps.every(a => a.signature && a.signature !== 'Pending');
        const latestSignDate = parsedApps.find(a => a.signedAt)?.signedAt || (anySigned ? (projData.release_date || new Date().toISOString().split('T')[0]) : '');

        let initialSectionsChanged = loadedDocMeta?.sectionsChanged;
        if (!initialSectionsChanged) {
          const initialEdited = [];
          Object.values(rebuiltBlocks || {}).flat().forEach(block => {
            if (isSectionUserEdited(block)) {
              initialEdited.push(`Section ${block.id}`);
            }
          });
          const uniqueInitial = Array.from(new Set(initialEdited)).sort((a, b) => {
            const numA = a.replace('Section ', '');
            const numB = b.replace('Section ', '');
            return numA.localeCompare(numB, undefined, { numeric: true });
          });

          if (uniqueInitial.length > 0) {
            initialSectionsChanged = uniqueInitial.join(', ');
          } else {
            initialSectionsChanged = 'All sections (Initial Release)';
          }
        }

        const [verifiedWriters, verifiedReviewers] = await verifiedPeoplePromise;

        const finalDocMeta = {
          dateWritten: loadedDocMeta?.dateWritten || projData.release_date || (projData.created_at ? projData.created_at.split('T')[0] : '2025/07/01'),
          dateReviewed: loadedDocMeta?.dateReviewed || latestSignDate || '',
          docStatus: loadedDocMeta?.docStatus || (allSigned ? 'Final' : 'Draft'),
          sectionsChanged: initialSectionsChanged,
          writerEntries: verifiedWriters,
          reviewerEntries: verifiedReviewers
        };

        const workspaceBundle = {
          project: formattedProj,
          projectBlocks: rebuiltBlocks,
          disabledSectionsMap: loadedDisabledSections,
          sectionStatusMap: loadedSectionStatus,
          customSectionsMeta: loadedCustomSectionsMeta,
          glossaryList,
          acronymsList,
          complianceList,
          guidanceList,
          reviewCommentsMap: loadedReqComments || {},
          versionSnapshots: finalSnapshots,
          revisionHistory: finalRevisions,
          docMeta: finalDocMeta
        };

        Object.values(rebuiltBlocks).forEach(rememberSavedSections);
        applyWorkspaceState(workspaceBundle);
        setWorkspaceStatus('ready');

        // Cache fresh bundle to sessionStorage for 0ms next load
        try {
          if (currentProjectId) sessionStorage.setItem(`project_ws_cache_${currentProjectId}`, JSON.stringify(workspaceBundle));
          if (routeIdentifier) sessionStorage.setItem(`project_ws_cache_${routeIdentifier}`, JSON.stringify(workspaceBundle));
        } catch { /* ignore invalid cache */ }

        // Pre-warm export engine in background so Chromium process is hot when user clicks export
        try {
          fetch(`${BACKEND_URL}/api/exports/warmup`).catch(() => {});
        } catch { /* ignore invalid cache */ }

      } catch (err) {
        console.error('Error loading project details from database:', err);
        setWorkspaceStatus('failed');
        if (!hasLoadedFromCache) {
          setProjectLoadError(toFriendlyError(err, 'We could not load this project right now. Please refresh the page and try again.'));
        }
      } finally {
        setLoadingProject(false);
      }
    };

    if (routeIdentifier && user) {
      loadProjectData();
    } else if (!user) {
      setLoadingProject(false);
    }
    // Only the account matters here: the user object is replaced on every session refresh,
    // and depending on it would download the whole project again each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeIdentifier, user?.id]);

  // Proactive Export Engine Pre-warming & Background Keep-Alive (Prevents Render spin-down)
  useEffect(() => {
    const pingWarmup = () => {
      const targets = [
        'https://humanoidreqspecapp.onrender.com/api/exports/warmup',
        '/api/exports/warmup'
      ];
      if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        targets.unshift('http://localhost:5000/api/exports/warmup');
      }
      targets.forEach(t => fetch(t).catch(() => {}));
    };

    // Warmup immediately when user opens project
    pingWarmup();

    // Heartbeat every 4 minutes so Render container stays warm while user is actively working
    const keepAliveTimer = setInterval(pingWarmup, 4 * 60 * 1000);
    return () => clearInterval(keepAliveTimer);
  }, []);

  // Pre-warm export engine whenever user switches to the Export tab
  useEffect(() => {
    if (activeTab === 'Generate Document') {
      fetch('https://humanoidreqspecapp.onrender.com/api/exports/warmup').catch(() => {});
      fetch('/api/exports/warmup').catch(() => {});
    }
  }, [activeTab]);

  // Realtime Presence Channel (Approach 1: Section-Level Presence & Soft-Locking)
  useEffect(() => {
    if (!id || !user) return;

    const channel = supabase.channel(`presence-project-${id}`, {
      config: {
        presence: {
          key: user.id
        }
      }
    });

    presenceChannelRef.current = channel;

    const syncPresences = () => {
      const state = channel.presenceState();
      const presences = [];
      Object.keys(state).forEach(k => {
        const pList = state[k];
        if (Array.isArray(pList) && pList.length > 0) {
          presences.push(pList[0]);
        }
      });
      setActivePresences(presences);
      const claims = flattenPresenceState(state);
      sectionClaimsRef.current = claims;
      setSectionClaims(claims);
      if (claims.some(c => c.userId === user.id)) setPresenceReady(true);
      if (claims.some(c => c.userId !== user.id)) setTeamSeen(true);
    };

    channel
      .on('presence', { event: 'sync' }, syncPresences)
      .on('presence', { event: 'join' }, syncPresences)
      .on('presence', { event: 'leave' }, syncPresences)
      .on('broadcast', { event: 'section-override' }, ({ payload }) => {
        overrideReceivedRef.current?.(payload);
      })
      .on('broadcast', { event: 'section-released' }, ({ payload }) => {
        releaseWaitersRef.current[payload?.requestId]?.();
      })
      .on('broadcast', { event: 'comments-updated' }, ({ payload }) => {
        if (payload?.commentsMap) {
          setReviewCommentsMap(payload.commentsMap);
          try {
            localStorage.setItem(`project_comments_${id}`, JSON.stringify(payload.commentsMap));
          } catch { /* ignore invalid cache */ }
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          // The first message carries no section; one is claimed once the others' claims are known
          await trackPresenceRef.current?.(channel);
        }
      });

    return () => {
      if (channel) {
        channel.unsubscribe();
        presenceChannelRef.current = null;
        sectionClaimsRef.current = [];
        myClaimRef.current = { key: null };
        setSectionClaims([]);
        setPresenceReady(false);
      }
    };
  }, [id, user?.id]);

  // Share who is online and which section this browser holds or is waiting for
  const trackPresence = (channel = presenceChannelRef.current) => {
    if (!channel || !user) return Promise.resolve();
    const claim = myClaimRef.current;
    return channel.track({
      userId: user.id,
      userName: user?.user_metadata?.username || user?.user_metadata?.full_name || user?.name || user?.email?.split('@')[0] || 'Team Member',
      userEmail: user.email,
      role: project?.role || 'Team Member',
      activeTab: claim.key ? claim.tab : activeTab,
      activeSectionId: claim.key ? claim.sectionId : null,
      lockSince: claim.lockSince || 0,
      lockTakeover: claim.lockTakeover || 0,
      onlineAt: new Date().toISOString()
    });
  };

  // Send every waiting edit and wait until it is stored
  const flushAllTabSaves = () => {
    Object.keys(pendingTabSaveRef.current).forEach(k => flushTabSave(k));
    return tabSaveChainRef.current;
  };

  // Claim the open section. The old section is kept until its last edit is stored.
  useEffect(() => {
    if (!presenceReady) return;
    let cancelled = false;
    const claimSection = async () => {
      const key = activeSectionId ? `${activeTab}|${activeSectionId}` : null;
      if (myClaimRef.current.key !== key) {
        await flushAllTabSaves();
        if (cancelled) return;
        myClaimRef.current = key
          ? { key, tab: activeTab, sectionId: activeSectionId, ...createSectionClaim(sectionClaimsRef.current.filter(c => c.userId !== user?.id), activeTab, activeSectionId) }
          : { key: null };
      }
      await trackPresence();
    };
    claimSection().catch(err => console.debug('Presence track update:', err));
    return () => { cancelled = true; };
  }, [presenceReady, activeTab, activeSectionId, project?.role, user]);

  const getOtherLockHolder = (sectionId) => {
    const holder = getSectionLockHolder(sectionClaims, activeTab, sectionId);
    if (holder && holder.userId !== user?.id) return holder;
    if (yieldedSection && yieldedSection.key === `${activeTab}|${sectionId}`) return yieldedSection.holder;
    return null;
  };
  const activeLockHolder = activeSectionId && activeSectionId !== 'all-requirements' ? getOtherLockHolder(activeSectionId) : null;
  const isLockedByOther = Boolean(activeLockHolder);
  const openSectionKey = `${activeTab}|${activeSectionId}|${isLockedByOther}`;
  // Once teammates have been online, a section stays read-only until its latest text is loaded
  const isSectionRefreshing = teamSeen && refreshedSectionKey !== openSectionKey;

  // Returns true, and tells the user, when a change must not be made to this section
  const isBlockedByLock = (sectionId) => {
    const holder = getOtherLockHolder(sectionId);
    const refreshing = sectionId === activeSectionId && isSectionRefreshing;
    if (!holder && !refreshing) return false;
    showAlert({
      type: 'warning',
      title: 'Section In Use',
      message: holder
        ? `Section ${sectionId} is being edited by ${holder.userName}. Please try again when they have finished.`
        : 'The latest version of this section is still loading. Please try again in a moment.',
    });
    return true;
  };

  // Load the stored version of a section when it is opened, or when its lock changes hands
  useEffect(() => {
    let cancelled = false;
    const refreshSection = async () => {
      const key = mapToBlockKey(activeTab);
      const block = (projectBlocks[key] || []).find(b => b.id === activeSectionId);
      const sectionUuid = block?.docSectionUuid || persistedSectionUuidsRef.current[key]?.[activeSectionId];
      if (teamSeen && sectionUuid) {
        try {
          await flushAllTabSaves();
          const [secRes, reqRes] = await Promise.all([
            supabase.from('document_sections').select('*').eq('project_id', id).eq('doc_section', sectionUuid).maybeSingle(),
            supabase.from('requirements').select('*').eq('project_id', id).eq('section_id', sectionUuid)
          ]);
          if (secRes.error || reqRes.error) throw secRes.error || reqRes.error;
          if (cancelled) return;
          if (secRes.data) {
            const applyLatest = (list) => (list || []).map(b => {
              if (b.id !== activeSectionId) return b;
              const order = new Map((b.requirements || []).map((r, i) => [r.reqId, i]));
              const latest = {
                ...b,
                docSectionUuid: sectionUuid,
                title: secRes.data.title,
                content: secRes.data.content || '',
                requirements: (reqRes.data || []).map(r => ({
                  reqId: r.req_id,
                  description: r.description,
                  priority: r.priority,
                  vv: r.v_and_v || r.vv || '',
                  linkage: r.linkage
                })).sort((x, y) => (order.get(x.reqId) ?? Infinity) - (order.get(y.reqId) ?? Infinity) || String(x.reqId).localeCompare(String(y.reqId), undefined, { numeric: true }))
              };
              rememberSavedSections([latest]);
              return latest;
            });
            setProjectBlocks(prev => ({ ...prev, [key]: applyLatest(prev[key]) }));
            setTabBlocks(prev => applyLatest(prev));
          }
        } catch (err) {
          if (cancelled) return;
          console.error('Error loading the latest section:', err);
          showAlert({
            type: 'warning',
            title: 'Latest Version Not Loaded',
            message: 'We could not load the latest version of this section. Please refresh the page before editing it.',
          });
        }
      }
      if (!cancelled) setRefreshedSectionKey(openSectionKey);
    };
    refreshSection();
    return () => { cancelled = true; };
  }, [openSectionKey, id]);

  // A Leader is taking over the section open here: stop editing, store the last edit, then let go
  const handleOverrideReceived = async (payload) => {
    if (!payload || payload.leaderId === user?.id) return;
    if (payload.sectionId !== activeSectionId || payload.activeTab !== activeTab) return;
    if (getOtherLockHolder(activeSectionId)) return;
    const key = `${activeTab}|${activeSectionId}`;
    // The editor hands over its text when it loses focus, so do that before locking it
    document.activeElement?.blur?.();
    await new Promise(resolve => setTimeout(resolve, 50));
    setYieldedSection({ key, holder: { userId: payload.leaderId, userName: payload.leaderName, role: 'Project Leader' } });
    // By now the Leader's own claim keeps the section locked, or the takeover did not go through
    setTimeout(() => setYieldedSection(prev => (prev?.key === key ? null : prev)), 8000);
    await new Promise(resolve => setTimeout(resolve, 0));
    await flushAllTabSaves();
    await presenceChannelRef.current?.send({
      type: 'broadcast',
      event: 'section-released',
      payload: { requestId: payload.requestId }
    });
    showAlert({
      type: 'warning',
      title: 'Section Taken Over by Project Leader',
      message: `${payload.leaderName} is now editing Section ${payload.sectionId}. Your changes were sent for saving and your view is now read-only.`,
    });
  };

  // The realtime channel is opened once, so it calls the newest version of these through refs
  useEffect(() => {
    trackPresenceRef.current = trackPresence;
    overrideReceivedRef.current = handleOverrideReceived;
  });

  // Helper to keep sessionStorage cache synchronized on user updates
  const updateCachedWorkspace = (updater) => {
    try {
      const raw = sessionStorage.getItem(`project_ws_cache_${id}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        const updated = updater(parsed);
        sessionStorage.setItem(`project_ws_cache_${id}`, JSON.stringify(updated));
      }
    } catch {
      // Ignore cache serialization errors
    }
  };

  const flushTabSave = (targetKey) => {
    if (tabSaveTimerRef.current[targetKey]) {
      clearTimeout(tabSaveTimerRef.current[targetKey]);
      delete tabSaveTimerRef.current[targetKey];
    }
    const pending = pendingTabSaveRef.current[targetKey];
    if (!pending) return tabSaveChainRef.current;
    delete pendingTabSaveRef.current[targetKey];

    const runSave = async () => {
      const {
        tabKey,
        activeTabSnap,
        previousBlocks,
        newBlocks,
        removedUuids,
        removedSectionIds,
        metaChanged,
        updatedMeta,
        shiftedDisabledMap,
        shiftedStatusMap
      } = pending;

      // Hydrate any docSectionUuid persisted by an earlier queued save
      const uuidCache = persistedSectionUuidsRef.current[tabKey] || {};
      const hydratedPrev = previousBlocks.map(b =>
        !b.docSectionUuid && uuidCache[b.id] ? { ...b, docSectionUuid: uuidCache[b.id] } : b
      );
      const hydratedNew = newBlocks.map(b =>
        !b.docSectionUuid && uuidCache[b.id] ? { ...b, docSectionUuid: uuidCache[b.id] } : b
      );

      setSaveStatus('saving');
      try {
        // 1. Delete ONLY explicitly removed sections (by doc_section UUID when available so shifted siblings are not deleted)
        if (removedUuids.length > 0) {
          const { error: delUuidErr } = await supabase
            .from('document_sections')
            .delete()
            .eq('project_id', id)
            .in('doc_section', removedUuids);
          if (delUuidErr) throw delUuidErr;
        }
        if (removedSectionIds.length > 0) {
          const { error: delIdErr } = await supabase
            .from('document_sections')
            .delete()
            .eq('project_id', id)
            .eq('section_type', tabKey)
            .in('section_id', removedSectionIds);
          if (delIdErr) throw delIdErr;
        }

        // 2. Save existing & newly added sections without overwriting existing created_by / is_default ownership
        const prevByUuid = new Map(
          hydratedPrev.filter(b => b.docSectionUuid).map(b => [b.docSectionUuid, b])
        );
        const renamedBlocks = hydratedNew.filter(
          b => b.docSectionUuid && prevByUuid.get(b.docSectionUuid)?.id !== b.id
        );

        if (renamedBlocks.length > 0) {
          const parkPayload = renamedBlocks.map(rb => ({
            doc_section: rb.docSectionUuid,
            project_id: id,
            section_type: tabKey,
            section_id: `__tmp_${rb.docSectionUuid}`,
            title: rb.title,
            content: rb.content || ''
          }));
          const { error: parkErr } = await supabase
            .from('document_sections')
            .upsert(parkPayload, { onConflict: 'doc_section' });
          if (parkErr) throw parkErr;

          const renamePayload = renamedBlocks.map(rb => ({
            doc_section: rb.docSectionUuid,
            project_id: id,
            section_type: tabKey,
            section_id: rb.id,
            title: rb.title,
            content: rb.content || ''
          }));
          const { error: renameErr } = await supabase
            .from('document_sections')
            .upsert(renamePayload, { onConflict: 'doc_section' });
          if (renameErr) throw renameErr;
        }

        // Leave sections this user did not change alone, so a teammate's newer text is not overwritten
        const isUnsaved = b => savedSectionsRef.current[b.docSectionUuid] !== sectionFingerprint(b);
        const existingUnrenamed = hydratedNew.filter(
          b => b.docSectionUuid && prevByUuid.get(b.docSectionUuid)?.id === b.id && isUnsaved(b)
        );
        const newBlocksToSave = hydratedNew.filter(b => !b.docSectionUuid);

        const dbSectionsMap = {};
        renamedBlocks.forEach(rb => {
          dbSectionsMap[rb.id] = rb.docSectionUuid;
        });

        if (existingUnrenamed.length > 0) {
          const existingPayload = existingUnrenamed.map(b => ({
            project_id: id,
            section_type: tabKey,
            section_id: b.id,
            title: b.title,
            content: b.content || ''
          }));
          const { data: upsertedExisting, error: existingErr } = await supabase
            .from('document_sections')
            .upsert(existingPayload, { onConflict: 'project_id,section_type,section_id' })
            .select('doc_section, section_id');
          if (existingErr) throw existingErr;
          (upsertedExisting || []).forEach(s => {
            dbSectionsMap[s.section_id] = s.doc_section;
          });
        }

        if (newBlocksToSave.length > 0) {
          const newPayloadWithMeta = newBlocksToSave.map(b => ({
            project_id: id,
            section_type: tabKey,
            section_id: b.id,
            title: b.title,
            content: b.content || '',
            created_by: b.createdById || user?.id || null,
            is_default: isBlockDefault(activeTabSnap, b)
          }));
          let { data: upsertedNew, error: newErr } = await supabase
            .from('document_sections')
            .upsert(newPayloadWithMeta, { onConflict: 'project_id,section_type,section_id' })
            .select('doc_section, section_id');

          if (newErr && (String(newErr.message || '').includes('created_by') || String(newErr.message || '').includes('is_default') || newErr.code === 'PGRST204')) {
            const fallbackPayload = newBlocksToSave.map(b => ({
              project_id: id,
              section_type: tabKey,
              section_id: b.id,
              title: b.title,
              content: b.content || ''
            }));
            const retry = await supabase
              .from('document_sections')
              .upsert(fallbackPayload, { onConflict: 'project_id,section_type,section_id' })
              .select('doc_section, section_id');
            upsertedNew = retry.data;
            newErr = retry.error;
          }
          if (newErr) throw newErr;
          (upsertedNew || []).forEach(s => {
            dbSectionsMap[s.section_id] = s.doc_section;
          });

          if ((upsertedNew || []).length > 0) {
            persistedSectionUuidsRef.current[tabKey] = {
              ...(persistedSectionUuidsRef.current[tabKey] || {}),
              ...dbSectionsMap
            };
            const applyUuid = (list) => (list || []).map(b =>
              !b.docSectionUuid && dbSectionsMap[b.id]
                ? { ...b, docSectionUuid: dbSectionsMap[b.id] }
                : b
            );
            setTabBlocks(prev => applyUuid(prev));
            setProjectBlocks(prev => ({ ...prev, [tabKey]: applyUuid(prev[tabKey]) }));
            updateCachedWorkspace(prev => ({
              ...prev,
              projectBlocks: { ...(prev.projectBlocks || {}), [tabKey]: applyUuid(prev.projectBlocks?.[tabKey]) }
            }));
          }
        }

        // 3. Save requirements serially to prevent DELETE+INSERT 409 conflicts during rapid typing
        const savedBlocks = [...renamedBlocks, ...existingUnrenamed, ...newBlocksToSave];
        const savedUuids = savedBlocks.map(b => dbSectionsMap[b.id] || b.docSectionUuid).filter(Boolean);
        if (savedUuids.length > 0) {
          const { error: deleteReqError } = await supabase
            .from('requirements')
            .delete()
            .eq('project_id', id)
            .in('section_id', savedUuids);

          if (deleteReqError) throw deleteReqError;
        }

        const reqsToInsert = savedBlocks.flatMap(b => {
          const sectionUuid = dbSectionsMap[b.id] || b.docSectionUuid;
          return (b.requirements || []).map(r => ({
            project_id: id,
            section_type: tabKey,
            section_id: sectionUuid,
            req_id: r.reqId,
            description: r.description,
            priority: r.priority || 'Medium',
            v_and_v: r.vv || '',
            linkage: r.linkage || ''
          }));
        }).filter(r => r.section_id);

        if (reqsToInsert.length > 0) {
          const { error: reqError } = await supabase
            .from('requirements')
            .upsert(reqsToInsert, { onConflict: 'project_id,req_id' });
          if (reqError) throw reqError;
        }
        rememberSavedSections(savedBlocks.map(b => ({ ...b, docSectionUuid: dbSectionsMap[b.id] || b.docSectionUuid })));

        const persistGuidanceMap = async (setupKey, mapObj) => {
          await supabase
            .from('document_setup')
            .delete()
            .eq('project_id', id)
            .eq('entry_type', 'Guidance')
            .eq('key', setupKey);

          await supabase
            .from('document_setup')
            .insert([{
              project_id: id,
              entry_type: 'Guidance',
              key: setupKey,
              value: JSON.stringify(mapObj)
            }]);
        };

        if (metaChanged) {
          await persistGuidanceMap('__CUSTOM_SECTIONS_META__', updatedMeta);
        }
        if (shiftedDisabledMap) {
          await persistGuidanceMap('__DISABLED_SECTIONS__', shiftedDisabledMap);
        }
        if (shiftedStatusMap) {
          await persistGuidanceMap('__SECTION_STATUS__', shiftedStatusMap);
        }

        notifySaveSuccess();
      } catch (err) {
        console.error('Error persisting tab blocks to database:', err);
        setSaveStatus('error');
      }
    };

    const nextPromise = tabSaveChainRef.current.then(runSave, runSave);
    tabSaveChainRef.current = nextPromise;
    return nextPromise;
  };

  const handleUpdateTabBlocks = (newBlocks) => {
    const key = mapToBlockKey(activeTab);
    const previousBlocks = projectBlocks[key] || tabBlocks || [];
    const survivingUuids = new Set(newBlocks.map(b => b.docSectionUuid).filter(Boolean));
    const removedUuids = previousBlocks
      .filter(b => b.docSectionUuid && !survivingUuids.has(b.docSectionUuid))
      .map(b => b.docSectionUuid);
    const removedSectionIds = previousBlocks
      .filter(b => !b.docSectionUuid && !newBlocks.some(nb => nb.id === b.id))
      .map(b => b.id);

    setTabBlocks(newBlocks);
    const newProjectBlocks = { ...projectBlocks, [key]: newBlocks };
    setProjectBlocks(newProjectBlocks);
    updateCachedWorkspace(prev => ({ ...prev, projectBlocks: newProjectBlocks }));

    const detected = autoDetectChangedSections(newProjectBlocks);
    if (detected && detected !== docMeta.sectionsChanged) {
      saveDocMeta({ ...docMeta, sectionsChanged: detected });
    }

    // Extract and track custom section creators
    const updatedMeta = { ...customSectionsMeta };
    let metaChanged = false;
    newBlocks.forEach(b => {
      const path = `${key}:${b.id}`;
      if (!isBlockDefault(activeTab, b)) {
        if (b.createdById || b.createdBy) {
          if (!updatedMeta[path] || updatedMeta[path].createdById !== b.createdById || updatedMeta[path].createdBy !== b.createdBy) {
            updatedMeta[path] = {
              createdBy: b.createdBy,
              createdById: b.createdById,
              createdAt: b.createdAt || new Date().toISOString()
            };
            metaChanged = true;
          }
        }
      }
    });

    const activeSectionIds = new Set(newBlocks.map(b => b.id));
    Object.keys(updatedMeta).forEach(p => {
      if (p.startsWith(`${key}:`)) {
        const secId = p.split(':')[1];
        if (!activeSectionIds.has(secId)) {
          delete updatedMeta[p];
          metaChanged = true;
        }
      }
    });

    if (metaChanged) {
      setCustomSectionsMeta(updatedMeta);
      updateCachedWorkspace(prev => ({ ...prev, customSectionsMeta: updatedMeta }));
    }

    // Carry disabled/done metadata keys along when existing sections shift IDs
    let shiftedDisabledMap = null;
    let shiftedStatusMap = null;
    const prevByUuidForMeta = new Map(
      previousBlocks.filter(b => b.docSectionUuid).map(b => [b.docSectionUuid, b])
    );
    const idShiftPairs = newBlocks
      .filter(b => b.docSectionUuid && prevByUuidForMeta.get(b.docSectionUuid)?.id && prevByUuidForMeta.get(b.docSectionUuid).id !== b.id)
      .map(b => [prevByUuidForMeta.get(b.docSectionUuid).id, b.id]);
    if (idShiftPairs.length > 0) {
      const remapSetupKeys = (mapObj) => {
        const nextMap = { ...(mapObj || {}) };
        let changed = false;
        const staged = {};
        idShiftPairs.forEach(([oldId, newId]) => {
          const oldPath = `${key}:${oldId}`;
          const newPath = `${key}:${newId}`;
          if (Object.prototype.hasOwnProperty.call(nextMap, oldPath)) {
            staged[newPath] = nextMap[oldPath];
            delete nextMap[oldPath];
            changed = true;
          }
        });
        Object.assign(nextMap, staged);
        return { nextMap, changed };
      };
      const disRes = remapSetupKeys(disabledSectionsMap);
      if (disRes.changed) {
        shiftedDisabledMap = disRes.nextMap;
        setDisabledSectionsMap(disRes.nextMap);
        updateCachedWorkspace(prev => ({ ...prev, disabledSectionsMap: disRes.nextMap }));
      }
      const statRes = remapSetupKeys(sectionStatusMap);
      if (statRes.changed) {
        shiftedStatusMap = statRes.nextMap;
        setSectionStatusMap(statRes.nextMap);
        updateCachedWorkspace(prev => ({ ...prev, sectionStatusMap: statRes.nextMap }));
      }
    }

    const existingPending = pendingTabSaveRef.current[key];
    pendingTabSaveRef.current[key] = {
      tabKey: key,
      activeTabSnap: activeTab,
      previousBlocks: existingPending ? existingPending.previousBlocks : previousBlocks,
      newBlocks,
      removedUuids: Array.from(new Set([...(existingPending?.removedUuids || []), ...removedUuids])),
      removedSectionIds: Array.from(new Set([...(existingPending?.removedSectionIds || []), ...removedSectionIds])),
      metaChanged: Boolean(existingPending?.metaChanged || metaChanged),
      updatedMeta: metaChanged ? updatedMeta : (existingPending?.updatedMeta || updatedMeta),
      shiftedDisabledMap: shiftedDisabledMap || existingPending?.shiftedDisabledMap || null,
      shiftedStatusMap: shiftedStatusMap || existingPending?.shiftedStatusMap || null
    };

    const isStructural =
      removedUuids.length > 0 ||
      removedSectionIds.length > 0 ||
      idShiftPairs.length > 0 ||
      previousBlocks.map(b => `${b.id}:${b.title}`).join('|') !== newBlocks.map(b => `${b.id}:${b.title}`).join('|');

    setSaveStatus('saving');
    if (isStructural) {
      return flushTabSave(key);
    }

    if (tabSaveTimerRef.current[key]) {
      clearTimeout(tabSaveTimerRef.current[key]);
    }
    return new Promise((resolve) => {
      tabSaveTimerRef.current[key] = setTimeout(() => {
        flushTabSave(key).then(resolve, resolve);
      }, 280);
    });
  };

  // Ask before the page is closed or reloaded while a change is still being saved
  useEffect(() => {
    if (saveStatus !== 'saving') return;
    const warnBeforeLeaving = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [saveStatus]);

  // Task 1 & 2: Manual Save Trigger & Ctrl+S Keyboard Shortcut
  const handleManualSave = async () => {
    if (!workspaceReady) return;
    setSaveStatus('saving');
    try {
      const key = mapToBlockKey(activeTab);
      if (['BusinessRS', 'StakeholderRS', 'SystemRS', 'SoftwareRS'].includes(key) && tabBlocks) {
        if (pendingTabSaveRef.current[key]) {
          await flushTabSave(key);
        } else {
          await handleUpdateTabBlocks(tabBlocks);
        }
      } else if (activeTab === 'Project Details') {
        if (docMeta) await saveDocMeta(docMeta);
        if (revisionHistory) await saveRevisionHistory(revisionHistory);
      }
      notifySaveSuccess();
    } catch (err) {
      console.error('Manual save failed:', err);
      setSaveStatus('error');
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        handleManualSave();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, tabBlocks, docMeta, revisionHistory, workspaceReady]);

  // Helper to construct lean, stripped blocks for high-speed network transmission to backend export engine
  const buildEnrichedExportBlocks = (blocksMap) => {
    const result = {};
    Object.keys(blocksMap || {}).forEach(k => {
      result[k] = calculateDisplayNumbers(blocksMap[k] || []).map(b => ({
        id: b.displayNumber || b.id,
        origId: b.origId || b.id,
        title: b.title || '',
        content: b.content || b.htmlContent || '',
        disabled: Boolean(b.disabled),
        requirements: (b.requirements || []).map(r => ({
          reqId: r.reqId || '',
          description: r.description || '',
          priority: r.priority || '',
          vv: r.vv || r.v_and_v || '',
          linkage: r.linkage || '',
          stakeholder: r.stakeholder || '',
          category: r.category || ''
        }))
      }));
    });
    return result;
  };

  // High-performance multi-tier export fetch with direct cloud backend, edge fallback, and spin-up patience
  const fetchExportApi = async (endpoint, payload, maxAttempts = 3, userAbortSignal = null) => {
    const urls = [];
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      urls.push('http://localhost:5000' + endpoint);
    }
    // 1. Direct Render Cloud backend (Fastest: ~400ms for DOCX, ~2.5s for PDF vs 9s via Vercel proxy)
    urls.push(`https://humanoidreqspecapp.onrender.com${endpoint}`);

    // 2. Same-origin proxy via Vercel Edge rewrite (Reliable fallback for fast docx/html; bypass for PDF to avoid Vercel 10s gateway timeout)
    if (endpoint !== '/api/exports/pdf') {
      urls.push(endpoint);
    }

    if (BACKEND_URL && !BACKEND_URL.includes('onrender.com') && !BACKEND_URL.includes('vercel.app')) {
      urls.push(`${BACKEND_URL}${endpoint}`);
    }

    const candidates = Array.from(new Set(urls));
    let lastErr = null;
    let lastStatusCode = null;
    let timedOut = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      for (const url of candidates) {
        if (userAbortSignal?.aborted) {
          const abortErr = new Error('Export cancelled by user');
          abortErr.name = 'AbortError';
          throw abortErr;
        }
        try {
          const controller = new AbortController();
          // Large documents can take more than a minute on the cloud server, so allow up to 3 minutes
          const timeoutMs = 180000;
          timedOut = false;
          const timeoutId = setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, timeoutMs);

          const onUserAbort = () => controller.abort();
          if (userAbortSignal) {
            userAbortSignal.addEventListener('abort', onUserAbort, { once: true });
          }

          const exportHeaders = await getAuthHeaders({ 'Content-Type': 'application/json' });
          const response = await fetch(url, {
            method: 'POST',
            headers: exportHeaders,
            body: JSON.stringify(payload),
            signal: controller.signal
          });
          clearTimeout(timeoutId);
          if (userAbortSignal) {
            userAbortSignal.removeEventListener('abort', onUserAbort);
          }

          if (response.ok) return response;
          lastStatusCode = response.status;
          const errJson = await response.json().catch(() => ({}));
          lastErr = new Error(errJson.error || `Server responded with ${response.status}`);
        } catch (err) {
          if (userAbortSignal?.aborted) {
            const abortErr = new Error('Export cancelled by user');
            abortErr.name = 'AbortError';
            throw abortErr;
          }
          // Starting a slow export again would only make the user wait longer
          if (timedOut) throw err;
          lastErr = err;
        }
      }
      if (userAbortSignal?.aborted) {
        const abortErr = new Error('Export cancelled by user');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      // If initial attempt failed (especially with 503 while Render wakes up), wait with backoff before retrying
      if (attempt < maxAttempts) {
        const delay = lastStatusCode === 503 ? 3500 : 1500;
        await new Promise(r => setTimeout(r, delay));
      }
    }
    throw lastErr || new Error('Export service is unreachable. The cloud server may be waking up.');
  };

  const handleCancelExport = () => {
    if (exportModal.controller) {
      exportModal.controller.abort();
    }
    setExportModal({ isOpen: false, type: null, title: '', controller: null });
    setExportingDocx(false);
    setExportingPdf(false);
    setPrintingPdf(false);
  };

  const printDocumentDirectly = async (payload) => {
    try {
      let html = null;
      // 1. Instant client-side compile (0ms, 100% reliable, zero network dependency)
      try {
        const compiled = buildHtmlDocument(payload);
        if (compiled && compiled.html) {
          html = compiled.html;
        }
      } catch (clientErr) {
        console.warn('Client HTML compilation notice, trying server:', clientErr);
      }

      // 2. Fallback to server compile if client compilation was unavailable
      if (!html) {
        const response = await fetchExportApi('/api/exports/html', payload);
        html = await response.text();
      }

      const dims = getPrintViewportDimensionsMm(payload?.marginPreset);
      const printIframe = document.createElement('iframe');
      printIframe.style.position = 'fixed';
      printIframe.style.left = '-10000px';
      printIframe.style.top = '0';
      printIframe.style.width = `${dims.portWmm}mm`;
      printIframe.style.height = `${dims.portHmm}mm`;
      printIframe.style.border = '0';
      printIframe.style.visibility = 'hidden';
      document.body.appendChild(printIframe);

      const iframeDoc = printIframe.contentWindow.document;
      iframeDoc.open();
      iframeDoc.write(html);
      iframeDoc.close();

      setTimeout(async () => {
        try {
          const pendingImgs = Array.from(iframeDoc.images || []).filter(img => !img.complete);
          if (pendingImgs.length > 0) {
            await Promise.all(pendingImgs.map(img => new Promise(res => {
              img.onload = res;
              img.onerror = res;
              setTimeout(res, 1500);
            })));
          }
          if (iframeDoc.fonts && iframeDoc.fonts.status !== 'loaded') {
            await iframeDoc.fonts.ready.catch(() => {});
          }
          paginatePrintDocument(iframeDoc, payload?.marginPreset);

          printIframe.contentWindow.focus();
          printIframe.contentWindow.print();
        } catch {
          const finalHtml = iframeDoc?.documentElement?.outerHTML || html;
          const printWindow = window.open('', '_blank');
          if (printWindow) {
            printWindow.document.write(finalHtml);
            printWindow.document.close();
            printWindow.focus();
            printWindow.print();
          }
        } finally {
          setExportModal({ isOpen: false, type: null, title: '', controller: null });
          setTimeout(() => printIframe.remove(), 60000);
        }
      }, 300);
    } catch (err) {
      console.error('Print preview error:', err);
      showError(err, 'Print Preview Unavailable', 'We could not prepare the print preview right now. Please try again.');
      setExportModal({ isOpen: false, type: null, title: '', controller: null });
    }
  };

  const handleExportPdf = async () => {
    const controller = new AbortController();
    try {
      setExportingPdf(true);
      setExportModal({
        isOpen: true,
        type: 'pdf',
        title: 'Preparing PDF File (.pdf)...',
        controller
      });
      const enrichedExportBlocks = buildEnrichedExportBlocks(projectBlocks);
      let clientPageMap = {};
      try {
        const compiled = buildHtmlDocument({
          project: {
            ...project,
            dateWritten: docMeta.dateWritten,
            dateReviewed: docMeta.dateReviewed,
            docStatus: docMeta.docStatus,
            sectionsChanged: docMeta.sectionsChanged
          },
          projectBlocks: enrichedExportBlocks,
          glossaryList: (glossaryList || []).filter(item => !item.term?.startsWith('__')),
          acronymsList: (acronymsList || []).filter(item => !item.acronym?.startsWith('__')),
          complianceList: (complianceList || []).filter(item => !item.standardId?.startsWith('__')),
          guidanceList: (guidanceList || []).filter(item => !item.guidanceId?.startsWith('__')),
          exportOptions,
          marginPreset: exportMarginPreset,
          fontSize: exportFontSize,
          fontFamily: exportFontFamily
        });
        if (compiled?.pageMap) {
          clientPageMap = compiled.pageMap;
        }
      } catch (calcErr) {
        console.debug('Client page map calculation notice:', calcErr);
      }

      const payload = {
        project: {
          ...project,
          dateWritten: docMeta.dateWritten,
          dateReviewed: docMeta.dateReviewed,
          docStatus: docMeta.docStatus,
          sectionsChanged: docMeta.sectionsChanged
        },
        projectBlocks: enrichedExportBlocks,
        glossaryList: (glossaryList || []).filter(item => !item.term?.startsWith('__')),
        acronymsList: (acronymsList || []).filter(item => !item.acronym?.startsWith('__')),
        complianceList: (complianceList || []).filter(item => !item.standardId?.startsWith('__')),
        guidanceList: (guidanceList || []).filter(item => !item.guidanceId?.startsWith('__')),
        revisionHistory,
        exportOptions,
        clientPageMap,
        marginPreset: exportMarginPreset,
        fontSize: exportFontSize,
        fontFamily: exportFontFamily,
        signatureScale: exportSignatureScale
      };

      try {
        const response = await fetchExportApi('/api/exports/pdf', payload, 3, controller.signal);
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(project?.name || 'document').replace(/\s+/g, '_')}_ReqSpec.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      } catch (serverErr) {
        if (serverErr.name === 'AbortError' || controller.signal.aborted) {
          console.log('PDF export cancelled by user.');
          return;
        }
        console.warn('Direct PDF export notice:', serverErr);
        const isWarmingUp = (serverErr.message || '').includes('503') || (serverErr.message || '').includes('abort') || (serverErr.message || '').toLowerCase().includes('timeout');
        showAlert({
          type: 'warning',
          title: 'PDF Export Notice',
          message: isWarmingUp
            ? "The PDF export service was starting up after being idle. Please click 'Download .pdf' once more, or use 'Download .docx' / 'Print / Save as PDF'."
            : toFriendlyError(serverErr, "We couldn't generate the PDF right now. Please try again in a moment, or use 'Download .docx' / 'Print / Save as PDF'."),
        });
      }
    } catch (err) {
      if (err.name === 'AbortError' || controller.signal.aborted) {
        console.log('PDF export cancelled by user.');
        return;
      }
      console.error('PDF export error:', err);
      showError(err, 'PDF Export Notice', "We couldn't generate the PDF right now. Please try again or use 'Download .docx'.");
    } finally {
      setExportingPdf(false);
      setExportModal({ isOpen: false, type: null, title: '', controller: null });
    }
  };

  const handleExportDocx = async () => {
    const controller = new AbortController();
    try {
      setExportingDocx(true);
      setExportModal({
        isOpen: true,
        type: 'docx',
        title: 'Preparing Word Document (.docx)...',
        controller
      });
      const enrichedExportBlocks = buildEnrichedExportBlocks(projectBlocks);
      let clientPageMap = {};
      try {
        const compiled = buildHtmlDocument({
          project: {
            ...project,
            dateWritten: docMeta.dateWritten,
            dateReviewed: docMeta.dateReviewed,
            docStatus: docMeta.docStatus,
            sectionsChanged: docMeta.sectionsChanged
          },
          projectBlocks: enrichedExportBlocks,
          glossaryList: (glossaryList || []).filter(item => !item.term?.startsWith('__')),
          acronymsList: (acronymsList || []).filter(item => !item.acronym?.startsWith('__')),
          complianceList: (complianceList || []).filter(item => !item.standardId?.startsWith('__')),
          guidanceList: (guidanceList || []).filter(item => !item.guidanceId?.startsWith('__')),
          exportOptions,
          marginPreset: exportMarginPreset,
          fontSize: exportFontSize,
          fontFamily: exportFontFamily
        });
        if (compiled?.pageMap) {
          clientPageMap = compiled.pageMap;
        }
      } catch (calcErr) {
        console.debug('Client page map calculation notice:', calcErr);
      }

      const payload = {
        project: {
          ...project,
          dateWritten: docMeta.dateWritten,
          dateReviewed: docMeta.dateReviewed,
          docStatus: docMeta.docStatus,
          sectionsChanged: docMeta.sectionsChanged
        },
        projectBlocks: enrichedExportBlocks,
        glossaryList: (glossaryList || []).filter(item => !item.term?.startsWith('__')),
        acronymsList: (acronymsList || []).filter(item => !item.acronym?.startsWith('__')),
        complianceList: (complianceList || []).filter(item => !item.standardId?.startsWith('__')),
        guidanceList: (guidanceList || []).filter(item => !item.guidanceId?.startsWith('__')),
        revisionHistory,
        exportOptions,
        clientPageMap,
        marginPreset: exportMarginPreset,
        fontSize: exportFontSize,
        fontFamily: exportFontFamily,
        signatureScale: exportSignatureScale
      };

      const response = await fetchExportApi('/api/exports/docx', payload, 3, controller.signal);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(project?.name || 'document').replace(/\s+/g, '_')}_ReqSpec.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      if (err.name === 'AbortError' || controller.signal.aborted) {
        console.log('DOCX export cancelled by user.');
        return;
      }
      console.error(err);
      showAlert({
        type: 'warning',
        title: 'Word Export Notice',
        message: toFriendlyError(err, "We couldn't generate the Word document right now. Please wait a few seconds and click Export again."),
      });
    } finally {
      setExportingDocx(false);
      setExportModal({ isOpen: false, type: null, title: '', controller: null });
    }
  };

  const handlePrintPdf = async () => {
    const controller = new AbortController();
    try {
      setPrintingPdf(true);
      setExportModal({
        isOpen: true,
        type: 'print',
        title: 'Preparing Print Layout...',
        controller
      });
      const enrichedExportBlocks = buildEnrichedExportBlocks(projectBlocks);
      let clientPageMap = {};
      try {
        const compiled = buildHtmlDocument({
          project: {
            ...project,
            dateWritten: docMeta.dateWritten,
            dateReviewed: docMeta.dateReviewed,
            docStatus: docMeta.docStatus,
            sectionsChanged: docMeta.sectionsChanged
          },
          projectBlocks: enrichedExportBlocks,
          glossaryList: (glossaryList || []).filter(item => !item.term?.startsWith('__')),
          acronymsList: (acronymsList || []).filter(item => !item.acronym?.startsWith('__')),
          complianceList: (complianceList || []).filter(item => !item.standardId?.startsWith('__')),
          guidanceList: (guidanceList || []).filter(item => !item.guidanceId?.startsWith('__')),
          exportOptions,
          marginPreset: exportMarginPreset,
          fontSize: exportFontSize,
          fontFamily: exportFontFamily
        });
        if (compiled?.pageMap) {
          clientPageMap = compiled.pageMap;
        }
      } catch (calcErr) {
        console.debug('Client page map calculation notice:', calcErr);
      }

      const payload = {
        project: {
          ...project,
          dateWritten: docMeta.dateWritten,
          dateReviewed: docMeta.dateReviewed,
          docStatus: docMeta.docStatus,
          sectionsChanged: docMeta.sectionsChanged
        },
        projectBlocks: enrichedExportBlocks,
        glossaryList: (glossaryList || []).filter(item => !item.term?.startsWith('__')),
        acronymsList: (acronymsList || []).filter(item => !item.acronym?.startsWith('__')),
        complianceList: (complianceList || []).filter(item => !item.standardId?.startsWith('__')),
        guidanceList: (guidanceList || []).filter(item => !item.guidanceId?.startsWith('__')),
        revisionHistory,
        exportOptions,
        clientPageMap,
        marginPreset: exportMarginPreset,
        fontSize: exportFontSize,
        fontFamily: exportFontFamily,
        signatureScale: exportSignatureScale
      };

      await printDocumentDirectly(payload, `${(project?.name || 'document').replace(/\s+/g, '_')}_ReqSpec`);
    } catch (err) {
      if (err.name === 'AbortError' || controller.signal.aborted) {
        return;
      }
      console.error('Print preview error:', err);
      window.print();
    } finally {
      setPrintingPdf(false);
      setExportModal({ isOpen: false, type: null, title: '', controller: null });
    }
  };


  // Extract figures and tables for front matter lists
  const { extractedFigures, extractedTables } = useMemo(() => {
    const figures = [];
    const tables = [];

    if (exportOptions.details) {
      tables.push({ num: 'Table 1.1', title: 'Document Identification Details' });
      tables.push({ num: 'Table 1.2', title: 'Document Revision History' });
    }
    if (exportOptions.glossary) {
      if (complianceList?.length > 0) tables.push({ num: 'Table 1.5.1', title: 'Compliance Standards' });
      if (guidanceList?.length > 0) tables.push({ num: 'Table 1.5.2', title: 'Guidance Documents' });
      if (glossaryList?.length > 0) tables.push({ num: 'Table 1.6.1', title: 'Terms and Definitions' });
      if (acronymsList?.length > 0) tables.push({ num: 'Table 1.7.1', title: 'Acronyms and Abbreviations' });
    }
    if (exportOptions.rtm) {
      tables.push({ num: 'Table 2.1', title: 'Requirements Traceability Matrix (RTM)' });
    }

    Object.keys(projectBlocks || {}).forEach(tabKey => {
      const blocks = calculateDisplayNumbers(projectBlocks[tabKey] || []);
      blocks.forEach(b => {
        if (b.disabled) return; // Skip disabled sections from document lists
        const activeSecNum = b.displayNumber || b.id;

        if (b.content) {
          const figureRegex = /<figure[^>]*>[\s\S]*?<figcaption[^>]*>([\s\S]*?)<\/figcaption>[\s\S]*?<\/figure>/gi;
          let match;
          let idx = 1;
          while ((match = figureRegex.exec(b.content)) !== null) {
            const capText = match[1].replace(/<[^>]*>/g, '').replace(/^Figure\s+[\d.]+\s*[:.]?\s*/i, '').trim();
            figures.push({ num: `Figure ${activeSecNum}.${idx}`, title: capText || 'Diagram', section: b.title, sectionId: b.id });
            idx++;
          }
        }
        // Custom HTML tables inside b.content OR predefined standard tables
        let foundCustomTable = false;
        if (b.content && b.content.includes('<table')) {
          try {
            const parser = new DOMParser();
            const doc = parser.parseFromString(b.content, 'text/html');
            const customTables = doc.querySelectorAll('table');
            let tableIdx = 1;
            customTables.forEach(tbl => {
              foundCustomTable = true;
              const capEl = tbl.querySelector('caption');
              let capText = capEl ? capEl.textContent.replace(/^Table\s+[\d.]+\s*[:.]?\s*/i, '').trim() : '';
              if (!capText) {
                const firstTh = tbl.querySelector('th');
                capText = firstTh ? firstTh.textContent.trim() : 'Specification Table';
              }
              const customNum = tbl.getAttribute('data-table-num') || `Table ${activeSecNum}.${tableIdx}`;
              tables.push({ num: customNum, title: capText || 'Specification Table', section: b.title, sectionId: b.id });
              tableIdx++;
            });
          } catch (e) {
            console.error('Error parsing custom tables for List of Tables:', e);
          }
        }

        // If no table was found in content, check if this section has a predefined standard table skeleton
        if (!foundCustomTable) {
          const standardSkel = getStandardTableSkeleton(b.id);
          if (standardSkel) {
            tables.push({ 
              num: standardSkel.tableNum, 
              title: standardSkel.caption || standardSkel.title, 
              section: b.title,
              sectionId: b.id
            });
          }
        }
      });
    });

    return { extractedFigures: figures, extractedTables: tables };
  }, [projectBlocks, complianceList, guidanceList, glossaryList, acronymsList, exportOptions]);

  // Calculate dynamic physical pages based on actual project content
  const pageMap = useMemo(() => {
    try {
      const baseSectionOrder = [
        { key: 'BusinessRS', defaultNum: 3, title: 'Business Requirements Specification (BusinessRS)' },
        { key: 'StakeholderRS', defaultNum: 4, title: 'Stakeholder Requirements Specification (StakeholderRS)' },
        { key: 'SystemRS', defaultNum: 5, title: 'System Requirements Specification (SystemRS)' },
        { key: 'SoftwareRS', defaultNum: 6, title: 'Software Requirements Specification (SoftwareRS)' }
      ];

      let nextChap = 3;
      const sectionOrder = baseSectionOrder
        .filter(sec => !!exportOptions[sec.key])
        .map(sec => ({
          ...sec,
          num: exportOptions.renumberConsecutively ? nextChap++ : sec.defaultNum,
          defaultNum: sec.defaultNum
        }));

      return calculateDocumentPages(
        exportOptions,
        sectionOrder,
        projectBlocks,
        complianceList,
        guidanceList,
        glossaryList,
        acronymsList
      );
    } catch (e) {
      console.warn('Page calculation notice:', e);
      return {};
    }
  }, [exportOptions, projectBlocks, complianceList, guidanceList, glossaryList, acronymsList]);

  // Hierarchical Table of Contents Items (Dynamic from actual projectBlocks)
  const extractedTocItems = useMemo(() => {
    const items = [];
    if (exportOptions.details) {
      items.push({ num: '1', title: 'Project Details', page: String(pageMap['1'] || 2), depth: 1 });
      items.push({ num: '1.1', title: 'Document Identification Details', page: String(pageMap['1.1'] || 2), depth: 2 });
    }
    items.push({ num: '1.2', title: 'Table of Contents', page: String(pageMap['1.2'] || 4), depth: 2 });
    items.push({ num: '1.3', title: 'List of Figures', page: String(pageMap['1.3'] || 9), depth: 2 });
    items.push({ num: '1.4', title: 'List of Tables', page: String(pageMap['1.4'] || 10), depth: 2 });

    if (exportOptions.glossary) {
      items.push({ num: '1.5', title: 'References (Compliance & Guidance)', page: String(pageMap['1.5'] || 14), depth: 2 });
      items.push({ num: '1.6', title: 'Terms and Definitions', page: String(pageMap['1.6'] || 15), depth: 2 });
      items.push({ num: '1.7', title: 'Acronyms and Abbreviations', page: String(pageMap['1.7'] || 17), depth: 2 });
    }

    if (exportOptions.rtm) {
      items.push({ num: '2', title: 'Requirements Traceability Matrix (RTM)', page: String(pageMap['2'] || 18), depth: 1 });
    }

    const baseSectionOrder = [
      { key: 'BusinessRS', defaultNum: 3, title: 'Business Requirements Specification (BusinessRS)' },
      { key: 'StakeholderRS', defaultNum: 4, title: 'Stakeholder Requirements Specification (StakeholderRS)' },
      { key: 'SystemRS', defaultNum: 5, title: 'System Requirements Specification (SystemRS)' },
      { key: 'SoftwareRS', defaultNum: 6, title: 'Software Requirements Specification (SoftwareRS)' }
    ];

    let nextChap = 3;
    const sectionOrder = baseSectionOrder
      .filter(sec => !!exportOptions[sec.key])
      .map(sec => ({
        ...sec,
        num: exportOptions.renumberConsecutively ? nextChap++ : sec.defaultNum,
        defaultNum: sec.defaultNum
      }));

    sectionOrder.forEach(sec => {
      const blocks = calculateDisplayNumbers(projectBlocks[sec.key] || []);
      const chapPage = String(pageMap[String(sec.num)] || pageMap[String(sec.defaultNum)] || 10);
      items.push({ num: String(sec.num), title: sec.title, page: chapPage, depth: 1 });

      blocks.forEach(b => {
        if (b.disabled) return;
        let displayId = b.displayNumber || b.id;
        if (exportOptions.renumberConsecutively && sec.defaultNum && sec.num !== sec.defaultNum) {
          const origPrefix = String(sec.defaultNum);
          if (displayId.startsWith(origPrefix + '.')) {
            displayId = `${sec.num}.${displayId.slice(origPrefix.length + 1)}`;
          }
        }
        const depth = displayId.split('.').length;
        const pageNum = String(pageMap[b.id] || pageMap[displayId] || chapPage);
        items.push({ num: displayId, title: b.title, page: pageNum, depth: Math.min(depth, 4), isTable: false });

        // Include any custom or predefined standard tables under this section in the Table of Contents
        const blockTables = [];
        if (b.content && b.content.includes('<table')) {
          try {
            const parser = new DOMParser();
            const doc = parser.parseFromString(b.content, 'text/html');
            const customTables = doc.querySelectorAll('table');
            let tIdx = 1;
            customTables.forEach(tbl => {
              const capEl = tbl.querySelector('caption');
              let capText = capEl ? capEl.textContent.replace(/^Table\s+[\d.]+\s*[:.]?\s*/i, '').trim() : '';
              if (!capText) {
                const firstTh = tbl.querySelector('th');
                capText = firstTh ? firstTh.textContent.trim() : 'Specification Table';
              }
              const customNum = tbl.getAttribute('data-table-num') || `Table ${displayId}.${tIdx}`;
              blockTables.push({ num: customNum, title: capText || 'Specification Table' });
              tIdx++;
            });
          } catch (e) {
            console.error('Error parsing custom tables for TOC:', e);
          }
        }

        // If no custom table in content, check standard skeleton
        if (blockTables.length === 0) {
          const standardSkel = getStandardTableSkeleton(b.id);
          if (standardSkel) {
            blockTables.push({
              num: standardSkel.tableNum,
              title: standardSkel.caption || standardSkel.title
            });
          }
        }

        blockTables.forEach(t => {
          items.push({
            num: t.num,
            title: t.title,
            page: pageNum,
            depth: Math.min(depth + 1, 5),
            isTable: true
          });
        });
      });
    });

    return items;
  }, [projectBlocks, exportOptions, pageMap]);

  // Template Conformance & Completeness Audit
  const templateAuditMetrics = useMemo(() => {
    const selectedKeys = [];
    if (exportOptions.BusinessRS) selectedKeys.push('BusinessRS');
    if (exportOptions.StakeholderRS) selectedKeys.push('StakeholderRS');
    if (exportOptions.SystemRS) selectedKeys.push('SystemRS');
    if (exportOptions.SoftwareRS) selectedKeys.push('SoftwareRS');

    const allAuditedBlocks = [];
    selectedKeys.forEach(k => {
      const blocks = projectBlocks[k] || [];
      blocks.forEach(b => {
        allAuditedBlocks.push({ ...b, moduleKey: k });
      });
    });

    const totalCount = allAuditedBlocks.length;
    const disabledList = allAuditedBlocks.filter(b => b.disabled);
    
    // Blank sections: active (non-disabled) sections with empty text content AND no requirements
    const blankList = allAuditedBlocks.filter(b => {
      if (b.disabled) return false;
      const cleanContent = (b.content || '').replace(/<[^>]*>/g, '').trim();
      const hasReqs = b.requirements && b.requirements.length > 0;
      return !cleanContent && !hasReqs;
    });

    // Completed sections
    const completedList = allAuditedBlocks.filter(b => {
      if (b.disabled) return false;
      const path = `${b.moduleKey}:${b.id}`;
      return !!(sectionStatusMap[path]?.isDone || sectionStatusMap[b.id]?.isDone);
    });

    const activeCount = totalCount - disabledList.length;
    const filledCount = activeCount - blankList.length;
    const conformanceScore = totalCount > 0 ? Math.round((filledCount / totalCount) * 100) : 100;

    return {
      totalCount,
      activeCount,
      disabledList,
      blankList,
      completedList,
      conformanceScore
    };
  }, [projectBlocks, exportOptions, sectionStatusMap]);

  // ── Pre-Export Traceability & AI Quality Diagnostics ───
  const exportQualityDiagnostics = useMemo(() => {
    const selectedKeys = [];
    if (exportOptions.BusinessRS) selectedKeys.push('BusinessRS');
    if (exportOptions.StakeholderRS) selectedKeys.push('StakeholderRS');
    if (exportOptions.SystemRS) selectedKeys.push('SystemRS');
    if (exportOptions.SoftwareRS) selectedKeys.push('SoftwareRS');

    const allReqs = [];
    selectedKeys.forEach(k => {
      const blocks = projectBlocks[k] || [];
      blocks.forEach(b => {
        if (!b.disabled) {
          (b.requirements || []).forEach(r => {
            if (r.reqId) {
              allReqs.push({
                ...r,
                moduleKey: k,
                _sectionId: b.id,
                _sectionTitle: b.title
              });
            }
          });
        }
      });
    });

    // Full project req IDs (to distinguish truly broken IDs vs modules unselected in export)
    const fullProjectReqIds = new Set();
    Object.values(projectBlocks || {}).forEach(blocks => {
      (blocks || []).forEach(b => {
        (b.requirements || []).forEach(r => {
          if (r.reqId) fullProjectReqIds.add(r.reqId.trim());
        });
      });
    });

    // Downstream requirements (non-BR): require a parent linkage under RTM rules
    const downstream = allReqs.filter(r => {
      const cat = (r.reqId || '').toUpperCase();
      const sId = String(r._sectionId || '');
      return !cat.startsWith('BR_') && !cat.startsWith('BR') && !sId.startsWith('3.');
    });

    // 1. Unlinked / Orphan Requirements (missing parent linkage)
    const orphanList = downstream.filter(r => !r.linkage || !r.linkage.trim());

    // 2. Broken linkages (parent linkage specifies a reqId that does not exist anywhere in project)
    const brokenList = allReqs.filter(r => r.linkage && r.linkage.trim() && !fullProjectReqIds.has(r.linkage.trim()));

    // 3. AI Quality Smells (from projectIssues in active sections)
    const activeSectionIdSet = new Set();
    selectedKeys.forEach(k => {
      (projectBlocks[k] || []).forEach(b => {
        if (!b.disabled) activeSectionIdSet.add(b.id);
      });
    });

    const relevantAiIssues = (projectIssues || []).filter(item => activeSectionIdSet.has(item.sectionId));
    const levelFitIssues = relevantAiIssues.filter(item => 
      (item.auditData?.issues || []).some(iss => iss.type === 'level_mismatch' || /appropriate for (system|software|business|stakeholder)|belongs in section|level mismatch/i.test(iss.message || ''))
    );
    const otherQualityIssues = relevantAiIssues.filter(item => !levelFitIssues.includes(item));

    return {
      allReqs,
      orphanList,
      brokenList,
      levelFitIssues,
      otherQualityIssues,
      totalGapsCount: orphanList.length + brokenList.length + levelFitIssues.length
    };
  }, [projectBlocks, exportOptions, projectIssues]);


  // ── Delete a section with confirmation & Creator-Only Permissions ───
  const canDeleteSection = (block) => {
    if (!block) return false;
    // Default template sections CANNOT be deleted, only disabled
    if (isBlockDefault(activeTab, block)) return false;
    // Project leaders can delete any custom section
    if (isLeader) return true;
    // The author who added the section can delete it
    if (user?.id && block.createdById && block.createdById === user.id) return true;
    if (currentUserDisplayName && block.createdBy && currentUserDisplayName.toLowerCase() === block.createdBy.toLowerCase()) return true;
    // Strict RBAC: If creator is untracked or user is another member, only the Project Leader can delete
    return false;
  };

  const handleDeleteSection = (blockId) => {
    const blockToDelete = tabBlocks.find(b => b.id === blockId);
    if (isBlockDefault(activeTab, blockToDelete || { id: blockId })) {
      showAlert({
        type: 'info',
        title: 'Cannot Delete Default Section',
        message: 'Default template sections cannot be deleted, but you can disable/hide this section instead.',
      });
      return;
    }
    if (blockToDelete && !canDeleteSection(blockToDelete)) {
      showAlert({
        type: 'warning',
        title: 'Permission Required',
        message: 'Only the person who added this section or a Project Leader can delete it.',
      });
      return;
    }
    setConfirmDeleteId(blockId);
  };

  const confirmDelete = () => {
    if (!confirmDeleteId) return;
    const blockToDelete = tabBlocks.find(b => b.id === confirmDeleteId);
    if (isBlockDefault(activeTab, blockToDelete || { id: confirmDeleteId })) {
      showAlert({
        type: 'info',
        title: 'Cannot Delete Default Section',
        message: 'Default template sections cannot be deleted.',
      });
      setConfirmDeleteId(null);
      return;
    }
    const withoutDeleted = tabBlocks.filter(b => {
      // Remove the section AND its children
      return b.id !== confirmDeleteId && !b.id.startsWith(confirmDeleteId + '.');
    });
    const renumbered = renumberBlocks(withoutDeleted, confirmDeleteId);
    handleUpdateTabBlocks(renumbered);
    // Update activeSectionId if the active section was deleted
    if (activeSectionId === confirmDeleteId || activeSectionId?.startsWith(confirmDeleteId + '.')) {
      setActiveSectionId(renumbered.length > 0 ? renumbered[0].id : null);
    } else {
      // The active section may have been renumbered — find it by new id
      const newActive = renumbered.find(b => {
        return b.id === activeSectionId;
      });
      if (!newActive && renumbered.length > 0) {
        setActiveSectionId(renumbered[0].id);
      }
    }
    setConfirmDeleteId(null);
  };

  const cancelDelete = () => setConfirmDeleteId(null);

  // ── Section Disabling & Renaming Handlers ───────────────────────────
  const currentUserDisplayName = user?.user_metadata?.username || user?.user_metadata?.full_name || user?.name || user?.email?.split('@')[0] || project?.writtenBy || 'Team Member';

  const canEnableSection = (block) => {
    if (!block.disabled) return false;
    if (isLeader || project?.created_by === user?.id) return true;
    if (user?.id && block.disabledById && user.id === block.disabledById) return true;
    if (currentUserDisplayName && block.disabledBy && currentUserDisplayName.toLowerCase() === block.disabledBy.toLowerCase()) return true;
    // Permissive fallback for authorized project collaborators
    return true;
  };

  const saveDisabledSections = async (newDisabledMap) => {
    setDisabledSectionsMap(newDisabledMap);
    setSaveStatus('saving');
    // 1. Immediately sync to local storage cache so state is never lost even if network/RLS issues occur
    try {
      localStorage.setItem(`project_disabled_${id}`, JSON.stringify(newDisabledMap));
    } catch (e) {
      console.debug('LocalStorage note:', e);
    }

    try {
      const { error: delErr } = await supabase
        .from('document_setup')
        .delete()
        .eq('project_id', id)
        .eq('entry_type', 'Guidance')
        .eq('key', '__DISABLED_SECTIONS__');

      if (delErr) {
        console.warn('Supabase delete disabled sections warning:', delErr);
      }
      
      const { error: insErr } = await supabase.from('document_setup').insert([{
        project_id: id,
        entry_type: 'Guidance',
        key: '__DISABLED_SECTIONS__',
        value: JSON.stringify(newDisabledMap)
      }]);

      if (insErr) {
        console.warn('Supabase insert disabled sections error:', insErr);
      }
      notifySaveSuccess();
    } catch (err) {
      console.error('Error saving disabled sections map:', err);
      setSaveStatus('error');
    }
  };

  const handleOpenDisableModal = (block) => {
    setDisableModalData({ open: true, blockId: block.id, blockTitle: block.title });
    setDisableReason('');
  };

  const handleConfirmDisable = async () => {
    if (!disableReason.trim() || !disableModalData.blockId) return;
    const blockId = disableModalData.blockId;
    const key = mapToBlockKey(activeTab);
    const path = `${key}:${blockId}`;
    const newMap = {
      ...disabledSectionsMap,
      [path]: {
        disabled: true,
        disabledBy: currentUserDisplayName,
        disabledById: user?.id || null,
        disabledReason: disableReason.trim(),
        disabledAt: new Date().toISOString()
      }
    };

    const updated = tabBlocks.map(b => {
      if (b.id === blockId || b.id.startsWith(blockId + '.')) {
        return {
          ...b,
          disabled: true,
          disabledBy: currentUserDisplayName,
          disabledById: user?.id || null,
          disabledReason: disableReason.trim(),
          disabledAt: new Date().toISOString()
        };
      }
      return b;
    });

    handleUpdateTabBlocks(updated);
    await saveDisabledSections(newMap);

    if (activeSectionId === blockId || activeSectionId?.startsWith(blockId + '.')) {
      const nextActive = updated.find(b => !b.disabled);
      setActiveSectionId(nextActive ? nextActive.id : null);
    }

    setDisableModalData({ open: false, blockId: '', blockTitle: '' });
    setDisableReason('');
  };

  const handleEnableSection = async (blockId) => {
    const key = mapToBlockKey(activeTab);
    const path = `${key}:${blockId}`;
    const newMap = { ...disabledSectionsMap };
    delete newMap[path];

    const updated = tabBlocks.map(b => {
      if (b.id === blockId || b.id.startsWith(blockId + '.')) {
        return {
          ...b,
          disabled: false,
          disabledBy: null,
          disabledById: null,
          disabledReason: null,
          disabledAt: null
        };
      }
      return b;
    });

    handleUpdateTabBlocks(updated);
    await saveDisabledSections(newMap);
  };

  const handleStartRenameSection = (block) => {
    setEditingSectionId(block.id);
    setEditingSectionTitle(block.title);
  };

  const handleSaveRenameSection = (blockId) => {
    if (!editingSectionTitle.trim()) {
      setEditingSectionId(null);
      return;
    }
    const updated = tabBlocks.map(b => b.id === blockId ? { ...b, title: editingSectionTitle.trim() } : b);
    handleUpdateTabBlocks(updated);
    setEditingSectionId(null);
  };

  const saveSectionStatusMap = async (newStatusMap) => {
    setSectionStatusMap(newStatusMap);
    setSaveStatus('saving');
    try {
      localStorage.setItem(`project_status_${id}`, JSON.stringify(newStatusMap));
    } catch (e) {
      console.debug('LocalStorage note:', e);
    }

    try {
      const { error: delErr } = await supabase
        .from('document_setup')
        .delete()
        .eq('project_id', id)
        .eq('entry_type', 'Guidance')
        .eq('key', '__SECTION_STATUS__');
      
      if (delErr) {
        console.warn('Supabase delete section status warning:', delErr);
      }
      
      const { error: insErr } = await supabase.from('document_setup').insert([{
        project_id: id,
        entry_type: 'Guidance',
        key: '__SECTION_STATUS__',
        value: JSON.stringify(newStatusMap)
      }]);

      if (insErr) {
        console.warn('Supabase insert section status error:', insErr);
      }
      notifySaveSuccess();
    } catch (err) {
      console.error('Error saving section status map:', err);
      setSaveStatus('error');
    }
  };

  const handleToggleSectionStatus = async (sectionId, remark = '') => {
    const key = mapToBlockKey(activeTab);
    const path = `${key}:${sectionId}`;
    const current = sectionStatusMap[path] || sectionStatusMap[sectionId] || {};
    const newIsDone = !current.isDone;

    const newStatusMap = {
      ...sectionStatusMap,
      [path]: {
        isDone: newIsDone,
        markedBy: currentUserDisplayName,
        markedById: user?.id || null,
        markedAt: new Date().toISOString(),
        remark: remark || current.remark || ''
      },
      [sectionId]: {
        isDone: newIsDone,
        markedBy: currentUserDisplayName,
        markedById: user?.id || null,
        markedAt: new Date().toISOString(),
        remark: remark || current.remark || ''
      }
    };

    await saveSectionStatusMap(newStatusMap);
  };

  const getReqPrefix = (title) => {
    if (!activeTab) return 'REQ';
    if (activeTab.includes('Business')) return 'BR';
    if (activeTab.includes('Stakeholder')) return 'UC';
    if (activeTab.includes('Software')) return 'SR';
    if (activeTab.includes('System')) {
      if (title?.toLowerCase().includes('hardware')) return 'HR';
      return 'FR';
    }
    return 'REQ';
  };

  // Glossary, Acronyms, and References Persistence and Handlers
  const persistAllRequirements = async (allBlocks) => {
    try {
      // 1. Fetch all document sections for the project to get their UUIDs
      const { data: dbSections, error: secError } = await supabase
        .from('document_sections')
        .select('doc_section, section_type, section_id')
        .eq('project_id', id);
      
      if (secError) throw secError;

      const sectionUuidMap = {};
      (dbSections || []).forEach(s => {
        sectionUuidMap[`${s.section_type}:${s.section_id}`] = s.doc_section;
      });

      // 2. Delete old requirements
      const { error: deleteError } = await supabase.from('requirements').delete().eq('project_id', id);
      if (deleteError) throw deleteError;
      
      const reqsToInsert = [];
      Object.keys(allBlocks).forEach(key => {
        const blocks = allBlocks[key] || [];
        blocks.forEach(b => {
          if (b.requirements && Array.isArray(b.requirements)) {
            const sectionUuid = sectionUuidMap[`${key}:${b.id}`];
            if (sectionUuid) {
              b.requirements.forEach(r => {
                reqsToInsert.push({
                  project_id: id,
                  section_type: key,
                  section_id: sectionUuid,
                  req_id: r.reqId,
                  description: r.description,
                  priority: r.priority || 'Medium',
                  v_and_v: r.vv || '',
                  linkage: r.linkage || ''
                });
              });
            }
          }
        });
      });

      if (reqsToInsert.length > 0) {
        const { error: insertError } = await supabase.from('requirements').insert(reqsToInsert);
        if (insertError) throw insertError;
      }
      // Requirements are now stored; keep any unsaved title or text marked as unsaved
      Object.values(allBlocks).flat().forEach(b => {
        const saved = savedSectionsRef.current[b.docSectionUuid];
        if (!saved) return;
        const [savedId, savedTitle, savedContent] = JSON.parse(saved);
        savedSectionsRef.current[b.docSectionUuid] = sectionFingerprint({ ...b, id: savedId, title: savedTitle, content: savedContent });
      });
    } catch (err) {
      console.error('Error persisting requirements to db:', err);
    }
  };

  // Glossary, Acronyms, and References Persistence and Handlers
  const saveProjectLists = async (updatedGlossary, updatedAcronyms, updatedCompliance, updatedGuidance) => {
    setSaveStatus('saving');
    try {
      const gList = updatedGlossary !== null ? updatedGlossary : glossaryList;
      const aList = updatedAcronyms !== null ? updatedAcronyms : acronymsList;
      const cList = updatedCompliance !== null ? updatedCompliance : complianceList;
      const guidList = updatedGuidance !== null ? updatedGuidance : guidanceList;

      // Delete old document_setup entries for this project (excluding special metadata keys)
      await supabase.from('document_setup').delete().eq('project_id', id).in('entry_type', ['Glossary', 'Acronym', 'Compliance']);
      await supabase.from('document_setup').delete().eq('project_id', id).eq('entry_type', 'Guidance').not('key', 'in', '("__REVISION_HISTORY__","__DOC_META__","__DISABLED_SECTIONS__","__SECTION_STATUS__","__VERSION_SNAPSHOTS__","__REQ_COMMENTS__","__CUSTOM_SECTIONS_META__")');

      const itemsToInsert = [];

      if (gList) {
        gList.forEach(g => {
          if (g.term && !g.term.startsWith('__')) {
            itemsToInsert.push({
              project_id: id,
              entry_type: 'Glossary',
              key: g.term,
              value: g.definition
            });
          }
        });
      }

      if (aList) {
        aList.forEach(a => {
          if (a.acronym && !a.acronym.startsWith('__')) {
            itemsToInsert.push({
              project_id: id,
              entry_type: 'Acronym',
              key: a.acronym,
              value: a.definition
            });
          }
        });
      }

      if (cList) {
        cList.forEach(c => {
          if (c.standardId && !c.standardId.startsWith('__')) {
            itemsToInsert.push({
              project_id: id,
              entry_type: 'Compliance',
              key: c.standardId,
              value: c.title
            });
          }
        });
      }

      if (guidList) {
        guidList.forEach(g => {
          if (g.guidanceId && !g.guidanceId.startsWith('__')) {
            itemsToInsert.push({
              project_id: id,
              entry_type: 'Guidance',
              key: g.guidanceId,
              value: g.title
            });
          }
        });
      }

      if (itemsToInsert.length > 0) {
        await supabase.from('document_setup').insert(itemsToInsert);
      }
      notifySaveSuccess();
    } catch (err) {
      console.error('Error saving project lists to database:', err);
      setSaveStatus('error');
    }
  };

  // Document Identification Details Persistence
  const saveDocMeta = async (newDocMeta = docMeta) => {
    setSaveStatus('saving');
    try {
      await supabase
        .from('document_setup')
        .delete()
        .eq('project_id', id)
        .eq('key', '__DOC_META__');

      const { error } = await supabase
        .from('document_setup')
        .insert([{
          project_id: id,
          entry_type: 'Guidance',
          key: '__DOC_META__',
          value: JSON.stringify(newDocMeta)
        }]);

      if (error) throw error;
      setDocMeta(newDocMeta);
      updateCachedWorkspace(prev => ({ ...prev, docMeta: newDocMeta }));
      notifySaveSuccess();
    } catch (err) {
      console.error('Error saving document identification metadata:', err);
      showError(err, 'Unable to Save Details', 'Unable to save document details right now. Please try again.');
      setSaveStatus('error');
    }
  };

  // Revision History Persistence
  const saveRevisionHistory = async (newList) => {
    setSaveStatus('saving');
    try {
      await supabase
        .from('document_setup')
        .delete()
        .eq('project_id', id)
        .eq('key', '__REVISION_HISTORY__');

      const { error } = await supabase
        .from('document_setup')
        .insert([{
          project_id: id,
          entry_type: 'Guidance',
          key: '__REVISION_HISTORY__',
          value: JSON.stringify(newList)
        }]);

      if (error) throw error;
      setRevisionHistory(newList);
      notifySaveSuccess();
    } catch (err) {
      console.error('Error saving revision history:', err);
      showError(err, 'Unable to Save Revision', 'We could not save the revision history right now. Please try again.');
      setSaveStatus('error');
    }
  };

  // Review Comments Persistence & Real-time Broadcast
  const saveReviewComments = async (newCommentsMap) => {
    setSaveStatus('saving');

    // 1. Immediate Optimistic Update in React State (instant UI feedback)
    setReviewCommentsMap(newCommentsMap);

    // 2. Dual-Layer Local Storage Persistence (instant & survives page reloads)
    try {
      localStorage.setItem(`project_comments_${id}`, JSON.stringify(newCommentsMap));
    } catch (e) {
      console.warn('LocalStorage save error:', e);
    }

    // 3. Realtime Broadcast to online team members immediately
    if (presenceChannelRef.current) {
      try {
        presenceChannelRef.current.send({
          type: 'broadcast',
          event: 'comments-updated',
          payload: { commentsMap: newCommentsMap }
        });
      } catch (e) {
        console.warn('Realtime broadcast error:', e);
      }
    }

    // 4. Background Supabase DB Persistence
    try {
      await supabase
        .from('document_setup')
        .delete()
        .eq('project_id', id)
        .eq('key', '__REQ_COMMENTS__');

      const { error } = await supabase
        .from('document_setup')
        .insert([{
          project_id: id,
          entry_type: 'Guidance',
          key: '__REQ_COMMENTS__',
          value: JSON.stringify(newCommentsMap)
        }]);

      if (error) {
        console.warn('Supabase comments save warning (e.g. RLS on foreign project):', error.message);
      }
      notifySaveSuccess();
    } catch (err) {
      console.warn('Error saving review comments to database (cached locally):', err.message);
      notifySaveSuccess();
    }
  };

  const handleAddReviewComment = (commentObj) => {
    if (!commentModalData?.targetId) return;
    const targetId = commentModalData.targetId;
    const currentList = reviewCommentsMap[targetId] || [];
    const updatedMap = {
      ...reviewCommentsMap,
      [targetId]: [...currentList, commentObj]
    };
    saveReviewComments(updatedMap);
  };

  const handleToggleResolveReviewComment = (commentId) => {
    if (!commentModalData?.targetId) return;
    const targetId = commentModalData.targetId;
    const currentList = reviewCommentsMap[targetId] || [];
    const updatedList = currentList.map(c => {
      if (c.id === commentId) {
        const isNowResolved = c.status !== 'resolved' && !c.resolved;
        const currentUserName = user?.user_metadata?.username || user?.user_metadata?.full_name || user?.name || user?.email?.split('@')[0] || 'Team Member';
        return {
          ...c,
          status: isNowResolved ? 'resolved' : 'open',
          resolved: isNowResolved,
          resolvedAt: isNowResolved ? new Date().toISOString() : null,
          resolvedBy: isNowResolved ? currentUserName : null
        };
      }
      return c;
    });
    const updatedMap = {
      ...reviewCommentsMap,
      [targetId]: updatedList
    };
    saveReviewComments(updatedMap);
  };

  const handleDeleteReviewComment = (commentId) => {
    if (!commentModalData?.targetId) return;
    const targetId = commentModalData.targetId;
    const currentList = reviewCommentsMap[targetId] || [];
    const updatedList = currentList.filter(c => c.id !== commentId);
    const updatedMap = {
      ...reviewCommentsMap,
      [targetId]: updatedList
    };
    saveReviewComments(updatedMap);
  };

  const handleLeaderOverrideLock = async (sectionId) => {
    if (!isLeader) return;
    const currentLeaderName = user?.user_metadata?.username || user?.user_metadata?.full_name || user?.name || user?.email?.split('@')[0] || 'Project Leader';
    
    const channel = presenceChannelRef.current;
    const targetId = sectionId || activeSectionId;
    const key = `${activeTab}|${targetId}`;
    if (!channel || myClaimRef.current.key !== key) return;

    // Ask the current editor to store their last edit. Carry on after 4 seconds if they do not answer.
    const requestId = `${user?.id}-${Date.now()}`;
    const released = new Promise(resolve => {
      releaseWaitersRef.current[requestId] = resolve;
      setTimeout(resolve, 4000);
    });
    try {
      await channel.send({
        type: 'broadcast',
        event: 'section-override',
        payload: {
          requestId,
          activeTab,
          sectionId: targetId,
          leaderName: currentLeaderName,
          leaderId: user?.id
        }
      });
      await released;
      if (myClaimRef.current.key !== key) return; // the Leader has moved to another section
      myClaimRef.current = {
        ...myClaimRef.current,
        ...createSectionClaim(sectionClaimsRef.current, activeTab, targetId, { takeover: true })
      };
      await trackPresenceRef.current?.();
    } catch (err) {
      showError(err, 'Unable to Take Over', 'We could not take over this section right now. Please try again.');
    } finally {
      delete releaseWaitersRef.current[requestId];
    }
  };

  // Automatically initialize sectionsChanged ONLY if empty / not yet set
  useEffect(() => {
    if (!projectBlocks || Object.keys(projectBlocks).length === 0) return;
    if (!docMeta.sectionsChanged || docMeta.sectionsChanged.trim() === '') {
      const detected = autoDetectChangedSections(projectBlocks);
      if (detected) {
        setDocMeta(prev => ({ ...prev, sectionsChanged: detected }));
      }
    }
  }, [projectBlocks]);

  // Auto-detect sections changed adhering to IEEE/ISO standard
  const autoDetectChangedSections = (customBlocks = null) => {
    const blocksToScan = customBlocks || projectBlocks;

    // Check if we have a baseline snapshot for the latest committed revision
    const latestRevVer = revisionHistory.length > 0 
      ? revisionHistory[revisionHistory.length - 1]?.version 
      : null;

    const baselineSnap = latestRevVer && versionSnapshots[latestRevVer] 
      ? versionSnapshots[latestRevVer] 
      : null;

    if (baselineSnap && revisionHistory.length > 1) {
      const diffResult = computeVersionDiff(blocksToScan, baselineSnap);
      const changed = (diffResult.diffs || []).map(d => `Section ${d.sectionId}`);
      const unique = Array.from(new Set(changed)).sort((a, b) => {
        const numA = a.replace('Section ', '');
        const numB = b.replace('Section ', '');
        return numA.localeCompare(numB, undefined, { numeric: true });
      });

      const result = unique.length > 0 ? unique.join(', ') : 'None';
      setDocMeta(prev => ({ ...prev, sectionsChanged: result }));
      return result;
    }

    // For initial baseline (v1.0 / first release cycle with no committed prior versions),
    // IEEE standard defines all sections as belonging to the initial release baseline
    const result = 'All sections (Initial Release)';
    setDocMeta(prev => ({ ...prev, sectionsChanged: result }));
    return result;
  };

  const handleReloadSections = async () => {
    setIsReloadingSections(true);
    const detected = autoDetectChangedSections();
    try {
      setDocMeta(prev => ({ ...prev, sectionsChanged: detected }));
      await saveDocMeta({ ...docMeta, sectionsChanged: detected });
    } catch (e) {
      console.error('Error auto-saving reloaded sections:', e);
    } finally {
      setIsReloadingSections(false);
    }
  };

  const parsedChangedSections = useMemo(() => {
    if (!docMeta?.sectionsChanged || docMeta.sectionsChanged.trim() === '' || docMeta.sectionsChanged.trim().toLowerCase() === 'none') {
      return [];
    }
    return docMeta.sectionsChanged
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
  }, [docMeta?.sectionsChanged]);

  const handleRemoveSectionTag = (secToRemove) => {
    const current = (docMeta.sectionsChanged || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    const updated = current.filter(s => s !== secToRemove);
    const newStr = updated.length > 0 ? updated.join(', ') : 'None';
    setDocMeta(prev => ({ ...prev, sectionsChanged: newStr }));
    saveDocMeta({ ...docMeta, sectionsChanged: newStr });
  };

  const currentLatestVersion = revisionHistory.length > 0
    ? revisionHistory[revisionHistory.length - 1]?.version
    : (project?.docVersion || 'v1.0');
  const versionOptions = useMemo(() => calculateVersionOptions(currentLatestVersion), [currentLatestVersion]);

  // Revision Modal Handlers
  const handleOpenAddRevision = () => {
    setEditingRevisionIndex(null);
    const opts = calculateVersionOptions(currentLatestVersion);
    const nextVersion = opts[1]?.version || 'v1.1';
    const approverNames = parseApprovers(project?.approvers).map(a => a.name).join(', ') || 'Leadership';
    const currentUser = user?.user_metadata?.username || user?.email?.split('@')[0] || project?.writtenBy || 'Author';

    const defaultDesc = docMeta.sectionsChanged && docMeta.sectionsChanged !== 'None'
      ? `Updated ${docMeta.sectionsChanged}`
      : '';

    setRevisionFormData({
      version: nextVersion,
      description: defaultDesc,
      date: new Date().toISOString().split('T')[0].replace(/-/g, '/'),
      approvedBy: approverNames,
      revisedBy: currentUser
    });
    setIsRevisionModalOpen(true);
  };

  const handleOpenEditRevision = (index) => {
    const rev = revisionHistory[index];
    if (!rev) return;
    setEditingRevisionIndex(index);
    setRevisionFormData({
      version: rev.version || '',
      description: rev.description || '',
      date: rev.date || '',
      approvedBy: rev.approvedBy || '',
      revisedBy: rev.revisedBy || ''
    });
    setIsRevisionModalOpen(true);
  };

  const handleSaveRevisionModal = async () => {
    if (!revisionFormData.version.trim() || !revisionFormData.description.trim()) {
      showAlert({
        type: 'warning',
        title: 'Missing Details',
        message: 'Please fill in both the Version and Description of Changes.',
      });
      return;
    }
    let updated;
    if (editingRevisionIndex !== null) {
      updated = [...revisionHistory];
      updated[editingRevisionIndex] = { ...revisionFormData };
    } else {
      updated = [...revisionHistory, { ...revisionFormData }];
    }
    await saveRevisionHistory(updated);

    // Save version snapshot into document_setup
    try {
      const snap = createVersionSnapshot(projectBlocks, revisionFormData.version);
      await saveVersionSnapshot(supabase, id, revisionFormData.version, snap);
      setVersionSnapshots(prev => ({ ...prev, [revisionFormData.version]: snap }));
    } catch (snapErr) {
      console.warn('Could not persist version snapshot:', snapErr);
    }
    
    // Automatically keep Table 1.1 Version and Supabase project.doc_version linked to latest revision
    const latestVer = updated.length > 0 ? updated[updated.length - 1]?.version : 'v1.0';
    if (latestVer && id && isUuid(id)) {
      try {
        const { error: rpcErr } = await supabase.rpc('update_project_doc_version', {
          p_project_id: id,
          p_doc_version: latestVer
        });
        if (rpcErr) {
          await supabase.from('projects').update({ doc_version: latestVer }).eq('project_id', id);
        }
        setProject(prev => prev ? { ...prev, docVersion: latestVer, doc_version: latestVer } : null);
      } catch (err) {
        console.error('Error syncing version to project:', err);
      }
    }

    // When releasing a new version entry, clear Table 1.1 sectionsChanged for the upcoming version cycle
    if (editingRevisionIndex === null) {
      const resetMeta = { ...docMeta, sectionsChanged: 'None' };
      setDocMeta(resetMeta);
      await saveDocMeta(resetMeta);
    }

    setIsRevisionModalOpen(false);
  };

  const handleDeleteRevision = async (index) => {
    const verLabel = revisionHistory[index]?.version || 'this entry';
    const confirmed = await showConfirm({
      title: 'Delete Revision Entry',
      message: `Are you sure you want to delete revision entry "${verLabel}"?`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      destructive: true,
    });
    if (confirmed) {
      const updated = revisionHistory.filter((_, i) => i !== index);
      await saveRevisionHistory(updated);
      const latestVer = updated.length > 0 ? updated[updated.length - 1]?.version : 'v1.0';
      if (latestVer && id && isUuid(id)) {
        try {
          const { error: rpcErr } = await supabase.rpc('update_project_doc_version', {
            p_project_id: id,
            p_doc_version: latestVer
          });
          if (rpcErr) {
            await supabase.from('projects').update({ doc_version: latestVer }).eq('project_id', id);
          }
          setProject(prev => prev ? { ...prev, docVersion: latestVer, doc_version: latestVer } : null);
        } catch (err) {
          console.error('Error syncing version to project on delete:', err);
        }
      }
    }
  };

  // ── AI Change Intelligence & Structural Version Diff Handlers ─────────
  const handleTriggerAIChangeAnalysis = async (targetVer = null) => {
    try {
      const activeVer = targetVer || project?.docVersion || currentLatestVersion || 'v1.1';
      setAiModalTargetVersion(activeVer);

      // Determine previous version to compare against
      let prevVer = 'v1.0';
      if (revisionHistory.length > 0) {
        const targetIdx = revisionHistory.findIndex(r => r.version === activeVer);
        if (targetIdx > 0) {
          prevVer = revisionHistory[targetIdx - 1]?.version;
        } else if (targetIdx === -1) {
          // targetVer is a new version being added; compare against latest existing revision
          prevVer = revisionHistory[revisionHistory.length - 1]?.version || 'v1.0';
        } else {
          // targetVer is the first revision in history (e.g. v1.0 initial baseline)
          prevVer = revisionHistory[0]?.version;
        }
      }
      setAiModalPreviousVersion(prevVer);

      // Look up previous snapshot
      let prevSnapshot = versionSnapshots[prevVer] || null;
      if (!prevSnapshot) {
        const dbSnapshots = await loadVersionSnapshots(supabase, id);
        if (dbSnapshots && dbSnapshots[prevVer]) {
          prevSnapshot = dbSnapshots[prevVer];
          setVersionSnapshots(dbSnapshots);
        }
      }

      // Compute structural diff between current blocks and previous version snapshot
      const diffResult = computeVersionDiff(projectBlocks, activeVer === prevVer ? null : prevSnapshot);
      setAiDiffAnalysis(diffResult);
      setIsAIChangeModalOpen(true);
      setIsAIChangeLoading(true);

      // Call backend AI endpoint
      const aiHeaders = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const response = await fetch(`${BACKEND_URL}/api/agent/summarize-changes`, {
        method: 'POST',
        headers: aiHeaders,
        body: JSON.stringify({
          targetVersion: activeVer,
          previousVersion: prevVer,
          diffAnalysis: diffResult,
          projectName: project?.name || 'Humanoid Robotics System',
          humanoidName: project?.humanoidName || 'Robotics Platform'
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to synthesize change intelligence');
      }

      const aiData = await response.json();
      setAiChangeResult(aiData);
    } catch (err) {
      console.error('AI Change Analysis failed:', err);
      showError(err, 'Change Summary Unavailable', 'The AI change summary service is temporarily unavailable. Please try again or enter your changes manually.');
    } finally {
      setIsAIChangeLoading(false);
    }
  };

  const handleApplyAIChange = async ({ sectionsChanged, changelogDescription }) => {
    try {
      // 1. Update Table 1.1 Document Identification Details
      if (sectionsChanged) {
        const updatedMeta = { ...docMeta, sectionsChanged };
        setDocMeta(updatedMeta);
        await saveDocMeta(updatedMeta);
      }

      // 2. If Revision Form modal is open, update its description field
      if (isRevisionModalOpen) {
        setRevisionFormData(prev => ({
          ...prev,
          description: changelogDescription || prev.description
        }));
      }

      // 3. If there is a matching revision in revisionHistory, update it too
      const matchingRevIdx = revisionHistory.findIndex(r => r.version === aiModalTargetVersion);
      if (matchingRevIdx !== -1 && changelogDescription) {
        const updatedHistory = [...revisionHistory];
        updatedHistory[matchingRevIdx] = {
          ...updatedHistory[matchingRevIdx],
          description: changelogDescription
        };
        await saveRevisionHistory(updatedHistory);
      }
    } catch (err) {
      console.error('Error applying AI changes to tables:', err);
      showError(err, 'Unable to Apply Changes', 'We could not apply those changes right now. Please try again.');
    }
  };

  const handleOpenAddEntryModal = (type) => {
    setAddEntryModal({
      open: true,
      type,
      key: '',
      value: ''
    });
  };

  const handleSaveAddEntryModal = () => {
    const keyTrimmed = (addEntryModal.key || '').trim();
    const valTrimmed = (addEntryModal.value || '').trim();

    if (!keyTrimmed && !valTrimmed) {
      showAlert({
        type: 'warning',
        title: 'Missing Information',
        message: 'Please fill in at least one field before saving.',
      });
      return;
    }

    if (addEntryModal.type === 'compliance') {
      const newEntry = { id: Date.now(), standardId: keyTrimmed, title: valTrimmed };
      const updated = [newEntry, ...complianceList];
      handleUpdateCompliance(updated);
    } else if (addEntryModal.type === 'guidance') {
      const newEntry = { id: Date.now(), guidanceId: keyTrimmed, title: valTrimmed };
      const updated = [newEntry, ...guidanceList];
      handleUpdateGuidance(updated);
    } else if (addEntryModal.type === 'term') {
      const newEntry = { id: Date.now(), term: keyTrimmed, definition: valTrimmed };
      const updated = [newEntry, ...glossaryList];
      handleUpdateGlossary(updated);
    } else if (addEntryModal.type === 'acronym') {
      const newEntry = { id: Date.now(), acronym: keyTrimmed, definition: valTrimmed };
      const updated = [newEntry, ...acronymsList];
      handleUpdateAcronyms(updated);
    }

    setAddEntryModal({ open: false, type: 'compliance', key: '', value: '' });
  };

  const handleUpdateGlossary = (newGlossary) => {
    setGlossaryList(newGlossary);
    saveProjectLists(newGlossary, null, null, null);
  };
  const updateGlossary = (id, field, value) => {
    const newList = glossaryList.map(item => item.id === id ? { ...item, [field]: value } : item);
    handleUpdateGlossary(newList);
  };
  const deleteGlossaryRow = (id) => {
    const newList = glossaryList.filter(item => item.id !== id);
    handleUpdateGlossary(newList);
  };

  const handleUpdateAcronyms = (newAcronyms) => {
    setAcronymsList(newAcronyms);
    saveProjectLists(null, newAcronyms, null, null);
  };
  const updateAcronym = (id, field, value) => {
    const newList = acronymsList.map(item => item.id === id ? { ...item, [field]: value } : item);
    handleUpdateAcronyms(newList);
  };
  const deleteAcronymRow = (id) => {
    const newList = acronymsList.filter(item => item.id !== id);
    handleUpdateAcronyms(newList);
  };

  const handleUpdateCompliance = (newCompliance) => {
    setComplianceList(newCompliance);
    saveProjectLists(null, null, newCompliance, null);
  };
  const updateCompliance = (id, field, value) => {
    const newList = complianceList.map(item => item.id === id ? { ...item, [field]: value } : item);
    handleUpdateCompliance(newList);
  };
  const deleteComplianceRow = (id) => {
    const newList = complianceList.filter(item => item.id !== id);
    handleUpdateCompliance(newList);
  };

  const handleUpdateGuidance = (newGuidance) => {
    setGuidanceList(newGuidance);
    saveProjectLists(null, null, null, newGuidance);
  };
  const updateGuidance = (id, field, value) => {
    const newList = guidanceList.map(item => item.id === id ? { ...item, [field]: value } : item);
    handleUpdateGuidance(newList);
  };
  const deleteGuidanceRow = (id) => {
    const newList = guidanceList.filter(item => item.id !== id);
    handleUpdateGuidance(newList);
  };

  // Add Requirement
  const handleInlineAddRequirement = () => {
    if (!newReq.sectionId) {
      showAlert({
        type: 'warning',
        title: 'Section Required',
        message: 'Please choose a section before adding a requirement.',
      });
      return;
    }
    if (isBlockedByLock(newReq.sectionId)) return;
    const blocksCopy = [...tabBlocks];
    const idx = blocksCopy.findIndex(b => b.id === newReq.sectionId);
    if (idx === -1) return;
    const block = blocksCopy[idx];
    const prefix = getReqPrefix(block.title);
    
    // Find max sequence number for this prefix in this tab
    const allReqsInTab = blocksCopy.flatMap(b => b.requirements || []);
    const maxNum = allReqsInTab.reduce((max, r) => {
      if (r.reqId && r.reqId.startsWith(prefix + '_')) {
        const num = parseInt(r.reqId.split('_')[1], 10);
        if (!isNaN(num) && num > max) return num;
      }
      return max;
    }, 0);

    const newReqId = `${prefix}_${maxNum + 1}`;
    blocksCopy[idx] = { ...block, requirements: [...(block.requirements || []), { reqId: newReqId, description: newReq.description, priority: newReq.priority, vv: newReq.vv, linkage: newReq.linkage }] };
    handleUpdateTabBlocks(blocksCopy);
    setNewReq({ sectionId: '', description: '', priority: 'Medium', vv: '', linkage: '' });
    setShowAddReqRow(false);
  };

  // Open the warning if other requirements link to this one; returns true when the delete must wait for an answer
  const warnBeforeDeletingLinkedRequirement = (sectionId, reqIdToDelete) => {
    const impacted = getDownstreamImpactedRequirements(reqIdToDelete, projectBlocks);
    if (impacted.length === 0) return false;
    setPendingDeleteReq({ sectionId, reqId: reqIdToDelete });
    setImpactedReqsList(impacted);
    return true;
  };

  // Delete requirement and check for impact
  const handleInlineDeleteRequirement = (e, sectionId, reqIdToDelete) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (isBlockedByLock(sectionId)) return;
    
    if (warnBeforeDeletingLinkedRequirement(sectionId, reqIdToDelete)) return;

    // Otherwise delete immediately
    executeDeleteRequirement(sectionId, reqIdToDelete);
  };

  const executeDeleteRequirement = (sectionId, reqIdToDelete) => {
    if (typeof removeAuditResult === 'function') {
      removeAuditResult(id, sectionId, reqIdToDelete);
    }
    const prefix = reqIdToDelete.split('_')[0];
    const updatedProjectBlocks = JSON.parse(JSON.stringify(projectBlocks));
    const activeTabKey = mapToBlockKey(activeTab);
    
    if (updatedProjectBlocks[activeTabKey]) {
      updatedProjectBlocks[activeTabKey] = updatedProjectBlocks[activeTabKey].map(b => {
        if (b.id === sectionId) {
          return {
            ...b,
            requirements: (b.requirements || []).filter(r => r.reqId !== reqIdToDelete)
          };
        }
        return b;
      });
    }

    const idMap = {};
    let counter = 1;
    
    if (updatedProjectBlocks[activeTabKey]) {
      updatedProjectBlocks[activeTabKey] = updatedProjectBlocks[activeTabKey].map(b => {
        return {
          ...b,
          requirements: (b.requirements || []).map(r => {
            if (r.reqId && r.reqId.startsWith(prefix + '_')) {
              const newId = `${prefix}_${counter++}`;
              if (r.reqId !== newId) {
                idMap[r.reqId] = newId;
              }
              return { ...r, reqId: newId };
            }
            return r;
          })
        };
      });
    }

    Object.keys(updatedProjectBlocks).forEach(key => {
      updatedProjectBlocks[key] = updatedProjectBlocks[key].map(b => {
        return {
          ...b,
          requirements: (b.requirements || []).map(r => {
            if (r.linkage && idMap[r.linkage]) {
              return { ...r, linkage: idMap[r.linkage] };
            }
            if (r.linkage === reqIdToDelete) {
              return { ...r, linkage: '' };
            }
            return r;
          })
        };
      });
    });

    setProjectBlocks(updatedProjectBlocks);
    setTabBlocks(updatedProjectBlocks[activeTabKey]);

    if (project) {
      persistAllRequirements(updatedProjectBlocks);
    }

    setPendingDeleteReq(null);
    setImpactedReqsList([]);
  };

  // Update a requirement's linkage and V&V directly from RTM Matrix view
  const handleUpdateRequirementLinkage = async (reqId, newLinkage, newVv) => {
    try {
      const updatedProjectBlocks = JSON.parse(JSON.stringify(projectBlocks));
      let found = false;

      Object.keys(updatedProjectBlocks).forEach(key => {
        (updatedProjectBlocks[key] || []).forEach(block => {
          (block.requirements || []).forEach(req => {
            if (req.reqId === reqId) {
              req.linkage = newLinkage;
              if (newVv !== undefined) req.vv = newVv;
              found = true;
            }
          });
        });
      });

      if (found) {
        setProjectBlocks(updatedProjectBlocks);
        const activeTabKey = mapToBlockKey(activeTab);
        if (updatedProjectBlocks[activeTabKey]) {
          setTabBlocks(updatedProjectBlocks[activeTabKey]);
        }
        await persistAllRequirements(updatedProjectBlocks);
      }
    } catch (err) {
      console.error('Error updating requirement linkage:', err);
      showError(err, 'Unable to Update Link', 'We could not update the requirement link right now. Please try again.');
    }
  };

  // Re-fetch / re-sync full HTG matrix from backend / DB
  const handleSeedHtgMatrix = async () => {
    try {
      const [
        { data: dbSections },
        { data: dbReqs }
      ] = await Promise.all([
        supabase.from('document_sections').select('*').eq('project_id', id).order('section_id'),
        supabase.from('requirements').select('*').eq('project_id', id)
      ]);

      const sectionIdMap = {};
      (dbSections || []).forEach(s => {
        sectionIdMap[s.doc_section] = s.section_id;
      });

      const reqsGrouped = {};
      (dbReqs || []).forEach(r => {
        const hierarchicalSectionId = sectionIdMap[r.section_id];
        if (hierarchicalSectionId) {
          const path = `${r.section_type}:${hierarchicalSectionId}`;
          if (!reqsGrouped[path]) reqsGrouped[path] = [];
          reqsGrouped[path].push({
            reqId: r.req_id,
            description: r.description,
            priority: r.priority,
            vv: r.v_and_v || r.vv || '',
            linkage: r.linkage
          });
        }
      });

      const rebuiltBlocks = {};
      (dbSections || []).forEach(s => {
        if (!rebuiltBlocks[s.section_type]) rebuiltBlocks[s.section_type] = [];
        const path = `${s.section_type}:${s.section_id}`;
        rebuiltBlocks[s.section_type].push({
          id: s.section_id,
          title: s.title,
          content: s.content || '',
          requirements: reqsGrouped[path] || []
        });
      });

      setProjectBlocks(rebuiltBlocks);
      const activeTabKey = mapToBlockKey(activeTab);
      if (rebuiltBlocks[activeTabKey]) {
        setTabBlocks(rebuiltBlocks[activeTabKey]);
      }
      showAlert({
        type: 'success',
        title: 'Matrix Synchronized',
        message: 'The Requirement Traceability Matrix is now up to date with your project requirements.',
      });
    } catch (err) {
      console.error('Error syncing matrix:', err);
      showError(err, 'Unable to Sync Matrix', 'We could not refresh the traceability matrix right now. Please try again.');
    }
  };

  const rawReqTabs = project?.selectedReqTypes || PREDEFINED_ORDER;
  const reqTabs = rawReqTabs.map(formatTabName).sort((a, b) => PREDEFINED_ORDER.indexOf(a) - PREDEFINED_ORDER.indexOf(b));

  useEffect(() => {
    if (!project || Object.keys(projectBlocks).length === 0) return;
    const key = mapToBlockKey(activeTab);
    const blocks = projectBlocks[key] || [];
    setTabBlocks(blocks);
    
    // Auto-select first section only if activeSectionId is not in the blocks and not all-requirements
    if (activeSectionId !== 'all-requirements') {
      if (blocks.length > 0 && !blocks.find(b => b.id === activeSectionId)) {
        setActiveSectionId(blocks[0].id);
      } else if (blocks.length === 0) {
        setActiveSectionId(null);
      }
    }
  }, [activeTab, project, projectBlocks]);

  const tabs = [
    { id: 'Project Details', label: 'Details' },
    { id: 'Reference', label: 'Reference' },
    { id: 'Terms & Definitions', label: 'Terms & Definitions' },
    { id: 'Acronyms & Abbreviations', label: 'Acronyms & Abbreviations' },
    { id: 'RTM Matrix', label: 'RTM Matrix' },
    ...reqTabs.map(t => {
      let shortLabel = t;
      if (t.includes('Business')) shortLabel = 'BusinessRS';
      else if (t.includes('Stakeholder')) shortLabel = 'StakeholderRS';
      else if (t.includes('System')) shortLabel = 'SystemRS';
      else if (t.includes('Software')) shortLabel = 'SoftwareRS';
      return { id: t, label: shortLabel };
    }),
    { id: 'Generate Document', label: 'Export' }
  ];

  const handleApplySectionContent = (newHtml) => {
    if (!activeSectionId || isBlockedByLock(activeSectionId)) return;
    const updated = tabBlocks.map(b => {
      if (b.id === activeSectionId) {
        const existing = (b.content || '').trim();
        const stripped = existing.replace(/<[^>]*>/g, '').trim();
        const combined = (!existing || stripped === '')
          ? newHtml
          : `${existing}<p><br/></p>${newHtml}`;
        return { ...b, content: combined };
      }
      return b;
    });
    handleUpdateTabBlocks(updated);
  };

  const handleInsertRequirement = (newReq) => {
    if (!activeSectionId || !newReq || isBlockedByLock(activeSectionId)) return;
    const updated = tabBlocks.map(b => {
      if (b.id === activeSectionId) {
        const existing = b.requirements || [];
        return {
          ...b,
          requirements: [...existing, newReq]
        };
      }
      return b;
    });
    handleUpdateTabBlocks(updated);
  };

  if (loadingProject) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
        <p className="text-sm font-semibold text-slate-600">Loading project workspace...</p>
      </div>
    );
  }

  if (projectLoadError || !project) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white border border-slate-200 rounded-2xl p-8 shadow-sm text-center space-y-4">
        <div className="w-12 h-12 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto text-xl font-bold">!</div>
        <h3 className="text-xl font-bold text-slate-800">Unable to Load Project Workspace</h3>
        <p className="text-sm text-slate-600 leading-relaxed">
          {projectLoadError || 'The requested project could not be found or you may not have permission to view it.'}
        </p>
        <div className="pt-2">
          <button 
            onClick={() => navigate('/')} 
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
          >
            &larr; Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="h-full flex flex-col min-h-0 space-y-3.5 animate-fade-in-up workspace-screen-container no-print print:hidden max-w-[1440px] mx-auto w-full transition-all duration-300 ease-in-out overflow-hidden">
      {/* Top Header & Back Button */}
      <div className="flex items-center justify-between w-full flex-shrink-0">
        <div className="flex items-center space-x-4">
          <button onClick={() => navigate('/')} className="p-2 bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 rounded-lg shadow-sm border border-gray-200 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800 transition flex items-center justify-center font-medium text-sm cursor-pointer">
            <span className="mr-1">&larr;</span> Back to Dashboard
          </button>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-white tracking-tight">{project?.name || 'Project Workspace'}</h2>
        </div>

        <div className="flex items-center space-x-3">
          {/* Live Team Presence Indicator (Approach 1) */}
          {activePresences && activePresences.length > 0 && (
            <div 
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs shadow-2xs select-none"
              title={activePresences.map(p => `${p.userName}${p.userId === user?.id ? ' (You)' : ''}${p.activeSectionId ? ` [Editing Sec ${p.activeSectionId}]` : ''}`).join('\n')}
            >
              <div className="flex items-center -space-x-1.5 overflow-hidden">
                {activePresences.slice(0, 4).map((p, pIdx) => {
                  const initials = (p.userName || 'U').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
                  const isCurrent = p.userId === user?.id;
                  return (
                    <div 
                      key={p.userId || pIdx}
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-bold border-2 border-white dark:border-slate-900 shadow-xs ${
                        isCurrent 
                          ? 'bg-indigo-600 text-white' 
                          : 'bg-emerald-600 text-white'
                      }`}
                      title={`${p.userName}${isCurrent ? ' (You)' : ''}${p.activeSectionId ? ` • Editing Section ${p.activeSectionId}` : ''}`}
                    >
                      {initials}
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {activePresences.length} {activePresences.length === 1 ? 'user' : 'users'} online
                </span>
              </div>
            </div>
          )}

          {/* Real-time Save Status Indicator */}
          {!workspaceReady ? (
            <div
              id="workspace-save-status"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold shadow-2xs select-none"
            >
              <RefreshCw className={`w-3.5 h-3.5 stroke-[2.5] ${workspaceStatus === 'loading' ? 'animate-spin' : ''}`} />
              <span>{workspaceStatus === 'loading' ? 'Loading sections...' : 'Not loaded'}</span>
            </div>
          ) : saveStatus === 'saving' ? (
            <div 
              id="workspace-save-status"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 text-amber-700 dark:text-amber-300 text-xs font-semibold shadow-2xs animate-pulse select-none"
            >
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping inline-block" />
              <span>Saving...</span>
            </div>
          ) : saveStatus === 'error' ? (
            <button
              id="workspace-save-status"
              onClick={handleManualSave}
              title="Save failed. Click to retry or press Ctrl+S"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold shadow-2xs hover:bg-rose-100 dark:hover:bg-rose-900/60 cursor-pointer transition select-none"
            >
              <RefreshCw className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 stroke-[2.5]" />
              <span>Save failed · Retry</span>
            </button>
          ) : (
            <button 
              id="workspace-save-status"
              onClick={handleManualSave}
              title="All changes saved. Click or press Ctrl+S to save manually."
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 text-xs font-semibold shadow-2xs hover:bg-emerald-100 dark:hover:bg-emerald-900/40 cursor-pointer transition-all duration-300 select-none"
            >
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 stroke-[2.5]" />
              <span>Saved</span>
            </button>
          )}

          <button
            onClick={() => handleOpenHandbook('about')}
            className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 rounded-xl text-xs font-bold transition shadow-2xs hover:shadow-xs cursor-pointer"
            title="Open Humanoid-ReqSpec-Template Handbook (About, Introduction, Appendix A, Appendix B)"
          >
            <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Template Handbook</span>
          </button>
        </div>
      </div>

      {/* Top Tabs Container */}
      <div className="bg-white dark:bg-slate-900 rounded-[20px] shadow-sm border border-slate-100 dark:border-slate-800 flex items-center justify-start gap-1.5 p-2 overflow-x-auto hide-scrollbar transition-colors flex-shrink-0">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            id={`tab-btn-${tab.label.replace(/\s+/g, '-').toLowerCase()}`}
            onClick={() => setActiveTab(tab.id)}
            onMouseEnter={() => {
              if (tab.id === 'Generate Document') {
                fetch('https://humanoidreqspecapp.onrender.com/api/exports/warmup').catch(() => {});
                fetch('/api/exports/warmup').catch(() => {});
              }
            }}
            className={`
              whitespace-nowrap px-5 py-2.5 rounded-xl font-semibold text-sm transition-all duration-200 cursor-pointer
              ${activeTab === tab.id 
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-100 dark:shadow-none' 
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800'
              }
            `}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {workspaceStatus === 'failed' && (
        <div className="flex items-center justify-between gap-4 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-semibold flex-shrink-0">
          <span>We could not load the latest version of this project, so it cannot be edited or exported yet.</span>
          <button onClick={() => window.location.reload()} className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg cursor-pointer">Refresh</button>
        </div>
      )}

      {/* Main Workspace Layout: read-only until the newest sections are loaded */}
      <div inert={!workspaceReady && activeTab !== 'Project Details'} className="flex-1 min-h-0 flex gap-5 overflow-hidden pb-1">
        {!workspaceReady && activeTab !== 'Project Details' && Object.keys(projectBlocks).length === 0 ? (
          <div className="w-full h-full flex flex-col items-center justify-center space-y-4 bg-white dark:bg-slate-900 rounded-[24px] border border-slate-100 dark:border-slate-800">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">Loading sections. This can take a few seconds for a large project.</p>
          </div>
        ) : (
        <>
        {activeTab === 'Project Details' && (
          <div className="w-full h-full min-h-0 overflow-y-auto custom-scrollbar bg-white dark:bg-slate-900 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800 p-8 space-y-8 animate-fade-in-up transition-colors">
            {/* Header Section */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight flex items-center gap-2">
                  <FileText className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  Project Specifications
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Review core configuration, version control, and stakeholders.</p>
              </div>
              {project?.role === 'Project Leader' && (
                <button 
                  onClick={() => {
                    const targetId = project?.project_id || resolvedId || extractUuid(routeIdentifier) || (isUuid(routeIdentifier) ? routeIdentifier : null) || routeIdentifier;
                    navigate(`/edit-project/${targetId}`);
                  }} 
                  className="flex items-center px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-300 border border-indigo-100/50 dark:border-indigo-800/60 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  <Edit className="w-3.5 h-3.5 mr-1.5" /> Edit Project Details
                </button>
              )}
            </div>

            {/* Read-only until the newest sections are loaded; the page itself can still scroll */}
            <div inert={!workspaceReady} className="space-y-8">
            {/* Layout Grid */}
            {/* Main Project & Document Setup (2 Columns) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              
              {/* Left Column: General & System Specs */}
              <div className="space-y-6">
                
                {/* General Information Card */}
                <div className="bg-slate-50/50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl p-6 space-y-4 shadow-xs">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <Folder className="w-4.5 h-4.5 text-indigo-500 dark:text-indigo-400" />
                    <span>General Project Information</span>
                  </div>
                  
                  <div className="space-y-3.5">
                    {[
                      { label: 'Project Name', value: project?.name || '-', icon: Folder },
                      { label: 'Keywords', value: project?.keywords || '-', icon: Tag },
                    ].map((item, idx) => {
                      const Icon = item.icon;
                      return (
                        <div key={idx} className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 flex items-start gap-3.5 shadow-2xs transition hover:border-slate-300 dark:hover:border-slate-600">
                          <div className="p-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-lg flex items-center justify-center">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-0.5">{item.label}</div>
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 break-words">{item.value}</div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Description block */}
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 flex items-start gap-3.5 shadow-2xs transition hover:border-slate-300 dark:hover:border-slate-600">
                      <div className="p-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-lg flex items-center justify-center">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-0.5">Description / Remark</div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-pre-line leading-relaxed">{project?.description || '-'}</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* System Specifications Card */}
                <div className="bg-slate-50/50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl p-6 space-y-4 shadow-xs">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <Cpu className="w-4.5 h-4.5 text-indigo-500 dark:text-indigo-400" />
                    <span>System Specifications</span>
                  </div>
                  <div className="space-y-3.5">
                    {[
                      { label: 'Acquirer / Purchaser of System', value: project?.acquirer || '-', icon: Building2 },
                      { label: 'Name of Humanoid Robot Model', value: project?.humanoidName || '-', icon: Cpu },
                    ].map((item, idx) => {
                      const Icon = item.icon;
                      return (
                        <div key={idx} className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 flex items-start gap-3.5 shadow-2xs transition hover:border-slate-300 dark:hover:border-slate-600">
                          <div className="p-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-lg flex items-center justify-center">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-0.5">{item.label}</div>
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 break-words">{item.value}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>

              {/* Right Column: Document Identification Details Card (Table 1.1) */}
              <div className="bg-slate-50/50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl p-6 space-y-4 shadow-xs">
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <Layers className="w-4.5 h-4.5 text-indigo-500 dark:text-indigo-400" />
                    <span>Table 1.1: Document Identification Details</span>
                  </div>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                    Status: <span className="font-bold text-slate-700 dark:text-slate-300">{resolveProjectStatus(project?.status, docMeta.docStatus)}</span>
                  </span>
                </div>

                {/* Cohesive Spec Table Container */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 shadow-2xs">
                  
                  {/* Row 1: Document Title & Robot Model */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-slate-800">
                    <div className="sm:col-span-2 p-3.5">
                      <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-1">
                        Title of Document
                      </span>
                      <input
                        type="text"
                        value={docMeta.docTitle !== undefined ? docMeta.docTitle : `Humanoid Requirements Specification for ${project?.name || ''}`}
                        onChange={(e) => setDocMeta({ ...docMeta, docTitle: e.target.value })}
                        onBlur={(e) => saveDocMeta({ ...docMeta, docTitle: e.target.value })}
                        className="font-bold text-slate-900 dark:text-white text-sm w-full bg-transparent border-0 border-b border-transparent hover:border-slate-300 dark:hover:border-slate-600 focus:border-indigo-500 outline-none transition py-0.5"
                        placeholder={`Humanoid Requirements Specification for ${project?.name || ''}`}
                        title="Click to edit document title (auto-saves on blur)"
                      />
                    </div>
                    <div className="p-3.5 bg-slate-50/40 dark:bg-slate-900/40">
                      <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-1">
                        Robot Model / Name
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white text-sm block">
                        {project?.humanoidName || '-'}
                      </span>
                    </div>
                  </div>

                  {/* Row 2: Version & Lifecycle Information */}
                  <div className="grid grid-cols-2 divide-x divide-slate-100 dark:divide-slate-800 bg-slate-50/20 dark:bg-slate-900/20">
                    <div className="p-3">
                      <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-1">
                        Version
                      </span>
                      <span className="inline-block px-2 py-0.5 rounded-md font-bold font-mono text-xs bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-200/80 dark:border-indigo-800">
                        {revisionHistory.length > 0 ? revisionHistory[revisionHistory.length - 1]?.version : (project?.docVersion || 'v1.0')}
                      </span>
                    </div>
                    <div className="p-3">
                      <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-1">
                        Release Date
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 text-sm block">
                        {project?.releaseDate || '-'}
                      </span>
                    </div>
                  </div>

                  {/* Row 3: Authorship & Review Signatures */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-slate-800">
                    {/* Written By & Date */}
                    <div className="p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                          Written By
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {renderAuthorshipBadges(project?.writtenBy, docMeta.writerEntries)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        <span className="text-[10px] text-slate-400 uppercase tracking-wider mr-1">Date Written:</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{docMeta.dateWritten || project?.releaseDate || '-'}</span>
                      </div>
                    </div>

                    {/* Reviewed By & Date */}
                    <div className="p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                          Reviewed By
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {renderAuthorshipBadges(project?.reviewedBy, docMeta.reviewerEntries)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        <span className="text-[10px] text-slate-400 uppercase tracking-wider mr-1">Date Reviewed:</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{docMeta.dateReviewed || project?.releaseDate || '-'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Row 4: Sections Changed in this Version */}
                  <div className="p-3.5 space-y-2.5">
                    <div className="flex justify-between items-center gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                          Sections Changed in this Version
                        </span>
                        {parsedChangedSections.length > 0 && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-200/80 dark:border-indigo-800">
                            {parsedChangedSections[0].includes('All sections') 
                              ? 'Initial Release'
                              : `${parsedChangedSections.length} ${parsedChangedSections.length === 1 ? 'section' : 'sections'}`}
                          </span>
                        )}
                        {/* Compact Initial Release Shortcut if > 15 sections */}
                        {parsedChangedSections.length > 15 && (
                          <button
                            type="button"
                            onClick={() => {
                              const val = 'All sections (Initial Release)';
                              setDocMeta(prev => ({ ...prev, sectionsChanged: val }));
                              saveDocMeta({ ...docMeta, sectionsChanged: val });
                            }}
                            className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 border border-amber-200 dark:border-amber-800/80 text-amber-800 dark:text-amber-300 font-bold text-[10px] transition cursor-pointer flex items-center gap-1"
                            title="Set to 'All sections (Initial Release)' recommended for initial release"
                          >
                            <Sparkles className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                            <span>Set Initial Release</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleTriggerAIChangeAnalysis(project?.docVersion || 'v1.0')}
                          className="text-xs px-2.5 py-1 rounded-lg border font-bold flex items-center gap-1.5 transition cursor-pointer bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-pink-500/10 border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 hover:from-indigo-500/20 hover:to-purple-500/20 shadow-2xs"
                          title="Generate AI Semantic Changelog & Version Diff"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-indigo-500 animate-pulse" />
                          <span>AI Changelog</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingSectionsChanged(!isEditingSectionsChanged)}
                          className={`text-xs px-2.5 py-1 rounded-lg border font-semibold flex items-center gap-1 transition cursor-pointer ${
                            isEditingSectionsChanged
                              ? 'bg-indigo-50 dark:bg-indigo-950 border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400'
                              : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400'
                          }`}
                          title="Toggle manual text edit"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>{isEditingSectionsChanged ? 'Done' : 'Edit'}</span>
                        </button>
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800 px-2 py-0.5 rounded-full font-bold flex items-center gap-1" title="Automatically detected from modified sections">
                          <Check className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" /> Auto
                        </span>
                        <button
                          type="button"
                          onClick={handleReloadSections}
                          disabled={isReloadingSections}
                          title="Click to re-scan all document sections"
                          className="text-slate-400 hover:text-indigo-600 dark:text-slate-500 dark:hover:text-indigo-400 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
                        >
                          <RefreshCw className={`w-3 h-3 ${isReloadingSections ? 'animate-spin text-indigo-600 dark:text-indigo-400' : ''}`} />
                        </button>
                      </div>
                    </div>

                    {/* Clean Tag Cloud */}
                    <div className="bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 rounded-xl p-2.5 min-h-[44px] max-h-48 overflow-y-auto">
                      {parsedChangedSections.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {parsedChangedSections.map((sec, idx) => {
                            const isInitialRelease = sec.includes('All sections') || sec.includes('Initial Release');
                            return (
                              <span 
                                key={idx} 
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border shadow-2xs transition ${
                                  isInitialRelease
                                    ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 font-bold'
                                    : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-600'
                                }`}
                              >
                                {isInitialRelease ? (
                                  <Sparkles className="w-3 h-3 text-indigo-500 shrink-0" />
                                ) : (
                                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0"></span>
                                )}
                                <span>{sec}</span>
                                {isEditingSectionsChanged && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSectionTag(sec)}
                                    className="text-slate-400 hover:text-rose-500 ml-0.5 cursor-pointer"
                                    title={`Remove ${sec}`}
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-xs text-slate-400 dark:text-slate-500 italic py-1 px-1">
                          No sections modified yet (None)
                        </div>
                      )}
                    </div>

                    {/* Expandable Manual Edit Area */}
                    {isEditingSectionsChanged && (
                      <div className="space-y-2 pt-1 animate-in fade-in duration-150">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Presets:</span>
                          <button
                            type="button"
                            onClick={() => {
                              const val = 'All sections (Initial Release)';
                              setDocMeta(prev => ({ ...prev, sectionsChanged: val }));
                              saveDocMeta({ ...docMeta, sectionsChanged: val });
                            }}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900 font-semibold transition cursor-pointer flex items-center gap-1"
                          >
                            <Sparkles className="w-3 h-3" /> All sections (Initial Release)
                          </button>
                          <button
                            type="button"
                            onClick={handleReloadSections}
                            disabled={isReloadingSections}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold transition cursor-pointer flex items-center gap-1"
                          >
                            <RefreshCw className={`w-3 h-3 ${isReloadingSections ? 'animate-spin' : ''}`} /> Auto-scan Sections
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDocMeta(prev => ({ ...prev, sectionsChanged: 'None' }));
                              saveDocMeta({ ...docMeta, sectionsChanged: 'None' });
                            }}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold transition cursor-pointer"
                          >
                            Clear (None)
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={docMeta.sectionsChanged}
                          onChange={e => setDocMeta({ ...docMeta, sectionsChanged: e.target.value })}
                          onBlur={e => saveDocMeta({ ...docMeta, sectionsChanged: e.target.value })}
                          placeholder="e.g. All sections (Initial Release) or Section 3.1, Section 3.2"
                          className="w-full text-xs font-semibold text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 resize-y leading-relaxed"
                        />
                      </div>
                    )}
                  </div>

                </div>
              </div>

            </div>

            {/* Row 2: Project Team & Active Specification Sections (Side-by-Side, Perfectly Aligned) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              
              {/* Project Team Card */}
              <div className="bg-slate-50/50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl p-6 space-y-4 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
                    <Users className="w-4.5 h-4.5 text-indigo-500 dark:text-indigo-400" />
                    <span>Project Team ({project?.team?.length || 0})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(project?.team || []).map((m, i) => (
                      <div key={i} className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 flex items-center gap-3 shadow-2xs transition hover:border-slate-300 dark:hover:border-slate-600">
                        <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-950 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-indigo-800 dark:text-indigo-300 font-bold text-sm">
                          {m.name ? m.name.charAt(0).toUpperCase() : '?'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{m.name}</div>
                          <div className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold">{m.role}</div>
                        </div>
                      </div>
                    ))}
                    {(!project?.team || project.team.length === 0) && (
                      <div className="text-slate-400 dark:text-slate-500 italic text-sm p-2 col-span-2">No team members added yet.</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Requirement Specifications Card */}
              <div className="bg-slate-50/50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl p-6 space-y-4 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
                    <Layers className="w-4.5 h-4.5 text-violet-500 dark:text-violet-400" />
                    <span>Active Specification Sections</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {reqTabs.map(req => (
                      <div key={req} className="bg-white dark:bg-slate-800 border border-violet-200/80 dark:border-violet-900/60 rounded-xl px-4 py-3.5 flex items-center gap-3 shadow-2xs transition hover:border-violet-300 dark:hover:border-violet-700">
                        <div className="w-8 h-8 rounded-full bg-violet-100 dark:bg-violet-950 border border-violet-200 dark:border-violet-800 flex items-center justify-center text-violet-700 dark:text-violet-300 flex-shrink-0">
                          <CheckCircle2 className="w-4.5 h-4.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">{req}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

            </div>

            {/* Row 3: Approvers Grid (Dynamic Columns: 2 Columns for 2 Approvers with zero trailing empty space) */}
            <div className="bg-slate-50/50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl p-6 space-y-5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <Award className="w-4.5 h-4.5 text-amber-500 dark:text-amber-400" />
                <span>Name and Signature of Approvers</span>
              </div>
              
              {(() => {
                const approversList = parseApprovers(project?.approvers);
                const gridClass = approversList.length <= 1 
                  ? 'grid-cols-1 max-w-xl mx-auto' 
                  : approversList.length === 2 
                  ? 'grid-cols-1 md:grid-cols-2' 
                  : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3';

                return (
                  <div className={`grid ${gridClass} gap-4`}>
                    {approversList.map((approver, idx) => {
                      const isPending = !approver.signature || approver.signature === 'Pending';
                      const isSigDataUrl = approver.signature && approver.signature.startsWith('data:');
                      const hasChop = approver.chop && approver.chop.startsWith('data:');

                      return (
                        <div 
                          key={idx} 
                          className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-2xs relative overflow-hidden transition hover:shadow-sm hover:border-slate-300 dark:hover:border-slate-600"
                        >
                          {/* Left: Approver Info & Status Badges */}
                          <div className="flex-1 min-w-0 pr-2">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Approver {idx + 1}</span>
                              {approver.signedAt && (
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                                  • {approver.signedAt}
                                </span>
                              )}
                            </div>
                            <span className="font-bold text-slate-900 dark:text-white text-base block truncate mt-0.5" title={approver.name}>
                              {approver.name}
                            </span>
                            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                              {isPending ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                  <Clock className="w-3 h-3 animate-pulse" /> Pending Signature
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                  <CheckCircle2 className="w-3 h-3" /> Signed
                                </span>
                              )}
                              {hasChop && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800">
                                  <Stamp className="w-3 h-3" /> Sealed
                                </span>
                              )}
                            </div>
                          </div>
                          
                          {/* Middle: Signature & Official Chop Side-by-Side to the name */}
                          <div className="flex items-center gap-2.5 shrink-0 justify-start sm:justify-center">
                            {isPending ? (
                              <div className="border border-dashed border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-center bg-slate-50/50 dark:bg-slate-900/40">
                                <span className="text-slate-400 dark:text-slate-500 italic text-xs block">Awaiting sign &amp; seal</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2.5 bg-slate-50/70 dark:bg-slate-900/50 p-1.5 rounded-xl border border-slate-100 dark:border-slate-700/80">
                                {isSigDataUrl ? (
                                  <button
                                    type="button"
                                    title="Click to enlarge signature"
                                    onClick={() => setPreviewZoomImage({ url: approver.signature, title: `${approver.name}'s Signature` })}
                                    className="inline-block bg-white p-1 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs hover:border-indigo-500 dark:hover:border-indigo-400 transition cursor-zoom-in"
                                  >
                                    <img src={approver.signature} alt="Signature" className="h-10 max-w-[110px] object-contain block" />
                                  </button>
                                ) : approver.signature ? (
                                  <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700">{approver.signature}</span>
                                ) : null}

                                {hasChop && (
                                  <button
                                    type="button"
                                    title="Click to enlarge official seal"
                                    onClick={() => setPreviewZoomImage({ url: approver.chop, title: `${approver.name}'s Official Stamp` })}
                                    className="relative cursor-zoom-in hover:scale-105 transition bg-white p-0.5 rounded-full shadow-2xs border border-red-200 dark:border-red-900/50"
                                  >
                                    <img src={approver.chop} alt="Seal" className="h-11 w-11 object-contain rounded-full shadow-2xs block" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                          
                          {/* Right: Sign / Stamp Action Button */}
                          <div className="shrink-0 flex items-center justify-end sm:pl-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedApproverIndex(idx);
                                setIsSignatureModalOpen(true);
                              }}
                              className={`px-3 py-2 rounded-xl text-xs font-bold transition shadow-2xs hover:shadow-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                                isPending
                                  ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600'
                              }`}
                            >
                              <Stamp className="w-3.5 h-3.5" />
                              {isPending ? "Sign & Stamp" : "Update Sign"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {parseApprovers(project?.approvers).length === 0 && (
                      <div className="col-span-full text-slate-400 dark:text-slate-500 italic text-sm p-6 text-center bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl shadow-xs">
                        No approvers specified for this project.
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Table 1.2: Document Revision History Card */}
            <div className="bg-slate-50/40 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-700/80 rounded-2xl p-6 space-y-4 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <History className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                    <span>Table 1.2: Document Revision History</span>
                  </div>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Track version releases, descriptions of changes, and authoring approvals.</p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenAddRevision}
                  className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Revision Entry
                </button>
              </div>

              <div className="overflow-x-auto bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl shadow-xs">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-100 dark:border-slate-700 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      <th className="py-3 px-4 w-24">Version</th>
                      <th className="py-3 px-4">Description of Changes</th>
                      <th className="py-3 px-4 w-32">Date</th>
                      <th className="py-3 px-4 w-40">Approved By</th>
                      <th className="py-3 px-4 w-32">Revised By</th>
                      <th className="py-3 px-3 w-20 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 dark:divide-slate-700">
                    {revisionHistory.map((rev, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/40 transition">
                        <td className="py-3.5 px-4 font-bold font-mono text-indigo-600 dark:text-indigo-400">{rev.version}</td>
                        <td className="py-3.5 px-4 text-slate-800 dark:text-slate-100 font-medium leading-relaxed">{rev.description}</td>
                        <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 font-mono text-xs">{rev.date || '-'}</td>
                        <td className="py-3.5 px-4 text-slate-700 dark:text-slate-200 font-semibold">{rev.approvedBy || '-'}</td>
                        <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{rev.revisedBy || '-'}</td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEditRevision(idx)}
                              className="p-1 text-slate-400 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 rounded hover:bg-indigo-50 dark:hover:bg-slate-700 transition cursor-pointer"
                              title="Edit Revision"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRevision(idx)}
                              className="p-1 text-slate-400 hover:text-red-600 dark:text-slate-400 dark:hover:text-rose-400 rounded hover:bg-red-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
                              title="Delete Revision"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {revisionHistory.length === 0 && (
                      <tr>
                        <td colSpan="6" className="text-center py-6 text-slate-400 dark:text-slate-500 italic">
                          No revisions recorded yet. Click "+ Add Revision Entry" to add one.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            </div>
          </div>
        )}

        {/* 1. Reference Tab (1.5.1 and 1.5.2) */}
        {(activeTab === 'Reference' || activeTab === 'Glossary & References') && (
          <div className="w-full h-full min-h-0 overflow-y-auto custom-scrollbar bg-white dark:bg-slate-900 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800 p-8 space-y-6 animate-fade-in-up transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  1.5 References
                </h2>
              </div>
            </div>

            {/* Sub-Tab Navigation Bar for References */}
            <div className="bg-slate-50 dark:bg-slate-800 border border-slate-150 dark:border-slate-700 p-1 rounded-2xl flex flex-wrap gap-1 w-full md:w-max">
              {[
                { id: 'compliance', label: '1.5.1 Compliance References', count: complianceList.length, icon: ShieldCheck },
                { id: 'guidance', label: '1.5.2 Guidance Documents', count: guidanceList.length, icon: BookOpen },
              ].map(sub => {
                const SubIcon = sub.icon;
                const isActive = (activeGlossarySubTab === 'guidance' && sub.id === 'guidance') || (activeGlossarySubTab !== 'guidance' && sub.id === 'compliance');
                return (
                  <button
                    key={sub.id}
                    onClick={() => {
                      setActiveGlossarySubTab(sub.id);
                      setGlossarySearchQuery('');
                    }}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                      isActive 
                        ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-100 dark:shadow-none' 
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <SubIcon className="w-3.5 h-3.5" />
                    <span>{sub.label}</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                      isActive 
                        ? 'bg-white/20 text-white' 
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}>
                      {sub.count}
                    </span>
                  </button>
                );
              })}
            </div>

{/* Section Guideline Content (Title removed, content preserved) */}
            <div className="bg-indigo-50/60 dark:bg-indigo-950/50 border border-indigo-200/70 dark:border-indigo-800/70 rounded-2xl py-2.5 px-4 flex items-center gap-3.5 text-xs text-indigo-950 dark:text-indigo-100 leading-relaxed shadow-xs">
              <div className="p-2 bg-indigo-100 dark:bg-indigo-900/80 border border-indigo-200 dark:border-indigo-700 rounded-xl text-indigo-700 dark:text-indigo-300 shadow-2xs flex items-center justify-center shrink-0">
                <Info className="w-4 h-4" />
              </div>
              <p className="font-medium text-slate-700 dark:text-slate-200 text-xs m-0">
                {activeGlossarySubTab === 'guidance' 
                  ? "Provides references for standards guidance, guidelines, or non-mandatory reference documents."
                  : "Provides references for compliance with regulations, industry standards, or guidelines."}
              </p>
            </div>

            {/* Filter Search Bar & Add Button */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder={`Search ${activeGlossarySubTab === 'guidance' ? 'guidance documents' : 'references'}...`}
                  value={glossarySearchQuery}
                  onChange={(e) => setGlossarySearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 outline-none transition-all font-medium text-slate-800 dark:text-white"
                />
              </div>
              
              <button 
                onClick={() => handleOpenAddEntryModal(activeGlossarySubTab === 'guidance' ? 'guidance' : 'compliance')}
                className="flex items-center justify-center gap-1.5 px-4.5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-xs hover:shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{activeGlossarySubTab === 'guidance' ? 'Add Guidance Document' : 'Add Reference'}</span>
              </button>
            </div>

            {/* Table Card */}
            <div className="border border-slate-150 dark:border-slate-700 rounded-2xl bg-white dark:bg-slate-800/80 shadow-sm overflow-hidden">
              <div className="grid grid-cols-12 gap-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/60 dark:bg-slate-900/70 px-5 py-3.5 border-b border-slate-100 dark:border-slate-700">
                {activeGlossarySubTab === 'guidance' ? (
                  <>
                    <div className="col-span-5">Guidance ID / Document</div>
                    <div className="col-span-6">Guidance Title / Source</div>
                  </>
                ) : (
                  <>
                    <div className="col-span-5">References</div>
                    <div className="col-span-6">Title / Description</div>
                  </>
                )}
                <div className="col-span-1 text-center">Action</div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-700 p-2 max-h-[500px] overflow-y-auto">
                {activeGlossarySubTab === 'guidance' ? (
                  guidanceList.filter(item => 
                    (item.guidanceId || '').toLowerCase().includes(glossarySearchQuery.toLowerCase()) ||
                    (item.title || '').toLowerCase().includes(glossarySearchQuery.toLowerCase())
                  ).map((item) => (
                    <div key={item.id} className="grid grid-cols-12 gap-3 items-start p-2.5 transition hover:bg-slate-50/50 dark:hover:bg-slate-700/40 rounded-xl">
                      <div className="col-span-5">
                        <textarea 
                          rows={2}
                          value={item.guidanceId} 
                          onChange={e => updateGuidance(item.id, 'guidanceId', e.target.value)} 
                          placeholder="e.g. HTG Spec" 
                          className="w-full border border-slate-200 dark:border-slate-600/80 rounded-xl p-2.5 text-xs bg-slate-50/30 dark:bg-slate-900 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 outline-none font-semibold text-slate-800 dark:text-slate-100 transition-all resize-y min-h-[44px] whitespace-normal break-words leading-relaxed"
                        />
                      </div>
                      <div className="col-span-6">
                        <textarea 
                          rows={2}
                          value={item.title} 
                          onChange={e => updateGuidance(item.id, 'title', e.target.value)} 
                          placeholder="Title / Source" 
                          className="w-full border border-slate-200 dark:border-slate-600/80 rounded-xl p-2.5 text-xs bg-slate-50/30 dark:bg-slate-900 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 outline-none text-slate-700 dark:text-slate-300 transition-all resize-y min-h-[44px] whitespace-normal break-words leading-relaxed"
                        />
                      </div>
                      <div className="col-span-1 flex justify-center pt-2">
                        <button 
                          onClick={() => deleteGuidanceRow(item.id)} 
                          className="bg-red-50 hover:bg-red-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/50 text-red-600 dark:text-rose-400 p-2.5 rounded-xl transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  complianceList.filter(item => 
                    (item.standardId || '').toLowerCase().includes(glossarySearchQuery.toLowerCase()) ||
                    (item.title || '').toLowerCase().includes(glossarySearchQuery.toLowerCase())
                  ).map((item) => (
                    <div key={item.id} className="grid grid-cols-12 gap-3 items-start p-2.5 transition hover:bg-slate-50/50 dark:hover:bg-slate-700/40 rounded-xl">
                      <div className="col-span-5">
                        <textarea 
                          rows={2}
                          value={item.standardId} 
                          onChange={e => updateCompliance(item.id, 'standardId', e.target.value)} 
                          placeholder="e.g. ISO 13482, IEEE Std 1872, or EU AI Act" 
                          className="w-full border border-slate-200 dark:border-slate-600/80 rounded-xl p-2.5 text-xs bg-slate-50/30 dark:bg-slate-900 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 outline-none font-semibold text-slate-800 dark:text-slate-100 transition-all resize-y min-h-[44px] whitespace-normal break-words leading-relaxed"
                        />
                      </div>
                      <div className="col-span-6">
                        <textarea 
                          rows={2}
                          value={item.title} 
                          onChange={e => updateCompliance(item.id, 'title', e.target.value)} 
                          placeholder="Reference Title or Description" 
                          className="w-full border border-slate-200 dark:border-slate-600/80 rounded-xl p-2.5 text-xs bg-slate-50/30 dark:bg-slate-900 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 outline-none text-slate-700 dark:text-slate-300 transition-all resize-y min-h-[44px] whitespace-normal break-words leading-relaxed"
                        />
                      </div>
                      <div className="col-span-1 flex justify-center pt-2">
                        <button 
                          onClick={() => deleteComplianceRow(item.id)} 
                          className="bg-red-50 hover:bg-red-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/50 text-red-600 dark:text-rose-400 p-2.5 rounded-xl transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}

                {((activeGlossarySubTab === 'guidance' && guidanceList.filter(item => 
                    (item.guidanceId || '').toLowerCase().includes(glossarySearchQuery.toLowerCase()) ||
                    (item.title || '').toLowerCase().includes(glossarySearchQuery.toLowerCase())
                  ).length === 0) ||
                  (activeGlossarySubTab !== 'guidance' && complianceList.filter(item => 
                    (item.standardId || '').toLowerCase().includes(glossarySearchQuery.toLowerCase()) ||
                    (item.title || '').toLowerCase().includes(glossarySearchQuery.toLowerCase())
                  ).length === 0)) && (
                  <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                    <div className="w-12 h-12 rounded-full bg-slate-50 dark:bg-slate-700 border border-slate-100 dark:border-slate-600 flex items-center justify-center text-slate-400 mb-3">
                      <Search className="w-5 h-5" />
                    </div>
                    <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">No matching references found</div>
                    <p className="text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
                      {glossarySearchQuery 
                        ? "Try adjusting your search criteria or clear the query to see all results." 
                        : "No entries yet. Click the button above to add a reference."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. Terms & Definitions Tab (1.6) */}
        {activeTab === 'Terms & Definitions' && (
          <div className="w-full h-full min-h-0 overflow-y-auto custom-scrollbar bg-white dark:bg-slate-900 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800 p-8 space-y-6 animate-fade-in-up transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  1.6 Terms & Definitions
                </h2>
              </div>
            </div>

{/* Section Guideline Content (Title removed, content preserved) */}
            <div className="bg-indigo-50/60 dark:bg-indigo-950/50 border border-indigo-200/70 dark:border-indigo-800/70 rounded-2xl py-2.5 px-4 flex items-center gap-3.5 text-xs text-indigo-950 dark:text-indigo-100 leading-relaxed shadow-xs">
              <div className="p-2 bg-indigo-100 dark:bg-indigo-900/80 border border-indigo-200 dark:border-indigo-700 rounded-xl text-indigo-700 dark:text-indigo-300 shadow-2xs flex items-center justify-center shrink-0">
                <Info className="w-4 h-4" />
              </div>
              <p className="font-medium text-slate-700 dark:text-slate-200 text-xs m-0">
                {guidelinesDB["Terms and Definitions"] || "Define terminology specific to the humanoid system."}
              </p>
            </div>

            {/* Filter Search Bar & Add Button */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search terms & definitions..."
                  value={glossarySearchQuery}
                  onChange={(e) => setGlossarySearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 outline-none transition-all font-medium text-slate-800 dark:text-white"
                />
              </div>
              
              <button 
                onClick={() => handleOpenAddEntryModal('term')}
                className="flex items-center justify-center gap-1.5 px-4.5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-xs hover:shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Term Definition</span>
              </button>
            </div>

            {/* Table Card */}
            <div className="border border-slate-150 dark:border-slate-700 rounded-2xl bg-white dark:bg-slate-800/80 shadow-sm overflow-hidden">
              <div className="grid grid-cols-12 gap-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/60 dark:bg-slate-900/70 px-5 py-3.5 border-b border-slate-100 dark:border-slate-700">
                <div className="col-span-4">Term / Keyword</div>
                <div className="col-span-7">Definition / Explanation</div>
                <div className="col-span-1 text-center">Action</div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-700 p-2 max-h-[500px] overflow-y-auto">
                {glossaryList.filter(item => 
                  (item.term || '').toLowerCase().includes(glossarySearchQuery.toLowerCase()) ||
                  (item.definition || '').toLowerCase().includes(glossarySearchQuery.toLowerCase())
                ).map((item) => (
                  <div key={item.id} className="grid grid-cols-12 gap-3 items-start p-2.5 transition hover:bg-slate-50/50 dark:hover:bg-slate-700/40 rounded-xl">
                    <div className="col-span-4">
                      <textarea 
                        rows={2}
                        value={item.term} 
                        onChange={e => updateGlossary(item.id, 'term', e.target.value)} 
                        placeholder="e.g. SLAM" 
                        className="w-full border border-slate-200 dark:border-slate-600/80 rounded-xl p-2.5 text-xs bg-slate-50/30 dark:bg-slate-900 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 outline-none font-semibold text-slate-800 dark:text-slate-100 transition-all resize-y min-h-[44px] whitespace-normal break-words leading-relaxed"
                      />
                    </div>
                    <div className="col-span-7">
                      <textarea 
                        rows={2}
                        value={item.definition} 
                        onChange={e => updateGlossary(item.id, 'definition', e.target.value)} 
                        placeholder="Definition / Explanation" 
                        className="w-full border border-slate-200 dark:border-slate-600/80 rounded-xl p-2.5 text-xs bg-slate-50/30 dark:bg-slate-900 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 outline-none text-slate-700 dark:text-slate-300 transition-all resize-y min-h-[44px] whitespace-normal break-words leading-relaxed"
                      />
                    </div>
                    <div className="col-span-1 flex justify-center pt-2">
                      <button 
                        onClick={() => deleteGlossaryRow(item.id)} 
                        className="bg-red-50 hover:bg-red-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/50 text-red-600 dark:text-rose-400 p-2.5 rounded-xl transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {glossaryList.filter(item => 
                  (item.term || '').toLowerCase().includes(glossarySearchQuery.toLowerCase()) ||
                  (item.definition || '').toLowerCase().includes(glossarySearchQuery.toLowerCase())
                ).length === 0 && (
                  <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                    <div className="w-12 h-12 rounded-full bg-slate-50 dark:bg-slate-700 border border-slate-100 dark:border-slate-600 flex items-center justify-center text-slate-400 mb-3">
                      <Search className="w-5 h-5" />
                    </div>
                    <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">No matching terms found</div>
                    <p className="text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
                      {glossarySearchQuery 
                        ? "Try adjusting your search criteria or clear the query to see all results." 
                        : "No terms defined yet. Click the button above to define your first term."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 3. Acronyms & Abbreviations Tab (1.7) */}
        {activeTab === 'Acronyms & Abbreviations' && (
          <div className="w-full h-full min-h-0 overflow-y-auto custom-scrollbar bg-white dark:bg-slate-900 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800 p-8 space-y-6 animate-fade-in-up transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight flex items-center gap-2">
                  <Tag className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  1.7 Acronyms & Abbreviations
                </h2>
              </div>
            </div>

{/* Section Guideline Content (Title removed, content preserved) */}
            <div className="bg-indigo-50/60 dark:bg-indigo-950/50 border border-indigo-200/70 dark:border-indigo-800/70 rounded-2xl py-2.5 px-4 flex items-center gap-3.5 text-xs text-indigo-950 dark:text-indigo-100 leading-relaxed shadow-xs">
              <div className="p-2 bg-indigo-100 dark:bg-indigo-900/80 border border-indigo-200 dark:border-indigo-700 rounded-xl text-indigo-700 dark:text-indigo-300 shadow-2xs flex items-center justify-center shrink-0">
                <Info className="w-4 h-4" />
              </div>
              <p className="font-medium text-slate-700 dark:text-slate-200 text-xs m-0">
                {guidelinesDB["Acronyms and Abbreviations"] || "Define acronyms and abbreviations specific to the humanoid system."}
              </p>
            </div>

            {/* Filter Search Bar & Add Button */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search acronyms & abbreviations..."
                  value={glossarySearchQuery}
                  onChange={(e) => setGlossarySearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-50/50 dark:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 outline-none transition-all font-medium text-slate-800 dark:text-white"
                />
              </div>
              
              <button 
                onClick={() => handleOpenAddEntryModal('acronym')}
                className="flex items-center justify-center gap-1.5 px-4.5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-xs hover:shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Acronym Definition</span>
              </button>
            </div>

            {/* Table Card */}
            <div className="border border-slate-150 dark:border-slate-700 rounded-2xl bg-white dark:bg-slate-800/80 shadow-sm overflow-hidden">
              <div className="grid grid-cols-12 gap-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/60 dark:bg-slate-900/70 px-5 py-3.5 border-b border-slate-100 dark:border-slate-700">
                <div className="col-span-4">Acronym / Abbreviation</div>
                <div className="col-span-7">Full Meaning</div>
                <div className="col-span-1 text-center">Action</div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-700 p-2 max-h-[500px] overflow-y-auto">
                {acronymsList.filter(item => 
                  (item.acronym || '').toLowerCase().includes(glossarySearchQuery.toLowerCase()) ||
                  (item.definition || '').toLowerCase().includes(glossarySearchQuery.toLowerCase())
                ).map((item) => (
                  <div key={item.id} className="grid grid-cols-12 gap-3 items-start p-2.5 transition hover:bg-slate-50/50 dark:hover:bg-slate-700/40 rounded-xl">
                    <div className="col-span-4">
                      <textarea 
                        rows={2}
                        value={item.acronym} 
                        onChange={e => updateAcronym(item.id, 'acronym', e.target.value)} 
                        placeholder="e.g. HRI" 
                        className="w-full border border-slate-200 dark:border-slate-600/80 rounded-xl p-2.5 text-xs bg-slate-50/30 dark:bg-slate-900 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 outline-none font-semibold text-slate-800 dark:text-slate-100 transition-all resize-y min-h-[44px] whitespace-normal break-words leading-relaxed"
                      />
                    </div>
                    <div className="col-span-7">
                      <textarea 
                        rows={2}
                        value={item.definition} 
                        onChange={e => updateAcronym(item.id, 'definition', e.target.value)} 
                        placeholder="Full Meaning / Definition" 
                        className="w-full border border-slate-200 dark:border-slate-600/80 rounded-xl p-2.5 text-xs bg-slate-50/30 dark:bg-slate-900 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 outline-none text-slate-700 dark:text-slate-300 transition-all resize-y min-h-[44px] whitespace-normal break-words leading-relaxed"
                      />
                    </div>
                    <div className="col-span-1 flex justify-center pt-2">
                      <button 
                        onClick={() => deleteAcronymRow(item.id)} 
                        className="bg-red-50 hover:bg-red-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/50 text-red-600 dark:text-rose-400 p-2.5 rounded-xl transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {acronymsList.filter(item => 
                  (item.acronym || '').toLowerCase().includes(glossarySearchQuery.toLowerCase()) ||
                  (item.definition || '').toLowerCase().includes(glossarySearchQuery.toLowerCase())
                ).length === 0 && (
                  <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                    <div className="w-12 h-12 rounded-full bg-slate-50 dark:bg-slate-700 border border-slate-100 dark:border-slate-600 flex items-center justify-center text-slate-400 mb-3">
                      <Search className="w-5 h-5" />
                    </div>
                    <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">No matching acronyms found</div>
                    <p className="text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
                      {glossarySearchQuery 
                        ? "Try adjusting your search criteria or clear the query to see all results." 
                        : "No acronyms defined yet. Click the button above to define your first acronym."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'Generate Document' && (
          <div className="w-full h-full min-h-0 overflow-y-auto custom-scrollbar bg-white dark:bg-slate-900 rounded-2xl shadow-xs border border-slate-200/90 dark:border-slate-800 p-8 space-y-8 animate-fade-in-up transition-colors">
            {/* Top Title & Header */}
            <div className="border-b border-slate-150 dark:border-slate-800 pb-6">
              <div>
                <h2 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800 flex items-center justify-center">
                    <FileDown className="w-5 h-5" />
                  </div>
                  Compile &amp; Export Software Requirements Specification
                </h2>
              </div>
            </div>
            
            {/* Section 1: Choose Requirement Specifications */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs flex items-center justify-center font-mono">1</span>
                    Select Specification Modules to Include
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Choose which requirement layers should be compiled into the final document.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                {(!project?.selectedReqTypes || project.selectedReqTypes.some(t => t.toLowerCase().includes('business'))) && (
                  <label className={`flex items-center gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
                    exportOptions.BusinessRS 
                      ? 'bg-blue-50/60 dark:bg-blue-950/50 border-blue-400 dark:border-blue-600 text-blue-950 dark:text-blue-200 font-bold shadow-2xs' 
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 opacity-60 hover:opacity-100 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}>
                    <input 
                      type="checkbox" 
                      checked={exportOptions.BusinessRS} 
                      onChange={(e) => setExportOptions({ ...exportOptions, BusinessRS: e.target.checked })}
                      className="w-4 h-4 text-blue-600 rounded border-slate-300 dark:border-slate-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <span className="text-sm font-bold">BusinessRS</span>
                  </label>
                )}

                {(!project?.selectedReqTypes || project.selectedReqTypes.some(t => t.toLowerCase().includes('stakeholder'))) && (
                  <label className={`flex items-center gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
                    exportOptions.StakeholderRS 
                      ? 'bg-indigo-50/60 dark:bg-indigo-950/50 border-indigo-400 dark:border-indigo-600 text-indigo-950 dark:text-indigo-200 font-bold shadow-2xs' 
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 opacity-60 hover:opacity-100 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}>
                    <input 
                      type="checkbox" 
                      checked={exportOptions.StakeholderRS} 
                      onChange={(e) => setExportOptions({ ...exportOptions, StakeholderRS: e.target.checked })}
                      className="w-4 h-4 text-indigo-600 rounded border-slate-300 dark:border-slate-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <span className="text-sm font-bold">StakeholderRS</span>
                  </label>
                )}

                {(!project?.selectedReqTypes || project.selectedReqTypes.some(t => t.toLowerCase().includes('system'))) && (
                  <label className={`flex items-center gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
                    exportOptions.SystemRS 
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/50 border-emerald-400 dark:border-emerald-600 text-emerald-950 dark:text-emerald-200 font-bold shadow-2xs' 
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 opacity-60 hover:opacity-100 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}>
                    <input 
                      type="checkbox" 
                      checked={exportOptions.SystemRS} 
                      onChange={(e) => setExportOptions({ ...exportOptions, SystemRS: e.target.checked })}
                      className="w-4 h-4 text-emerald-600 rounded border-slate-300 dark:border-slate-600 focus:ring-emerald-500 cursor-pointer"
                    />
                    <span className="text-sm font-bold">SystemRS</span>
                  </label>
                )}

                {(!project?.selectedReqTypes || project.selectedReqTypes.some(t => t.toLowerCase().includes('software'))) && (
                  <label className={`flex items-center gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
                    exportOptions.SoftwareRS 
                      ? 'bg-purple-50/60 dark:bg-purple-950/50 border-purple-400 dark:border-purple-600 text-purple-950 dark:text-purple-200 font-bold shadow-2xs' 
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 opacity-60 hover:opacity-100 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}>
                    <input 
                      type="checkbox" 
                      checked={exportOptions.SoftwareRS} 
                      onChange={(e) => setExportOptions({ ...exportOptions, SoftwareRS: e.target.checked })}
                      className="w-4 h-4 text-purple-600 rounded border-slate-300 dark:border-slate-600 focus:ring-purple-500 cursor-pointer"
                    />
                    <span className="text-sm font-bold">SoftwareRS</span>
                  </label>
                )}
              </div>

              {/* Consecutive Chapter Renumbering Option (UAT-22 Fix) */}
              <div className="pt-3 border-t border-slate-200/80 dark:border-slate-700/80">
                <label className="flex items-start gap-2.5 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={exportOptions.renumberConsecutively}
                    onChange={(e) => setExportOptions({ ...exportOptions, renumberConsecutively: e.target.checked })}
                    className="w-4 h-4 text-indigo-600 rounded border-slate-300 dark:border-slate-600 focus:ring-indigo-500 cursor-pointer mt-0.5"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      Renumber chapters consecutively when modules are excluded
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Eliminates chapter gaps in exported Word and PDF documents (e.g., if StakeholderRS is omitted, SystemRS becomes Chapter 4 and SoftwareRS becomes Chapter 5).
                    </p>
                  </div>
                </label>
              </div>
            </div>

            {/* Section 2: Template Conformance & Completeness Audit */}
            <div className="bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200/80 dark:border-slate-700 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-indigo-100/70 dark:bg-indigo-950 border border-indigo-200 dark:border-indigo-800 rounded-lg text-indigo-700 dark:text-indigo-300">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                      Humanoid-ReqSpec-Template Conformance Audit
                    </h3>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      templateAuditMetrics.blankList.length === 0 && templateAuditMetrics.disabledList.length === 0
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        : templateAuditMetrics.blankList.length === 0
                        ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                        : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                    }`}>
                      {templateAuditMetrics.conformanceScore}% Template Conformance
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Automated verification against the official Humanoid-ReqSpec-Template. Highlights disabled sections and unfilled blank sections.
                  </p>
                </div>
              </div>

              {/* Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Template Sections</div>
                  <div className="text-base font-bold text-slate-900 dark:text-white mt-1">{templateAuditMetrics.totalCount}</div>
                  <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">Across modules</div>
                </div>

                <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Completed</div>
                  <div className="text-base font-bold text-emerald-600 dark:text-emerald-400 mt-1">{templateAuditMetrics.completedList.length}</div>
                  <div className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 mt-0.5 font-medium truncate">Marked Done</div>
                </div>

                <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Blank / Incomplete</div>
                  <div className={`text-base font-bold mt-1 ${templateAuditMetrics.blankList.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-700 dark:text-slate-300'}`}>{templateAuditMetrics.blankList.length}</div>
                  <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">No requirements</div>
                </div>

                <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Disabled</div>
                  <div className="text-base font-bold text-purple-600 dark:text-purple-400 mt-1">{templateAuditMetrics.disabledList.length}</div>
                  <div className="text-[10px] text-purple-600/80 dark:text-purple-400/80 mt-0.5 font-medium truncate">Excluded</div>
                </div>

                <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">RTM Orphan Links</div>
                  <div className={`text-base font-bold mt-1 ${exportQualityDiagnostics.orphanList.length + exportQualityDiagnostics.brokenList.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {exportQualityDiagnostics.orphanList.length + exportQualityDiagnostics.brokenList.length}
                  </div>
                  <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                    {exportQualityDiagnostics.orphanList.length + exportQualityDiagnostics.brokenList.length > 0 ? 'Missing parent' : 'All linked'}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Level Mismatches</div>
                  <div className={`text-base font-bold mt-1 ${exportQualityDiagnostics.levelFitIssues.length > 0 ? 'text-purple-600 dark:text-purple-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {exportQualityDiagnostics.levelFitIssues.length}
                  </div>
                  <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                    {exportQualityDiagnostics.levelFitIssues.length > 0 ? 'Wrong level' : 'All levels fit'}
                  </div>
                </div>
              </div>

              {/* Disabled Sections List */}
              {templateAuditMetrics.disabledList.length > 0 && (
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-white">
                    <Ban className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span>Disabled Template Sections ({templateAuditMetrics.disabledList.length})</span>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-700 max-h-48 overflow-y-auto pr-1">
                    {templateAuditMetrics.disabledList.map(item => (
                      <div key={`${item.moduleKey}:${item.id}`} className="py-2 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-800 dark:text-white">{item.id} {item.title}</span>
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 ml-2 font-mono">({item.moduleKey})</span>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 italic mt-0.5">
                            &ldquo;{item.disabledReason || 'No reason specified'}&rdquo; &bull; Disabled by <strong className="text-slate-700 dark:text-slate-300">{item.disabledBy || 'Team Member'}</strong>
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            setActiveTab(formatTabName(item.moduleKey));
                            setActiveSectionId(item.id);
                            setViewMode('editor');
                          }}
                          className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 font-semibold shrink-0 cursor-pointer"
                        >
                          Inspect Section &rarr;
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Blank Sections Warning */}
              {templateAuditMetrics.blankList.length > 0 && (
                <div className="bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>Template Deviation Warning: Blank Sections ({templateAuditMetrics.blankList.length})</span>
                  </div>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                    The following sections from the official template are currently enabled but contain no descriptive content or requirements. Consider adding content or disabling them with rationale before finalizing your export.
                  </p>
                  <div className="divide-y divide-amber-200/60 dark:divide-amber-900/40 max-h-48 overflow-y-auto pr-1 bg-white/70 dark:bg-slate-900/60 rounded-lg p-2.5 border border-amber-200/50 dark:border-amber-900/50">
                    {templateAuditMetrics.blankList.map(item => (
                      <div key={`${item.moduleKey}:${item.id}`} className="py-1.5 text-xs flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          <strong>{item.id}</strong> {item.title} <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">({item.moduleKey})</span>
                        </span>
                        <button
                          onClick={() => {
                            setActiveTab(formatTabName(item.moduleKey));
                            setActiveSectionId(item.id);
                            setViewMode('editor');
                          }}
                          className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 font-bold shrink-0 cursor-pointer underline"
                        >
                          Fill Section &rarr;
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* RTM Traceability Gaps List */}
              {(exportQualityDiagnostics.orphanList.length > 0 || exportQualityDiagnostics.brokenList.length > 0) && (
                <div className="bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-900 dark:text-rose-200">
                    <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    <span>RTM Traceability Notice: Unlinked Requirements ({exportQualityDiagnostics.orphanList.length + exportQualityDiagnostics.brokenList.length})</span>
                  </div>
                  <p className="text-[11px] text-rose-800 dark:text-rose-300 leading-relaxed">
                    The following requirements in Stakeholder, System, or Software specifications do not have a parent linkage in the Requirements Traceability Matrix (RTM). Exported documents will display unlinked gaps in Table 2.1.
                  </p>
                  <div className="divide-y divide-rose-200/60 dark:divide-rose-900/40 max-h-48 overflow-y-auto pr-1 bg-white/70 dark:bg-slate-900/60 rounded-lg p-2.5 border border-rose-200/50 dark:border-rose-900/50">
                    {exportQualityDiagnostics.orphanList.map(item => (
                      <div key={`orphan:${item._sectionId}:${item.reqId}`} className="py-2 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="truncate">
                          <span className="font-bold text-rose-700 dark:text-rose-400 font-mono">{item.reqId}</span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-2">Section {item._sectionId} ({item.moduleKey}):</span>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 italic truncate mt-0.5">
                            &ldquo;{(item.description || '').slice(0, 90)}&rdquo;
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            setActiveTab(formatTabName(item.moduleKey));
                            setActiveSectionId(item._sectionId);
                            setViewMode('editor');
                          }}
                          className="text-[11px] text-rose-700 dark:text-rose-400 hover:text-rose-900 dark:hover:text-rose-200 font-bold shrink-0 cursor-pointer underline"
                        >
                          Link in Section &rarr;
                        </button>
                      </div>
                    ))}
                    {exportQualityDiagnostics.brokenList.map(item => (
                      <div key={`broken:${item._sectionId}:${item.reqId}`} className="py-2 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-rose-700 dark:text-rose-400 font-mono">{item.reqId}</span>
                          <span className="text-[11px] text-rose-800 dark:text-rose-300 ml-2 font-medium">Broken Parent Reference: target &quot;{item.linkage}&quot; not found</span>
                        </div>
                        <button
                          onClick={() => {
                            setActiveTab(formatTabName(item.moduleKey));
                            setActiveSectionId(item._sectionId);
                            setViewMode('editor');
                          }}
                          className="text-[11px] text-rose-700 dark:text-rose-400 hover:text-rose-900 dark:hover:text-rose-200 font-bold shrink-0 cursor-pointer underline"
                        >
                          Fix Link &rarr;
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Requirement Specification Level Mismatches List */}
              {exportQualityDiagnostics.levelFitIssues.length > 0 && (
                <div className="bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-purple-900 dark:text-purple-200">
                    <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span>Requirement Specification Level Mismatches ({exportQualityDiagnostics.levelFitIssues.length})</span>
                  </div>
                  <p className="text-[11px] text-purple-800 dark:text-purple-300 leading-relaxed">
                    The following requirements are placed at the wrong specification level or span multiple abstraction levels (e.g. software algorithm inside a business section).
                  </p>
                  <div className="divide-y divide-purple-200/60 dark:divide-purple-900/40 max-h-48 overflow-y-auto pr-1 bg-white/70 dark:bg-slate-900/60 rounded-lg p-2.5 border border-purple-200/50 dark:border-purple-900/50">
                    {exportQualityDiagnostics.levelFitIssues.map(item => (
                      <div key={`levelfit:${item.sectionId}:${item.reqId}`} className="py-2 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <strong className="text-purple-700 dark:text-purple-300 font-mono">{item.reqId}</strong>
                            <span className="text-[10px] text-slate-500 font-mono">in Section {item.sectionId}</span>
                            {item.auditData?.suggestedLevel && (
                              <span className="text-[10px] font-bold text-purple-800 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/70 px-1.5 py-0.5 rounded">
                                &rarr; {item.auditData.suggestedLevel}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 italic mt-0.5">
                            &ldquo;{(item.description || '').slice(0, 90)}&rdquo;
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            handleNavigateToSection(item.sectionId);
                            if (typeof setCopilotInitialTab === 'function') setCopilotInitialTab('issues');
                            if (typeof setIsCopilotOpen === 'function') setIsCopilotOpen(true);
                          }}
                          className="text-[11px] text-purple-700 dark:text-purple-400 hover:text-purple-900 dark:hover:text-purple-200 font-bold shrink-0 cursor-pointer underline"
                        >
                          Review with AI &rarr;
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* All Compliant State */}
              {templateAuditMetrics.blankList.length === 0 && 
               templateAuditMetrics.disabledList.length === 0 && 
               exportQualityDiagnostics.orphanList.length === 0 && 
               exportQualityDiagnostics.brokenList.length === 0 && 
               exportQualityDiagnostics.levelFitIssues.length === 0 && (
                <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3.5 flex items-center gap-3 text-xs text-emerald-900 dark:text-emerald-200 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>All template sections are populated, RTM traceability links are complete, and IEEE 29148 specification levels are satisfied.</span>
                </div>
              )}
            </div>

            {/* Section 3: Page Setup & Typography Customization */}
            <div className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs flex items-center justify-center font-mono">3</span>
                  Document Page Setup &amp; Typography
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Customize page margins, standard font family, and base size prior to compiling your document.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* Margin Preset Card */}
                <div className="bg-slate-50/70 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-5 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Sliders className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                        Page Margins
                      </label>
                      <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950 px-2 py-0.5 rounded-md border border-indigo-100 dark:border-indigo-800">
                        {exportMarginPreset === 'normal' ? 'Word Default' : exportMarginPreset}
                      </span>
                    </div>
                    <select
                      value={exportMarginPreset}
                      onChange={(e) => setExportMarginPreset(e.target.value)}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl p-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none cursor-pointer transition shadow-2xs"
                    >
                      <option value="normal">Normal (1.0&quot; / 25.4 mm) - Standard Word</option>
                      <option value="narrow">Narrow (0.5&quot; / 12.7 mm)</option>
                      <option value="moderate">Moderate (1.0&quot; Top/Bottom, 0.75&quot; Sides)</option>
                      <option value="wide">Wide (1.0&quot; Top/Bottom, 2.0&quot; Sides)</option>
                    </select>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 font-mono leading-relaxed">
                    {exportMarginPreset === 'normal' && 'Top: 1.0" · Bottom: 1.0" · Left: 1.0" · Right: 1.0"'}
                    {exportMarginPreset === 'narrow' && 'Top: 0.5" · Bottom: 0.5" · Left: 0.5" · Right: 0.5"'}
                    {exportMarginPreset === 'moderate' && 'Top: 1.0" · Bottom: 1.0" · Left: 0.75" · Right: 0.75"'}
                    {exportMarginPreset === 'wide' && 'Top: 1.0" · Bottom: 1.0" · Left: 2.0" · Right: 2.0"'}
                  </div>
                </div>

                {/* Base Font Size Card with Live Preview */}
                <div className="bg-slate-50/70 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-5 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Type className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                        Base Font Size
                      </label>
                      <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950 px-2 py-0.5 rounded-md border border-indigo-100 dark:border-indigo-800">
                        {exportFontSize} pt Body
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { size: 10, label: '10 pt', desc: 'Compact' },
                        { size: 11, label: '11 pt', desc: 'Word Default' },
                        { size: 12, label: '12 pt', desc: 'Large' },
                      ].map((item) => (
                        <button
                          key={item.size}
                          type="button"
                          onClick={() => setExportFontSize(item.size)}
                          className={`p-2 rounded-xl border text-center transition cursor-pointer flex flex-col items-center justify-center ${
                            exportFontSize === item.size
                              ? 'bg-indigo-50 dark:bg-indigo-950 border-indigo-600 dark:border-indigo-500 text-indigo-900 dark:text-indigo-200 font-bold shadow-2xs'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium'
                          }`}
                        >
                          <span className="text-xs font-bold">{item.label}</span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2 bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 transition-all">
                    <div 
                      className="text-slate-900 dark:text-slate-100 font-normal leading-snug break-words"
                      style={{ 
                        fontSize: `${exportFontSize}pt`,
                        fontFamily: exportFontFamily === 'Times New Roman' ? "'Times New Roman', Times, serif" :
                                    exportFontFamily === 'Arial' ? "Arial, Helvetica, sans-serif" :
                                    exportFontFamily === 'Segoe UI' ? "'Segoe UI', Tahoma, sans-serif" :
                                    exportFontFamily === 'Georgia' ? "Georgia, serif" :
                                    "Calibri, 'Segoe UI', Arial, sans-serif"
                      }}
                    >
                      Sample {exportFontSize} pt: Humanoid shall balance on rough surfaces.
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium pt-1 border-t border-slate-100 dark:border-slate-800">
                      {exportFontSize === 11 
                        ? '✓ Standard 11 pt default matching formal IEEE / Word documents' 
                        : `Scales all headings, body text, and tables relative to ${exportFontSize} pt`}
                    </div>
                  </div>
                </div>

                {/* Font Family Card */}
                <div className="bg-slate-50/70 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-5 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                        <BookOpen className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                        Font Family
                      </label>
                      <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950 px-2 py-0.5 rounded-md border border-indigo-100 dark:border-indigo-800">
                        {exportFontFamily}
                      </span>
                    </div>
                    <select
                      value={exportFontFamily}
                      onChange={(e) => setExportFontFamily(e.target.value)}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl p-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none cursor-pointer transition shadow-2xs"
                    >
                      <option value="Calibri">Calibri (Modern Word Default)</option>
                      <option value="Times New Roman">Times New Roman (Academic / Formal)</option>
                      <option value="Arial">Arial (Clean Sans-Serif)</option>
                      <option value="Segoe UI">Segoe UI (Contemporary Technical)</option>
                      <option value="Georgia">Georgia (Executive Serif)</option>
                    </select>
                  </div>
                  <div 
                    className="text-xs text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 truncate font-normal"
                    style={{
                      fontFamily: exportFontFamily === 'Times New Roman' ? "'Times New Roman', Times, serif" :
                                  exportFontFamily === 'Arial' ? "Arial, Helvetica, sans-serif" :
                                  exportFontFamily === 'Segoe UI' ? "'Segoe UI', Tahoma, sans-serif" :
                                  exportFontFamily === 'Georgia' ? "Georgia, serif" :
                                  "Calibri, 'Segoe UI', Arial, sans-serif"
                    }}
                  >
                    Sample: Humanoid Robotics Requirements Specification
                  </div>
                </div>
              </div>
            </div>

            {/* Active Settings Summary Banner (Moved Upward before Download Document) */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-5 py-3.5 rounded-2xl shadow-2xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-slate-900 dark:text-white">Configuration Applied:</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {exportMarginPreset === 'normal' ? 'Normal Margins (1.0")' : exportMarginPreset.charAt(0).toUpperCase() + exportMarginPreset.slice(1) + ' Margins'}
                  {' · '}
                  {exportFontSize} pt Base Font
                  {' · '}
                  {exportFontFamily}
                </span>
              </div>
              <div className="text-xs text-blue-700 dark:text-blue-300 font-semibold flex items-center gap-1.5 bg-blue-50 dark:bg-blue-950/60 px-3 py-1 rounded-full border border-blue-200 dark:border-blue-800">
                <span>✓</span> Formats synchronized across PDF, DOCX &amp; Print
              </div>
            </div>

            {/* Section 4: Export Actions */}
            <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs flex items-center justify-center font-mono">4</span>
                  Export Document
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Select your desired output format. All settings above will be applied immediately.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Instant PDF Card */}
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border-2 border-emerald-400 dark:border-emerald-500 transition-all shadow-xs flex flex-col justify-between space-y-4 group relative overflow-hidden">
                  <div className="absolute top-2.5 right-2.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-700">
                    ⚡ Recommended
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-800/80 flex items-center justify-center">
                      <Printer className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">Instant PDF / Print</div>
                    </div>
                  </div>
                  <button 
                    onClick={handlePrintPdf}
                    onMouseEnter={() => {
                      fetch('https://humanoidreqspecapp.onrender.com/api/exports/warmup').catch(() => {});
                      fetch('/api/exports/warmup').catch(() => {});
                    }}
                    disabled={printingPdf}
                    className={`w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-xs transition duration-200 cursor-pointer shadow-2xs hover:shadow-xs flex items-center justify-center gap-2 ${printingPdf ? 'opacity-75 cursor-wait' : ''}`}
                  >
                    {printingPdf ? (
                      <>
                        <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent"></div>
                        Opening Dialog...
                      </>
                    ) : (
                      <>Print / Save as PDF</>
                    )}
                  </button>
                </div>

                {/* Word DOCX Card */}
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 transition-all shadow-2xs hover:shadow-xs flex flex-col justify-between space-y-4 group">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800/80 flex items-center justify-center">
                      <FileCode className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">Word Document</div>
                    </div>
                  </div>
                  <button 
                    onClick={handleExportDocx}
                    onMouseEnter={() => {
                      fetch('https://humanoidreqspecapp.onrender.com/api/exports/warmup').catch(() => {});
                      fetch('/api/exports/warmup').catch(() => {});
                    }}
                    disabled={exportingDocx}
                    className={`w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg text-xs transition duration-200 cursor-pointer shadow-2xs hover:shadow-xs flex items-center justify-center gap-2 ${exportingDocx ? 'opacity-75 cursor-wait' : ''}`}
                  >
                    {exportingDocx ? (
                      <>
                        <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent"></div>
                        Generating Word Document...
                      </>
                    ) : (
                      <>Download .docx</>
                    )}
                  </button>
                </div>

                {/* PDF File Card */}
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-red-400 dark:hover:border-red-500 transition-all shadow-2xs hover:shadow-xs flex flex-col justify-between space-y-4 group">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-rose-950/60 text-red-600 dark:text-rose-400 border border-red-100 dark:border-rose-800/80 flex items-center justify-center">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">PDF File</div>
                    </div>
                  </div>
                  <button 
                    onClick={handleExportPdf}
                    onMouseEnter={() => {
                      fetch('https://humanoidreqspecapp.onrender.com/api/exports/warmup').catch(() => {});
                      fetch('/api/exports/warmup').catch(() => {});
                    }}
                    disabled={exportingPdf}
                    className={`w-full py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg text-xs transition duration-200 cursor-pointer shadow-2xs hover:shadow-xs flex items-center justify-center gap-2 ${exportingPdf ? 'opacity-75 cursor-wait' : ''}`}
                  >
                    {exportingPdf ? (
                      <>
                        <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent"></div>
                        Compiling PDF Document...
                      </>
                    ) : (
                      <>Download .pdf</>
                    )}
                  </button>
                </div>
              </div>
            </div>

          </div>
        )}

        {activeTab === 'RTM Matrix' && (
          <div className="w-full h-full min-h-0 overflow-y-auto custom-scrollbar bg-white dark:bg-slate-900 rounded-[20px] shadow-sm border border-slate-100 dark:border-slate-800 p-8 pb-14 space-y-6 transition-colors">
            <TraceabilityMatrix 
              projectBlocks={projectBlocks} 
              project={project}
              docMeta={docMeta}
              projectName={project?.name || project?.project_name}
              onNavigateToSection={(sectionId) => {
                let targetTab = null;
                for (const key of Object.keys(projectBlocks)) {
                  if (projectBlocks[key]?.some(b => b.id === sectionId)) {
                    targetTab = key;
                    break;
                  }
                }
                if (targetTab) {
                  setActiveTab(formatTabName(targetTab));
                  setActiveSectionId(sectionId);
                  setViewMode('editor');
                }
              }} 
              onUpdateRequirementLinkage={handleUpdateRequirementLinkage}
              onSeedHtgMatrix={handleSeedHtgMatrix}
              onOpenHandbook={handleOpenHandbook}
            />
          </div>
        )}

        {reqTabs.includes(activeTab) && (
          <>
            {/* Left Sidebar Table of Contents */}
            <div className="w-1/4 h-full min-h-0 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-[20px] shadow-sm p-4 flex flex-col overflow-hidden relative transition-colors">
              <div className="flex-shrink-0">
                <h3 className="text-base font-bold text-slate-800 dark:text-white mb-2.5 tracking-tight truncate">
                  {activeTab === 'BusinessRS' ? 'Business Requirement Specification' : activeTab}
                </h3>

                {/* Quick Section Search Filter */}
                <div className="relative mb-3">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={sectionSearchQuery}
                    onChange={(e) => setSectionSearchQuery(e.target.value)}
                    placeholder="Filter sections..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-7 py-1.5 text-xs text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                  />
                  {sectionSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setSectionSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs p-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Section Completion Progress Indicator */}
                {(() => {
                  const totalActiveSecs = processedTabBlocks.filter(b => !b.disabled).length;
                  const doneActiveSecs = processedTabBlocks.filter(b => !b.disabled && (sectionStatusMap[b.id]?.isDone || sectionStatusMap[`${mapToBlockKey(activeTab)}:${b.id}`]?.isDone)).length;
                  const pct = totalActiveSecs > 0 ? Math.round((doneActiveSecs / totalActiveSecs) * 100) : 0;
                  return (
                    <div className="bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 rounded-xl p-2 mb-2.5 shadow-2xs">
                      <div className="flex items-center justify-between text-[11px] mb-1 font-semibold text-slate-700 dark:text-slate-200">
                        <span className="flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Section Progress</span>
                        </span>
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold">{doneActiveSecs}/{totalActiveSecs} Done ({pct}%)</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-200/80 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* Fixed All Requirements Tab */}
                <div
                  className={`group flex items-center rounded-lg transition-all cursor-pointer mb-2.5
                    ${activeSectionId === 'all-requirements' ? 'bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-100 dark:border-indigo-900/50 shadow-sm' : 'hover:bg-slate-50 dark:hover:bg-slate-800 border border-transparent'}
                  `}
                  onClick={() => { setActiveSectionId('all-requirements'); setViewMode('editor'); setConfirmDeleteId(null); }}
                >
                  <div className={`flex-1 text-left text-xs py-2 px-3 transition-colors ${activeSectionId === 'all-requirements' ? 'text-indigo-700 dark:text-indigo-300 font-bold' : 'text-slate-600 dark:text-slate-400 font-semibold'}`}>
                    All Requirements
                  </div>
                </div>
              </div>

              {/* Scrollable Sections List */}
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 space-y-1">
                <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider mb-2 uppercase px-2 sticky top-0 bg-white dark:bg-slate-900 py-1 z-1">Document Sections</div>
                
                {processedTabBlocks.filter(block => !sectionSearchQuery || block.id.toLowerCase().includes(sectionSearchQuery.toLowerCase()) || (block.displayNumber && block.displayNumber.toLowerCase().includes(sectionSearchQuery.toLowerCase())) || block.title.toLowerCase().includes(sectionSearchQuery.toLowerCase())).map(block => {
                  const depth = block.id.split('.').length;
                  const ml = depth === 2 ? 'ml-0' : depth === 3 ? 'ml-4' : 'ml-8';
                  const isSelected = activeSectionId === block.id;
                  const isPendingDelete = confirmDeleteId === block.id;
                  const isDefault = isBlockDefault(activeTab, block);
                  const isDisabled = !!block.disabled;
                  const canEnable = canEnableSection(block);
                  const isEditingThis = editingSectionId === block.id;


                  if (isDisabled) {
                    return (
                      <div
                        key={block.id}
                        className={`group relative flex items-center rounded-lg transition-all p-1.5 ${ml} bg-slate-200/90 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 opacity-60 hover:opacity-95 select-none`}
                      >
                        <div className="flex-1 min-w-0 py-0.5 px-2 pointer-events-none cursor-not-allowed">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 line-through truncate max-w-[150px] sm:max-w-[190px]">
                              {block.id} {block.title}
                            </span>
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-slate-300/90 dark:bg-slate-700 text-slate-600 dark:text-slate-300 uppercase tracking-wide shrink-0">
                              Disabled
                            </span>
                          </div>
                        </div>

                        {/* Hover Popover Details - Presenting full Title */}
                        <div className="hidden group-hover:block absolute left-2 right-2 -bottom-1 translate-y-full z-50 p-3 bg-slate-900/95 dark:bg-slate-900/95 backdrop-blur-md text-white rounded-xl shadow-2xl border border-slate-700/80 text-[11px] pointer-events-none animate-in fade-in zoom-in-95 duration-150">
                          <div className="flex items-center justify-between gap-1.5 mb-1.5 pb-1 border-b border-slate-800">
                            <div className="flex items-center gap-1.5 font-bold text-amber-400">
                              <Ban className="w-3.5 h-3.5 shrink-0" />
                              <span>Section Disabled</span>
                            </div>
                            <span className="text-[10px] font-mono text-slate-400 font-semibold">
                              {block.id}
                            </span>
                          </div>
                          
                          {/* Prominent Section Title */}
                          <div className="text-xs font-bold text-white mb-2 leading-snug">
                            {block.title || 'Untitled Section'}
                          </div>

                          <div className="space-y-1 text-slate-300 text-[11px]">
                            <div className="flex justify-between items-center"><span className="text-slate-400">Disabled by:</span> <strong className="text-slate-200">{block.disabledBy || 'Team Member'}</strong></div>
                            {block.disabledAt && <div className="flex justify-between items-center"><span className="text-slate-400">Date:</span> <span className="text-slate-200">{new Date(block.disabledAt).toLocaleDateString()}</span></div>}
                            <div className="mt-1.5 pt-1.5 border-t border-slate-800 text-amber-200/95 leading-snug">
                              <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider mb-0.5">Reason:</span>
                              <span className="italic">&ldquo;{block.disabledReason || 'No reason specified'}&rdquo;</span>
                            </div>
                          </div>
                        </div>

                        {/* Re-enable action if permitted */}
                        {canEnable ? (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleEnableSection(block.id); }}
                            title="Re-enable section"
                            className="mr-2 px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[10px] font-bold transition flex items-center gap-1 shadow-xs cursor-pointer shrink-0"
                          >
                            <RotateCcw className="w-3 h-3" /> Enable
                          </button>
                        ) : (
                          <span title={`Disabled by ${block.disabledBy || 'another user'}. Only they or a Project Leader can re-enable.`} className="mr-2 text-slate-400 p-1">
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div
                      key={block.id}
                      className={`group flex items-center rounded-lg transition-colors
                        ${ml}
                        ${isPendingDelete ? 'bg-red-50 dark:bg-red-950/40 ring-1 ring-red-300 dark:ring-red-900/60' : isSelected ? 'bg-blue-50 dark:bg-blue-900/40 border border-blue-100 dark:border-blue-800/60' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}
                      `}
                    >
                      {isEditingThis ? (
                        <div className="flex-1 flex items-center gap-1.5 py-1 px-2">
                          <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 shrink-0">{block.displayNumber || block.id}</span>
                          <input
                            type="text"
                            value={editingSectionTitle}
                            onChange={(e) => setEditingSectionTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveRenameSection(block.id);
                              if (e.key === 'Escape') setEditingSectionId(null);
                            }}
                            autoFocus
                            className="flex-1 text-xs border border-indigo-300 dark:border-indigo-600 rounded-md px-2 py-1 outline-none bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-indigo-400"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveRenameSection(block.id)}
                            className="p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950 rounded cursor-pointer"
                            title="Save title"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSectionId(null)}
                            className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer"
                            title="Cancel"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            onClick={() => { setActiveSectionId(block.id); setConfirmDeleteId(null); }}
                            className={`flex-1 text-left text-sm py-2 px-3 transition-colors truncate flex items-center justify-between gap-1.5
                              ${isSelected && !isPendingDelete ? 'text-blue-700 dark:text-blue-300 font-semibold' : isPendingDelete ? 'text-red-700 dark:text-red-400 font-medium' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'}
                            `}
                            title={block.displayNumber && block.displayNumber !== block.id ? `Section ${block.displayNumber} (Original template ID: ${block.id})` : undefined}
                          >
                            {(() => {
                              const userInThisSection = getOtherLockHolder(block.id);
                              const secComments = reviewCommentsMap[block.id] || [];
                              const secReqKeys = (block.requirements || []).map((r, i) => r.reqId || `${block.id}__req_${i}`);
                              const totalComments = secComments.length + secReqKeys.reduce((acc, k) => acc + (reviewCommentsMap[k]?.length || 0), 0);

                              return (
                                <>
                                  <span className="truncate flex items-center gap-1.5">
                                    <span>{block.displayNumber || block.id} {block.title}</span>
                                    {block.displayNumber && block.displayNumber !== block.id && (
                                      <span className="text-[9px] text-slate-400 dark:text-slate-500 font-mono opacity-70">
                                        (was {block.id})
                                      </span>
                                    )}
                                  </span>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {userInThisSection && (
                                      <span 
                                        className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 shadow-2xs"
                                        title={`In use by ${userInThisSection.userName}`}
                                      >
                                        <Lock className="w-2.5 h-2.5" />
                                        <span className="truncate max-w-[50px]">{userInThisSection.userName.split(' ')[0]}</span>
                                      </span>
                                    )}
                                    {/* AI Quality / Level Fit Smells Indicator */}
                                    {(() => {
                                      const secAiIssues = (projectIssues || []).filter(item => item.sectionId === block.id);
                                      if (secAiIssues.length === 0) return null;
                                      const hasLevelMismatch = secAiIssues.some(item => 
                                        (item.auditData?.issues || []).some(iss => iss.type === 'level_mismatch' || /appropriate for (system|software|business|stakeholder)|belongs in section|level mismatch/i.test(iss.message || ''))
                                      );
                                      return (
                                        <button 
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setActiveSectionId(block.id);
                                            setViewMode('editor');
                                            if (typeof setCopilotInitialTab === 'function') setCopilotInitialTab('issues');
                                            if (typeof setIsCopilotOpen === 'function') setIsCopilotOpen(true);
                                          }}
                                          className={`inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full border transition cursor-pointer hover:scale-105 ${
                                            hasLevelMismatch
                                              ? 'bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-700'
                                              : 'bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                                          }`}
                                          title={`${secAiIssues.length} AI Quality / IEEE 29148 Issue(s) detected in Section ${block.displayNumber || block.id}. Click to view & fix.`}
                                        >
                                          <Sparkles className="w-2.5 h-2.5 text-purple-600 dark:text-purple-400" />
                                          <span>{secAiIssues.length}</span>
                                        </button>
                                      );
                                    })()}
                                    {totalComments > 0 && (() => {
                                      const allSecComments = [
                                        ...secComments,
                                        ...secReqKeys.flatMap(k => reviewCommentsMap[k] || [])
                                      ];
                                      const hasUnresolved = allSecComments.some(c => c.status !== 'resolved' && !c.resolved);
                                      return (
                                        <button 
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setActiveSectionId(block.id);
                                            setCommentModalData({
                                              targetId: block.id,
                                              targetTitle: `Section ${block.displayNumber || block.id}: ${block.title}`,
                                              targetContext: block.content ? block.content.replace(/<[^>]*>/g, '').slice(0, 150) : 'Section content',
                                              targetType: 'section'
                                            });
                                          }}
                                          className={`inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full border transition cursor-pointer ${
                                            hasUnresolved
                                              ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700 hover:scale-105'
                                              : 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 hover:scale-105'
                                          }`}
                                          title={`${totalComments} comment(s) (${hasUnresolved ? 'Open comments exist' : 'All resolved'}). Click to view.`}
                                        >
                                          <MessageSquare className="w-2.5 h-2.5" />
                                          <span>{totalComments}</span>
                                        </button>
                                      );
                                    })()}
                                    {(sectionStatusMap[block.id]?.isDone || sectionStatusMap[`${mapToBlockKey(activeTab)}:${block.id}`]?.isDone) && (
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" title="Section completed" />
                                    )}
                                  </div>
                                </>
                              );
                            })()}
                          </button>

                          {/* Default Section: ANYONE can disable (never delete) */}
                          {isDefault && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); handleOpenDisableModal(block); }}
                              title="Disable section (requires reason)"
                              className="opacity-0 group-hover:opacity-100 mr-2 p-1 rounded hover:bg-amber-100 dark:hover:bg-amber-950 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 transition-all flex-shrink-0 cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Custom Section: Title edit in navigation list */}
                          {!isDefault && !isPendingDelete && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); handleStartRenameSection(block); }}
                              title="Edit section title"
                              className="opacity-0 group-hover:opacity-100 mr-1 p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-all flex-shrink-0 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Custom Section: Delete controls — Creator or Leaders only */}
                          {!isDefault && canDeleteSection(block) && !isPendingDelete && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); handleDeleteSection(block.id); }}
                              title="Delete section"
                              className="opacity-0 group-hover:opacity-100 mr-2 p-1 rounded hover:bg-red-100 dark:hover:bg-red-950 text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-all flex-shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Custom Section: Locked icon if user is not the creator or leader */}
                          {!isDefault && !canDeleteSection(block) && !isPendingDelete && (
                            <span 
                              title={`Added by ${block.createdBy || 'another user'}. Only creator or Project Leader can delete.`} 
                              className="opacity-0 group-hover:opacity-100 mr-2 p-1 text-slate-400 dark:text-slate-500 cursor-not-allowed"
                            >
                              <Lock className="w-3.5 h-3.5" />
                            </span>
                          )}

                          {/* Inline confirm when pending deletion */}
                          {isPendingDelete && (
                            <div className="flex items-center gap-1 mr-2 flex-shrink-0">
                              <button
                                type="button"
                                onClick={confirmDelete}
                                className="text-xs px-2 py-0.5 bg-red-600 text-white rounded font-semibold hover:bg-red-700 transition cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={cancelDelete}
                                className="text-xs px-2 py-0.5 bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-slate-200 rounded font-semibold hover:bg-gray-300 dark:hover:bg-slate-600 transition cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
                    
                {tabBlocks.length === 0 && (
                  <p className="text-sm text-gray-400 dark:text-slate-500 italic">No sections available.</p>
                )}
              </div>
            </div>

            {/* Right Side Editor Area */}
            <div className="w-3/4 h-full min-h-0 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-[20px] shadow-sm flex flex-col overflow-hidden relative transition-colors">
               {/* Editor Action Bar */}
               <div className="flex-shrink-0 z-10 bg-white dark:bg-slate-900 border-b border-gray-100 dark:border-slate-800 p-3.5 flex justify-end px-6 transition-colors">
                 <div className="bg-gray-100 dark:bg-slate-800 rounded-lg p-1 flex">
                    <button onClick={() => setViewMode('editor')} className={`px-4 py-1.5 rounded-md text-xs font-medium transition ${viewMode === 'editor' ? 'bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-200'}`}>Editor</button>
                    <button onClick={() => setViewMode('preview-section')} className={`px-4 py-1.5 rounded-md text-xs font-medium transition ${viewMode === 'preview-section' ? 'bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-200'}`}>Preview Section</button>
                    <button onClick={() => setViewMode('preview-all')} className={`px-4 py-1.5 rounded-md text-xs font-medium transition ${viewMode === 'preview-all' ? 'bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-200'}`}>Preview All</button>
                 </div>
               </div>

               <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-0">
                 {viewMode === 'preview-all' ? (
                   <div className="bg-gray-100 dark:bg-slate-950 py-8 min-h-full">
                     <div className="preview-document w-[210mm] min-h-[297mm] mx-auto bg-white dark:bg-slate-900 p-[25.4mm] shadow-lg border border-gray-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 break-words whitespace-pre-wrap overflow-hidden max-w-full">
                       <div className="space-y-10">
                         {processedTabBlocks.filter(block => !block.disabled).map(block => {
                           const depth = Math.min(block.id.split('.').length, 4);
                           const Tag = `h${depth}`;
                           const headingClasses = depth === 1 ? "text-3xl font-bold text-gray-900 dark:text-white border-b border-gray-200 dark:border-slate-800 pb-2" :
                                                  depth === 2 ? "text-2xl font-semibold text-gray-800 dark:text-slate-100 pb-1" :
                                                  depth === 3 ? "text-xl font-medium text-gray-800 dark:text-slate-100" :
                                                  "text-lg font-medium text-gray-800 dark:text-slate-100";
                           return (
                             <div key={block.id} className="space-y-4">
                               <Tag className={headingClasses}>{block.displayNumber || block.id} {block.title}</Tag>
                               {/* Requirements are tracked in Section 2 (RTM) and not rendered as extra sub-tables under each section */}
                               {block.content ? (
                                 <div className="prose prose-sm max-w-none text-gray-800 dark:text-slate-200 dark:prose-invert" dangerouslySetInnerHTML={{ __html: block.content }} />
                               ) : (
                                 <p className="text-gray-400 dark:text-slate-500 italic text-sm">No content provided.</p>
                               )}
                             </div>
                           );
                         })}
                       </div>
                     </div>
                   </div>
                 ) : viewMode === 'preview-section' && activeSectionId && activeSectionId !== 'all-requirements' ? (
                   <div className="bg-gray-100 dark:bg-slate-950 py-8 min-h-full">
                     <div className="preview-document w-[210mm] min-h-[297mm] mx-auto bg-white dark:bg-slate-900 p-[25.4mm] shadow-lg border border-gray-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 break-words whitespace-pre-wrap overflow-hidden max-w-full">
                       {(() => {
                         const block = processedTabBlocks.find(b => b.id === activeSectionId);
                         if (!block || block.disabled) return null;
                         const depth = Math.min(block.id.split('.').length, 4);
                         const Tag = `h${depth}`;
                         const headingClasses = depth === 1 ? "text-3xl font-bold text-gray-900 dark:text-white border-b border-gray-200 dark:border-slate-800 pb-2" :
                                                depth === 2 ? "text-2xl font-semibold text-gray-800 dark:text-slate-100 pb-1" :
                                                depth === 3 ? "text-xl font-medium text-gray-800 dark:text-slate-100" :
                                                "text-lg font-medium text-gray-800 dark:text-slate-100";
                         return (
                           <div className="space-y-4">
                             <Tag className={headingClasses}>{block.displayNumber || block.id} {block.title}</Tag>
                             {/* Requirements are tracked in Section 2 (RTM) and not rendered as extra sub-tables under each section */}
                             {block.content ? (
                               <div className="prose prose-sm max-w-none text-gray-800 dark:text-slate-200 dark:prose-invert" dangerouslySetInnerHTML={{ __html: block.content }} />
                             ) : (
                               <p className="text-gray-400 dark:text-slate-500 italic text-sm">No content provided.</p>
                             )}
                           </div>
                         );
                       })()}
                     </div>
                   </div>
                  ) : activeSectionId === 'all-requirements' ? (
                   <div className="flex flex-col h-full">
                     {/* Header */}
                     <div className="px-6 pt-6 pb-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                       <div>
                         <h2 className="text-xl font-bold text-slate-800 dark:text-white">{activeTab.replace('BusinessRS','Business').replace('StakeholderRS','Stakeholder').replace('SystemRS','System').replace('SoftwareRS','Software')} — Requirements</h2>
                         <p className="text-slate-400 dark:text-slate-500 text-[10px] mt-0.5">Click any Section ID (e.g. 3.1) to jump to its editor. Hover rows for actions.</p>
                       </div>
                       <button
                         onClick={() => setShowAddReqRow(v => !v)}
                         className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${showAddReqRow ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700' : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm'}`}
                       >
                         <Plus className="w-4 h-4" />
                         {showAddReqRow ? 'Cancel' : 'Add Requirement'}
                       </button>
                     </div>

                     {/* Add Requirement Form */}
                     {showAddReqRow && (() => {
                       const allExistingReqObjects = Object.values(projectBlocks || {}).flat().flatMap(b => (b.requirements || []).map(r => ({ reqId: r.reqId, description: r.description }))).filter(r => r.reqId);
                       return (
                         <div className="mx-6 mt-4 mb-2 bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-950/40 dark:to-slate-900 border border-indigo-100 dark:border-indigo-900/50 rounded-2xl p-5 shadow-sm">
                           <h3 className="text-sm font-bold text-indigo-700 dark:text-indigo-400 mb-4 flex items-center gap-2">
                             <Plus className="w-4 h-4" /> New Requirement
                           </h3>
                           <div className="grid grid-cols-12 gap-4">
                             <div className="col-span-2">
                               <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Target Section</label>
                               <select value={newReq.sectionId} onChange={e => setNewReq(r => ({...r, sectionId: e.target.value}))}
                                 className="w-full border border-indigo-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm outline-none bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400">
                                 <option value="">Select Section</option>
                                 {tabBlocks.map(b => <option key={b.id} value={b.id}>{b.id} {b.title}</option>)}
                               </select>
                             </div>
                             <div className="col-span-4">
                               <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Description <span className="text-red-400">*</span></label>
                               <input value={newReq.description} onChange={e => setNewReq(r => ({...r, description: e.target.value}))}
                                 placeholder="Describe the requirement…"
                                 className="w-full border border-indigo-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm outline-none bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400" />
                             </div>
                             <div className="col-span-2">
                               <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Priority</label>
                               <select value={newReq.priority} onChange={e => setNewReq(r => ({...r, priority: e.target.value}))}
                                 className="w-full border border-indigo-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm outline-none bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400">
                                 <option>High</option><option>Medium</option><option>Low</option>
                               </select>
                             </div>
                             <div className="col-span-2">
                               <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">V&amp;V</label>
                               <select value={newReq.vv} onChange={e => setNewReq(r => ({...r, vv: e.target.value}))}
                                 className="w-full border border-indigo-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm outline-none bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400">
                                 <option value="">Select V&amp;V</option>
                                 <option value="A: Inspection">A: Inspection</option>
                                 <option value="B: Practical tests">B: Practical tests</option>
                                 <option value="C: Measurement">C: Measurement</option>
                                 <option value="D: Observation during operation">D: Observation during operation</option>
                                 <option value="E: Examination of circuit diagrams">E: Examination of circuit diagrams</option>
                                 <option value="F: Examination of software">F: Examination of software</option>
                                 <option value="G: Review of task-based risk-assessment">G: Review of task-based risk-assessment</option>
                                 <option value="H: Examination of layout drawings">H: Examination of layout drawings</option>
                               </select>
                             </div>
                             <div className="col-span-2">
                               <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Linkage</label>
                               <select value={newReq.linkage} onChange={e => setNewReq(r => ({...r, linkage: e.target.value}))}
                                 className="w-full border border-indigo-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm outline-none bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400">
                                 <option value="">None (Top-Level)</option>
                                 {allExistingReqObjects.map(r => (
                                   <option key={r.reqId} value={r.reqId}>
                                     {r.reqId} — {r.description ? (r.description.length > 60 ? r.description.slice(0, 60) + '...' : r.description) : 'No description'}
                                   </option>
                                 ))}
                               </select>
                             </div>
                           </div>
                           <div className="flex justify-end gap-2 mt-4">
                             <button onClick={() => { setShowAddReqRow(false); setNewReq({ sectionId: '', description: '', priority: 'Medium', vv: '', linkage: '' }); }}
                               className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition">
                               Discard
                             </button>
                             <button onClick={handleInlineAddRequirement}
                               className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 transition shadow-sm">
                               Save Requirement
                             </button>
                           </div>
                         </div>
                       );
                     })()}

                     {/* Requirements Table */}
                     <div className="flex-1 overflow-y-auto px-6 pb-6 pt-2">
                       <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm">
                         <table className="w-full text-sm text-left">
                           <thead>
                             <tr className="bg-[#F4F6F8] dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                               <th className="px-4 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider w-[100px]">Req ID</th>
                               <th className="px-4 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider w-[80px]">Section</th>
                               <th className="px-4 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Description</th>
                               <th className="px-4 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider w-[90px] text-center">Priority</th>
                               <th className="px-4 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider w-[70px]">V&amp;V</th>
                               <th className="px-4 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider w-[100px]">Linkage</th>
                               <th className="px-4 py-3 w-[72px]"></th>
                             </tr>
                           </thead>
                           <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                             {(() => {
                               const flatReqs = tabBlocks.filter(b => !b.disabled).flatMap(b =>
                                 (b.requirements || []).map((req, ri) => ({ ...req, _sectionId: b.id, _reqIndex: ri }))
                               );
                               const allReqObjects = Object.values(projectBlocks || {}).flat().flatMap(b => (b.requirements || []).map(r => ({ reqId: r.reqId, description: r.description }))).filter(r => r.reqId);
                               if (flatReqs.length === 0) return (
                                 <tr><td colSpan="7" className="py-20 text-center text-slate-400 dark:text-slate-500 text-sm">
                                   No requirements here yet. <span className="text-indigo-600 dark:text-indigo-400 font-bold cursor-pointer hover:underline" onClick={() => setShowAddReqRow(true)}>Add your first one</span> to get started.
                                 </td></tr>
                               );
                               return flatReqs.map((req, i) => {
                                 const isEditing = editingReq && editingReq.sectionId === req._sectionId && editingReq.reqIndex === req._reqIndex;
                                 const otherReqObjects = allReqObjects.filter(r => r.reqId !== req.reqId);
                                 const priorityStyle = req.priority === 'High' ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 ring-1 ring-rose-200 dark:ring-rose-800' : req.priority === 'Low' ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-200 dark:ring-emerald-800' : 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 ring-1 ring-amber-200 dark:ring-amber-800';
                                 return (
                                   <tr key={i} className={`transition-colors group ${isEditing ? 'bg-indigo-50/50 dark:bg-indigo-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'}`}>
                                     <td className="px-4 py-3 font-bold text-indigo-600 dark:text-indigo-400 font-mono text-xs">{req.reqId}</td>
                                     <td className="px-4 py-3">
                                       <button onClick={() => { setActiveSectionId(req._sectionId); setViewMode('editor'); }}
                                         className="text-[10px] text-indigo-500 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline font-bold font-mono bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded border border-indigo-100 dark:border-indigo-900">
                                         {req._sectionId}
                                       </button>
                                     </td>
                                     <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                                       {isEditing
                                         ? <input autoFocus className="w-full border border-indigo-300 dark:border-indigo-600 rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-200 outline-none" value={editReqData.description ?? req.description} onChange={e => setEditReqData(d => ({...d, description: e.target.value}))} />
                                         : <span className="leading-snug">{req.description || <span className="text-slate-300 dark:text-slate-600 italic">No description</span>}</span>}
                                     </td>
                                     <td className="px-4 py-3 text-center">
                                       {isEditing
                                         ? <select value={editReqData.priority ?? req.priority} onChange={e => setEditReqData(d => ({...d, priority: e.target.value}))} className="border border-indigo-300 dark:border-indigo-600 rounded-lg px-2 py-1.5 text-xs bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none"><option>High</option><option>Medium</option><option>Low</option></select>
                                         : <span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full font-bold ${priorityStyle}`}>{req.priority || 'Medium'}</span>}
                                     </td>
                                     <td className="px-4 py-3 text-slate-500 dark:text-slate-400 text-xs">
                                       {isEditing ? (
                                         <select 
                                           className="max-w-[150px] border border-indigo-300 dark:border-indigo-600 rounded-lg px-2 py-1.5 text-xs bg-white dark:bg-slate-800 outline-none font-medium text-slate-700 dark:text-slate-200" 
                                           value={editReqData.vv ?? req.vv} 
                                           onChange={e => setEditReqData(d => ({...d, vv: e.target.value}))}
                                         >
                                           <option value="">Select V&amp;V</option>
                                           <option value="A: Inspection">A: Inspection</option>
                                           <option value="B: Practical tests">B: Practical tests</option>
                                           <option value="C: Measurement">C: Measurement</option>
                                           <option value="D: Observation during operation">D: Observation during operation</option>
                                           <option value="E: Examination of circuit diagrams">E: Examination of circuit diagrams</option>
                                           <option value="F: Examination of software">F: Examination of software</option>
                                           <option value="G: Review of task-based risk-assessment">G: Review of task-based risk-assessment</option>
                                           <option value="H: Examination of layout drawings">H: Examination of layout drawings</option>
                                           {/* Fallback for existing custom values */}
                                           {(editReqData.vv ?? req.vv) && !['A: Inspection', 'B: Practical tests', 'C: Measurement', 'D: Observation during operation', 'E: Examination of circuit diagrams', 'F: Examination of software', 'G: Review of task-based risk-assessment', 'H: Examination of layout drawings'].includes(editReqData.vv ?? req.vv) && (
                                             <option value={editReqData.vv ?? req.vv}>{editReqData.vv ?? req.vv}</option>
                                           )}
                                         </select>
                                       ) : (req.vv || <span className="text-slate-300 dark:text-slate-600">—</span>)}
                                     </td>
                                     <td className="px-4 py-3">
                                       {isEditing
                                         ? <select className="w-full border border-indigo-300 dark:border-indigo-600 rounded-lg px-2 py-1.5 text-xs bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none" value={editReqData.linkage ?? req.linkage} onChange={e => setEditReqData(d => ({...d, linkage: e.target.value}))}>
                                             <option value="">None (Top-Level)</option>
                                             {otherReqObjects.map(r => (
                                               <option key={r.reqId} value={r.reqId}>
                                                 {r.reqId} — {r.description ? (r.description.length > 50 ? r.description.slice(0, 50) + '...' : r.description) : 'No description'}
                                               </option>
                                             ))}
                                           </select>
                                         : req.linkage ? <span className="text-xs font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">{req.linkage}</span> : <span className="text-slate-300 dark:text-slate-600 text-xs">—</span>}
                                     </td>
                                     <td className="px-4 py-3">
                                       <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                         {isEditing ? (
                                           <>
                                             <button onClick={() => {
                                               if (isBlockedByLock(req._sectionId)) return;
                                               const updated = tabBlocks.map(bl => {
                                                 if (bl.id === req._sectionId) {
                                                   const reqs = [...(bl.requirements || [])];
                                                   reqs[req._reqIndex] = { ...reqs[req._reqIndex], ...editReqData };
                                                   return { ...bl, requirements: reqs };
                                                 }
                                                 return bl;
                                               });
                                               if (typeof removeAuditResult === 'function') {
                                                 removeAuditResult(id, req._sectionId, req.reqId);
                                               }
                                               handleUpdateTabBlocks(updated);
                                               setEditingReq(null);
                                             }} className="text-xs px-2 py-1 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700">Save</button>
                                             <button onClick={() => setEditingReq(null)} className="text-xs px-2 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-lg font-semibold hover:bg-slate-50 dark:hover:bg-slate-700">✕</button>
                                           </>
                                         ) : (
                                           <>
                                             <button onClick={() => { setEditingReq({ sectionId: req._sectionId, reqIndex: req._reqIndex }); setEditReqData({ description: req.description, priority: req.priority, vv: req.vv, linkage: req.linkage }); }} className="p-1.5 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-950 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition" title="Edit"><Edit className="w-3.5 h-3.5" /></button>
                                             <button onClick={e => handleInlineDeleteRequirement(e, req._sectionId, req.reqId)} className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-950 text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                                           </>
                                         )}
                                       </div>
                                     </td>
                                   </tr>
                                 );
                               });
                             })()}
                           </tbody>
                         </table>
                       </div>
                     </div>
                   </div>
                  ) : activeSectionId && tabBlocks.find(b => b.id === activeSectionId)?.disabled ? (
                        <div className="p-8 sm:p-12 flex flex-col items-center justify-center text-center max-w-lg mx-auto my-auto space-y-4">
                          <div className="w-14 h-14 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-2xl flex items-center justify-center shadow-xs border border-amber-100 dark:border-amber-900/50">
                            <Ban className="w-7 h-7" />
                          </div>
                          <div>
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 mb-2">
                              <span>Disabled Section</span>
                            </div>
                            <h3 className="text-lg font-bold text-slate-800 dark:text-white leading-snug">
                              {activeSectionId}: {tabBlocks.find(b => b.id === activeSectionId)?.title || 'Untitled Section'}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                              This section is locked and excluded from document compilation.
                            </p>
                          </div>
                          {(() => {
                            const disBlock = tabBlocks.find(b => b.id === activeSectionId);
                            return (
                              <div className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl p-4 text-left space-y-2 text-xs">
                                <div><span className="font-semibold text-slate-700 dark:text-slate-300">Disabled by:</span> <span className="text-slate-800 dark:text-slate-200">{disBlock?.disabledBy || 'Team Member'}</span></div>
                                {disBlock?.disabledAt && <div><span className="font-semibold text-slate-700 dark:text-slate-300">Date:</span> <span className="text-slate-800 dark:text-slate-200">{new Date(disBlock.disabledAt).toLocaleString()}</span></div>}
                                <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                                  <span className="font-semibold text-slate-700 dark:text-slate-300">Reason:</span>
                                  <p className="mt-1 text-slate-600 dark:text-slate-300 italic bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700">
                                    &ldquo;{disBlock?.disabledReason || 'No reason provided'}&rdquo;
                                  </p>
                                </div>
                                {canEnableSection(disBlock) && (
                                  <div className="pt-2 flex justify-end">
                                    <button
                                      type="button"
                                      onClick={() => handleEnableSection(activeSectionId)}
                                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" /> Re-enable Section
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                  ) : activeSectionId ? (
                    <div className="p-8">
                      {(() => {
                        return (
                          <BlockEditor 
                            blocks={processedTabBlocks} 
                            setBlocks={handleUpdateTabBlocks}
                            activeSectionId={activeSectionId}
                            setActiveSectionId={setActiveSectionId}
                            projectBlocks={projectBlocks}
                            activeTab={activeTab}
                            onOpenGlossaryModal={(text, type) => setGlossaryModalData({ text, type })}
                            sectionStatusMap={sectionStatusMap}
                            onToggleSectionStatus={handleToggleSectionStatus}
                            onOpenHandbook={handleOpenHandbook}
                            projectId={id}
                            saveStatus={saveStatus}
                            isSectionLocked={isLockedByOther || isSectionRefreshing}
                            lockHolder={activeLockHolder}
                            isLeader={isLeader}
                            onOverrideLock={handleLeaderOverrideLock}
                            reviewCommentsMap={reviewCommentsMap}
                            onOpenCommentsModal={(modalData) => setCommentModalData(modalData)}
                            onBeforeDeleteRequirement={warnBeforeDeletingLinkedRequirement}
                          />
                        );
                      })()}
                    </div>
                 ) : (
                   <div className="p-8 flex h-full items-center justify-center text-gray-400 text-sm">
                     Please select or create a section from the sidebar.
                   </div>
                  )}
                </div>
              </div>
            </>
          )}
        </>
        )}
        </div>
        {/* Delete Impact Warning Modal */}
        {pendingDeleteReq && createPortal(
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[99999] flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
              <div className="bg-rose-50 dark:bg-rose-950/50 border-b border-rose-100 dark:border-rose-900/50 p-6 flex items-start gap-4">
                <AlertTriangle className="w-10 h-10 text-rose-600 dark:text-rose-400 flex-shrink-0 bg-rose-100 dark:bg-rose-900/50 p-2 rounded-xl" />
                <div>
                  <h3 className="text-lg font-bold text-rose-950 dark:text-rose-200">Confirm Deletion &amp; Impact Analysis</h3>
                  <p className="text-xs text-rose-800 dark:text-rose-400 mt-1">This deletion will affect linked downstream requirements.</p>
                </div>
              </div>
              
              <div className="p-6 space-y-4 overflow-y-auto flex-1">
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  You are about to delete requirement <span className="font-bold text-slate-800 dark:text-white font-mono">{pendingDeleteReq.reqId}</span>. 
                  This requirement has <span className="font-bold text-rose-700 dark:text-rose-400">{impactedReqsList.length}</span> downstream linkages. 
                  If you delete it, the linkage reference on the following requirements will be cleared:
                </p>
                
                <div className="space-y-2.5 border border-rose-100 dark:border-rose-900/40 bg-rose-50/20 dark:bg-rose-950/20 p-4 rounded-xl max-h-[220px] overflow-y-auto">
                  {impactedReqsList.map(req => (
                    <div key={req.reqId} className="flex gap-2.5 items-start text-xs border-b border-rose-50 dark:border-rose-900/20 pb-2 last:border-0 last:pb-0">
                      <span className="font-bold text-rose-800 dark:text-rose-300 bg-rose-100/50 dark:bg-rose-900/50 px-2 py-0.5 rounded flex-shrink-0 uppercase font-mono">{req.reqId}</span>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">{getCategoryName(getCategory(req.reqId))}</p>
                        <p className="text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 leading-snug">{req.description}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl flex gap-3 text-xs text-amber-800 dark:text-amber-300 leading-normal">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Important Notice:</span> If you proceed, the application will also automatically renumber sibling requirements to keep sequencing clean, and will update all parent linkages accordingly so trace paths remain valid.
                  </div>
                </div>
              </div>
              
              <div className="bg-slate-50 dark:bg-slate-800/80 px-6 py-4 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  onClick={() => { setPendingDeleteReq(null); setImpactedReqsList([]); }}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={() => executeDeleteRequirement(pendingDeleteReq.sectionId, pendingDeleteReq.reqId)}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm rounded-xl transition shadow-sm hover:shadow-rose-100 cursor-pointer"
                >
                  Delete Requirement
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

        {/* Glossary Elicitation Popup Modal */}
        {glossaryModalData && (() => {
          const type = glossaryModalData.type || 'term';
          return createPortal(
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[99999] flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
                <div className="bg-indigo-600 text-white p-5 flex justify-between items-center" style={{ backgroundColor: '#4f46e5', color: '#ffffff' }}>
                  <h3 className="font-bold text-base flex items-center gap-1.5 !text-white" style={{ color: '#ffffff' }}>
                    ✨ Elicit Glossary Term / Reference
                  </h3>
                  <button 
                    onClick={() => setGlossaryModalData(null)}
                    className="text-white/80 hover:text-white p-1 hover:bg-indigo-700 rounded transition cursor-pointer"
                    style={{ color: '#ffffff' }}
                  >
                    ✕
                  </button>
                </div>
                
                <div className="p-6 space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Elicitation Type</label>
                    <div className="grid grid-cols-2 gap-2 mt-1.5">
                      {[
                        { val: 'compliance', label: 'Compliance (1.5.1)' },
                        { val: 'guidance', label: 'Guidance (1.5.2)' },
                        { val: 'term', label: 'Definition (1.6)' },
                        { val: 'acronym', label: 'Acronym (1.7)' }
                      ].map(opt => (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => setGlossaryModalData(prev => ({ ...prev, type: opt.val }))}
                          className={`p-2.5 rounded-lg border text-xs font-semibold transition cursor-pointer text-center ${
                            type === opt.val
                              ? 'bg-indigo-50 dark:bg-indigo-950/80 border-indigo-400 dark:border-indigo-600 text-indigo-700 dark:text-indigo-300 font-bold'
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-650 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                      {type === 'compliance' ? 'Standard ID (e.g. ISO 13482)' : type === 'guidance' ? 'Guidance ID / Document' : type === 'acronym' ? 'Acronym' : 'Term / Title'}
                    </label>
                    <input 
                      type="text" 
                      id="elicited-term-key"
                      defaultValue={glossaryModalData.text}
                      className="w-full border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 dark:focus:ring-indigo-950 outline-none font-medium mt-1"
                    />
                  </div>

                  {(type === 'compliance' || type === 'guidance') && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Standard/Guidance Title</label>
                      <input 
                        type="text" 
                        id="elicited-compliance-title"
                        placeholder="Title or details"
                        className="w-full border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 dark:focus:ring-indigo-950 outline-none mt-1"
                      />
                    </div>
                  )}

                  {(type !== 'compliance' && type !== 'guidance') && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                        Definition
                      </label>
                      <textarea 
                        id="elicited-term-desc"
                        placeholder="Explain or describe..."
                        rows={3}
                        className="w-full border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 dark:focus:ring-indigo-950 outline-none mt-1 resize-none"
                      />
                    </div>
                  )}
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/80 px-6 py-4 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => setGlossaryModalData(null)}
                    className="px-4 py-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm rounded-xl transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      const keyInput = document.getElementById('elicited-term-key')?.value || '';
                      const descInput = document.getElementById('elicited-term-desc')?.value || '';
                      
                      if (type === 'term') {
                        const newList = [...glossaryList, { id: Date.now(), term: keyInput, definition: descInput }];
                        handleUpdateGlossary(newList);
                      } else if (type === 'acronym') {
                        const newList = [...acronymsList, { id: Date.now(), acronym: keyInput, definition: descInput }];
                        handleUpdateAcronyms(newList);
                      } else if (type === 'compliance') {
                        const titleInput = document.getElementById('elicited-compliance-title')?.value || '';
                        const newList = [...complianceList, { id: Date.now(), standardId: keyInput, title: titleInput }];
                        handleUpdateCompliance(newList);
                      } else if (type === 'guidance') {
                        const titleInput = document.getElementById('elicited-compliance-title')?.value || '';
                        const newList = [...guidanceList, { id: Date.now(), guidanceId: keyInput, title: titleInput }];
                        handleUpdateGuidance(newList);
                      }
                      
                      setGlossaryModalData(null);
                    }}
                    className="px-5 py-2.5 !bg-indigo-600 hover:!bg-indigo-700 active:!bg-indigo-800 !text-white font-bold text-sm rounded-xl transition shadow-md hover:shadow-lg cursor-pointer flex items-center gap-1.5"
                    style={{ backgroundColor: '#4f46e5', color: '#ffffff' }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#4338ca'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#4f46e5'; }}
                  >
                    <span>✓</span> Save Definition
                  </button>
                </div>
              </div>
            </div>,
            document.body
          );
        })()}
      </div>

      {/* ========================================================================= */}
      {/* HIGH-FIDELITY PRINT-ONLY CONTAINER (EXACT HTG FORMAT COMPLIANT)            */}
      {/* ========================================================================= */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: ${
              exportMarginPreset === 'narrow' ? '12.7mm' :
              exportMarginPreset === 'moderate' ? '25.4mm 19.05mm' :
              exportMarginPreset === 'wide' ? '25.4mm 50.8mm' :
              '25.4mm' /* Word Normal 1.0 inch */
            } !important;
          }
          #print-area, #print-area * {
            font-family: ${
              exportFontFamily === 'Times New Roman' ? "'Times New Roman', Times, serif" :
              exportFontFamily === 'Arial' ? "Arial, Helvetica, sans-serif" :
              exportFontFamily === 'Segoe UI' ? "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif" :
              exportFontFamily === 'Georgia' ? "Georgia, 'Times New Roman', serif" :
              "Calibri, 'Segoe UI', Arial, sans-serif"
            } !important;
          }
          #print-area {
            font-size: ${exportFontSize}pt !important;
          }
          #print-area h1 {
            font-size: ${exportFontSize + 6}pt !important;
            font-weight: 700 !important;
          }
          #print-area h2 {
            font-size: ${exportFontSize + 3.5}pt !important;
            font-weight: 700 !important;
          }
          #print-area h3 {
            font-size: ${exportFontSize + 2}pt !important;
            font-weight: 700 !important;
          }
          #print-area h4 {
            font-size: ${exportFontSize + 1}pt !important;
            font-weight: 700 !important;
          }
          #print-area p, #print-area li, #print-area .block-content p, #print-area .block-content li {
            font-size: ${exportFontSize}pt !important;
            line-height: 1.6 !important;
          }
          #print-area th, #print-area td {
            font-size: ${Math.max(exportFontSize - 1.5, 8.5)}pt !important;
          }
        }
      `}</style>
      <div id="print-area" className="hidden print:block bg-white text-black font-sans leading-relaxed print:p-0">
        {/* Cover Page */}
        <div className="page-break flex flex-col justify-between text-center min-h-[90vh] py-12" style={{ border: '4px double #000000', padding: '40px', margin: '20px' }}>
          <div className="my-auto space-y-6">
            <h1 className="text-3xl font-bold tracking-tight text-black border-b-2 border-black pb-4 uppercase">
              Humanoid-ReqSpec-Template
            </h1>
            <p className="text-sm italic text-gray-700">
              (A new requirement specification template for humanoid robot systems)
            </p>
            <div className="h-16"></div>
            <h2 className="text-xl font-bold uppercase tracking-wide">
              Project Specification: {project?.name}
            </h2>
            <h3 className="text-lg text-gray-700">
              Humanoid robot model: {project?.humanoidName}
            </h3>
            <div className="text-xs font-mono text-gray-500 mt-4">
              Document version: {project?.docVersion || 'v1.0'} | Date: {project?.releaseDate || 'May 2026'}
            </div>
          </div>
          
          <div className="text-xs text-gray-500 mt-20">
            <p className="font-semibold">Derived from ISO/IEC/IEEE 29148:2018 requirements standard</p>
            <p className="mt-1">Generated by HumanoidReqSpecApp</p>
          </div>
        </div>

        {/* 1. Project Details */}
        {exportOptions.details && (
          <div className="page-break mt-12 space-y-6">
            <h2 className="text-lg font-bold border-b border-black pb-1 uppercase">1. Project Details</h2>
            
            <h3 className="text-sm font-bold uppercase">1.1. Document Identification Details</h3>
            <table className="w-full text-xs text-left border-collapse border border-black my-4">
              <tbody>
                <tr>
                  <td className="border border-black p-2 font-bold w-[30%]">Title of document</td>
                  <td className="border border-black p-2">Humanoid Requirements Specification for {project?.name}</td>
                </tr>
                <tr>
                  <td className="border border-black p-2 font-bold">Project name</td>
                  <td className="border border-black p-2">{project?.name || '-'}</td>
                </tr>
                <tr>
                  <td className="border border-black p-2 font-bold">Name of humanoid robot</td>
                  <td className="border border-black p-2">{project?.humanoidName || '-'}</td>
                </tr>
                <tr>
                  <td className="border border-black p-2 font-bold">Document version number</td>
                  <td className="border border-black p-2">{project?.docVersion || 'v1.0'}</td>
                </tr>
                <tr>
                  <td className="border border-black p-2 font-bold">Release Date</td>
                  <td className="border border-black p-2">{project?.releaseDate || '-'}</td>
                </tr>
                <tr>
                  <td className="border border-black p-2 font-bold">Name and Signature of Approvers</td>
                  <td className="border border-black p-2">
                    <div className="space-y-4">
                      {parseApprovers(project?.approvers).map((a, i) => {
                        const sigHeightClass = exportSignatureScale === 'xlarge' ? 'h-20 max-w-[280px]' : exportSignatureScale === 'normal' ? 'h-11 max-w-[160px]' : 'h-16 max-w-[220px]';
                        const chopSizeClass = exportSignatureScale === 'xlarge' ? 'h-24 w-24' : exportSignatureScale === 'normal' ? 'h-14 w-14' : 'h-20 w-20';
                        return (
                          <div key={i} className="flex items-center space-x-3 py-1.5 border-b border-gray-100 last:border-0 flex-wrap gap-y-2">
                            <span className="font-semibold text-slate-900">{a.name}</span>
                            <span>-</span>
                            {(!a.signature || a.signature === 'Pending') ? (
                              <span className="text-red-500 italic text-xs font-semibold">(Pending)</span>
                            ) : a.signature.startsWith('data:') ? (
                              <button
                                type="button"
                                title="Click to view enlarged signature"
                                onClick={() => setPreviewZoomImage({ url: a.signature, title: `${a.name}'s Signature` })}
                                className="cursor-zoom-in hover:opacity-90 transition bg-white border border-gray-300 p-1 rounded inline-flex items-center shadow-2xs"
                              >
                                <img src={a.signature} alt="Signature" className={`${sigHeightClass} object-contain inline`} />
                              </button>
                            ) : (
                              <span className="font-mono text-xs">{a.signature}</span>
                            )}
                            {a.chop && (
                              <button
                                type="button"
                                title="Click to view enlarged official seal"
                                onClick={() => setPreviewZoomImage({ url: a.chop, title: `${a.name}'s Official Stamp` })}
                                className="cursor-zoom-in hover:scale-105 transition inline-block ml-2"
                              >
                                <img src={a.chop} alt="Seal" className={`${chopSizeClass} object-contain inline`} />
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {parseApprovers(project?.approvers).length === 0 && '-'}
                    </div>
                  </td>
                </tr>
                <tr>
                  <td className="border border-black p-2 font-bold">Written by</td>
                  <td className="border border-black p-2">{project?.writtenBy || '-'}</td>
                </tr>
                <tr>
                  <td className="border border-black p-2 font-bold">Date written</td>
                  <td className="border border-black p-2">{docMeta?.dateWritten || project?.releaseDate || '-'}</td>
                </tr>
                <tr>
                  <td className="border border-black p-2 font-bold">Reviewed by</td>
                  <td className="border border-black p-2">{project?.reviewedBy || '-'}</td>
                </tr>
                <tr>
                  <td className="border border-black p-2 font-bold">Date reviewed</td>
                  <td className="border border-black p-2">{docMeta?.dateReviewed || project?.releaseDate || '-'}</td>
                </tr>
                <tr>
                  <td className="border border-black p-2 font-bold">Draft or final?</td>
                  <td className="border border-black p-2 font-semibold uppercase">{docMeta?.docStatus || 'Draft'}</td>
                </tr>
                <tr>
                  <td className="border border-black p-2 font-bold">Keywords</td>
                  <td className="border border-black p-2">{project?.keywords || '-'}</td>
                </tr>
                <tr>
                  <td className="border border-black p-2 font-bold">Description/remark</td>
                  <td className="border border-black p-2">{project?.description || '-'}</td>
                </tr>
                <tr>
                  <td className="border border-black p-2 font-bold">Sections that have been changed in this version</td>
                  <td className="border border-black p-2">{docMeta?.sectionsChanged || 'None'}</td>
                </tr>
              </tbody>
            </table>

            {/* Revision History Table */}
            <h3 className="text-sm font-bold uppercase mt-6">Document Revision History</h3>
            <table className="w-full text-xs text-left border-collapse border border-black my-4">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-black p-2 w-[15%]">Version</th>
                  <th className="border border-black p-2 w-[45%]">Description of Changes</th>
                  <th className="border border-black p-2 w-[15%]">Date</th>
                  <th className="border border-black p-2 w-[15%]">Approved By</th>
                  <th className="border border-black p-2 w-[10%]">Revised By</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  let revList = [];
                  try {
                    if (project?.revisions) revList = JSON.parse(project.revisions);
                  } catch { /* ignore invalid cache */ }
                  if (!Array.isArray(revList) || revList.length === 0) {
                    revList = [{
                      version: project?.docVersion || 'v1.0',
                      description: project?.description || 'Initial complete release of specification requirements.',
                      date: project?.releaseDate || '-',
                      approvedBy: parseApprovers(project?.approvers).map(a => a.name).join(', ') || 'Leadership',
                      revisedBy: project?.writtenBy || 'Author'
                    }];
                  }
                  return revList.map((rev, ri) => (
                    <tr key={ri}>
                      <td className="border border-black p-2 font-bold">{rev.version}</td>
                      <td className="border border-black p-2">{rev.description}</td>
                      <td className="border border-black p-2">{rev.date}</td>
                      <td className="border border-black p-2">{rev.approvedBy}</td>
                      <td className="border border-black p-2">{rev.revisedBy}</td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>

            {/* 1.2 Table of Contents, 1.3 List of Figures, 1.4 List of Tables */}
            <div className="page-break mt-12 space-y-6">
              <h3 className="text-sm font-bold uppercase">1.2. Table of Contents</h3>
              <div className="text-xs space-y-1">
                {extractedTocItems.map((item, i) => (
                  <div 
                    key={i} 
                    className={`flex justify-between border-b border-dotted border-gray-300 py-0.5 ${item.depth === 1 ? 'font-bold mt-2 text-slate-900 dark:text-slate-100' : ''}`}
                    style={{ paddingLeft: `${Math.max(0, item.depth - 1) * 16}px` }}
                  >
                    <span className={item.isTable ? 'italic text-slate-700 dark:text-slate-300' : ''}>
                      {item.isTable ? (
                        <>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">{item.num}:</span> {item.title}
                        </>
                      ) : (
                        <>
                          <strong>{item.num}.</strong> {item.title}
                        </>
                      )}
                    </span>
                    <span className="text-gray-500 font-mono text-[11px]">{item.page}</span>
                  </div>
                ))}
              </div>

              <h3 className="text-sm font-bold uppercase mt-6">1.3. List of Figures</h3>
              <div className="text-xs space-y-1">
                {extractedFigures.length > 0 ? extractedFigures.map((f, i) => (
                  <div key={i} className="flex justify-between border-b border-dotted border-gray-300 py-1">
                    <span><strong>{f.num}:</strong> {f.title}</span>
                    <span className="text-gray-500 font-mono text-[11px]">{f.page || (f.sectionId && pageMap[f.sectionId]) || pageMap['1.3'] || '3'}</span>
                  </div>
                )) : (
                  <div className="text-gray-400 italic">No figures defined in this document.</div>
                )}
              </div>

              <h3 className="text-sm font-bold uppercase mt-6">1.4. List of Tables</h3>
              <div className="text-xs space-y-1">
                {extractedTables.length > 0 ? extractedTables.map((t, i) => (
                  <div key={i} className="flex justify-between border-b border-dotted border-gray-300 py-1">
                    <span><strong>{t.num}:</strong> {t.title}</span>
                    <span className="text-gray-500 font-mono text-[11px]">{t.page || (t.sectionId && pageMap[t.sectionId]) || pageMap['1.4'] || '3'}</span>
                  </div>
                )) : (
                  <div className="text-gray-400 italic">No tables defined in this document.</div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 1.5 - 1.7 References & Glossary */}
        {exportOptions.glossary && (
          <div className="page-break mt-12 space-y-6">
            {!exportOptions.details && (
              <h2 className="text-lg font-bold border-b border-black pb-1 uppercase">1. References &amp; Glossary</h2>
            )}
            
            {/* 1.5 References */}
            <h3 className="text-sm font-bold uppercase mt-6">1.5. References</h3>
            
            <h4 className="text-xs font-bold uppercase mt-4">1.5.1. Compliance</h4>
            <table className="w-full text-xs text-left border-collapse border border-black my-4">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-black p-2 w-[35%]">Standard ID</th>
                  <th className="border border-black p-2 w-[65%]">Standard Title</th>
                </tr>
              </thead>
              <tbody>
                {complianceList.map(item => (
                  <tr key={item.id}>
                    <td className="border border-black p-2 font-bold">{item.standardId}</td>
                    <td className="border border-black p-2">{item.title}</td>
                  </tr>
                ))}
                {complianceList.length === 0 && (
                  <tr><td colSpan="2" className="border border-black p-2 text-center text-gray-400">No compliance references defined.</td></tr>
                )}
              </tbody>
            </table>

            {/* 1.5.2 Guidance */}
            <h4 className="text-xs font-bold uppercase mt-4">1.5.2. Guidance</h4>
            <table className="w-full text-xs text-left border-collapse border border-black my-4">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-black p-2 w-[35%]">Guidance ID / Document</th>
                  <th className="border border-black p-2 w-[65%]">Guidance Title / Source</th>
                </tr>
              </thead>
              <tbody>
                {guidanceList.map(item => (
                  <tr key={item.id}>
                    <td className="border border-black p-2 font-bold">{item.guidanceId}</td>
                    <td className="border border-black p-2">{item.title}</td>
                  </tr>
                ))}
                {guidanceList.length === 0 && (
                  <tr><td colSpan="2" className="border border-black p-2 text-center text-gray-400">No guidance references defined.</td></tr>
                )}
              </tbody>
            </table>

            {/* 1.6 Terms and Definitions */}
            <h3 className="text-sm font-bold uppercase mt-6">1.6. Terms and Definitions</h3>
            <table className="w-full text-xs text-left border-collapse border border-black my-4">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-black p-2 w-[30%]">Term / Keyword</th>
                  <th className="border border-black p-2 w-[70%]">Definition / Explanation</th>
                </tr>
              </thead>
              <tbody>
                {glossaryList.map(item => (
                  <tr key={item.id}>
                    <td className="border border-black p-2 font-bold">{item.term}</td>
                    <td className="border border-black p-2">{item.definition}</td>
                  </tr>
                ))}
                {glossaryList.length === 0 && (
                  <tr><td colSpan="2" className="border border-black p-2 text-center text-gray-400">No terms defined.</td></tr>
                )}
              </tbody>
            </table>

            {/* 1.7 Acronyms and Abbreviations */}
            <h3 className="text-sm font-bold uppercase mt-6">1.7. Acronyms and Abbreviations</h3>
            <table className="w-full text-xs text-left border-collapse border border-black my-4">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-black p-2 w-[30%]">Acronym / Abbreviation</th>
                  <th className="border border-black p-2 w-[70%]">Full Meaning</th>
                </tr>
              </thead>
              <tbody>
                {acronymsList.map(item => (
                  <tr key={item.id}>
                    <td className="border border-black p-2 font-bold">{item.acronym}</td>
                    <td className="border border-black p-2">{item.definition}</td>
                  </tr>
                ))}
                {acronymsList.length === 0 && (
                  <tr><td colSpan="2" className="border border-black p-2 text-center text-gray-400">No acronyms defined.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* 2. Requirement Traceability Matrix */}
        {exportOptions.rtm && (
          <div className="page-break mt-12 space-y-6">
            <h2 className="text-lg font-bold border-b border-black pb-1 uppercase">2. Requirement Traceability Matrix (RTM)</h2>
            <p className="text-xs text-gray-700 italic">
              Traceability matrix mapping from high-level Business Drivers (BR) to Software Requirements (SR).
            </p>

            <table className="w-full text-[9px] text-left border-collapse border border-black my-4">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-black p-1 w-[8%]">BR ID</th>
                  <th className="border border-black p-1 w-[16%]">Business Req</th>
                  <th className="border border-black p-1 w-[8%]">UC ID</th>
                  <th className="border border-black p-1 w-[16%]">User Req (UC)</th>
                  <th className="border border-black p-1 w-[8%]">SYR ID</th>
                  <th className="border border-black p-1 w-[16%]">System Req (FR)</th>
                  <th className="border border-black p-1 w-[8%]">HR ID</th>
                  <th className="border border-black p-1 w-[12%]">Hardware Req</th>
                  <th className="border border-black p-1 w-[8%]">SR ID</th>
                  <th className="border border-black p-1 w-[12%]">Software Req</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const rtmRows = [];
                  const allReqs = [];
                  const activeModules = [];
                  if (exportOptions.BusinessRS) activeModules.push('BusinessRS');
                  if (exportOptions.StakeholderRS) activeModules.push('StakeholderRS');
                  if (exportOptions.SystemRS) activeModules.push('SystemRS');
                  if (exportOptions.SoftwareRS) activeModules.push('SoftwareRS');

                  activeModules.forEach(k => {
                    (projectBlocks[k] || []).filter(b => !b.disabled).forEach(b => {
                      (b.requirements || []).forEach(r => {
                        allReqs.push(r);
                      });
                    });
                  });

                  const brs = allReqs.filter(r => r.reqId && r.reqId.startsWith('BR_'));
                  const strs = allReqs.filter(r => r.reqId && (r.reqId.startsWith('STR_') || r.reqId.startsWith('UC_')));
                  const syrs = allReqs.filter(r => r.reqId && (r.reqId.startsWith('SYR_') || r.reqId.startsWith('FR_')));
                  const hrs = allReqs.filter(r => r.reqId && r.reqId.startsWith('HR_'));
                  const srs = allReqs.filter(r => r.reqId && (r.reqId.startsWith('SR_') || r.reqId.startsWith('SWR_')));

                  brs.forEach(br => {
                    const linkedStrs = strs.filter(str => str.linkage === br.reqId);
                    const directSyrs = syrs.filter(syr => syr.linkage === br.reqId);
                    
                    if (linkedStrs.length === 0 && directSyrs.length === 0) {
                      rtmRows.push({ br, str: null, syr: null, hr: null, sr: null });
                      return;
                    }
                    
                    linkedStrs.forEach(str => {
                      const linkedSyrs = syrs.filter(syr => syr.linkage === str.reqId);
                      if (linkedSyrs.length === 0) {
                        rtmRows.push({ br, str, syr: null, hr: null, sr: null });
                        return;
                      }
                      linkedSyrs.forEach(syr => {
                        const linkedHrs = hrs.filter(hr => hr.linkage === syr.reqId);
                        const linkedSrs = srs.filter(sr => sr.linkage === syr.reqId);
                        const maxL = Math.max(linkedHrs.length, linkedSrs.length, 1);
                        for (let i = 0; i < maxL; i++) {
                          rtmRows.push({
                            br,
                            str,
                            syr,
                            hr: linkedHrs[i] || null,
                            sr: linkedSrs[i] || null
                          });
                        }
                      });
                    });

                    directSyrs.forEach(syr => {
                      const dummyStr = { reqId: 'Direct', description: 'Direct Trace to BR' };
                      const linkedHrs = hrs.filter(hr => hr.linkage === syr.reqId);
                      const linkedSrs = srs.filter(sr => sr.linkage === syr.reqId);
                      const maxL = Math.max(linkedHrs.length, linkedSrs.length, 1);
                      for (let i = 0; i < maxL; i++) {
                        rtmRows.push({
                          br,
                          str: dummyStr,
                          syr,
                          hr: linkedHrs[i] || null,
                          sr: linkedSrs[i] || null
                        });
                      }
                    });
                  });

                  if (rtmRows.length === 0) {
                    return <tr><td colSpan="10" className="border border-black p-2 text-center text-gray-400">No traceable requirements found. Ensure linkage fields match parent requirement IDs.</td></tr>;
                  }

                  return rtmRows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="border border-black p-1 font-bold font-mono">{row.br?.reqId || ''}</td>
                      <td className="border border-black p-1">{row.br?.description || ''}</td>
                      <td className="border border-black p-1 font-bold font-mono">{row.str?.reqId || ''}</td>
                      <td className="border border-black p-1">{row.str?.description || ''}</td>
                      <td className="border border-black p-1 font-bold font-mono">{row.syr?.reqId || ''}</td>
                      <td className="border border-black p-1">{row.syr?.description || ''}</td>
                      <td className="border border-black p-1 font-bold font-mono">{row.hr?.reqId || ''}</td>
                      <td className="border border-black p-1">{row.hr?.description || ''}</td>
                      <td className="border border-black p-1 font-bold font-mono">{row.sr?.reqId || ''}</td>
                      <td className="border border-black p-1">{row.sr?.description || ''}</td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>
        )}

        {/* Dynamic content specification sections */}
        {[
          { key: 'BusinessRS', title: '3. Business Requirements Specification (BusinessRS)' },
          { key: 'StakeholderRS', title: '4. Stakeholder Requirements Specification (StakeholderRS)' },
          { key: 'SystemRS', title: '5. System Requirements Specification (SystemRS)' },
          { key: 'SoftwareRS', title: '6. Software Requirements Specification (SoftwareRS)' }
        ].map(sec => {
          const blocks = projectBlocks[sec.key] || [];
          if (blocks.length === 0 || !exportOptions[sec.key]) return null;
          return (
            <div key={sec.key} className="page-break mt-12 space-y-6">
              <h1 className="text-[16pt] font-bold border-b-2 border-black pb-1 uppercase text-black">{sec.title}</h1>
              
              <div className="space-y-8">
                {blocks.filter(block => !block.disabled).map(block => {
                  const depth = block.id.split('.').length;
                  return (
                    <div key={block.id} className="space-y-3">
                      {depth === 2 ? (
                        <h2 className="text-[13.5pt] font-bold uppercase text-black mt-6 mb-2">{block.id}. {block.title}</h2>
                      ) : depth === 3 ? (
                        <h3 className="text-[12pt] font-bold text-black mt-4 mb-2">{block.id}. {block.title}</h3>
                      ) : (
                        <h4 className="text-[11pt] font-semibold text-black mt-3 mb-1">{block.id}. {block.title}</h4>
                      )}
                      
                      {block.content ? (
                        <div className="text-[11pt] text-gray-900 leading-relaxed font-sans" dangerouslySetInnerHTML={{ __html: block.content }} />
                      ) : (
                        <p className="text-[10pt] text-gray-400 italic">No section details entered.</p>
                      )}

                      {/* Requirements are tracked in Section 2 (RTM) and not rendered as extra sub-tables under each section */}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <SignatureModal
        isOpen={isSignatureModalOpen}
        onClose={() => {
          setIsSignatureModalOpen(false);
          setSelectedApproverIndex(null);
        }}
        onSave={handleSaveSignature}
        approverName={parseApprovers(project?.approvers)[selectedApproverIndex]?.name}
      />

      {/* Revision History Modal */}
      {isRevisionModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[99999] flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 dark:border-slate-800 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
                <History className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                {editingRevisionIndex !== null ? 'Edit Revision Entry' : 'Add Revision Entry'}
              </h3>
              <button
                type="button"
                onClick={() => setIsRevisionModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Version Number selection with dropdown */}
              <div className="bg-slate-50/70 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">Version Number</label>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    Current base: <strong className="text-indigo-600 dark:text-indigo-400 font-bold">{currentLatestVersion}</strong>
                  </span>
                </div>

                <select
                  value={revisionFormData.version}
                  onChange={(e) => setRevisionFormData(prev => ({ ...prev, version: e.target.value }))}
                  className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 dark:focus:ring-indigo-950 transition cursor-pointer shadow-2xs"
                >
                  {versionOptions.map(opt => (
                    <option key={opt.type} value={opt.version}>
                      {opt.version} ({opt.type} increment)
                    </option>
                  ))}
                  {editingRevisionIndex !== null && !versionOptions.some(o => o.version === revisionFormData.version) && (
                    <option value={revisionFormData.version}>
                      {revisionFormData.version} (Current Version)
                    </option>
                  )}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Release Date</label>
                <input
                  type="text"
                  value={revisionFormData.date}
                  onChange={e => setRevisionFormData({ ...revisionFormData, date: e.target.value })}
                  placeholder="YYYY/MM/DD"
                  className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 bg-slate-50/50 dark:bg-slate-800 text-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1 flex-wrap gap-1">
                  <label className="block font-bold text-slate-600 dark:text-slate-300">Description of Changes</label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleTriggerAIChangeAnalysis(revisionFormData.version)}
                      className="text-[11px] text-indigo-600 dark:text-indigo-400 font-bold hover:underline flex items-center gap-1 cursor-pointer bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-lg border border-indigo-200 dark:border-indigo-800"
                      title="AI analyze diff and compose changelog description"
                    >
                      <Sparkles className="w-3 h-3 text-indigo-500 animate-pulse" />
                      <span>AI Generate Changelog</span>
                    </button>
                    {docMeta?.sectionsChanged && docMeta.sectionsChanged !== 'None' && (
                      <button
                        type="button"
                        onClick={() => {
                          const existing = (revisionFormData.description || '').trim();
                          const isInitial = docMeta.sectionsChanged.includes('All sections') || docMeta.sectionsChanged.includes('Initial Release');
                          const tag = isInitial ? 'Initial Release (All sections)' : `Updated ${docMeta.sectionsChanged}`;
                          setRevisionFormData(prev => ({
                            ...prev,
                            description: existing ? `${existing}; ${tag}` : tag
                          }));
                        }}
                        className="text-[11px] text-slate-600 dark:text-slate-400 font-medium hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Layers className="w-3 h-3" /> Insert Changed Sections
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={revisionFormData.description}
                  onChange={e => setRevisionFormData({ ...revisionFormData, description: e.target.value })}
                  placeholder="Summarize key additions, updates, or fixes in this version..."
                  className="w-full border border-slate-200 dark:border-slate-700 rounded-xl p-3 bg-slate-50/50 dark:bg-slate-800 text-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Approved By</label>
                  <input
                    type="text"
                    value={revisionFormData.approvedBy}
                    onChange={e => setRevisionFormData({ ...revisionFormData, approvedBy: e.target.value })}
                    placeholder="Approver name(s)"
                    className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 bg-slate-50/50 dark:bg-slate-800 text-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Revised By</label>
                  <input
                    type="text"
                    value={revisionFormData.revisedBy}
                    onChange={e => setRevisionFormData({ ...revisionFormData, revisedBy: e.target.value })}
                    placeholder="Author name"
                    className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 bg-slate-50/50 dark:bg-slate-800 text-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsRevisionModalOpen(false)}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveRevisionModal}
                className="px-5 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition shadow-xs cursor-pointer"
              >
                Save Revision
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Enlarged Signature / Stamp Modal */}
      {previewZoomImage && (
        <div 
          className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs z-[999999] flex items-center justify-center p-4 animate-in fade-in duration-150 cursor-pointer"
          onClick={() => setPreviewZoomImage(null)}
        >
          <div 
            className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
                <Stamp className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                {previewZoomImage.title || 'Enlarged Preview'}
              </h3>
              <button 
                type="button"
                onClick={() => setPreviewZoomImage(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-center p-6 bg-slate-100/70 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800 min-h-[220px]">
              <div className="bg-white p-4 rounded-2xl shadow-md border border-slate-200 flex items-center justify-center">
                <img 
                  src={previewZoomImage.url} 
                  alt={previewZoomImage.title} 
                  className="max-h-[280px] max-w-full object-contain"
                />
              </div>
            </div>
            <div className="flex justify-between items-center text-xs text-slate-500 dark:text-slate-400 pt-1">
              <span>High-resolution view</span>
              <button 
                type="button"
                onClick={() => setPreviewZoomImage(null)}
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Disable Section Reason Modal */}
      {disableModalData.open && (
        <div 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[999999] flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setDisableModalData({ open: false, blockId: '', blockTitle: '' })}
        >
          <div 
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 rounded-xl">
                  <Ban className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-800 dark:text-white">Disable Section</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Section {disableModalData.blockId} — {disableModalData.blockTitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDisableModalData({ open: false, blockId: '', blockTitle: '' })}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Disabling this section keeps it in the sidebar for traceability, but locks editing and excludes it from document generation and tables/figures. Anyone can view who disabled it and why.
              </p>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Reason for Disabling <span className="text-rose-500">*</span>
                </label>
                <textarea
                  value={disableReason}
                  onChange={(e) => setDisableReason(e.target.value)}
                  placeholder="Explain why this section is not applicable (e.g., No internal software components planned)..."
                  rows={3}
                  autoFocus
                  className="w-full text-xs border border-slate-200 dark:border-slate-700 rounded-xl p-3 bg-slate-50/50 dark:bg-slate-800 text-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none resize-none transition"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDisableModalData({ open: false, blockId: '', blockTitle: '' })}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!disableReason.trim()}
                onClick={handleConfirmDisable}
                className={`px-5 py-2 rounded-xl text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer ${
                  disableReason.trim()
                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                }`}
              >
                <Ban className="w-3.5 h-3.5" /> Disable Section
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Entry Modal for 1.5, 1.6, 1.7 */}
      {addEntryModal.open && createPortal(
        <div 
          className="fixed inset-0 z-[99999] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setAddEntryModal(prev => ({ ...prev, open: false }))}
        >
          <div 
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg overflow-hidden flex flex-col transform transition-all animate-scale-in"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setAddEntryModal(prev => ({ ...prev, open: false }));
            }}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/60">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950 border border-indigo-100 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shadow-xs">
                  {addEntryModal.type === 'compliance' && <ShieldCheck className="w-5 h-5" />}
                  {addEntryModal.type === 'guidance' && <BookOpen className="w-5 h-5" />}
                  {addEntryModal.type === 'term' && <HelpCircle className="w-5 h-5" />}
                  {addEntryModal.type === 'acronym' && <Tag className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800 dark:text-white">
                    {addEntryModal.type === 'compliance' && 'Add Compliance Reference (1.5.1)'}
                    {addEntryModal.type === 'guidance' && 'Add Guidance Document (1.5.2)'}
                    {addEntryModal.type === 'term' && 'Add Term & Definition (1.6)'}
                    {addEntryModal.type === 'acronym' && 'Add Acronym & Abbreviation (1.7)'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {addEntryModal.type === 'compliance' && 'Add standard, statutory regulation, or compliance document.'}
                    {addEntryModal.type === 'guidance' && 'Add standard guidance, technical guidelines, or reference documents.'}
                    {addEntryModal.type === 'term' && 'Define specialized terminology or domain-specific vocabulary.'}
                    {addEntryModal.type === 'acronym' && 'Define acronyms, initialisms, and abbreviations used in this project.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAddEntryModal(prev => ({ ...prev, open: false }))}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  {addEntryModal.type === 'compliance' && 'Reference / Standard ID'}
                  {addEntryModal.type === 'guidance' && 'Guidance ID / Document Code'}
                  {addEntryModal.type === 'term' && 'Term / Keyword'}
                  {addEntryModal.type === 'acronym' && 'Acronym / Abbreviation'}
                  <span className="text-indigo-600 dark:text-indigo-400 ml-1">*</span>
                </label>
                <input
                  type="text"
                  autoFocus
                  value={addEntryModal.key}
                  onChange={(e) => setAddEntryModal(prev => ({ ...prev, key: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      document.getElementById('add-entry-modal-value-input')?.focus();
                    }
                  }}
                  placeholder={
                    addEntryModal.type === 'compliance' ? 'e.g. ISO 13482:2014, IEEE Std 1872, or EU AI Act' :
                    addEntryModal.type === 'guidance' ? 'e.g. HTG Spec 1.0, NIST AI RMF' :
                    addEntryModal.type === 'term' ? 'e.g. SLAM, End-Effector, Kinematics' :
                    'e.g. IMU, DoF, CAN, ROS'
                  }
                  className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm bg-slate-50/50 dark:bg-slate-800 text-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 outline-none font-semibold transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  {addEntryModal.type === 'compliance' && 'Reference Title / Description'}
                  {addEntryModal.type === 'guidance' && 'Guidance Title / Source'}
                  {addEntryModal.type === 'term' && 'Definition / Explanation'}
                  {addEntryModal.type === 'acronym' && 'Full Meaning / Definition'}
                </label>
                <textarea
                  id="add-entry-modal-value-input"
                  rows={3}
                  value={addEntryModal.value}
                  onChange={(e) => setAddEntryModal(prev => ({ ...prev, value: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || addEntryModal.type !== 'term')) {
                      e.preventDefault();
                      handleSaveAddEntryModal();
                    }
                  }}
                  placeholder={
                    addEntryModal.type === 'compliance' ? 'Robots and robotic devices — Safety requirements for personal care robots' :
                    addEntryModal.type === 'guidance' ? 'Artificial Intelligence Risk Management Framework (NIST AI RMF 1.0)' :
                    addEntryModal.type === 'term' ? 'Simultaneous Localization and Mapping algorithm enabling real-time spatial positioning...' :
                    'Inertial Measurement Unit'
                  }
                  className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm bg-slate-50/50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 outline-none transition resize-y min-h-[70px] whitespace-normal break-words leading-relaxed"
                />
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                  Added entries will appear at the top of the table and can be edited inline at any time.
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/60">
              <button
                type="button"
                onClick={() => setAddEntryModal(prev => ({ ...prev, open: false }))}
                className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAddEntryModal}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-xs hover:shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Entry</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Template Handbook Contextual Modal */}
      <TemplateHandbookModal 
        isOpen={!!handbookModalSection} 
        onClose={() => setHandbookModalSection(null)} 
        initialSection={handbookModalSection || 'about'} 
      />

      {/* Floating Circular AI Copilot Trigger (Bottom-Right FAB) - only visible when Copilot is closed */}
      {workspaceReady && !isCopilotOpen && (
        <div className="fixed bottom-6 right-6 z-40 flex items-center gap-2 select-none no-print print:hidden animate-in fade-in zoom-in-95 duration-200">
          <button
            type="button"
            onClick={() => {
              setCopilotInitialTab('chat');
              setIsCopilotOpen(true);
            }}
            className="group relative flex items-center justify-center w-14 h-14 rounded-full bg-gradient-to-tr from-indigo-600 via-indigo-700 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer"
            title="Open HumanoidReqSpec Copilot & Document Quality Center"
          >
            <Bot className="w-6 h-6 transition-transform group-hover:scale-110" />
            
            {/* Live Issue Counter Pill on FAB */}
            {totalProjectIssuesCount > 0 && (
              <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[22px] h-[22px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-black shadow-md border-2 border-white dark:border-slate-900 animate-pulse">
                {totalProjectIssuesCount}
              </span>
            )}
          </button>
        </div>
      )}

      {/* HumanoidReqSpec Copilot Drawer */}
      <AICopilotDrawer
        isOpen={workspaceReady && isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
        projectId={id}
        projectBlocks={projectBlocks}
        initialTab={copilotInitialTab}
        activeSectionId={activeSectionId}
        activeSectionTitle={tabBlocks.find(b => b.id === activeSectionId)?.title || ''}
        activeSectionContent={tabBlocks.find(b => b.id === activeSectionId)?.content || ''}
        currentRequirements={tabBlocks.find(b => b.id === activeSectionId)?.requirements || []}
        onNavigateToSection={handleNavigateToSection}
        onApplyFix={handleApplyAIFix}
        onApplySectionContent={handleApplySectionContent}
        onInsertRequirement={handleInsertRequirement}
      />

      {/* AI Change Intelligence & Version Diff Modal */}
      <AIChangeIntelligenceModal
        isOpen={isAIChangeModalOpen}
        onClose={() => setIsAIChangeModalOpen(false)}
        targetVersion={aiModalTargetVersion}
        previousVersion={aiModalPreviousVersion}
        diffAnalysis={aiDiffAnalysis}
        aiResult={aiChangeResult}
        isLoading={isAIChangeLoading}
        onReanalyze={() => handleTriggerAIChangeAnalysis(aiModalTargetVersion)}
        onApply={handleApplyAIChange}
      />

      {/* Inline Requirement & Section Review Comments Modal */}
      {commentModalData && (
        <ReviewCommentsModal
          isOpen={!!commentModalData}
          onClose={() => setCommentModalData(null)}
          targetId={commentModalData.targetId}
          targetTitle={commentModalData.targetTitle}
          targetContext={commentModalData.targetContext}
          targetType={commentModalData.targetType}
          comments={reviewCommentsMap[commentModalData.targetId] || []}
          onAddComment={handleAddReviewComment}
          onToggleResolveComment={handleToggleResolveReviewComment}
          onDeleteComment={handleDeleteReviewComment}
          currentUser={user}
          isLeader={isLeader}
        />
      )}

      {/* Export Progress & Loading Modal */}
      {exportModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-sm w-full p-6 flex flex-col items-center text-center space-y-4 animate-in zoom-in-95 duration-200">
            {/* Themed Icon with subtle bounce */}
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-xs ${
              exportModal.type === 'docx' 
                ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900' 
                : exportModal.type === 'pdf'
                ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900'
                : 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900'
            }`}>
              <FileDown className="w-7 h-7 animate-bounce" />
            </div>

            {/* Title & Info */}
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {exportModal.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Larger documents may take a few moments to process.
              </p>
            </div>

            {/* Animated Progress Bar with Left-to-Right Sweep */}
            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden relative">
              <div 
                className={`h-full rounded-full ${
                  exportModal.type === 'docx' 
                    ? 'bg-indigo-600 dark:bg-indigo-500' 
                    : exportModal.type === 'pdf'
                    ? 'bg-rose-600 dark:bg-rose-500'
                    : 'bg-emerald-600 dark:bg-emerald-500'
                }`}
                style={{
                  width: '35%',
                  animation: 'exportSweep 1.5s cubic-bezier(0.4, 0, 0.2, 1) infinite'
                }}
              />
              <style>{`
                @keyframes exportSweep {
                  0% { transform: translateX(-100%); }
                  50% { transform: translateX(150%); }
                  100% { transform: translateX(350%); }
                }
              `}</style>
            </div>

            {/* Cue Footnote */}
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              Your download will start automatically once ready.
            </p>

            {/* Cancel Button */}
            <button
              type="button"
              onClick={handleCancelExport}
              className="mt-1 px-4 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </>
  );
}


