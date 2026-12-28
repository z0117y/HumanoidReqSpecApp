import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';

const AIAuditContext = createContext(null);

export function AIAuditProvider({ children }) {
  // auditMap: { [uniqueKey]: { projectId, sectionId, sectionTitle, reqId, description, vv, linkage, auditData, timestamp } }
  const [auditMap, setAuditMap] = useState(() => {
    try {
      const saved = localStorage.getItem('robospec_project_audits');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      console.warn('Failed to parse cached audits from localStorage:', e);
      return {};
    }
  });

  // Save audit store to localStorage on change
  useEffect(() => {
    try {
      localStorage.setItem('robospec_project_audits', JSON.stringify(auditMap));
    } catch (e) {
      console.warn('Failed to save audits to localStorage:', e);
    }
  }, [auditMap]);

  // Global Copilot drawer visibility state
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [copilotInitialTab, setCopilotInitialTab] = useState('chat');

  const saveAuditResult = useCallback(({ projectId, sectionId, sectionTitle, requirement, auditData }) => {
    if (!requirement?.reqId) return;
    const pid = projectId || 'default';
    const key = `${pid}:${sectionId}:${requirement.reqId}`;

    setAuditMap(prev => ({
      ...prev,
      [key]: {
        projectId: pid,
        sectionId,
        sectionTitle,
        reqId: requirement.reqId,
        description: requirement.description || '',
        vv: requirement.vv || '',
        linkage: requirement.linkage || '',
        auditData,
        timestamp: Date.now()
      }
    }));
  }, []);

  const getAuditResult = useCallback((projectId, sectionId, reqId) => {
    const pid = projectId || 'default';
    const key = `${pid}:${sectionId}:${reqId}`;
    return auditMap[key]?.auditData || null;
  }, [auditMap]);

  const removeAuditResult = useCallback((projectId, sectionId, reqId) => {
    const pid = projectId || 'default';
    const key = `${pid}:${sectionId}:${reqId}`;
    setAuditMap(prev => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  // Synchronize audits with active project blocks and permanently purge stale/deleted/corrected issues
  const syncAuditsWithBlocks = useCallback((projectId, projectBlocks) => {
    if (!projectBlocks || typeof projectBlocks !== 'object') return;
    const pid = projectId || 'default';

    const activeReqsMap = {};
    const activeReqsById = {};
    Object.values(projectBlocks).flat().forEach(block => {
      (block?.requirements || []).forEach(r => {
        if (r?.reqId) {
          activeReqsMap[`${block.id}:${r.reqId}`] = r;
          activeReqsById[r.reqId] = r;
        }
      });
    });

    setAuditMap(prev => {
      let hasChanges = false;
      const next = { ...prev };

      Object.entries(prev).forEach(([key, item]) => {
        if (item.projectId !== pid) return;
        const blockReqKey = `${item.sectionId}:${item.reqId}`;
        const activeReq = activeReqsMap[blockReqKey] || activeReqsById[item.reqId];

        if (!activeReq) {
          delete next[key];
          hasChanges = true;
          return;
        }

        const currentDesc = (activeReq.description || '').trim();

        if (!currentDesc || currentDesc.length < 5) {
          delete next[key];
          hasChanges = true;
          return;
        }

        if (item.description && currentDesc !== (item.description || '').trim()) {
          delete next[key];
          hasChanges = true;
          return;
        }

        if (item.auditData?.suggestedRewrite && currentDesc === (item.auditData.suggestedRewrite || '').trim()) {
          delete next[key];
          hasChanges = true;
        }
      });

      return hasChanges ? next : prev;
    });
  }, []);

  // Get all active issues across all sections for a given project
  const getProjectIssues = useCallback((projectId, projectBlocks = null) => {
    const pid = projectId || 'default';

    let activeReqsMap = null;
    let activeReqsById = null;
    if (projectBlocks && typeof projectBlocks === 'object') {
      activeReqsMap = {};
      activeReqsById = {};
      Object.values(projectBlocks).flat().forEach(block => {
        (block?.requirements || []).forEach(r => {
          if (r?.reqId) {
            activeReqsMap[`${block.id}:${r.reqId}`] = r;
            activeReqsById[r.reqId] = r;
          }
        });
      });
    }

    return Object.values(auditMap).filter(item => {
      if (item.projectId !== pid) return false;
      const issues = item.auditData?.issues || [];
      if (issues.length === 0) return false;

      if (activeReqsMap) {
        const activeReq = activeReqsMap[`${item.sectionId}:${item.reqId}`] || activeReqsById[item.reqId];
        if (!activeReq) return false;
        const currentDesc = (activeReq.description || '').trim();
        if (!currentDesc || currentDesc.length < 5) return false;
        if (item.description && currentDesc !== (item.description || '').trim()) return false;
        if (item.auditData?.suggestedRewrite && currentDesc === (item.auditData.suggestedRewrite || '').trim()) return false;
      }

      return true;
    });
  }, [auditMap]);

  const clearProjectAudits = useCallback((projectId) => {
    const pid = projectId || 'default';
    setAuditMap(prev => {
      let hasChanges = false;
      const next = {};
      Object.entries(prev).forEach(([k, v]) => {
        if (v.projectId !== pid) next[k] = v;
        else hasChanges = true;
      });
      return hasChanges ? next : prev;
    });
  }, []);

  const contextValue = useMemo(() => ({
    auditMap,
    saveAuditResult,
    getAuditResult,
    removeAuditResult,
    getProjectIssues,
    clearProjectAudits,
    syncAuditsWithBlocks,
    isCopilotOpen,
    setIsCopilotOpen,
    copilotInitialTab,
    setCopilotInitialTab
  }), [
    auditMap,
    saveAuditResult,
    getAuditResult,
    removeAuditResult,
    getProjectIssues,
    clearProjectAudits,
    syncAuditsWithBlocks,
    isCopilotOpen,
    copilotInitialTab
  ]);

  return (
    <AIAuditContext.Provider value={contextValue}>
      {children}
    </AIAuditContext.Provider>
  );
}

export const useAIAudit = () => {
  const context = useContext(AIAuditContext);
  if (!context) {
    return {
      auditMap: {},
      saveAuditResult: () => {},
      getAuditResult: () => null,
      removeAuditResult: () => {},
      getProjectIssues: () => [],
      clearProjectAudits: () => {},
      syncAuditsWithBlocks: () => {},
      isCopilotOpen: false,
      setIsCopilotOpen: () => {},
      copilotInitialTab: 'chat',
      setCopilotInitialTab: () => {}
    };
  }
  return context;
};
