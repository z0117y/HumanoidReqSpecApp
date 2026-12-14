const express = require('express');
const router = express.Router();
const docx = require('docx');
const puppeteer = require('puppeteer');
const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { requireSupabaseAuth, createRateLimiter } = require('../middleware/security');

const exportRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 30,
    label: 'Document Export'
});

let standardTableSkeletons = {};
try {
    standardTableSkeletons = require('../data/standardTableSkeletons.json');
} catch (e) {
    console.warn('Could not load standardTableSkeletons.json:', e.message);
}

// Helper: Microsoft Word Standard Margin Presets
const getMarginConfig = (preset) => {
    switch ((preset || '').toLowerCase()) {
        case 'narrow':
            return {
                pdf: { top: '0.5in', bottom: '0.5in', left: '0.5in', right: '0.5in' },
                css: '12.7mm',
                dxa: { top: 720, bottom: 720, left: 720, right: 720 },
                label: 'Narrow (0.5 in / 12.7 mm)'
            };
        case 'moderate':
            return {
                pdf: { top: '1in', bottom: '1in', left: '0.75in', right: '0.75in' },
                css: '25.4mm 19.05mm',
                dxa: { top: 1440, bottom: 1440, left: 1080, right: 1080 },
                label: 'Moderate (Top/Bottom 1.0 in, Left/Right 0.75 in)'
            };
        case 'wide':
            return {
                pdf: { top: '1in', bottom: '1in', left: '2in', right: '2in' },
                css: '25.4mm 50.8mm',
                dxa: { top: 1440, bottom: 1440, left: 2880, right: 2880 },
                label: 'Wide (Top/Bottom 1.0 in, Left/Right 2.0 in)'
            };
        case 'normal':
        default:
            return {
                pdf: { top: '1in', bottom: '1in', left: '1in', right: '1in' },
                css: '25.4mm',
                dxa: { top: 1440, bottom: 1440, left: 1440, right: 1440 },
                label: 'Normal (1.0 in / 25.4 mm)'
            };
    }
};

// Helper: Common Document Font Styles
const getFontFamilyConfig = (font) => {
    switch ((font || '').toLowerCase()) {
        case 'times new roman':
            return {
                docxName: 'Times New Roman',
                cssFamily: "'Times New Roman', Times, serif",
                label: 'Times New Roman'
            };
        case 'arial':
            return {
                docxName: 'Arial',
                cssFamily: "Arial, Helvetica, sans-serif",
                label: 'Arial'
            };
        case 'segoe ui':
            return {
                docxName: 'Segoe UI',
                cssFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
                label: 'Segoe UI'
            };
        case 'georgia':
            return {
                docxName: 'Georgia',
                cssFamily: "Georgia, 'Times New Roman', serif",
                label: 'Georgia'
            };
        case 'calibri':
        default:
            return {
                docxName: 'Calibri',
                cssFamily: "Calibri, 'Segoe UI', Arial, sans-serif",
                label: 'Calibri'
            };
    }
};

// Helper to parse approvers list for DOCX & PDF output
const parseApprovers = (approvers) => {
    if (!approvers) return [];
    if (Array.isArray(approvers)) {
        return approvers.map(a => ({
            name: a?.name || (typeof a === 'string' ? a : 'Approver'),
            role: a?.role || 'Approver',
            signature: a?.signature || 'Pending',
            chop: a?.chop || null,
            signedAt: a?.signedAt || ''
        }));
    }
    if (typeof approvers === 'string') {
        try {
            const parsed = JSON.parse(approvers);
            if (Array.isArray(parsed)) {
                return parsed.map(a => ({
                    name: a?.name || (typeof a === 'string' ? a : 'Approver'),
                    role: a?.role || 'Approver',
                    signature: a?.signature || 'Pending',
                    chop: a?.chop || null,
                    signedAt: a?.signedAt || ''
                }));
            }
        } catch (e) {
            // Plain text fallback
            return approvers.split(', ').map(str => {
                const match = str.match(/(.*?)\s*\((.*)\)/);
                if (match) {
                    return {
                        name: match[1].trim(),
                        signature: match[2].trim()
                    };
                }
                return { name: str.trim(), signature: 'Pending' };
            });
        }
    }
    return [];
};

// Helper to construct RTM data rows (Only connected / traced requirement chains)
const buildRtmData = (projectBlocks, options = null) => {
    const isModuleActive = (key) => {
        if (!options) return true;
        if (key === 'BusinessRS') return options.BusinessRS !== false && options.business !== false;
        if (key === 'StakeholderRS') return options.StakeholderRS !== false && options.stakeholder !== false;
        if (key === 'SystemRS') return options.SystemRS !== false && options.system !== false;
        if (key === 'SoftwareRS') return options.SoftwareRS !== false && options.software !== false;
        return true;
    };

    const allReqs = [];
    Object.keys(projectBlocks || {}).forEach(key => {
        let normKey = key;
        if (key.includes('Business')) normKey = 'BusinessRS';
        else if (key.includes('Stakeholder')) normKey = 'StakeholderRS';
        else if (key.includes('System')) normKey = 'SystemRS';
        else if (key.includes('Software')) normKey = 'SoftwareRS';

        if (!isModuleActive(normKey)) return;

        const blocks = projectBlocks[key];
        if (Array.isArray(blocks)) {
            blocks.forEach(b => {
                if (b && !b.disabled && b.requirements && Array.isArray(b.requirements)) {
                    b.requirements.forEach(r => {
                        allReqs.push({ ...r, sectionId: b.id });
                    });
                }
            });
        }
    });

    const getReqCategory = (r) => {
        const id = (r.reqId || '').toUpperCase();
        if (id.startsWith('BR_') || id.startsWith('BR')) return 'BR';
        if (id.startsWith('STR_') || id.startsWith('STR') || id.startsWith('UC_') || id.startsWith('UC')) return 'STR';
        if (id.startsWith('SYR_') || id.startsWith('SYR') || id.startsWith('SYS_') || id.startsWith('SYS') || id.startsWith('FR_') || id.startsWith('FR')) return 'SYR';
        if (id.startsWith('HR_') || id.startsWith('HR')) return 'HR';
        if (id.startsWith('SR_') || id.startsWith('SR') || id.startsWith('SWR_') || id.startsWith('SWR')) return 'SR';

        const sId = String(r.sectionId || '');
        if (sId.startsWith('3.') || sId === '3') return 'BR';
        if (sId.startsWith('4.') || sId === '4') return 'STR';
        if (sId.startsWith('5.') || sId === '5') {
            if (id.includes('HR')) return 'HR';
            return 'SYR';
        }
        if (sId.startsWith('6.') || sId === '6') return 'SR';
        return 'OTHER';
    };

    const brs = allReqs.filter(r => r.reqId && getReqCategory(r) === 'BR');
    const strs = allReqs.filter(r => r.reqId && getReqCategory(r) === 'STR');
    const syrs = allReqs.filter(r => r.reqId && getReqCategory(r) === 'SYR');
    const hrs = allReqs.filter(r => r.reqId && getReqCategory(r) === 'HR');
    const srs = allReqs.filter(r => r.reqId && getReqCategory(r) === 'SR');

    // Also get full project Stakeholder requirements in case StakeholderRS is excluded, so System can link through to BR
    const fullStrs = [];
    Object.keys(projectBlocks || {}).forEach(k => {
        if (k.includes('Stakeholder')) {
            (projectBlocks[k] || []).forEach(b => {
                (b.requirements || []).forEach(r => fullStrs.push(r));
            });
        }
    });

    const rtmData = [];
    brs.forEach(br => {
        const linkedStrs = strs.filter(str => str.linkage === br.reqId);
        // Direct SYRs or SYRs linking to an excluded STR that traced to this BR
        const directSyrs = syrs.filter(syr => {
            if (syr.linkage === br.reqId) return true;
            if (!isModuleActive('StakeholderRS')) {
                const parentStr = fullStrs.find(s => s.reqId === syr.linkage);
                return parentStr && parentStr.linkage === br.reqId;
            }
            return false;
        });

        // Exclude unlinked solitary BRs from RTM export
        if (linkedStrs.length === 0 && directSyrs.length === 0) {
            return;
        }

        linkedStrs.forEach(str => {
            const linkedSyrs = syrs.filter(syr => syr.linkage === str.reqId);
            if (linkedSyrs.length === 0) {
                rtmData.push({ br, str, syr: null, hr: null, sr: null });
                return;
            }
            linkedSyrs.forEach(syr => {
                const linkedHrs = hrs.filter(hr => hr.linkage === syr.reqId);
                const linkedSrs = srs.filter(sr => sr.linkage === syr.reqId);
                const maxLinks = Math.max(linkedHrs.length, linkedSrs.length, 1);
                for (let i = 0; i < maxLinks; i++) {
                    rtmData.push({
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
            const dummyStr = isModuleActive('StakeholderRS') ? { reqId: 'Direct', description: 'Direct Trace to BR' } : null;
            const linkedHrs = hrs.filter(hr => hr.linkage === syr.reqId);
            const linkedSrs = srs.filter(sr => sr.linkage === syr.reqId);
            const maxLinks = Math.max(linkedHrs.length, linkedSrs.length, 1);
            for (let i = 0; i < maxLinks; i++) {
                rtmData.push({
                    br,
                    str: dummyStr,
                    syr,
                    hr: linkedHrs[i] || null,
                    sr: linkedSrs[i] || null
                });
            }
        });
    });

    return rtmData;
};

// =========================================================================
// HTG Reference Specification Page Maps (from standard IEEE / HTG specification)
// =========================================================================
const HTG_PAGES = {
    "1": 2, "1.1": 2, "1.2": 3, "1.3": 5, "1.4": 5, "1.5": 5, "1.5.1": 5, "1.5.2": 5, "1.6": 5, "1.7": 6,
    "2": 7,
    "3": 10, "3.1": 10, "3.2": 10, "3.3": 10, "3.4": 10, "3.5": 11, "3.6": 11, "3.6.1": 11, "3.6.2": 12, "3.6.3": 12, "3.6.4": 13,
    "3.7": 14, "3.7.1": 14, "3.7.2": 17, "3.7.3": 18, "3.7.4": 18, "3.7.5": 18, "3.7.6": 19, "3.8": 19, "3.8.1": 19, "3.8.2": 20, "3.9": 23,
    "4": 24, "4.1": 24, "4.2": 24, "4.2.1": 24, "4.2.2": 25, "4.2.3": 26, "4.2.4": 26, "4.2.5": 27, "4.3": 29, "4.4": 35, "4.4.1": 35, "4.4.2": 35, "4.4.3": 37, "4.4.4": 37, "4.4.5": 38, "4.4.6": 38,
    "5": 40, "5.1": 40, "5.2": 40, "5.3": 40, "5.4": 40, "5.4.1": 40, "5.4.2": 41, "5.4.3": 42, "5.5": 43, "5.5.1": 43, "5.5.2": 43, "5.5.2.1": 43, "5.5.2.2": 44, "5.5.3": 44, "5.5.3.1": 44, "5.5.3.2": 45, "5.5.3.3": 46, "5.5.3.4": 48, "5.5.4": 48, "5.5.5": 50, "5.5.5.1": 50, "5.5.5.2": 51, "5.5.6": 52, "5.5.6.1": 56, "5.5.6.2": 58, "5.5.6.3": 60, "5.5.6.4": 62, "5.5.6.5": 63, "5.5.7": 64, "5.5.8": 64, "5.5.9": 65, "5.5.10": 65, "5.5.11": 65, "5.5.11.1": 65, "5.5.11.2": 66, "5.5.11.3": 66, "5.5.11.4": 67, "5.5.12": 68, "5.5.13": 68, "5.5.14": 69, "5.5.15": 69, "5.5.16": 70, "5.6": 70,
    "6": 72, "6.1": 72, "6.2": 72, "6.3": 72, "6.4": 73, "6.4.1": 75, "6.4.2": 76, "6.4.3": 76, "6.4.4": 77, "6.4.5": 77, "6.4.6": 78, "6.4.7": 78, "6.4.8": 79, "6.4.9": 79, "6.5": 80, "6.6": 81, "6.7": 81, "6.8": 82, "6.9": 82, "6.10": 83, "6.10.1": 86, "6.10.2": 86, "6.10.3": 86, "6.10.4": 87, "6.10.5": 87, "6.10.6": 88, "6.10.7": 88, "6.10.8": 88, "6.10.9": 88,
    "7": 89
};

const HTG_FIGURES = {
    'Figure 3.7.1.1': 14,
    'Figure 3.7.1.2': 15,
    'Figure 3.7.1.3': 16,
    'Figure 3.8.2.1': 20,
    'Figure 3.8.2.2': 21,
    'Figure 3.8.2.3': 22,
    'Figure 4.2.1.1': 25,
    'Figure 4.2.4.1': 27,
    'Figure 4.3.2': 29,
    'Figure 4.4.2.1': 36,
    'Figure 4.4.2.2': 36,
    'Figure 4.4.5.1': 38,
    'Figure 5.4.1.1': 41,
    'Figure 5.5.3.1': 44,
    'Figure 5.5.5.1': 50,
    'Figure 5.5.5.2': 51,
    'Figure 6.4.1': 73,
    'Figure 6.4.2': 74
};

const HTG_TABLES = {
    'Table 1.1': 2,
    'Table 1.2': 2,
    'Table 1.5.1': 5,
    'Table 1.5.2': 5,
    'Table 1.6.1': 5,
    'Table 1.7.1': 6,
    'Table 2.1': 11,
    'Table 3.5.1': 11,
    'Table 3.6.1.1': 11,
    'Table 3.6.2.1': 12,
    'Table 3.6.3.1': 12,
    'Table 3.6.4.1': 13,
    'Table 3.7.1.1': 14,
    'Table 3.7.2.1': 17,
    'Table 3.7.3.1': 18,
    'Table 3.7.4.1': 18,
    'Table 3.7.5.1': 18,
    'Table 3.8.1.1': 19,
    'Table 3.9.1': 23
};

const getSectionPageNum = (secId) => {
    if (!secId) return 1;
    const cleanId = String(secId).trim().replace(/\.$/, '');
    if (HTG_PAGES[cleanId]) return HTG_PAGES[cleanId];
    const parts = cleanId.split('.');
    for (let i = parts.length - 1; i >= 1; i--) {
        const prefix = parts.slice(0, i).join('.');
        if (HTG_PAGES[prefix]) return HTG_PAGES[prefix];
    }
    return 10;
};

const getFigurePageNum = (figNum, secId, pageMap) => {
    if (pageMap && pageMap[secId]) return pageMap[secId];
    if (figNum && HTG_FIGURES[figNum]) return HTG_FIGURES[figNum];
    return getSectionPageNum(secId);
};

const getTablePageNum = (tblNum, secId, pageMap) => {
    if (pageMap && pageMap[secId]) return pageMap[secId];
    if (tblNum && HTG_TABLES[tblNum]) return HTG_TABLES[tblNum];
    return getSectionPageNum(secId);
};

// Helper: Generate HTG-compliant Cover Document Title (RobotName - Project Name - Requirement Specification)
const getCoverDocTitle = (project) => {
    const robotName = (project?.humanoidName || '').trim();
    const projName = (project?.name || '').trim();
    if (robotName && projName) {
        return `${robotName.toUpperCase()} - ${projName.toUpperCase()} - REQUIREMENT SPECIFICATION`;
    } else if (projName) {
        return `${projName.toUpperCase()} - REQUIREMENT SPECIFICATION`;
    } else if (robotName) {
        return `${robotName.toUpperCase()} - REQUIREMENT SPECIFICATION`;
    }
    return 'HUMANOID ROBOT - REQUIREMENT SPECIFICATION';
};

// Calibrated Physical 87-Sheet Page Baseline
const HTG_BASE_PAGES = {
    "1": 2, "1.1": 2, "1.2": 3, "1.3": 5, "1.4": 5, "1.5": 5, "1.5.1": 5, "1.5.2": 5, "1.6": 6, "1.7": 8,
    "2": 11,
    "3": 15, "3.1": 15, "3.2": 15, "3.3": 15, "3.4": 15, "3.5": 16, "3.6": 16, "3.6.1": 16, "3.6.2": 17, "3.6.3": 17, "3.6.4": 18,
    "3.7": 19, "3.7.1": 19, "3.7.2": 22, "3.7.3": 23, "3.7.4": 23, "3.7.5": 23, "3.7.6": 24, "3.8": 24, "3.8.1": 24, "3.8.2": 25, "3.9": 28,
    "4": 29, "4.1": 29, "4.2": 29, "4.2.1": 29, "4.2.2": 30, "4.2.3": 31, "4.2.4": 31, "4.2.5": 32, "4.3": 34, "4.4": 40, "4.4.1": 40, "4.4.2": 40, "4.4.3": 42, "4.4.4": 42, "4.4.5": 43, "4.4.6": 43,
    "5": 45, "5.1": 45, "5.2": 45, "5.3": 45, "5.4": 45, "5.4.1": 45, "5.4.2": 46, "5.4.3": 47, "5.5": 48, "5.5.1": 48, "5.5.2": 48, "5.5.2.1": 48, "5.5.2.2": 49, "5.5.3": 49, "5.5.3.1": 49, "5.5.3.2": 50, "5.5.3.3": 51, "5.5.3.4": 53, "5.5.4": 53, "5.5.5": 55, "5.5.5.1": 55, "5.5.5.2": 56, "5.5.6": 57, "5.5.6.1": 61, "5.5.6.2": 63, "5.5.6.3": 65, "5.5.6.4": 67, "5.5.6.5": 68, "5.5.7": 69, "5.5.8": 69, "5.5.9": 70, "5.5.10": 70, "5.5.11": 70, "5.5.11.1": 70, "5.5.11.2": 71, "5.5.11.3": 71, "5.5.11.4": 72, "5.5.12": 73, "5.5.13": 73, "5.5.14": 74, "5.5.15": 74, "5.5.16": 75, "5.6": 75,
    "6": 77, "6.1": 77, "6.2": 77, "6.3": 77, "6.4": 78, "6.4.1": 80, "6.4.2": 81, "6.4.3": 81, "6.4.4": 82, "6.4.5": 82, "6.4.6": 83, "6.4.7": 83, "6.4.8": 84, "6.4.9": 84, "6.5": 85, "6.6": 86, "6.7": 86, "6.8": 87, "6.9": 87, "6.10": 87
};

const CHAPTER_PAGE_LENGTHS = {
    'BusinessRS': 14,
    'StakeholderRS': 16,
    'SystemRS': 32,
    'SoftwareRS': 11
};

// Dynamic physical layout page calculator calibrated to standard A4 typography
const calculateDocumentPages = (options = {}, sectionOrder = [], projectBlocks = {}, complianceList = [], guidanceList = [], glossaryList = [], acronymsList = [], rtmData = []) => {
    const pageMap = {};
    pageMap['cover'] = 1;

    // 1. Project Details
    // Table 1.1 (Document Details with approvers, signatures, chops) takes Page 2
    pageMap['1'] = 2;
    pageMap['1.1'] = 2;
    pageMap['tab-1-1'] = 2;

    // Table 1.2 (Document Revision History) starts cleanly on Page 3
    pageMap['tab-1-2'] = 3;
    pageMap['revision-history'] = 3;

    // 1.2 Table of Contents starts cleanly on Page 4
    let curPage = 4;
    pageMap['1.2'] = curPage;

    // Count TOC items accurately
    let totalToc = 10;
    (sectionOrder || []).forEach(sec => {
        if (!options[sec.key]) return;
        totalToc++;
        const blocks = projectBlocks[sec.key] || 
                       (sec.key === 'BusinessRS' ? projectBlocks['Business Requirements'] :
                        sec.key === 'StakeholderRS' ? projectBlocks['Stakeholder Requirements'] :
                        sec.key === 'SystemRS' ? projectBlocks['System Requirements'] :
                        sec.key === 'SoftwareRS' ? projectBlocks['Software Requirements'] : null) || [];
        totalToc += blocks.filter(b => b && !b.disabled).length;
    });

    // An A4 page comfortably accommodates ~18 TOC entries in rendered layout
    const tocPages = Math.max(1, Math.ceil(totalToc / 18));
    curPage += tocPages;

    // 1.3 List of Figures & 1.4 List of Tables
    pageMap['1.3'] = curPage;
    pageMap['1.4'] = curPage;

    let figCount = 0;
    let tblCount = 5; // Base setup tables (1.1, 1.2, 1.5.1, 1.5.2, 1.6.1, 1.7.1)
    (sectionOrder || []).forEach(sec => {
        if (!options[sec.key]) return;
        const blocks = projectBlocks[sec.key] || 
                       (sec.key === 'BusinessRS' ? projectBlocks['Business Requirements'] :
                        sec.key === 'StakeholderRS' ? projectBlocks['Stakeholder Requirements'] :
                        sec.key === 'SystemRS' ? projectBlocks['System Requirements'] :
                        sec.key === 'SoftwareRS' ? projectBlocks['Software Requirements'] : null) || [];
        blocks.forEach(b => {
            const c = b.content || '';
            if (c.includes('<figure') || c.includes('<img')) figCount++;
            if (c.includes('<table')) tblCount++;
        });
    });

    const totalFigAndTbl = figCount + tblCount;
    // An A4 page accommodates ~22 figure/table list items
    const figTblPages = Math.max(1, Math.ceil(totalFigAndTbl / 22));
    curPage += figTblPages;

    // References, Glossary, Acronyms (compact tables fit together)
    if (options.glossary !== false) {
        pageMap['1.5'] = curPage;
        pageMap['1.5.1'] = curPage;
        pageMap['1.5.2'] = curPage;
        pageMap['tab-1-5-1'] = curPage;
        pageMap['tab-1-5-2'] = curPage;
        pageMap['1.6'] = curPage;
        pageMap['tab-1-6-1'] = curPage;
        pageMap['1.7'] = curPage;
        pageMap['tab-1-7-1'] = curPage;
        const refRows = (complianceList || []).length + (guidanceList || []).length + (glossaryList || []).length + (acronymsList || []).length;
        const refPages = Math.max(1, Math.ceil(Math.max(1, refRows) / 20));
        curPage += refPages;
    }

    // Section 2: Requirements Traceability Matrix (RTM) - Landscape format
    if (options.rtm !== false) {
        pageMap['2'] = curPage;
        pageMap['tab-2-1'] = curPage;
        const rtmRows = (rtmData || []).length;
        const rtmPages = Math.max(1, Math.ceil(Math.max(1, rtmRows) / 10));
        curPage += rtmPages;
    }

    // Specification Chapters (BusinessRS, StakeholderRS, SystemRS, SoftwareRS)
    // Calibrated typography weights for A4 layout with headings, tables and figures
    const CHARS_PER_PAGE = 2500;
    const TABLE_BASE_WEIGHT = 200;
    const TABLE_ROW_WEIGHT = 60;
    const FIGURE_PAGE_WEIGHT = 700;

    (sectionOrder || []).forEach(sec => {
        if (!options[sec.key]) return;

        const chapStart = curPage;
        pageMap[String(sec.num)] = chapStart;
        pageMap[String(sec.defaultNum)] = chapStart;

        const blocks = projectBlocks[sec.key] || 
                       (sec.key === 'BusinessRS' ? projectBlocks['Business Requirements'] :
                        sec.key === 'StakeholderRS' ? projectBlocks['Stakeholder Requirements'] :
                        sec.key === 'SystemRS' ? projectBlocks['System Requirements'] :
                        sec.key === 'SoftwareRS' ? projectBlocks['Software Requirements'] : null) || [];

        let chapCurPage = chapStart;
        let accWeight = 0;

        blocks.forEach(b => {
            if (!b || b.disabled) return;
            pageMap[b.id] = chapCurPage;
            if (options.renumberConsecutively && sec.num !== sec.defaultNum) {
                const origPrefix = String(sec.defaultNum);
                if (b.id && b.id.startsWith(origPrefix + '.')) {
                    pageMap[`${sec.num}.${b.id.slice(origPrefix.length + 1)}`] = chapCurPage;
                }
            }

            const cleanContent = (b.content || '').replace(/src="data:image\/[^;]+;base64,[^"]+"/g, '');
            const textLen = cleanContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().length;
            const numTables = (cleanContent.match(/<table/gi) || []).length;
            const numRows = (cleanContent.match(/<tr/gi) || []).length;
            const numFigs = (cleanContent.match(/<figure|<img/gi) || []).length;
            
            const weight = 250 + textLen + (numTables * TABLE_BASE_WEIGHT) + (numRows * TABLE_ROW_WEIGHT) + (numFigs * FIGURE_PAGE_WEIGHT);
            accWeight += weight;

            if (accWeight >= CHARS_PER_PAGE) {
                const add = Math.floor(accWeight / CHARS_PER_PAGE);
                chapCurPage += add;
                accWeight = accWeight % CHARS_PER_PAGE;
            }
        });

        curPage = Math.max(chapStart + 1, chapCurPage + (accWeight > 0 ? 1 : 0));
    });

    pageMap['__total__'] = curPage - 1;
    return pageMap;
};

// Helper: Cleanly parse formal table caption and number
const parseTableCaption = (rawText, fallbackNum, fallbackTitle) => {
    if (!rawText) return { num: fallbackNum, title: fallbackTitle };
    const cleaned = String(rawText).trim().replace(/\s+/g, ' ');
    const match = cleaned.match(/^Table\s+([\d.]+)\s*[:.\-–]?\s*(.*)$/i);
    if (match) {
        const num = `Table ${match[1]}`;
        const title = match[2] ? match[2].trim().replace(/^[:.\-–]\s*/, '') : '';
        return { num, title: title || fallbackTitle };
    }
    return { num: fallbackNum, title: cleaned.replace(/^Table\s*[:.\-–]?\s*/i, '') || fallbackTitle };
};

// Helper: Extract accurate table metadata using Cheerio (including preceding .table-caption)
const extractTableMetadataCheerio = (tbl, block, tIdx, $, renumberInfo = null) => {
    const $tbl = $(tbl);
    const fallbackNum = $tbl.attr('data-table-num') || 
        (standardTableSkeletons[block?.id]?.tableNum) || 
        `Table ${block?.id || '0'}.${tIdx + 1}`;
    const fallbackTitle = $tbl.attr('data-caption') || 
        (standardTableSkeletons[block?.id]?.caption) || 
        (standardTableSkeletons[block?.id]?.title) || 
        (block?.title ? (block.title.toLowerCase().includes('requirement') ? `${block.title} Specifications` : `${block.title} Matrix`) : 'Specification Table');

    let result = null;

    // 1. Direct caption inside table
    const capText = $tbl.find('caption').first().text().trim();
    if (capText) {
        result = parseTableCaption(capText, fallbackNum, fallbackTitle);
    }

    // 2. Preceding element(s) - check up to 4 siblings backwards
    if (!result) {
        let prev = $tbl.prev();
        let step = 0;
        while (prev.length > 0 && step < 4) {
            if (prev.is('table')) break;
            if (prev.hasClass('table-caption')) {
                const text = prev.text().trim();
                if (text) {
                    result = parseTableCaption(text, fallbackNum, fallbackTitle);
                    break;
                }
            }
            const innerCap = prev.find('.table-caption').first();
            if (innerCap.length > 0 && innerCap.text().trim()) {
                result = parseTableCaption(innerCap.text().trim(), fallbackNum, fallbackTitle);
                break;
            }
            const prevText = prev.text().trim();
            if (/^Table\s+[\d.]+/i.test(prevText)) {
                result = parseTableCaption(prevText, fallbackNum, fallbackTitle);
                break;
            }
            prev = prev.prev();
            step++;
        }
    }

    // 3. Parent container
    if (!result) {
        const parentCap = $tbl.parent().find('.table-caption').first();
        if (parentCap.length > 0 && parentCap.text().trim()) {
            result = parseTableCaption(parentCap.text().trim(), fallbackNum, fallbackTitle);
        }
    }

    // 4. Attributes
    if (!result && $tbl.attr('data-caption')) {
        result = { num: fallbackNum, title: $tbl.attr('data-caption').trim() };
    }

    // 5. Standard skeleton fallback
    if (!result && standardTableSkeletons[block?.id]) {
        const skel = standardTableSkeletons[block.id];
        result = { num: skel.tableNum, title: skel.caption || skel.title };
    }

    if (!result) {
        result = { num: fallbackNum, title: fallbackTitle };
    }

    if (renumberInfo?.active && renumberInfo.defaultNum && renumberInfo.num !== renumberInfo.defaultNum) {
        const origPrefix = `Table ${renumberInfo.defaultNum}.`;
        if (result.num.startsWith(origPrefix)) {
            result.num = `Table ${renumberInfo.num}.${result.num.slice(origPrefix.length)}`;
        }
    }

    return result;
};

// Helper: Cleanly parse formal figure caption and number
const parseFigureCaption = (rawText, fallbackNum, fallbackTitle) => {
    if (!rawText) return { num: fallbackNum, title: fallbackTitle };
    const cleaned = String(rawText).trim().replace(/\s+/g, ' ');
    const match = cleaned.match(/^Figure\s+([\d.]+)\s*[:.\-–]?\s*(.*)$/i);
    if (match) {
        const num = `Figure ${match[1]}`;
        const title = match[2] ? match[2].trim().replace(/^[:.\-–]\s*/, '') : '';
        return { num, title: title || fallbackTitle };
    }
    return { num: fallbackNum, title: cleaned.replace(/^Figure\s*[:.\-–]?\s*/i, '') || fallbackTitle };
};

// Helper: Extract accurate figure metadata using Cheerio
const extractFigureMetadataCheerio = (fig, block, idx, $, renumberInfo = null) => {
    const $fig = $(fig);
    const fallbackNum = $fig.attr('data-figure-num') || `Figure ${block?.id || '0'}.${idx + 1}`;
    const fallbackTitle = $fig.attr('data-caption') || (block?.title ? `${block.title} Diagram` : 'System Diagram');

    let result = null;

    // 1. Direct figcaption inside figure
    const capText = $fig.find('figcaption').first().text().trim();
    if (capText) {
        result = parseFigureCaption(capText, fallbackNum, fallbackTitle);
    }

    // 2. Preceding or following siblings
    if (!result) {
        const prev = $fig.prev();
        if (prev.length > 0 && (prev.hasClass('figure-caption') || /^Figure\s+[\d.]+/i.test(prev.text().trim()))) {
            result = parseFigureCaption(prev.text().trim(), fallbackNum, fallbackTitle);
        }
    }
    if (!result) {
        const next = $fig.next();
        if (next.length > 0 && (next.hasClass('figure-caption') || /^Figure\s+[\d.]+/i.test(next.text().trim()))) {
            result = parseFigureCaption(next.text().trim(), fallbackNum, fallbackTitle);
        }
    }

    // 3. Child image attributes
    if (!result) {
        const img = $fig.find('img').first();
        if (img.length > 0) {
            const alt = img.attr('alt') || img.attr('title');
            if (alt && /^Figure\s+[\d.]+/i.test(alt)) {
                result = parseFigureCaption(alt, fallbackNum, fallbackTitle);
            } else if (alt) {
                result = { num: fallbackNum, title: alt.trim() };
            }
        }
    }

    if (!result && $fig.attr('data-caption')) {
        result = { num: fallbackNum, title: $fig.attr('data-caption').trim() };
    }

    if (!result) {
        result = { num: fallbackNum, title: fallbackTitle };
    }

    if (renumberInfo?.active && renumberInfo.defaultNum && renumberInfo.num !== renumberInfo.defaultNum) {
        const origPrefix = `Figure ${renumberInfo.defaultNum}.`;
        if (result.num.startsWith(origPrefix)) {
            result.num = `Figure ${renumberInfo.num}.${result.num.slice(origPrefix.length)}`;
        }
    }

    return result;
};

// Helper: Extract image metadata for standalone images using Cheerio
const extractImageMetadataCheerio = (img, block, idx, $, renumberInfo = null) => {
    const $img = $(img);
    const fallbackNum = `Figure ${block?.id || '0'}.${idx + 1}`;
    const fallbackTitle = $img.attr('alt') || $img.attr('title') || (block?.title ? `${block.title} Diagram` : 'System Diagram');

    let result = null;
    const prev = $img.prev();
    if (prev.length > 0 && (prev.hasClass('figure-caption') || /^Figure\s+[\d.]+/i.test(prev.text().trim()))) {
        result = parseFigureCaption(prev.text().trim(), fallbackNum, fallbackTitle);
    }
    if (!result) {
        const next = $img.next();
        if (next.length > 0 && (next.hasClass('figure-caption') || /^Figure\s+[\d.]+/i.test(next.text().trim()))) {
            result = parseFigureCaption(next.text().trim(), fallbackNum, fallbackTitle);
        }
    }
    if (!result) {
        const alt = $img.attr('alt') || $img.attr('title');
        if (alt && /^Figure\s+[\d.]+/i.test(alt)) {
            result = parseFigureCaption(alt, fallbackNum, fallbackTitle);
        }
    }

    if (!result) {
        result = { num: fallbackNum, title: fallbackTitle };
    }

    if (renumberInfo?.active && renumberInfo.defaultNum && renumberInfo.num !== renumberInfo.defaultNum) {
        const origPrefix = `Figure ${renumberInfo.defaultNum}.`;
        if (result.num.startsWith(origPrefix)) {
            result.num = `Figure ${renumberInfo.num}.${result.num.slice(origPrefix.length)}`;
        }
    }

    return result;
};

// Deduplicate HTML element IDs and Word bookmark names deterministically in document order
const makeUniqueId = (base, usedSet, sep = '-') => {
    if (!usedSet) return base;
    if (!usedSet.has(base)) {
        usedSet.add(base);
        return base;
    }
    let idx = 2;
    while (usedSet.has(`${base}${sep}${idx}`)) idx++;
    const unique = `${base}${sep}${idx}`;
    usedSet.add(unique);
    return unique;
};

// Build complete hierarchical Table of Contents items with Clickable Navigation Anchors
const buildTocItems = (options, sectionOrder, projectBlocks, complianceList, guidanceList, glossaryList, acronymsList, project = null, preExtractedTables = null, rtmData = [], clientPageMap = null) => {
    const calculatedMap = calculateDocumentPages(options, sectionOrder, projectBlocks, complianceList, guidanceList, glossaryList, acronymsList, rtmData);
    const pageMap = (clientPageMap && Object.keys(clientPageMap).length > 0)
        ? { ...calculatedMap, ...clientPageMap }
        : calculatedMap;
    const getPageNum = (id) => String(pageMap[id] || getSectionPageNum(id));
    const items = [];
    const usedSecAnchors = new Set(['sec-cover', 'sec-1', 'sec-1-1', 'sec-1-2', 'sec-1-3', 'sec-1-4', 'sec-1-5', 'sec-1-5-1', 'sec-1-5-2', 'sec-1-6', 'sec-1-7', 'sec-2']);
    const usedSecBookmarks = new Set(['bm_sec_cover', 'bm_sec_1', 'bm_sec_1_1', 'bm_sec_1_2', 'bm_sec_1_3', 'bm_sec_1_4', 'bm_sec_1_5', 'bm_sec_1_5_1', 'bm_sec_1_5_2', 'bm_sec_1_6', 'bm_sec_1_7', 'bm_sec_2']);

    // Cover Page (Page 1) matching HTG Standard
    if (project) {
        items.push({ 
            title: getCoverDocTitle(project), 
            page: '1', 
            depth: 1, 
            isMain: true, 
            anchorId: 'sec-cover', 
            bookmark: 'bm_sec_cover' 
        });
    }

    // Section 1: Project Details & Front Matter
    if (options.details) {
        items.push({ title: '1. Project Details', page: getPageNum('1'), depth: 1, isMain: true, anchorId: 'sec-1', bookmark: 'bm_sec_1' });
        items.push({ title: '1.1. Document Identification Details', page: getPageNum('1.1'), depth: 2, isMain: false, anchorId: 'sec-1-1', bookmark: 'bm_sec_1_1' });
    }
    items.push({ title: '1.2. Table of Contents', page: getPageNum('1.2'), depth: 2, isMain: false, anchorId: 'sec-1-2', bookmark: 'bm_sec_1_2' });
    items.push({ title: '1.3. List of Figures', page: getPageNum('1.3'), depth: 2, isMain: false, anchorId: 'sec-1-3', bookmark: 'bm_sec_1_3' });
    items.push({ title: '1.4. List of Tables', page: getPageNum('1.4'), depth: 2, isMain: false, anchorId: 'sec-1-4', bookmark: 'bm_sec_1_4' });

    if (options.glossary) {
        items.push({ title: '1.5. References', page: getPageNum('1.5'), depth: 2, isMain: false, anchorId: 'sec-1-5', bookmark: 'bm_sec_1_5' });
        if (complianceList && complianceList.length > 0) {
            items.push({ title: '1.5.1. Compliance', page: getPageNum('1.5.1'), depth: 3, isMain: false, anchorId: 'sec-1-5-1', bookmark: 'bm_sec_1_5_1' });
        }
        if (guidanceList && guidanceList.length > 0) {
            items.push({ title: '1.5.2. Guidance', page: getPageNum('1.5.2'), depth: 3, isMain: false, anchorId: 'sec-1-5-2', bookmark: 'bm_sec_1_5_2' });
        }
        items.push({ title: '1.6. Terms and Definitions', page: getPageNum('1.6'), depth: 2, isMain: false, anchorId: 'sec-1-6', bookmark: 'bm_sec_1_6' });
        items.push({ title: '1.7. Acronyms and Abbreviations', page: getPageNum('1.7'), depth: 2, isMain: false, anchorId: 'sec-1-7', bookmark: 'bm_sec_1_7' });
    }

    // Section 2: Requirements Traceability Matrix
    if (options.rtm) {
        items.push({ title: '2. Requirement Traceability Matrix (RTM)', page: getPageNum('2'), depth: 1, isMain: true, anchorId: 'sec-2', bookmark: 'bm_sec_2' });
    }

    // Sections 3, 4, 5, 6
    const pb = projectBlocks || {};
    sectionOrder.forEach(sec => {
        if (!options[sec.key]) return;
        const blocks = pb[sec.key] || 
                       (sec.key === 'BusinessRS' ? pb['Business Requirements'] :
                        sec.key === 'StakeholderRS' ? pb['Stakeholder Requirements'] :
                        sec.key === 'SystemRS' ? pb['System Requirements'] :
                        sec.key === 'SoftwareRS' ? pb['Software Requirements'] : null) || [];
        
        const mainPage = getPageNum(String(sec.defaultNum || sec.num));
        items.push({ 
            title: `${sec.num}. ${sec.title}`, 
            page: String(mainPage), 
            depth: 1, 
            isMain: true, 
            anchorId: `sec-${sec.num}`,
            bookmark: `bm_sec_${sec.num}`
        });

        const renumberInfo = {
            active: !!options?.renumberConsecutively,
            num: sec.num,
            defaultNum: sec.defaultNum
        };

        // Subsections with hierarchy indentation
        blocks.forEach(b => {
            if (!b || !b.id) return;
            let bIdStr = String(b.displayNumber || b.id);
            if (options?.renumberConsecutively && sec.defaultNum && sec.num !== sec.defaultNum) {
                const origPrefix = String(sec.defaultNum);
                if (bIdStr.startsWith(origPrefix + '.')) {
                    bIdStr = `${sec.num}.${bIdStr.slice(origPrefix.length + 1)}`;
                }
            }
            const depth = bIdStr.split('.').length;
            const pageNum = getPageNum(b.id || bIdStr);
            const anchorSlug = bIdStr.replace(/\./g, '-');
            items.push({
                title: `${bIdStr}. ${b.title || ''}`,
                page: String(pageNum),
                depth: Math.min(depth, 4),
                isMain: false,
                isTable: false,
                anchorId: makeUniqueId(`sec-${anchorSlug}`, usedSecAnchors, '-'),
                bookmark: makeUniqueId(`bm_sec_${bIdStr.replace(/\./g, '_')}`, usedSecBookmarks, '_')
            });

            // Fast Table linking: Reuse pre-extracted tables list (including pre-deduplicated anchors/bookmarks)
            let blockTables = [];
            if (preExtractedTables && Array.isArray(preExtractedTables)) {
                blockTables = preExtractedTables.filter(t => t.sectionId === b.id);
            } else if (b.content && b.content.includes('<table')) {
                const $ = cheerio.load(b.content);
                $('table').each((tIdx, tbl) => {
                    const meta = extractTableMetadataCheerio(tbl, b, tIdx, $, renumberInfo);
                    blockTables.push(meta);
                });
            }
            if (blockTables.length === 0 && standardTableSkeletons[b.id]) {
                const skel = standardTableSkeletons[b.id];
                blockTables.push({ num: skel.tableNum, title: skel.caption || skel.title });
            }

            blockTables.forEach(t => {
                const tblSlug = t.num.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                const tblBm = 'bm_tab_' + t.num.replace(/[^a-zA-Z0-9_]/g, '_');
                items.push({
                    title: `${t.num}: ${t.title}`,
                    page: String(t.page || pageNum),
                    depth: Math.min(depth + 1, 5),
                    isMain: false,
                    isTable: true,
                    anchorId: t.anchorId || `tab-${tblSlug}`,
                    bookmark: t.bookmark || tblBm
                });
            });
        });
    });

    return items;
};

// Helper to extract Figures and Tables for List of Figures & List of Tables with unique anchors & bookmarks
const extractFiguresAndTables = (projectBlocks, complianceList, guidanceList, glossaryList, acronymsList, rtmData, exportOptions, pageMap = {}, sectionOrder = null) => {
    const figures = [];
    const tables = [];
    const usedAnchors = new Set();
    const usedBookmarks = new Set();

    // Standard Tables
    if (exportOptions.details) {
        tables.push({ num: 'Table 1.1', title: 'Document Identification Details', page: String(pageMap['1.1'] || 2), anchorId: makeUniqueId('tab-1-1', usedAnchors, '-'), bookmark: makeUniqueId('bm_tab_1_1', usedBookmarks, '_') });
        tables.push({ num: 'Table 1.2', title: 'Document Revision History', page: String(pageMap['tab-1-2'] || pageMap['1.1'] || 3), anchorId: makeUniqueId('tab-1-2', usedAnchors, '-'), bookmark: makeUniqueId('bm_tab_1_2', usedBookmarks, '_') });
    }
    if (exportOptions.glossary) {
        if (complianceList && complianceList.length > 0) tables.push({ num: 'Table 1.5.1', title: 'Compliance Standards', page: String(pageMap['1.5.1'] || 5), anchorId: makeUniqueId('tab-1-5-1', usedAnchors, '-'), bookmark: makeUniqueId('bm_tab_1_5_1', usedBookmarks, '_') });
        if (guidanceList && guidanceList.length > 0) tables.push({ num: 'Table 1.5.2', title: 'Guidance Documents', page: String(pageMap['1.5.2'] || 5), anchorId: makeUniqueId('tab-1-5-2', usedAnchors, '-'), bookmark: makeUniqueId('bm_tab_1_5_2', usedBookmarks, '_') });
        if (glossaryList && glossaryList.length > 0) tables.push({ num: 'Table 1.6.1', title: 'Terms and Definitions', page: String(pageMap['1.6'] || 6), anchorId: makeUniqueId('tab-1-6-1', usedAnchors, '-'), bookmark: makeUniqueId('bm_tab_1_6_1', usedBookmarks, '_') });
        if (acronymsList && acronymsList.length > 0) tables.push({ num: 'Table 1.7.1', title: 'Acronyms and Abbreviations', page: String(pageMap['1.7'] || 8), anchorId: makeUniqueId('tab-1-7-1', usedAnchors, '-'), bookmark: makeUniqueId('bm_tab_1_7_1', usedBookmarks, '_') });
    }
    if (exportOptions.rtm && rtmData.length > 0) {
        tables.push({ num: 'Table 2.1', title: 'Requirements Traceability Matrix (RTM)', page: String(pageMap['2'] || 11), anchorId: makeUniqueId('tab-2-1', usedAnchors, '-'), bookmark: makeUniqueId('bm_tab_2_1', usedBookmarks, '_') });
    }

    // Scan blocks for figures and requirement tables
    const pb = projectBlocks || {};
    const sectionKeys = (Array.isArray(sectionOrder) && sectionOrder.length > 0)
        ? sectionOrder.map(s => s.key)
        : ['BusinessRS', 'StakeholderRS', 'SystemRS', 'SoftwareRS'];
    sectionKeys.forEach(key => {
        if (!exportOptions[key]) return;
        const secMeta = Array.isArray(sectionOrder) ? sectionOrder.find(s => s.key === key) : null;
        const renumberInfo = secMeta ? {
            active: !!exportOptions?.renumberConsecutively,
            num: secMeta.num,
            defaultNum: secMeta.defaultNum
        } : null;

        const blocks = pb[key] || 
                       (key === 'BusinessRS' ? pb['Business Requirements'] :
                        key === 'StakeholderRS' ? pb['Stakeholder Requirements'] :
                        key === 'SystemRS' ? pb['System Requirements'] :
                        key === 'SoftwareRS' ? pb['Software Requirements'] : null) || [];
        
        blocks.forEach(b => {
            let foundTbl = false;
            // FAST PATH: Only run Cheerio if the content actually contains HTML markup for figures, images, or tables!
            if (b.content && (b.content.includes('<figure') || b.content.includes('<img') || b.content.includes('<table'))) {
                const $ = cheerio.load(b.content);
                $('figure').each((idx, fig) => {
                    const meta = extractFigureMetadataCheerio(fig, b, idx, $, renumberInfo);
                    const figSlug = meta.num.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                    const figBm = 'bm_fig_' + meta.num.replace(/[^a-zA-Z0-9_]/g, '_');
                    figures.push({ 
                        num: meta.num, 
                        title: meta.title, 
                        section: b.title, 
                        sectionId: b.id,
                        sourceType: 'figure',
                        localIdx: idx,
                        page: String(getFigurePageNum(meta.num, b.id, pageMap)), 
                        anchorId: makeUniqueId(`fig-${figSlug}`, usedAnchors, '-'), 
                        bookmark: makeUniqueId(figBm, usedBookmarks, '_') 
                    });
                });

                // Catch standalone <img> tags not inside <figure>
                let standaloneImgIdx = 0;
                $('img').each((idx, img) => {
                    if ($(img).closest('figure').length === 0) {
                        const sIdx = standaloneImgIdx++;
                        const meta = extractImageMetadataCheerio(img, b, sIdx, $, renumberInfo);
                        const figSlug = meta.num.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                        const figBm = 'bm_fig_' + meta.num.replace(/[^a-zA-Z0-9_]/g, '_');
                        figures.push({ 
                            num: meta.num, 
                            title: meta.title, 
                            section: b.title, 
                            sectionId: b.id,
                            sourceType: 'standalone-img',
                            localIdx: sIdx,
                            page: String(getFigurePageNum(meta.num, b.id, pageMap)), 
                            anchorId: makeUniqueId(`fig-${figSlug}`, usedAnchors, '-'), 
                            bookmark: makeUniqueId(figBm, usedBookmarks, '_') 
                        });
                    }
                });

                // Check for custom tables inside content
                $('table').each((idx, tbl) => {
                    foundTbl = true;
                    const meta = extractTableMetadataCheerio(tbl, b, idx, $, renumberInfo);
                    const tblSlug = meta.num.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                    const tblBm = 'bm_tab_' + meta.num.replace(/[^a-zA-Z0-9_]/g, '_');
                    tables.push({ 
                        num: meta.num, 
                        title: meta.title, 
                        sectionId: b.id,
                        sourceType: 'table',
                        localIdx: idx,
                        page: String(getTablePageNum(meta.num, b.id, pageMap)), 
                        anchorId: makeUniqueId(`tab-${tblSlug}`, usedAnchors, '-'), 
                        bookmark: makeUniqueId(tblBm, usedBookmarks, '_') 
                    });
                });
            }

            // If no table inside content, check standard skeleton
            if (!foundTbl && standardTableSkeletons[b.id]) {
                const skel = standardTableSkeletons[b.id];
                let tblNum = skel.tableNum;
                if (renumberInfo?.active && renumberInfo.defaultNum && renumberInfo.num !== renumberInfo.defaultNum) {
                    const origPrefix = `Table ${renumberInfo.defaultNum}.`;
                    if (tblNum.startsWith(origPrefix)) {
                        tblNum = `Table ${renumberInfo.num}.${tblNum.slice(origPrefix.length)}`;
                    }
                }
                const caption = skel.caption || skel.title;
                const tblSlug = tblNum.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                const tblBm = 'bm_tab_' + tblNum.replace(/[^a-zA-Z0-9_]/g, '_');
                tables.push({ 
                    num: tblNum, 
                    title: caption, 
                    sectionId: b.id,
                    sourceType: 'skeleton',
                    localIdx: 0,
                    page: String(getTablePageNum(tblNum, b.id, pageMap)), 
                    anchorId: makeUniqueId(`tab-${tblSlug}`, usedAnchors, '-'), 
                    bookmark: makeUniqueId(tblBm, usedBookmarks, '_') 
                });
            }

            // Requirements are tracked in Section 2 (RTM) and not rendered as extra sub-tables under each section.
        });
    });

    return { figures, tables };
};

// Detect Chrome executable across Local, Cloud containers (Render/Docker), and Linux
const getExecutablePath = () => {
    // 1. Explicit environment variable if specified
    if (process.env.PUPPETEER_EXECUTABLE_PATH && fs.existsSync(process.env.PUPPETEER_EXECUTABLE_PATH)) {
        return process.env.PUPPETEER_EXECUTABLE_PATH;
    }

    // 2. Puppeteer's native resolution mechanism
    try {
        if (typeof puppeteer.executablePath === 'function') {
            const pptrDefault = puppeteer.executablePath();
            if (pptrDefault && fs.existsSync(pptrDefault)) {
                return pptrDefault;
            }
        }
    } catch (e) {
        // Continue to fallback search
    }

    // 3. Search local cached installations (Render persistent project directories)
    const candidateDirs = [
        path.join(__dirname, '..', '.cache', 'puppeteer'),
        path.join(__dirname, '.cache', 'puppeteer'),
        path.join(process.cwd(), '.cache', 'puppeteer'),
        path.join(process.cwd(), 'backend', '.cache', 'puppeteer'),
        '/opt/render/.cache/puppeteer',
        path.join(os.homedir(), '.cache', 'puppeteer')
    ];

    for (const baseDir of candidateDirs) {
        if (fs.existsSync(baseDir)) {
            const findChrome = (dir, depth = 0) => {
                if (depth > 6) return null;
                try {
                    const entries = fs.readdirSync(dir, { withFileTypes: true });
                    for (const entry of entries) {
                        const full = path.join(dir, entry.name);
                        if (entry.isDirectory()) {
                            const res = findChrome(full, depth + 1);
                            if (res) return res;
                        } else if (entry.name === 'chrome' || entry.name === 'chrome.exe' || entry.name === 'chromium') {
                            return full;
                        }
                    }
                } catch (e) {}
                return null;
            };
            const bin = findChrome(baseDir);
            if (bin && fs.existsSync(bin)) {
                return bin;
            }
        }
    }

    // 4. Standard Linux and Windows system paths
    const systemPaths = [
        '/usr/bin/google-chrome-stable',
        '/usr/bin/google-chrome',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
    ];
    for (const p of systemPaths) {
        if (fs.existsSync(p)) {
            return p;
        }
    }

    return undefined;
};


// High-Performance Chromium Process Pool with Automatic Idle Eviction (Memory-Safe for 512MB environments)
let sharedBrowser = null;
let browserLaunchPromise = null;
let browserIdleTimer = null;
const BROWSER_IDLE_TIMEOUT_MS = 45000; // Automatically close Chromium after 45s of inactivity to reclaim ~300MB RAM

function resetBrowserIdleTimer() {
    if (browserIdleTimer) {
        clearTimeout(browserIdleTimer);
    }
    browserIdleTimer = setTimeout(async () => {
        if (sharedBrowser) {
            try {
                console.log('Reclaiming memory: Closing idle Chromium process pool.');
                await sharedBrowser.close();
            } catch (e) {}
            sharedBrowser = null;
            browserLaunchPromise = null;
            if (global.gc) {
                try { global.gc(); } catch (e) {}
            }
        }
    }, BROWSER_IDLE_TIMEOUT_MS);
}

async function getSharedBrowser() {
    resetBrowserIdleTimer();
    if (sharedBrowser && sharedBrowser.isConnected()) {
        return sharedBrowser;
    }
    if (browserLaunchPromise) {
        return browserLaunchPromise;
    }

    browserLaunchPromise = (async () => {
        try {
            const execPath = getExecutablePath();
            const browser = await puppeteer.launch({
                headless: 'new',
                executablePath: execPath,
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-gpu',
                    '--no-first-run',
                    '--no-zygote',
                    ...(process.platform === 'linux' ? ['--single-process'] : []),
                    '--disable-extensions',
                    '--disable-background-networking',
                    '--disable-background-timer-throttling',
                    '--disable-backgrounding-occluded-windows',
                    '--disable-breakpad',
                    '--disable-component-update',
                    '--disable-domain-reliability',
                    '--disable-sync',
                    '--disable-translate',
                    '--mute-audio',
                    '--renderer-process-limit=1',
                    '--js-flags="--max-old-space-size=128"',
                    '--disable-features=IsolateOrigins,site-per-process',
                    '--disable-web-security',
                    '--disable-software-rasterizer'
                ]
            });

            browser.on('disconnected', () => {
                sharedBrowser = null;
                browserLaunchPromise = null;
            });

            sharedBrowser = browser;
            resetBrowserIdleTimer();
            return browser;
        } catch (err) {
            sharedBrowser = null;
            throw err;
        } finally {
            browserLaunchPromise = null;
        }
    })();

    return browserLaunchPromise;
}

// Memory-safe background warmup endpoint (Keeps Express instance warm with ~35MB RAM, NO Chromium overhead)
const handleWarmup = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const mem = process.memoryUsage();
    res.json({ 
        status: 'warm', 
        server: 'online', 
        timestamp: Date.now(),
        memoryRssMb: Math.round(mem.rss / 1024 / 1024)
    });
};
router.get('/warmup', handleWarmup);
router.post('/warmup', handleWarmup);

// Service health and memory usage inspection route
router.get('/health', (req, res) => {
    const mem = process.memoryUsage();
    res.json({
        status: 'healthy',
        memory: {
            rss: `${Math.round(mem.rss / 1024 / 1024)} MB`,
            heapTotal: `${Math.round(mem.heapTotal / 1024 / 1024)} MB`,
            heapUsed: `${Math.round(mem.heapUsed / 1024 / 1024)} MB`
        },
        browserActive: !!sharedBrowser
    });
});

// =========================================================================
// HTML DOCUMENT GENERATOR (Matches HTG Specification)
// =========================================================================
const buildHtmlDocument = (data) => {
    const { 
        project, 
        projectBlocks, 
        glossaryList, 
        acronymsList, 
        complianceList, 
        guidanceList, 
        revisionHistory, 
        exportOptions,
        marginPreset,
        fontSize,
        fontFamily,
        signatureScale
    } = data;
    if (!project) throw new Error('Project data is required.');

        const options = exportOptions || {
            details: true,
            glossary: true,
            rtm: true,
            BusinessRS: true,
            StakeholderRS: true,
            SystemRS: true,
            SoftwareRS: true
        };

        const marginConfig = getMarginConfig(marginPreset || data.pageSettings?.marginPreset);
        const fontConfig = getFontFamilyConfig(fontFamily || data.pageSettings?.fontFamily);
        const numFontSize = Number(fontSize || data.pageSettings?.fontSize) || 11;

        // Dynamic signature & chop sizing (default: 'large')
        const sigScale = (signatureScale || 'large').toLowerCase();
        let sigH = 65;
        let sigMaxW = 240;
        let chopS = 85;
        if (sigScale === 'xlarge') {
            sigH = 85;
            sigMaxW = 320;
            chopS = 110;
        } else if (sigScale === 'normal' || sigScale === 'standard') {
            sigH = 45;
            sigMaxW = 180;
            chopS = 60;
        }

        // Filter out internal metadata keys (e.g. __SECTION_STATUS__, __DISABLED_SECTIONS__) from public tables
        const cleanComplianceList = (complianceList || []).filter(c => {
            const k = c?.standardId || c?.key || '';
            return k && !k.startsWith('__');
        });
        const cleanGuidanceList = (guidanceList || []).filter(g => {
            const k = g?.guidanceId || g?.key || '';
            return k && !k.startsWith('__');
        });
        const cleanGlossaryList = (glossaryList || []).filter(g => {
            const k = g?.term || g?.key || '';
            return k && !k.startsWith('__');
        });
        const cleanAcronymsList = (acronymsList || []).filter(a => {
            const k = a?.acronym || a?.key || '';
            return k && !k.startsWith('__');
        });

        const approvers = parseApprovers(project.approvers);
        const rtmData = buildRtmData(projectBlocks, options);

        // Sections configuration with consecutive renumbering support (UAT-22 Fix)
        const baseSectionOrder = [
            { key: 'BusinessRS', defaultNum: 3, title: 'Business Requirements Specification (BusinessRS)' },
            { key: 'StakeholderRS', defaultNum: 4, title: 'Stakeholder Requirements Specification (StakeholderRS)' },
            { key: 'SystemRS', defaultNum: 5, title: 'System Requirements Specification (SystemRS)' },
            { key: 'SoftwareRS', defaultNum: 6, title: 'Software Requirements Specification (SoftwareRS)' }
        ];

        let nextChapterNum = 3;
        const sectionOrder = baseSectionOrder
            .filter(sec => !options || options[sec.key] !== false)
            .map(sec => {
                const num = options?.renumberConsecutively ? nextChapterNum++ : sec.defaultNum;
                return { ...sec, num, defaultNum: sec.defaultNum };
            });

        const calculatedMap = calculateDocumentPages(options, sectionOrder, projectBlocks, cleanComplianceList, cleanGuidanceList, cleanGlossaryList, cleanAcronymsList, rtmData);
        const clientMap = data?.clientPageMap || data?.pageMap;
        const pageMap = (clientMap && Object.keys(clientMap).length > 0)
            ? { ...calculatedMap, ...clientMap }
            : calculatedMap;
        const { figures, tables } = extractFiguresAndTables(projectBlocks, cleanComplianceList, cleanGuidanceList, cleanGlossaryList, cleanAcronymsList, rtmData, options, pageMap, sectionOrder);

        // Build HTML template
        let html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${project.name || 'SRS Document'}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: ${marginConfig.css};
      @bottom-right {
        content: counter(page);
      }
    }
    @page rtm-landscape {
      size: A4 landscape;
      margin: 10mm 12mm;
      @bottom-right {
        content: counter(page);
      }
    }
    .rtm-landscape-page {
      page: rtm-landscape;
      page-break-before: always;
      page-break-after: always;
      width: 100%;
    }
    body {
      font-family: ${fontConfig.cssFamily};
      color: #1e293b;
      line-height: 1.6;
      font-size: ${numFontSize}pt;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    * {
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    @media print {
      body {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .page-break {
        page-break-before: always !important;
        break-before: page !important;
      }
      .avoid-break {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
    }
    p, li, .block-content, .block-content p, .block-content li, .block-content div:not([class*="table"]):not([class*="toc"]):not([class*="caption"]) {
      font-size: ${numFontSize}pt;
      line-height: 1.6;
    }
    .page-break {
      page-break-before: always;
      clear: both;
    }
    .avoid-break {
      page-break-inside: avoid;
    }
    h1 {
      font-size: ${numFontSize + 6}pt;
      color: #0f172a;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 5px;
      margin-top: 22px;
      margin-bottom: 14px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    h2 {
      font-size: ${numFontSize + 3.5}pt;
      color: #1e293b;
      margin-top: 18px;
      margin-bottom: 10px;
      font-weight: 700;
    }
    h3 {
      font-size: ${numFontSize + 2}pt;
      color: #334155;
      margin-top: 14px;
      margin-bottom: 8px;
      font-weight: 700;
    }
    h4 {
      font-size: ${numFontSize + 1}pt;
      color: #475569;
      margin-top: 10px;
      margin-bottom: 6px;
      font-weight: 700;
    }
    ul, ol {
      margin: 8px 0 8px 24px;
      padding-left: 8px;
    }
    ul { list-style-type: disc; }
    ol { list-style-type: decimal; }
    ol ul, ul ul { list-style-type: disc; margin-top: 4px; margin-bottom: 4px; }
    li { margin-bottom: 4px; display: list-item; }
    p {
      margin: 0 0 10px 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 12px 0 18px 0;
      font-size: ${Math.max(numFontSize - 1.5, 8.5)}pt;
      page-break-inside: avoid;
    }
    th, td {
      border: 1px solid #94a3b8;
      padding: 6px 8px;
      vertical-align: top;
      text-align: left;
    }
    th {
      background-color: #f1f5f9;
      font-weight: 700;
      color: #0f172a;
    }
    .table-caption, h5.table-caption {
      font-style: italic;
      font-size: 9pt;
      font-weight: 600;
      color: #475569;
      margin-top: 8px;
      margin-bottom: 4px;
    }
    .figure-caption, h5.figure-caption {
      font-style: italic;
      font-size: 9.5pt;
      font-weight: 700;
      color: #334155;
      margin: 6px 0 0 0;
      text-align: center;
    }
    figure, figure.diagram-figure, figure.srs-figure {
      text-align: center;
      margin: 18px auto;
      page-break-inside: avoid;
    }
    figure img, figure.diagram-figure img, figure.srs-figure img {
      max-width: 95%;
      max-height: 480px;
      height: auto;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 4px;
      background: #fff;
      margin: 0 auto;
      display: block;
    }
    figcaption {
      margin-top: 8px;
      font-size: 9.5pt;
      font-weight: 700;
      font-style: italic;
      color: #334155;
      text-align: center;
    }
    .toc-item {
      padding: 3.5px 0;
      font-size: 9.5pt;
      line-height: 1.4;
    }
    .toc-link {
      text-decoration: none;
      color: inherit;
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      width: 100%;
    }
    .toc-link:hover {
      color: #1d4ed8;
    }
    .toc-title {
      color: #0f172a;
      font-weight: 500;
      max-width: 82%;
    }
    .toc-leader {
      flex-grow: 1;
      border-bottom: 1px dotted #94a3b8;
      margin: 0 8px;
      min-width: 15px;
    }
    .toc-page {
      font-weight: 700;
      color: #0f172a;
      text-align: right;
      min-width: 32px;
      flex-shrink: 0;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    /* HTG Landscape RTM Metadata and 17-column Table */
    .rtm-meta-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 10px;
      font-size: 7pt;
      page-break-inside: avoid;
    }
    .rtm-meta-table th, .rtm-meta-table td {
      border: 1px solid #64748b;
      padding: 2.5px 6px;
      line-height: 1.3;
    }
    .rtm-meta-title {
      background-color: #e2e8f0;
      text-align: center;
      font-weight: 800;
      font-size: 8.5pt;
      color: #0f172a;
      letter-spacing: 0.5px;
    }
    .rtm-htg-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 6.8pt;
      line-height: 1.25;
      table-layout: fixed;
    }
    .rtm-htg-table th {
      background-color: #f1f5f9;
      color: #0f172a;
      border: 1px solid #64748b;
      padding: 4px 3px;
      font-weight: 700;
      text-align: left;
      vertical-align: middle;
      font-size: 6.8pt;
    }
    .rtm-htg-table td {
      border: 1px solid #94a3b8;
      padding: 3px 3px;
      vertical-align: top;
      word-break: break-word;
      font-size: 6.8pt;
    }
    .rtm-htg-table tr {
      page-break-inside: avoid;
    }
    .cover-container {
      height: 90vh;
      display: flex;
      flex-direction: column;
      justify-content: center;
      text-align: center;
      padding: 40px 20px;
    }
    .cover-title {
      font-size: 26pt;
      font-weight: 800;
      color: #0f172a;
      margin-bottom: 8px;
      line-height: 1.2;
    }
    .cover-subtitle {
      font-size: 14pt;
      color: #475569;
      margin-bottom: 40px;
    }
    .cover-box {
      border: 2px solid #0f172a;
      border-radius: 8px;
      padding: 24px;
      margin: 0 auto;
      max-width: 480px;
      background: #fafafa;
      text-align: left;
    }
    .cover-row {
      display: flex;
      margin-bottom: 10px;
      font-size: 11pt;
    }
    .cover-label {
      width: 160px;
      font-weight: 700;
      color: #334155;
    }
    .cover-val {
      flex: 1;
      color: #0f172a;
      font-weight: 500;
    }
  </style>
</head>
<body>

  <!-- COVER PAGE (HTG Standard: Just the Title centered on Page 1) -->
  <div class="cover-container" id="sec-cover" style="min-height: 70vh; max-height: 75vh; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; padding: 20px; box-sizing: border-box; page-break-after: always; break-after: page; page-break-inside: avoid;">
    <div class="cover-title" style="font-size: 24pt; font-weight: 800; color: #0f172a; margin: 0 auto; line-height: 1.4; text-transform: uppercase; letter-spacing: 0.8px; max-width: 750px;">
      ${getCoverDocTitle(project)}
    </div>
  </div>
`;

        // 1. Project Details
        if (options.details) {
            const dateWritten = project.dateWritten || project.releaseDate || '-';
            const dateReviewed = project.dateReviewed || (approvers.some(a => a.signature && a.signature !== 'Pending') ? project.releaseDate : '-');
            const docStatus = project.docStatus || (approvers.length > 0 && approvers.every(a => a.signature && a.signature !== 'Pending') ? 'Final' : 'Draft');
            const sectionsChanged = project.sectionsChanged || 'All sections (Initial Release)';

            const revHistory = (revisionHistory && revisionHistory.length > 0) ? revisionHistory : [
              {
                version: project.docVersion || 'v1.0',
                description: project.description || 'Initial complete release of specification requirements.',
                date: project.releaseDate || '-',
                approvedBy: approvers.map(a => a.name).join(', ') || 'Leadership',
                revisedBy: project.writtenBy || 'Author'
              }
            ];

            html += `
  <h1 id="sec-1">1. Project Details</h1>
  <h2 id="sec-1-1">1.1. Document Identification Details</h2>
  <h5 class="table-caption" id="tab-1-1">Table 1.1: Document Identification Details</h5>
  <table>
    <tbody>
      <tr><th style="width: 32%;">Title of document</th><td>Humanoid Requirements Specification for ${project.name}</td></tr>
      <tr><th>Project name</th><td>${project.name || '-'}</td></tr>
      <tr><th>Name of humanoid robot</th><td>${project.humanoidName || '-'}</td></tr>
      <tr><th>Document version number</th><td>${project.docVersion || 'v1.0'}</td></tr>
      <tr><th>Release Date</th><td>${project.releaseDate || '-'}</td></tr>
      <tr>
        <th>Name and Signature of Approvers</th>
        <td>
          ${approvers.length > 0 ? approvers.map(a => `
            <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px dotted #e2e8f0; padding: 8px 0; margin-bottom: 6px;">
              <div>
                <div style="font-weight: 700; color: #0f172a; font-size: 10pt;">${a.name}</div>
                <div style="font-size: 8.5pt; color: #64748b; margin-top: 2px;">${a.role || 'Approver'}${a.signedAt ? ` &bull; Date: ${a.signedAt}` : ''}</div>
              </div>
              <div style="display: flex; align-items: center; gap: 14px;">
                ${a.signature && a.signature.startsWith('data:') 
                  ? `<div style="background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 4px 8px; display: inline-flex; align-items: center;">
                       <img src="${a.signature}" alt="Signature" style="height: ${sigH}px; max-width: ${sigMaxW}px; object-fit: contain; display: block;" />
                     </div>` 
                  : `<span style="color: ${a.signature && a.signature !== 'Pending' ? '#059669' : '#dc2626'}; font-style: italic; font-size: 9.5pt; font-weight: 600;">(${a.signature || 'Pending'})</span>`}
                ${a.chop && a.chop.startsWith('data:')
                  ? `<div style="position: relative; display: inline-flex; align-items: center;">
                       <img src="${a.chop}" alt="Official Seal" style="height: ${chopS}px; width: ${chopS}px; object-fit: contain; display: block;" />
                     </div>`
                  : ''}
              </div>
            </div>
          `).join('') : '-'}
        </td>
      </tr>
      <tr><th>Written by</th><td>${project.writtenBy || '-'}</td></tr>
      <tr><th>Date written</th><td>${dateWritten}</td></tr>
      <tr><th>Reviewed by</th><td>${project.reviewedBy || '-'}</td></tr>
      <tr><th>Date reviewed</th><td>${dateReviewed}</td></tr>
      <tr><th>Draft or final?</th><td><span style="display: inline-block; padding: 2px 8px; border-radius: 12px; font-weight: bold; font-size: 8.5pt; text-transform: uppercase; ${docStatus.toLowerCase() === 'final' ? 'background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0;' : 'background: #fffbeb; color: #b45309; border: 1px solid #fde68a;'}">${docStatus}</span></td></tr>
      <tr><th>Keywords</th><td>${project.keywords || '-'}</td></tr>
      <tr><th>Description / Remark</th><td>${project.description || '-'}</td></tr>
      <tr><th>Sections that have been changed in this version</th><td>${sectionsChanged}</td></tr>
    </tbody>
  </table>

  <div class="page-break"></div>
  <h2>Revision History</h2>
  <h5 class="table-caption" id="tab-1-2">Table 1.2: Document Revision History</h5>
  <table>
    <thead>
      <tr>
        <th style="width: 12%;">Version</th>
        <th style="width: 44%;">Description of Changes</th>
        <th style="width: 14%;">Date</th>
        <th style="width: 16%;">Approved By</th>
        <th style="width: 14%;">Revised By</th>
      </tr>
    </thead>
    <tbody>
      ${revHistory.map(r => `
        <tr>
          <td style="font-weight: 700; color: #0f172a;">${r.version || '-'}</td>
          <td>${r.description || '-'}</td>
          <td>${r.date || '-'}</td>
          <td>${r.approvedBy || '-'}</td>
          <td>${r.revisedBy || '-'}</td>
        </tr>
      `).join('')}
    </tbody>
  </table>
`;
        }

        // 1.2 Table of Contents, 1.3 List of Figures, 1.4 List of Tables
        const tocItems = buildTocItems(options, sectionOrder, projectBlocks, cleanComplianceList, cleanGuidanceList, cleanGlossaryList, cleanAcronymsList, project, tables, rtmData);

        html += `
<!-- FRONT_LISTS_START -->
  <div class="page-break"></div>
  <h2 id="sec-1-2">1.2. Table of Contents</h2>
  <div style="margin-bottom: 28px;">
    ${tocItems.map(item => `
      <div class="toc-item ${item.isMain ? 'toc-main' : ''}">
        <a href="#${item.anchorId}" class="toc-link">
          <span class="toc-title" style="padding-left: ${(item.depth - 1) * 14}px; ${item.isMain ? 'font-weight: 700; color: #0f172a;' : (item.isTable ? 'font-style: italic; color: #475569;' : 'font-weight: 400; color: #334155;')}">
            ${item.title}
          </span>
          <span class="toc-leader"></span>
          <span class="toc-page">${item.page}</span>
        </a>
      </div>
    `).join('')}
  </div>

  <div class="page-break"></div>
  <h2 id="sec-1-3">1.3. List of Figures</h2>
  <div style="margin-bottom: 28px;">
    ${figures.length > 0 ? figures.map(f => `
      <div class="toc-item">
        <a href="#${f.anchorId}" class="toc-link">
          <span class="toc-title"><strong>${f.num}:</strong> ${f.title}</span>
          <span class="toc-leader"></span>
          <span class="toc-page">${f.page || f.section}</span>
        </a>
      </div>
    `).join('') : '<p style="color: #64748b; font-style: italic;">No figures defined in this document.</p>'}
  </div>

  <h2 id="sec-1-4">1.4. List of Tables</h2>
  <div style="margin-bottom: 28px;">
    ${tables.length > 0 ? tables.map(t => `
      <div class="toc-item">
        <a href="#${t.anchorId}" class="toc-link">
          <span class="toc-title"><strong>${t.num}:</strong> ${t.title}</span>
          <span class="toc-leader"></span>
          <span class="toc-page">${t.page || '2'}</span>
        </a>
      </div>
    `).join('') : '<p style="color: #64748b; font-style: italic;">No tables defined.</p>'}
  </div>
<!-- FRONT_LISTS_END -->
`;

        // 1.5 - 1.7 References, Glossary, Acronyms
        if (options.glossary) {
            html += `
  <div class="page-break"></div>
  <h2 id="sec-1-5">1.5. References</h2>
  <h3 id="sec-1-5-1">1.5.1. Compliance</h3>
  <h5 class="table-caption" id="tab-1-5-1">Table 1.5.1: Compliance Standards</h5>
  <table>
    <thead><tr><th style="width: 35%;">Standard ID</th><th style="width: 65%;">Title / Scope</th></tr></thead>
    <tbody>
      ${cleanComplianceList && cleanComplianceList.length > 0 ? cleanComplianceList.map(c => `
        <tr><td><strong>${c.standardId || ''}</strong></td><td>${c.title || ''}</td></tr>
      `).join('') : '<tr><td colspan="2" style="color: #64748b; font-style: italic;">No compliance standards defined.</td></tr>'}
    </tbody>
  </table>

  <h3 id="sec-1-5-2">1.5.2. Guidance</h3>
  <h5 class="table-caption" id="tab-1-5-2">Table 1.5.2: Guidance Documents</h5>
  <table>
    <thead><tr><th style="width: 35%;">Guidance ID / Document</th><th style="width: 65%;">Title / Source</th></tr></thead>
    <tbody>
      ${cleanGuidanceList && cleanGuidanceList.length > 0 ? cleanGuidanceList.map(g => `
        <tr><td><strong>${g.guidanceId || ''}</strong></td><td>${g.title || ''}</td></tr>
      `).join('') : '<tr><td colspan="2" style="color: #64748b; font-style: italic;">No guidance references defined.</td></tr>'}
    </tbody>
  </table>

  <h2 id="sec-1-6">1.6. Terms and Definitions</h2>
  <h5 class="table-caption" id="tab-1-6-1">Table 1.6.1: Terms and Definitions</h5>
  <table>
    <thead><tr><th style="width: 30%;">Term</th><th style="width: 70%;">Definition</th></tr></thead>
    <tbody>
      ${cleanGlossaryList && cleanGlossaryList.length > 0 ? cleanGlossaryList.map(item => `
        <tr><td><strong>${item.term || ''}</strong></td><td>${item.definition || ''}</td></tr>
      `).join('') : '<tr><td colspan="2" style="color: #64748b; font-style: italic;">No glossary terms defined.</td></tr>'}
    </tbody>
  </table>

  <h2 id="sec-1-7">1.7. Acronyms and Abbreviations</h2>
  <h5 class="table-caption" id="tab-1-7-1">Table 1.7.1: Acronyms and Abbreviations</h5>
  <table>
    <thead><tr><th style="width: 30%;">Acronym</th><th style="width: 70%;">Full Definition</th></tr></thead>
    <tbody>
      ${cleanAcronymsList && cleanAcronymsList.length > 0 ? cleanAcronymsList.map(item => `
        <tr><td><strong>${item.acronym || ''}</strong></td><td>${item.definition || ''}</td></tr>
      `).join('') : '<tr><td colspan="2" style="color: #64748b; font-style: italic;">No acronyms defined.</td></tr>'}
    </tbody>
  </table>
`;
        }

        // 2. Requirement Traceability Matrix (RTM) - HTG Specification Landscape Format
        if (options.rtm) {
            const dateWritten = project.dateWritten || project.releaseDate || '-';
            const dateReviewed = project.dateReviewed || '-';

            html += `
  <div class="rtm-landscape-page" id="sec-2">
    <h1 style="margin-top: 0; margin-bottom: 6px; font-size: 14pt;">2. Requirement Traceability Matrix (RTM)</h1>
    <p style="font-size: 8pt; margin-bottom: 8px; line-height: 1.35;">The RTM table below shows the traceability between the business requirements, stakeholder/user requirements, system requirements, hardware requirements and software requirements. The traceability ensures that all relevant requirements are aligned. The RTM table also shows the verification and validation (V&amp;V) method that will be used to ensure that each requirement will be met.</p>
    
    <!-- HTG Metadata Header Block -->
    <table class="rtm-meta-table">
      <thead>
        <tr>
          <th colspan="4" class="rtm-meta-title">REQUIREMENTS TRACEABILITY MATRIX</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="width: 16%; font-weight: bold; background-color: #f8fafc;">Project name:</td>
          <td style="width: 34%;">${project.name || '-'}</td>
          <td style="width: 16%; font-weight: bold; background-color: #f8fafc;">Written by:</td>
          <td style="width: 34%;">${project.writtenBy || '-'}</td>
        </tr>
        <tr>
          <td style="font-weight: bold; background-color: #f8fafc;">Name of humanoid robot:</td>
          <td>${project.humanoidName || '-'}</td>
          <td style="font-weight: bold; background-color: #f8fafc;">Date written:</td>
          <td>${dateWritten}</td>
        </tr>
        <tr>
          <td style="font-weight: bold; background-color: #f8fafc;">Document version number:</td>
          <td>${project.docVersion || 'v1.0'}</td>
          <td style="font-weight: bold; background-color: #f8fafc;">Reviewed by:</td>
          <td>${project.reviewedBy || '-'}</td>
        </tr>
        <tr>
          <td style="font-weight: bold; background-color: #f8fafc;">Release Date:</td>
          <td>${project.releaseDate || '-'}</td>
          <td style="font-weight: bold; background-color: #f8fafc;">Date reviewed:</td>
          <td>${dateReviewed}</td>
        </tr>
      </tbody>
    </table>

    <h5 class="table-caption" id="tab-2-1" style="font-size: 8pt; margin-bottom: 4px;">Table 2.1: Requirements Traceability Matrix</h5>
    
    <!-- HTG 17-Column Table -->
    <table class="rtm-htg-table">
      <thead>
        <tr>
          <th style="width: 4.5%;">BR_ID</th>
          <th style="width: 10.5%;">BR</th>
          <th style="width: 4.5%;">Priority</th>
          <th style="width: 5.5%;">V&amp;V</th>
          <th style="width: 4.5%;">UC_ID</th>
          <th style="width: 6.5%;">Stakeholder</th>
          <th style="width: 10.5%;">UC</th>
          <th style="width: 5.5%;">V&amp;V</th>
          <th style="width: 4.5%;">FR_ID</th>
          <th style="width: 11%;">FR</th>
          <th style="width: 5.5%;">V&amp;V</th>
          <th style="width: 4.5%;">HR_ID</th>
          <th style="width: 10.5%;">HR</th>
          <th style="width: 5%;">V&amp;V</th>
          <th style="width: 4.5%;">SR_ID</th>
          <th style="width: 10.5%;">SR</th>
          <th style="width: 5%;">V&amp;V</th>
        </tr>
      </thead>
      <tbody>
        ${rtmData.length > 0 ? rtmData.map(row => {
          const strDesc = row.str?.description ? row.str.description.replace(/\(.*?\)/, '').trim() || '—' : '—';
          const strStakeholder = row.str ? (row.str.stakeholder || (row.str.description?.includes('(') ? row.str.description.match(/\((.*?)\)/)?.[1] : '—') || '—') : '—';

          return `
          <tr>
            <!-- BR -->
            <td style="font-weight: bold; color: #1e3a8a;">${row.br?.reqId || '—'}</td>
            <td>${row.br?.description || '—'}</td>
            <td style="text-align: center; font-weight: 600;">${row.br?.priority || '—'}</td>
            <td>${row.br?.vv || row.br?.v_and_v || '—'}</td>

            <!-- UC / STR -->
            <td style="font-weight: bold; color: #4338ca;">${row.str?.reqId || '—'}</td>
            <td>${strStakeholder}</td>
            <td>${strDesc}</td>
            <td>${row.str ? (row.str.vv || row.str.v_and_v || '—') : '—'}</td>

            <!-- FR / SYR -->
            <td style="font-weight: bold; color: #065f46;">${row.syr?.reqId || '—'}</td>
            <td>${row.syr?.description || '—'}</td>
            <td>${row.syr ? (row.syr.vv || row.syr.v_and_v || '—') : '—'}</td>

            <!-- HR -->
            <td style="font-weight: bold; color: #92400e;">${row.hr?.reqId || '—'}</td>
            <td>${row.hr?.description || '—'}</td>
            <td>${row.hr ? (row.hr.vv || row.hr.v_and_v || '—') : '—'}</td>

            <!-- SR -->
            <td style="font-weight: bold; color: #9f1239;">${row.sr?.reqId || '—'}</td>
            <td>${row.sr?.description || '—'}</td>
            <td>${row.sr ? (row.sr.vv || row.sr.v_and_v || '—') : '—'}</td>
          </tr>
        `}).join('') : '<tr><td colspan="17" style="text-align: center; color: #64748b; font-style: italic; padding: 12px;">No cross-level requirement linkages defined to build RTM matrix.</td></tr>'}
      </tbody>
    </table>
  </div>
`;
        }

        // Helper to inject unique anchor IDs into HTML content (figures, tables, images)
        const injectAnchorsIntoContent = (content, block, renumberInfo = null, preFigures = [], preTables = []) => {
            if (!content) return '';
            // FAST PATH: If block has no figure, image, or table, skip Cheerio completely!
            if (!content.includes('<figure') && !content.includes('<img') && !content.includes('<table')) {
                return content;
            }
            try {
                const $ = cheerio.load(content, null, false);
                $('figure').each((idx, fig) => {
                    const meta = extractFigureMetadataCheerio(fig, block, idx, $, renumberInfo);
                    const preFig = preFigures.find(f => f.sourceType === 'figure' && f.localIdx === idx);
                    const figAnchorId = preFig?.anchorId || `fig-${meta.num.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}`;
                    $(fig).attr('id', figAnchorId);
                    const cap = $(fig).find('figcaption');
                    if (cap.length > 0) {
                        cap.html(`<h5 class="figure-caption">${meta.num}: ${meta.title}</h5>`);
                    } else {
                        $(fig).append(`<figcaption><h5 class="figure-caption">${meta.num}: ${meta.title}</h5></figcaption>`);
                    }
                });
                let standaloneImgIdx = 0;
                $('img').each((idx, img) => {
                    if ($(img).closest('figure').length === 0) {
                        const sIdx = standaloneImgIdx++;
                        const meta = extractImageMetadataCheerio(img, block, sIdx, $, renumberInfo);
                        const preImg = preFigures.find(f => f.sourceType === 'standalone-img' && f.localIdx === sIdx);
                        const figAnchorId = preImg?.anchorId || `fig-${meta.num.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}`;
                        $(img).attr('id', figAnchorId);
                    }
                });
                $('table').each((idx, tbl) => {
                    const meta = extractTableMetadataCheerio(tbl, block, idx, $, renumberInfo);
                    const preTbl = preTables.find(t => t.sourceType === 'table' && t.localIdx === idx);
                    const tblAnchorId = preTbl?.anchorId || `tab-${meta.num.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}`;

                    // Tag only the preceding .table-caption with tblAnchorId so #anchor jumps cleanly above the caption (no duplicate id)
                    let prev = $(tbl).prev();
                    let step = 0;
                    let capFound = false;
                    while (prev.length > 0 && step < 4) {
                        if (prev.is('table')) break;
                        if (prev.hasClass('table-caption')) {
                            prev.replaceWith(`<h5 class="table-caption" id="${tblAnchorId}">${meta.num}: ${meta.title}</h5>`);
                            capFound = true;
                            break;
                        }
                        const innerCap = prev.find('.table-caption').first();
                        if (innerCap.length > 0) {
                            innerCap.replaceWith(`<h5 class="table-caption" id="${tblAnchorId}">${meta.num}: ${meta.title}</h5>`);
                            capFound = true;
                            break;
                        }
                        prev = prev.prev();
                        step++;
                    }
                    if (!capFound) {
                        $(tbl).before(`<h5 class="table-caption" id="${tblAnchorId}">${meta.num}: ${meta.title}</h5>`);
                    }
                });
                return $.html();
            } catch (e) {
                return content;
            }
        };

        // Sections 3, 4, 5, 6
        const pb = projectBlocks || {};
        const usedHtmlSecAnchors = new Set(['sec-cover', 'sec-1', 'sec-1-1', 'sec-1-2', 'sec-1-3', 'sec-1-4', 'sec-1-5', 'sec-1-5-1', 'sec-1-5-2', 'sec-1-6', 'sec-1-7', 'sec-2']);
        sectionOrder.forEach(sec => {
            if (!options[sec.key]) return;
            const blocks = pb[sec.key] || 
                           (sec.key === 'BusinessRS' ? pb['Business Requirements'] :
                            sec.key === 'StakeholderRS' ? pb['Stakeholder Requirements'] :
                            sec.key === 'SystemRS' ? pb['System Requirements'] :
                            sec.key === 'SoftwareRS' ? pb['Software Requirements'] : null) || [];
            
            if (!blocks || blocks.length === 0) return;

            html += `
  <div class="page-break"></div>
  <h1 id="sec-${sec.num}">${sec.num}. ${sec.title}</h1>
`;

            const renumberInfo = {
                active: !!options?.renumberConsecutively,
                num: sec.num,
                defaultNum: sec.defaultNum
            };

            blocks.forEach(block => {
                let displayBlockId = block.displayNumber || block.id;
                if (options?.renumberConsecutively && sec.defaultNum && sec.num !== sec.defaultNum) {
                    const origPrefix = String(sec.defaultNum);
                    if (displayBlockId.startsWith(origPrefix + '.')) {
                        displayBlockId = `${sec.num}.${displayBlockId.slice(origPrefix.length + 1)}`;
                    }
                }
                const depth = displayBlockId.split('.').length;
                const headingTag = depth <= 2 ? 'h2' : (depth === 3 ? 'h3' : 'h4');
                const blockAnchor = makeUniqueId(`sec-${displayBlockId.replace(/\./g, '-')}`, usedHtmlSecAnchors, '-');

                html += `
  <${headingTag} id="${blockAnchor}">${displayBlockId} ${block.title}</${headingTag}>
`;

                // Content (preserves images, custom tables, and rich text with unique anchors)
                if (block.content) {
                    const blockPreFigures = figures.filter(f => f.sectionId === block.id);
                    const blockPreTables = tables.filter(t => t.sectionId === block.id);
                    html += `
  <div class="block-content" style="margin-bottom: 14px;">
    ${injectAnchorsIntoContent(block.content, block, renumberInfo, blockPreFigures, blockPreTables)}
  </div>
`;
                }

                // Requirements are tracked in Section 2 (RTM) and not rendered as extra sub-tables under each section.
            });
        });

        html += `
</body>
</html>`;

    return { html, project, marginConfig, fontConfig };
};

// Extract natural image dimensions from data:image base64 headers in Node (<5ms, zero browser memory)
function getImageDimensionsFromDataUri(dataUri) {
    try {
        const m = dataUri.match(/^data:image\/([^;]+);base64,(.+)$/i);
        if (!m) return null;
        const type = m[1].toLowerCase();
        const buf = Buffer.from(m[2].slice(0, 44000), 'base64');
        if (type.includes('png') && buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50) {
            return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
        }
        if ((type.includes('jpeg') || type.includes('jpg')) && buf.length > 4) {
            let i = 2;
            while (i + 9 < buf.length) {
                if (buf[i] !== 0xFF) break;
                const marker = buf[i + 1];
                const len = buf.readUInt16BE(i + 2);
                if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
                    return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
                }
                i += 2 + len;
            }
        }
        if (type.includes('gif') && buf.length >= 10) {
            return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
        }
        if (type.includes('svg')) {
            const text = buf.toString('utf8');
            const vb = text.match(/viewBox=["'][\d.\s-]+[\s,]+[\d.\s-]+[\s,]+([\d.]+)[\s,]+([\d.]+)["']/i);
            if (vb) return { width: parseFloat(vb[1]), height: parseFloat(vb[2]) };
        }
    } catch (e) {}
    return null;
}

// Replace heavy base64 images with aspect-ratio-matched SVGs for fast, low-memory Pass 1 pagination
function buildLightHtmlForPass1(html) {
    return html.replace(/(<img\b[^>]*\bsrc=)(["'])(data:image\/[^"']+)\2([^>]*>)/gi, (full, pre, q, uri, post) => {
        const dims = getImageDimensionsFromDataUri(uri);
        if (dims && dims.width > 0 && dims.height > 0) {
            const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${dims.width}" height="${dims.height}" viewBox="0 0 ${dims.width} ${dims.height}"></svg>`;
            const svgUri = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
            return `${pre}${q}${svgUri}${q}${post}`;
        }
        return full;
    });
}

// Inject exact physical page numbers from Pass 1 PDF named destinations & bookmarks directly into the HTML TOC/LOF/LOT
function injectExactPagesIntoHtml(html, { anchorToPage, titleToPage, titleToPages, sectionNumToPage, tableNumToPage, figureNumToPage }) {
    try {
        const startMarker = '<!-- FRONT_LISTS_START -->';
        const endMarker = '<!-- FRONT_LISTS_END -->';
        const startIdx = html.indexOf(startMarker);
        const endIdx = html.indexOf(endMarker);
        const hasSlice = startIdx !== -1 && endIdx !== -1 && endIdx > startIdx;
        const targetHtml = hasSlice ? html.slice(startIdx, endIdx + endMarker.length) : html;

        const $ = cheerio.load(targetHtml, null, false);
        const clean = t => (t || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const cleanPagesMap = {};
        if (titleToPages && Object.keys(titleToPages).length > 0) {
            Object.entries(titleToPages).forEach(([k, pages]) => {
                const cln = clean(k);
                if (!cleanPagesMap[cln]) cleanPagesMap[cln] = [];
                cleanPagesMap[cln].push(...pages);
            });
        } else {
            Object.entries(titleToPage || {}).forEach(([k, v]) => {
                const cln = clean(k);
                if (!cleanPagesMap[cln]) cleanPagesMap[cln] = [v];
            });
        }
        const seenInGroup = {};

        $('.toc-item').each((_, item) => {
            const $item = $(item);
            const titleEl = $item.find('.toc-title').first();
            const pageEl = $item.find('.toc-page').first();
            if (!titleEl.length || !pageEl.length) return;

            // 1. Exact named destination lookup via the link's unique #anchorId (guarantees 1:1 link target = printed page)
            const href = $item.find('a.toc-link').attr('href') || '';
            const anchorId = href.startsWith('#') ? href.slice(1) : '';
            if (anchorId && anchorToPage && anchorToPage[anchorId]) {
                pageEl.text(String(anchorToPage[anchorId]));
                return;
            }

            const raw = titleEl.text().trim();
            const cln = clean(raw);
            // Track occurrence index separately for TOC vs LOF/LOT lists so duplicate titles never overwrite earlier blocks
            const group = $item.find('strong').length > 0 ? 'list' : 'toc';
            const groupKey = `${group}:${cln}`;
            const occIdx = seenInGroup[groupKey] || 0;
            seenInGroup[groupKey] = occIdx + 1;

            if (cleanPagesMap[cln] && cleanPagesMap[cln].length > 0) {
                const picked = cleanPagesMap[cln][Math.min(occIdx, cleanPagesMap[cln].length - 1)];
                pageEl.text(String(picked));
                return;
            }
            const tblMatch = raw.match(/Table\s+([\d.]+)/i);
            if (tblMatch) {
                const tblId = tblMatch[1].replace(/\.$/, '');
                if (tableNumToPage && tableNumToPage[tblId]) {
                    pageEl.text(String(tableNumToPage[tblId]));
                    return;
                }
            }
            const figMatch = raw.match(/Figure\s+([\d.]+)/i);
            if (figMatch) {
                const figId = figMatch[1].replace(/\.$/, '');
                if (figureNumToPage && figureNumToPage[figId]) {
                    pageEl.text(String(figureNumToPage[figId]));
                    return;
                }
            }
            const secMatch = raw.match(/^([\d.]+)/);
            if (secMatch) {
                const secId = secMatch[1].replace(/\.$/, '');
                if (sectionNumToPage && sectionNumToPage[secId]) {
                    pageEl.text(String(sectionNumToPage[secId]));
                    return;
                }
            }
        });

        const updatedSlice = $.html();
        return hasSlice
            ? html.slice(0, startIdx) + updatedSlice + html.slice(endIdx + endMarker.length)
            : updatedSlice;
    } catch (e) {
        console.warn('injectExactPagesIntoHtml notice:', e.message);
        return html;
    }
}

// Extract exact physical page numbers from PDF named destinations (/Dests) and outline bookmarks generated by Chromium
function extractPageMapFromPdfBuffer(pdfBuf) {
    try {
        const buf = Buffer.isBuffer(pdfBuf) ? pdfBuf : Buffer.from(pdfBuf);
        const str = buf.toString('latin1');

        // Bounded regex prevents backtracking across large binary streams
        const pageMatches = [...str.matchAll(/(\d+)\s+0\s+obj\s*<<[\s\S]{0,450}?\/Type\s*\/Page\b/g)];
        const objToPage = {};
        pageMatches.forEach((m, idx) => {
            objToPage[m[1]] = idx + 1;
        });

        // Direct named destinations generated by Chromium for every HTML id="sec-* / tab-* / fig-*"
        const anchorToPage = {};
        const destRegex = /\/((?:sec|tab|fig)-[A-Za-z0-9_-]+)\s*\[\s*(\d+)\s+0\s+R/g;
        let dm;
        while ((dm = destRegex.exec(str)) !== null) {
            const p = objToPage[dm[2]];
            if (p && !anchorToPage[dm[1]]) {
                anchorToPage[dm[1]] = p;
            }
        }

        const outlineRegex = /\/Title\s*\((.*?)\)\s*\/Dest\s*\[\s*(\d+)\s+0\s+R/g;
        const titleToPage = {};
        const titleToPages = {};
        const sectionNumToPage = {};
        const tableNumToPage = {};
        const figureNumToPage = {};
        let m;
        while ((m = outlineRegex.exec(str)) !== null) {
            const rawTitle = m[1].replace(/\\([()\\])/g, '$1').trim();
            const objId = m[2];
            const pageNum = objToPage[objId];
            if (pageNum) {
                const titleKey = rawTitle.toLowerCase();
                if (!titleToPage[titleKey]) titleToPage[titleKey] = pageNum;
                if (!titleToPages[titleKey]) titleToPages[titleKey] = [];
                titleToPages[titleKey].push(pageNum);

                const tblMatch = rawTitle.match(/^Table\s+([\d.]+)/i);
                if (tblMatch) {
                    const tblId = tblMatch[1].replace(/\.$/, '');
                    if (!tableNumToPage[tblId]) tableNumToPage[tblId] = pageNum;
                    if (!tableNumToPage[`table ${tblId}`.toLowerCase()]) tableNumToPage[`table ${tblId}`.toLowerCase()] = pageNum;
                }

                const figMatch = rawTitle.match(/^Figure\s+([\d.]+)/i);
                if (figMatch) {
                    const figId = figMatch[1].replace(/\.$/, '');
                    if (!figureNumToPage[figId]) figureNumToPage[figId] = pageNum;
                    if (!figureNumToPage[`figure ${figId}`.toLowerCase()]) figureNumToPage[`figure ${figId}`.toLowerCase()] = pageNum;
                }

                const secMatch = rawTitle.match(/^([\d.]+)/);
                if (secMatch) {
                    const secId = secMatch[1].replace(/\.$/, '');
                    if (!sectionNumToPage[secId]) {
                        sectionNumToPage[secId] = pageNum;
                    }
                }
            }
        }
        return { anchorToPage, titleToPage, titleToPages, sectionNumToPage, tableNumToPage, figureNumToPage, totalPages: pageMatches.length };
    } catch (e) {
        console.warn('extractPageMapFromPdfBuffer notice:', e.message);
        return { anchorToPage: {}, titleToPage: {}, titleToPages: {}, sectionNumToPage: {}, tableNumToPage: {}, figureNumToPage: {}, totalPages: 0 };
    }
}

// =========================================================================
// 1. PDF EXPORT ROUTE (MEMORY-SAFE TWO-PASS MEASUREMENT & PRINT)
// =========================================================================
router.post('/pdf', requireSupabaseAuth, exportRateLimiter, async (req, res) => {
    try {
        if (!req.body.project) return res.status(400).json({ error: 'Project data is required.' });
        let { html, project, marginConfig, fontConfig } = buildHtmlDocument(req.body);
        req.body = null;

        const headerTemplate = `
                  <div style="font-size: 8pt; font-family: ${fontConfig.cssFamily}; color: #64748b; width: 100%; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; margin: 0 ${marginConfig.pdf.left}; display: flex; justify-content: space-between;">
                    <span>${project.name || 'Humanoid Requirement Specification'} - Requirement Specification</span>
                    <span>Version ${project.docVersion || 'v1.0'}</span>
                  </div>
                `;
        const footerTemplate = `
                  <div style="font-size: 8pt; font-family: ${fontConfig.cssFamily}; color: #64748b; width: 100%; border-top: 1px solid #cbd5e1; padding-top: 3px; margin: 0 ${marginConfig.pdf.left}; display: flex; justify-content: space-between;">
                    <span>Confidential &amp; Proprietary</span>
                    <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
                  </div>
                `;

        const isolateBrowsers = process.platform === 'linux';
        const acquireBrowser = async () => {
            try {
                return await getSharedBrowser();
            } catch (browserErr) {
                console.warn('Warm browser unavailable, launching fallback instance:', browserErr.message);
                const execPath = getExecutablePath();
                return await puppeteer.launch({
                    headless: 'new',
                    executablePath: execPath,
                    args: [
                        '--no-sandbox',
                        '--disable-setuid-sandbox',
                        '--disable-dev-shm-usage',
                        '--disable-gpu',
                        '--no-first-run',
                        '--no-zygote',
                        ...(process.platform === 'linux' ? ['--single-process'] : [])
                    ]
                });
            }
        };
        const closeActiveBrowser = async (b) => {
            if (!b) return;
            try { await b.close(); } catch (e) {}
            if (b === sharedBrowser) {
                sharedBrowser = null;
                browserLaunchPromise = null;
                if (browserIdleTimer) {
                    clearTimeout(browserIdleTimer);
                    browserIdleTimer = null;
                }
            }
        };

        let browser = await acquireBrowser();
        let page = null;

        try {
            if (process.env.NODE_ENV !== 'production') {
                fs.writeFile(path.resolve(__dirname, '../latest_export.html'), html, 'utf8', () => {});
            }

            let finalHtml = html;

            // PASS 1: Fast SVG-stubbed outline render to capture exact physical page numbers with minimal RAM
            try {
                let lightHtml = buildLightHtmlForPass1(html);
                const page1 = await browser.newPage();
                try {
                    await page1.setContent(lightHtml, { waitUntil: 'domcontentloaded', timeout: 25000 });
                    await page1.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve())).catch(() => {});
                    let pass1Buffer = await page1.pdf({
                        preferCSSPageSize: true,
                        format: 'A4',
                        printBackground: false,
                        outline: true,
                        margin: marginConfig.pdf,
                        displayHeaderFooter: true,
                        headerTemplate,
                        footerTemplate
                    });
                    const exactPageMap = extractPageMapFromPdfBuffer(pass1Buffer);
                    pass1Buffer = null;
                    lightHtml = null;
                    if (Object.keys(exactPageMap.titleToPage).length > 0) {
                        finalHtml = injectExactPagesIntoHtml(html, exactPageMap);
                    }
                } finally {
                    await page1.close().catch(() => {});
                    if (isolateBrowsers) {
                        await closeActiveBrowser(browser);
                        browser = null;
                    }
                    if (global.gc) {
                        try { global.gc(); } catch (e) {}
                    }
                }
            } catch (p1Err) {
                console.warn('Pass 1 measurement fallback to calibrated map:', p1Err.message);
            }

            // Free raw pre-injection HTML before Pass 2 to minimize Node RSS alongside Chromium
            if (finalHtml !== html) html = null;

            // On memory-constrained Linux containers, launch a clean browser for Pass 2 so Pass 1 Skia caches are returned to OS
            if (!browser || !browser.isConnected()) {
                browser = await acquireBrowser();
            }

            // PASS 2: Fresh page renders final high-fidelity PDF once with full images and exact TOC numbers
            page = await browser.newPage();
            await page.setContent(finalHtml, { waitUntil: 'domcontentloaded', timeout: 45000 });
            finalHtml = null;
            html = null;
            await page.evaluate(async () => {
                const pendingImgs = Array.from(document.images || []).filter(img => !img.complete);
                if (pendingImgs.length > 0) {
                    await Promise.all(pendingImgs.map(img => new Promise(res => {
                        img.onload = res;
                        img.onerror = res;
                        setTimeout(res, 200);
                    })));
                }
                if (document.fonts && document.fonts.status !== 'loaded') {
                    await document.fonts.ready;
                }
            }).catch(() => {});

            const pdfBuffer = await page.pdf({
                preferCSSPageSize: true,
                format: 'A4',
                printBackground: true,
                outline: true,
                margin: marginConfig.pdf,
                displayHeaderFooter: true,
                headerTemplate,
                footerTemplate
            });

            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `attachment; filename=${(project.name || 'document').replace(/\s+/g, '_')}_ReqSpec.pdf`);
            res.send(pdfBuffer);
        } finally {
            if (page) {
                await page.close().catch(() => {});
            }
            if (isolateBrowsers && browser) {
                await closeActiveBrowser(browser);
            } else {
                resetBrowserIdleTimer();
            }
            if (global.gc) {
                try { global.gc(); } catch (e) {}
            }
        }

    } catch (err) {
        console.error('Puppeteer PDF generation error:', err);
        res.status(500).json({ error: 'Failed to generate PDF document: ' + err.message });
    }
});

// =========================================================================
// HTML DOCUMENT EXPORT ROUTE (Native Print & Client-side PDF Engine)
// =========================================================================
router.post('/html', requireSupabaseAuth, exportRateLimiter, async (req, res) => {
    try {
        if (!req.body.project) return res.status(400).json({ error: 'Project data is required.' });
        const { html } = buildHtmlDocument(req.body);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(html);
    } catch (err) {
        console.error('HTML generation error:', err);
        res.status(500).json({ error: 'Failed to generate document HTML: ' + err.message });
    }
});



// =========================================================================
// 2. UPGRADED DOCX EXPORT ROUTE (WORD SPECIFICATION WITH DIAGRAMS & TABLES)
// =========================================================================
const thinBorder = {
    style: docx.BorderStyle.SINGLE,
    size: 4,
    color: "94A3B8",
};

const cellBorders = {
    top: thinBorder,
    bottom: thinBorder,
    left: thinBorder,
    right: thinBorder,
};

// Helper: Detect MIME image type for docx ImageRun ('png' | 'jpg' | 'gif' | 'bmp' | 'svg')
// Prevents corrupted Word documents caused by missing content types in [Content_Types].xml
const getImageType = (src, buffer) => {
    if (typeof src === 'string') {
        const lower = src.toLowerCase();
        if (lower.startsWith('data:image/jpeg') || lower.startsWith('data:image/jpg') || lower.includes('.jpg') || lower.includes('.jpeg')) return 'jpg';
        if (lower.startsWith('data:image/gif') || lower.includes('.gif')) return 'gif';
        if (lower.startsWith('data:image/bmp') || lower.includes('.bmp')) return 'bmp';
        if (lower.startsWith('data:image/svg') || lower.includes('.svg')) return 'svg';
        if (lower.startsWith('data:image/png') || lower.includes('.png')) return 'png';
    }
    if (buffer && Buffer.isBuffer(buffer) && buffer.length >= 4) {
        if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) return 'png';
        if (buffer[0] === 0xFF && buffer[1] === 0xD8) return 'jpg';
        if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46) return 'gif';
        if (buffer[0] === 0x42 && buffer[1] === 0x4D) return 'bmp';
    }
    return 'png';
};

// Helper: Convert HTML content into docx elements (preserving diagrams, custom tables, paragraphs, lists, and exact unique bookmarks)
const htmlToDocxElements = (htmlContent, docxLib, createBookmark = null, block = null, renumberInfo = null, preFigures = [], preTables = []) => {
    const { Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, WidthType, HeadingLevel } = docxLib;
    if (!htmlContent) return [];
    
    const elements = [];
    const $ = cheerio.load(htmlContent);
    let figIdx = 0;
    let standaloneImgIdx = 0;
    let tblIdx = 0;

    const processElement = (el) => {
        if (!el || !el.tagName) return;
        const tagName = el.tagName.toLowerCase();
        const $el = $(el);

        // 1. Figures & Images
        if (tagName === 'figure') {
            const img = $el.find('img').first();
            const src = img.attr('src');
            if (src && src.startsWith('data:image/')) {
                try {
                    const b64Data = src.split(',')[1];
                    const imgBuffer = Buffer.from(b64Data, 'base64');
                    elements.push(new Paragraph({
                        children: [
                            new ImageRun({
                                data: imgBuffer,
                                transformation: { width: 460, height: 290 },
                                type: getImageType(src, imgBuffer)
                            })
                        ],
                        spacing: { before: 200, after: 100 }
                    }));
                } catch (e) {
                    console.error('Error processing figure image:', e);
                }
            }
            const fIdx = figIdx++;
            const meta = extractFigureMetadataCheerio(el, block, fIdx, $, renumberInfo);
            const preFig = preFigures.find(f => f.sourceType === 'figure' && f.localIdx === fIdx);
            const figBm = preFig?.bookmark || ('bm_fig_' + meta.num.replace(/[^a-zA-Z0-9_]/g, '_'));
            const capText = `${meta.num}: ${meta.title}`;
            const runs = [new TextRun({ text: capText, italics: true, bold: true, color: "334155" })];
            elements.push(new Paragraph({
                children: createBookmark ? [createBookmark(figBm, runs)] : runs,
                spacing: { after: 200 }
            }));
            return;
        }

        // Skip standalone .table-caption elements when a <table> in this block will emit the canonical bookmarked caption
        if ($el.hasClass('table-caption')) {
            if ($('table').length > 0) return;
            const capText = $el.text().trim();
            if (capText) {
                const meta = parseTableCaption(capText, `Table ${block?.id || '0'}.1`, 'Specification Table');
                const tblBm = preTables[0]?.bookmark || ('bm_tab_' + meta.num.replace(/[^a-zA-Z0-9_]/g, '_'));
                const runs = [new TextRun({ text: `${meta.num}: ${meta.title}`, italics: true, bold: true, color: "1E293B" })];
                elements.push(new Paragraph({
                    children: createBookmark ? [createBookmark(tblBm, runs)] : runs,
                    spacing: { before: 180, after: 80 }
                }));
            }
            return;
        }

        // Standalone images (not inside <figure>)
        if (tagName === 'img') {
            if ($el.closest('figure').length > 0) return;
            const src = $el.attr('src');
            if (src && src.startsWith('data:image/')) {
                try {
                    const b64Data = src.split(',')[1];
                    const imgBuffer = Buffer.from(b64Data, 'base64');
                    elements.push(new Paragraph({
                        children: [
                            new ImageRun({
                                data: imgBuffer,
                                transformation: { width: 460, height: 290 },
                                type: getImageType(src, imgBuffer)
                            })
                        ],
                        spacing: { before: 200, after: 100 }
                    }));
                } catch (e) {}
            }
            const sIdx = standaloneImgIdx++;
            const meta = extractImageMetadataCheerio(el, block, sIdx, $, renumberInfo);
            const preImg = preFigures.find(f => f.sourceType === 'standalone-img' && f.localIdx === sIdx);
            const figBm = preImg?.bookmark || ('bm_fig_' + meta.num.replace(/[^a-zA-Z0-9_]/g, '_'));
            const runs = [new TextRun({ text: `${meta.num}: ${meta.title}`, italics: true, bold: true, color: "334155" })];
            elements.push(new Paragraph({
                children: createBookmark ? [createBookmark(figBm, runs)] : runs,
                spacing: { after: 200 }
            }));
            return;
        }

        // 2. Custom Tables (with canonical unique bookmarked caption matching List of Tables)
        if (tagName === 'table') {
            const tIdx = tblIdx++;
            const meta = extractTableMetadataCheerio(el, block, tIdx, $, renumberInfo);
            const preTbl = preTables.find(t => t.sourceType === 'table' && t.localIdx === tIdx);
            const tblBm = preTbl?.bookmark || ('bm_tab_' + meta.num.replace(/[^a-zA-Z0-9_]/g, '_'));
            const capRuns = [new TextRun({ text: `${meta.num}: ${meta.title}`, italics: true, bold: true, color: "1E293B" })];
            elements.push(new Paragraph({
                children: createBookmark ? [createBookmark(tblBm, capRuns)] : capRuns,
                spacing: { before: 180, after: 80 }
            }));

            const rows = [];
            $el.find('tr').each((_, tr) => {
                const cells = [];
                $(tr).find('th, td').each((_, cell) => {
                    const isHeader = cell.tagName.toLowerCase() === 'th';
                    const $cell = $(cell);
                    const cellParagraphs = [];

                    const listItems = $cell.find('li');
                    if (listItems.length > 0) {
                        listItems.each((_, li) => {
                            const liText = $(li).text().trim();
                            if (liText) {
                                cellParagraphs.push(new Paragraph({
                                    children: [new TextRun({ text: `• ${liText}`, bold: isHeader })],
                                    spacing: { after: 40 }
                                }));
                            }
                        });
                    } else {
                        const paras = $cell.find('p');
                        if (paras.length > 0) {
                            paras.each((_, p) => {
                                const pText = $(p).text().trim();
                                if (pText) {
                                    cellParagraphs.push(new Paragraph({
                                        children: [new TextRun({ text: pText, bold: isHeader })],
                                        spacing: { after: 40 }
                                    }));
                                }
                            });
                        } else {
                            const rawHtml = $cell.html() || '';
                            const lines = rawHtml.split(/<br\s*[\/]?>/i).map(l => l.replace(/<[^>]*>/g, '').trim()).filter(Boolean);
                            if (lines.length > 1) {
                                lines.forEach(line => {
                                    cellParagraphs.push(new Paragraph({
                                        children: [new TextRun({ text: line, bold: isHeader })],
                                        spacing: { after: 40 }
                                    }));
                                });
                            } else {
                                const text = $cell.text().trim();
                                cellParagraphs.push(new Paragraph({
                                    children: [new TextRun({ text: text || "", bold: isHeader })]
                                }));
                            }
                        }
                    }

                    if (cellParagraphs.length === 0) {
                        cellParagraphs.push(new Paragraph({ children: [new TextRun({ text: "", bold: isHeader })] }));
                    }

                    cells.push(new TableCell({
                        children: cellParagraphs,
                        borders: cellBorders,
                        shading: isHeader ? { fill: "F1F5F9" } : undefined
                    }));
                });
                if (cells.length > 0) rows.push(new TableRow({ children: cells }));
            });
            if (rows.length > 0) {
                elements.push(new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } }));
                elements.push(new Paragraph({ text: "", spacing: { after: 150 } }));
            }
            return;
        }

        // 3. Headings
        if (['h1', 'h2', 'h3', 'h4'].includes(tagName)) {
            const text = $el.text().trim();
            if (text) {
                const hLevel = tagName === 'h1' ? HeadingLevel.HEADING_1 :
                               tagName === 'h2' ? HeadingLevel.HEADING_2 :
                               tagName === 'h3' ? HeadingLevel.HEADING_3 : HeadingLevel.HEADING_4;
                elements.push(new Paragraph({ text, heading: hLevel, spacing: { before: 200, after: 100 } }));
            }
            return;
        }

        // 4. Paragraphs and Lists (handles ordered, unordered, and nested lists)
        if (tagName === 'ul' || tagName === 'ol') {
            const isOrdered = tagName === 'ol';
            let itemIdx = 1;
            $el.children('li').each((_, li) => {
                const $li = $(li);
                const $clone = $li.clone();
                $clone.children('ul, ol').remove();
                const mainText = $clone.text().trim();
                
                if (mainText) {
                    const prefix = isOrdered ? `${itemIdx++}. ` : '• ';
                    elements.push(new Paragraph({
                        children: [
                            new TextRun({ text: prefix, bold: isOrdered }),
                            new TextRun({ text: mainText })
                        ],
                        spacing: { after: 80 }
                    }));
                }

                // Nested lists inside this li
                $li.children('ul, ol').each((_, subList) => {
                    const isSubOrdered = subList.tagName.toLowerCase() === 'ol';
                    let subIdx = 1;
                    $(subList).children('li').each((_, subLi) => {
                        const subPrefix = isSubOrdered ? `    ${subIdx++}. ` : '    - ';
                        elements.push(new Paragraph({
                            children: [
                                new TextRun({ text: subPrefix, bold: isSubOrdered }),
                                new TextRun({ text: $(subLi).text().trim() })
                            ],
                            spacing: { after: 60 }
                        }));
                    });
                });
            });
            return;
        }

        // Wrapper containers holding nested figures, images, tables, or child blocks
        if ($el.find('figure, img, table, ul, ol, h1, h2, h3, h4, p, div').length > 0) {
            const directText = $el.clone().children().remove().end().text().trim();
            if (directText) {
                elements.push(new Paragraph({ text: directText, spacing: { after: 100 } }));
            }
            $el.children().each((_, child) => processElement(child));
            return;
        }

        // Default paragraph
        const text = $el.text().trim();
        if (text) {
            elements.push(new Paragraph({ text, spacing: { after: 120 } }));
        }
    };

    $('body').children().each((_, el) => processElement(el));

    return elements;
};

router.post('/docx', requireSupabaseAuth, exportRateLimiter, async (req, res) => {
    try {
        const { 
            project, 
            projectBlocks, 
            glossaryList, 
            acronymsList, 
            complianceList, 
            guidanceList, 
            revisionHistory, 
            exportOptions,
            marginPreset,
            fontSize,
            fontFamily,
            signatureScale
        } = req.body;
        if (!project) return res.status(400).json({ error: 'Project data is required.' });

        const options = exportOptions || {
            details: true,
            glossary: true,
            rtm: true,
            BusinessRS: true,
            StakeholderRS: true,
            SystemRS: true,
            SoftwareRS: true
        };

        const marginConfig = getMarginConfig(marginPreset || req.body.pageSettings?.marginPreset);
        const fontConfig = getFontFamilyConfig(fontFamily || req.body.pageSettings?.fontFamily);
        const numFontSize = Number(fontSize || req.body.pageSettings?.fontSize) || 11;

        // Dynamic signature & chop sizing for DOCX (default: 'large')
        const sigScale = (signatureScale || 'large').toLowerCase();
        let docxSigW = 220;
        let docxSigH = 65;
        let docxChopW = 85;
        let docxChopH = 85;
        if (sigScale === 'xlarge') {
            docxSigW = 280;
            docxSigH = 85;
            docxChopW = 110;
            docxChopH = 110;
        } else if (sigScale === 'normal' || sigScale === 'standard') {
            docxSigW = 160;
            docxSigH = 45;
            docxChopW = 60;
            docxChopH = 60;
        }

        const { Document, Paragraph, TextRun, SimpleField, Table, TableRow, TableCell, HeadingLevel, AlignmentType, PageBreak, WidthType, ImageRun, Bookmark, BookmarkStart, BookmarkEnd, InternalHyperlink, Tab, TabStopType, LeaderType, Header, Footer } = docx;

        // Emit ECMA-376 <w:fldSimple> fields with a styled visible cached fallback <w:t>
        // so page numbers are ALWAYS visible immediately (Protected View / Web / Preview / Mac / WPS)
        // AND Microsoft Word automatically evaluates live exact values on open without manual F9.
        const createCachedFieldRuns = (instruction, cachedText, runStyle = {}) => {
            const sf = new SimpleField(String(instruction));
            sf.root.push(new TextRun({ text: String(cachedText ?? '1'), ...runStyle }));
            return [sf];
        };

        // Generate unique incremental bookmark IDs and record every emitted bookmark for safe PAGEREF resolution
        let docxBookmarkIdCounter = 1;
        const emittedDocxBookmarks = new Set();
        const createBookmark = (id, children) => {
            emittedDocxBookmarks.add(id);
            const b = new Bookmark({ id, children });
            const numericId = docxBookmarkIdCounter++;
            b.start = new BookmarkStart(id, numericId);
            b.end = new BookmarkEnd(numericId);
            return b;
        };

        // Filter out internal metadata keys (e.g. __SECTION_STATUS__, __DISABLED_SECTIONS__) from public tables
        const cleanComplianceList = (complianceList || []).filter(c => {
            const k = c?.standardId || c?.key || '';
            return k && !k.startsWith('__');
        });
        const cleanGuidanceList = (guidanceList || []).filter(g => {
            const k = g?.guidanceId || g?.key || '';
            return k && !k.startsWith('__');
        });
        const cleanGlossaryList = (glossaryList || []).filter(g => {
            const k = g?.term || g?.key || '';
            return k && !k.startsWith('__');
        });
        const cleanAcronymsList = (acronymsList || []).filter(a => {
            const k = a?.acronym || a?.key || '';
            return k && !k.startsWith('__');
        });

        const approvers = parseApprovers(project.approvers);
        const rtmData = buildRtmData(projectBlocks, options);

        // Sections configuration with consecutive renumbering support (UAT-22 Fix)
        const baseSectionOrder = [
            { key: 'BusinessRS', defaultNum: 3, title: 'Business Requirements Specification (BusinessRS)' },
            { key: 'StakeholderRS', defaultNum: 4, title: 'Stakeholder Requirements Specification (StakeholderRS)' },
            { key: 'SystemRS', defaultNum: 5, title: 'System Requirements Specification (SystemRS)' },
            { key: 'SoftwareRS', defaultNum: 6, title: 'Software Requirements Specification (SoftwareRS)' }
        ];

        let nextChapterNum = 3;
        const sectionOrder = baseSectionOrder
            .filter(sec => !options || options[sec.key] !== false)
            .map(sec => {
                const num = options?.renumberConsecutively ? nextChapterNum++ : sec.defaultNum;
                return { ...sec, num, defaultNum: sec.defaultNum };
            });

        const calculatedMap = calculateDocumentPages(options, sectionOrder, projectBlocks, cleanComplianceList, cleanGuidanceList, cleanGlossaryList, cleanAcronymsList, rtmData);
        const clientMap = req.body?.clientPageMap || req.body?.pageMap;
        const pageMap = (clientMap && Object.keys(clientMap).length > 0)
            ? { ...calculatedMap, ...clientMap }
            : calculatedMap;
        const { figures, tables } = extractFiguresAndTables(projectBlocks, cleanComplianceList, cleanGuidanceList, cleanGlossaryList, cleanAcronymsList, rtmData, options, pageMap, sectionOrder);

        // Group into sections: prelimChildren (Portrait), rtmChildren (Landscape), bodyChildren (Portrait)
        const prelimChildren = [];
        const rtmChildren = [];
        const bodyChildren = [];

        // 1. Cover Page (HTG Standard: Just the Title centered on Page 1)
        const coverDocTitle = getCoverDocTitle(project);
        prelimChildren.push(
            new Paragraph({
                children: [
                    createBookmark('bm_sec_cover', [new TextRun({ text: coverDocTitle, bold: true, size: 36 })])
                ],
                heading: HeadingLevel.TITLE,
                alignment: AlignmentType.CENTER,
                spacing: { before: 4500, after: 1200 }
            }),
            new Paragraph({
                children: [new PageBreak()]
            })
        );

        // 2. Section 1: Project Details Header (Guaranteed on Page 2)
        if (options.details) {
            prelimChildren.push(
                new Paragraph({
                    pageBreakBefore: true,
                    children: [
                        createBookmark('bm_sec_1', [new TextRun("1. Project Details")])
                    ],
                    heading: HeadingLevel.HEADING_1,
                    spacing: { before: 400, after: 200 }
                }),
                new Paragraph({
                    children: [
                        createBookmark('bm_sec_1_1', [new TextRun("1.1. Document Identification Details")])
                    ],
                    heading: HeadingLevel.HEADING_2,
                    spacing: { before: 200, after: 200 }
                }),
                new Paragraph({
                    children: [
                        createBookmark('bm_tab_1_1', [new TextRun({ text: "Table 1.1: Document Identification Details", italics: true })])
                    ],
                    spacing: { after: 100 }
                })
            );

            // Document Metadata Table
            const approversCellChildren = [];
            approvers.forEach(a => {
                approversCellChildren.push(new Paragraph({
                    children: [
                        new TextRun({ text: `${a.name} (${a.role || 'Approver'}): `, bold: true }),
                        new TextRun({ text: a.signedAt ? `[Date: ${a.signedAt}]` : '', italics: true, size: 18 })
                    ]
                }));
                const imgRuns = [];
                if (a.signature && a.signature.startsWith('data:')) {
                    try {
                        const b64 = a.signature.split(',')[1];
                        imgRuns.push(new ImageRun({
                            data: Buffer.from(b64, 'base64'),
                            transformation: { width: docxSigW, height: docxSigH },
                            type: getImageType(a.signature)
                        }));
                    } catch (e) {
                        imgRuns.push(new TextRun({ text: "(Signed)", italics: true }));
                    }
                } else {
                    imgRuns.push(new TextRun({ text: `(${a.signature || 'Pending'})`, italics: true }));
                }

                if (a.chop && a.chop.startsWith('data:')) {
                    try {
                        const chopB64 = a.chop.split(',')[1];
                        imgRuns.push(new TextRun({ text: "    " }));
                        imgRuns.push(new ImageRun({
                            data: Buffer.from(chopB64, 'base64'),
                            transformation: { width: docxChopW, height: docxChopH },
                            type: getImageType(a.chop)
                        }));
                    } catch (e) {
                        // ignore chop error
                    }
                }

                approversCellChildren.push(new Paragraph({ children: imgRuns, spacing: { after: 80 } }));
            });
            if (approversCellChildren.length === 0) {
                approversCellChildren.push(new Paragraph({ text: "-" }));
            }

            const dateWritten = project.dateWritten || project.releaseDate || "-";
            const dateReviewed = project.dateReviewed || (approvers.some(a => a.signature && a.signature !== 'Pending') ? project.releaseDate : "-");
            const docStatus = project.docStatus || (approvers.length > 0 && approvers.every(a => a.signature && a.signature !== 'Pending') ? "Final" : "Draft");
            const sectionsChanged = project.sectionsChanged || 'All sections (Initial Release)';

            const metadataRows = [
                ["Title of document", `Humanoid Requirements Specification for ${project.name}`],
                ["Project name", project.name || ""],
                ["Name of humanoid robot", project.humanoidName || ""],
                ["Document version number", project.docVersion || "v1.0"],
                ["Release Date", project.releaseDate || ""],
                // Name and Signature of Approvers inserted below
                ["Written by", project.writtenBy || ""],
                ["Date written", dateWritten],
                ["Reviewed by", project.reviewedBy || ""],
                ["Date reviewed", dateReviewed],
                ["Draft or final?", docStatus],
                ["Keywords", project.keywords || ""],
                ["Description/remark", project.description || ""],
                ["Sections that have been changed in this version", sectionsChanged]
            ].map(row => new TableRow({
                children: [
                    new TableCell({
                        children: [new Paragraph({ children: [new TextRun({ text: row[0], bold: true })] })],
                        width: { size: 32, type: WidthType.PERCENTAGE },
                        borders: cellBorders,
                        shading: { fill: "F8FAFC" }
                    }),
                    new TableCell({
                        children: [new Paragraph({ text: row[1] })],
                        width: { size: 68, type: WidthType.PERCENTAGE },
                        borders: cellBorders
                    })
                ]
            }));

            // Insert Approvers row at index 5
            metadataRows.splice(5, 0, new TableRow({
                children: [
                    new TableCell({
                        children: [new Paragraph({ children: [new TextRun({ text: "Name and Signature of Approvers", bold: true })] })],
                        width: { size: 32, type: WidthType.PERCENTAGE },
                        borders: cellBorders,
                        shading: { fill: "F8FAFC" }
                    }),
                    new TableCell({
                        children: approversCellChildren,
                        width: { size: 68, type: WidthType.PERCENTAGE },
                        borders: cellBorders
                    })
                ]
            }));

            prelimChildren.push(new Table({ rows: metadataRows, width: { size: 100, type: WidthType.PERCENTAGE } }));

            // Revision History Table (Cleanly starts on Page 3)
            prelimChildren.push(
                new Paragraph({ children: [new PageBreak()] }),
                new Paragraph({ text: "Document Revision History", heading: HeadingLevel.HEADING_3, spacing: { before: 300, after: 150 } }),
                new Paragraph({
                    children: [
                        createBookmark('bm_tab_1_2', [new TextRun({ text: "Table 1.2: Document Revision History", italics: true })])
                    ],
                    spacing: { after: 100 }
                })
            );

            const revHeader = new TableRow({
                children: [
                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Version", bold: true })] })], borders: cellBorders, shading: { fill: "F1F5F9" } }),
                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Description of Changes", bold: true })] })], borders: cellBorders, shading: { fill: "F1F5F9" } }),
                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Date", bold: true })] })], borders: cellBorders, shading: { fill: "F1F5F9" } }),
                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Approved By", bold: true })] })], borders: cellBorders, shading: { fill: "F1F5F9" } }),
                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Revised By", bold: true })] })], borders: cellBorders, shading: { fill: "F1F5F9" } })
                ]
            });

            const revHistory = (revisionHistory && revisionHistory.length > 0) ? revisionHistory : [
                {
                    version: project.docVersion || 'v1.0',
                    description: project.description || 'Initial complete release of specification requirements.',
                    date: project.releaseDate || '-',
                    approvedBy: approvers.map(a => a.name).join(', ') || 'Leadership',
                    revisedBy: project.writtenBy || 'Author'
                }
            ];

            const revRows = revHistory.map(r => new TableRow({
                children: [
                    new TableCell({ children: [new Paragraph({ text: r.version || '-' })], borders: cellBorders }),
                    new TableCell({ children: [new Paragraph({ text: r.description || '-' })], borders: cellBorders }),
                    new TableCell({ children: [new Paragraph({ text: r.date || '-' })], borders: cellBorders }),
                    new TableCell({ children: [new Paragraph({ text: r.approvedBy || '-' })], borders: cellBorders }),
                    new TableCell({ children: [new Paragraph({ text: r.revisedBy || '-' })], borders: cellBorders })
                ]
            }));

            prelimChildren.push(new Table({ rows: [revHeader, ...revRows], width: { size: 100, type: WidthType.PERCENTAGE } }));
            prelimChildren.push(new Paragraph({ children: [new PageBreak()] }));
        }

        // Section 1.2 Table of Contents & 1.3 List of Figures & 1.4 List of Tables
        const noBorder = { style: docx.BorderStyle.NONE, size: 0, color: "FFFFFF" };
        const noCellBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };

        prelimChildren.push(
            new Paragraph({
                children: [
                    createBookmark('bm_sec_1_2', [new TextRun("1.2. Table of Contents")])
                ],
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 150 }
            })
        );

        const tocPlaceholder = prelimChildren.length; // temporary anchor before wordPageEstimator
        const docxTocItems = buildTocItems(options, sectionOrder, projectBlocks, cleanComplianceList, cleanGuidanceList, cleanGlossaryList, cleanAcronymsList, project, tables, rtmData, req.body?.clientPageMap);
        const tocInsertIndex = tocPlaceholder;
        const estTocPagesWord = Math.max(1, Math.ceil(docxTocItems.length / 36));
        const estListPagesWord = Math.max(1, Math.ceil((figures.length + tables.length + 4) / 24));
        const estFrontEndWord = 3 + estTocPagesWord + estListPagesWord;
        const estBodyStartWord = estFrontEndWord + (options.glossary ? 2 : 1) + (options.rtm ? 1 : 0);
        const firstBodySecNum = sectionOrder.find(s => options[s.key])?.defaultNum || 3;
        const firstBodyPdfPage = Number(pageMap[String(firstBodySecNum)] || pageMap['3'] || 17);
        const toWordEstPage = (pdfPageVal) => {
            const p = parseInt(pdfPageVal, 10) || 1;
            if (p <= 3) return String(p);
            if (p < firstBodyPdfPage) {
                const rel = (p - 4) / Math.max(1, firstBodyPdfPage - 4);
                return String(Math.max(4, Math.min(estBodyStartWord - 1, Math.round(4 + rel * (estBodyStartWord - 5)))));
            }
            return String(Math.max(estBodyStartWord, Math.round(estBodyStartWord + (p - firstBodyPdfPage) * 0.68)));
        };

        // 1.3 List of Figures (Starts on fresh page after Table of Contents)
        prelimChildren.push(
            new Paragraph({ children: [new PageBreak()] }),
            new Paragraph({
                children: [
                    createBookmark('bm_sec_1_3', [new TextRun("1.3. List of Figures")])
                ],
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 300, after: 150 }
            })
        );
        if (figures.length > 0) {
            const figRows = figures.map(f => new TableRow({
                children: [
                    new TableCell({
                        children: [new Paragraph({ 
                            children: [
                                new InternalHyperlink({
                                    anchor: f.bookmark,
                                    children: [new TextRun({ text: `${f.num}: ${f.title}`, color: "1E293B" })]
                                })
                            ],
                            spacing: { after: 25 } 
                        })],
                        width: { size: 85, type: WidthType.PERCENTAGE },
                        borders: noCellBorders
                    }),
                    new TableCell({
                        children: [new Paragraph({ 
                            children: createCachedFieldRuns(`PAGEREF ${f.bookmark} \\h`, toWordEstPage(f.page || '1'), { color: "1E293B", size: 20 }), 
                            alignment: AlignmentType.RIGHT, 
                            spacing: { after: 25 } 
                        })],
                        width: { size: 15, type: WidthType.PERCENTAGE },
                        borders: noCellBorders
                    })
                ]
            }));
            prelimChildren.push(new Table({ rows: figRows, width: { size: 100, type: WidthType.PERCENTAGE } }));
        } else {
            prelimChildren.push(new Paragraph({ text: "No figures defined in this document.", spacing: { after: 60 } }));
        }

        // 1.4 List of Tables
        prelimChildren.push(
            new Paragraph({
                children: [
                    createBookmark('bm_sec_1_4', [new TextRun("1.4. List of Tables")])
                ],
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 300, after: 150 }
            })
        );
        if (tables.length > 0) {
            const tblRows = tables.map(t => new TableRow({
                children: [
                    new TableCell({
                        children: [new Paragraph({ 
                            children: [
                                new InternalHyperlink({
                                    anchor: t.bookmark,
                                    children: [new TextRun({ text: `${t.num}: ${t.title}`, color: "1E293B" })]
                                })
                            ],
                            spacing: { after: 25 } 
                        })],
                        width: { size: 85, type: WidthType.PERCENTAGE },
                        borders: noCellBorders
                    }),
                    new TableCell({
                        children: [new Paragraph({ 
                            children: createCachedFieldRuns(`PAGEREF ${t.bookmark} \\h`, toWordEstPage(t.page || '2'), { color: "1E293B", size: 20 }), 
                            alignment: AlignmentType.RIGHT, 
                            spacing: { after: 25 } 
                        })],
                        width: { size: 15, type: WidthType.PERCENTAGE },
                        borders: noCellBorders
                    })
                ]
            }));
            prelimChildren.push(new Table({ rows: tblRows, width: { size: 100, type: WidthType.PERCENTAGE } }));
        } else {
            prelimChildren.push(new Paragraph({ text: "No tables defined in this document.", spacing: { after: 60 } }));
        }
        prelimChildren.push(new Paragraph({ children: [new PageBreak()] }));

        // 1.5 - 1.7 References & Glossary
        if (options.glossary) {
            prelimChildren.push(
                new Paragraph({
                    children: [
                        createBookmark('bm_sec_1_5', [new TextRun("1.5. References")])
                    ],
                    heading: HeadingLevel.HEADING_2,
                    spacing: { before: 200, after: 100 }
                }),
                new Paragraph({
                    children: [
                        createBookmark('bm_sec_1_5_1', [new TextRun("1.5.1. Compliance Standards")])
                    ],
                    heading: HeadingLevel.HEADING_3,
                    spacing: { before: 100, after: 100 }
                }),
                new Paragraph({
                    children: [
                        createBookmark('bm_tab_1_5_1', [new TextRun({ text: "Table 1.5.1: Compliance Standards", italics: true })])
                    ],
                    spacing: { after: 60 }
                })
            );

            if (cleanComplianceList && cleanComplianceList.length > 0) {
                const compHeader = new TableRow({
                    children: [
                        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Standard ID", bold: true })] })], borders: cellBorders, shading: { fill: "F1F5F9" }, width: { size: 35, type: WidthType.PERCENTAGE } }),
                        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Title / Scope", bold: true })] })], borders: cellBorders, shading: { fill: "F1F5F9" }, width: { size: 65, type: WidthType.PERCENTAGE } })
                    ]
                });
                const compRows = cleanComplianceList.map(item => new TableRow({
                    children: [
                        new TableCell({ children: [new Paragraph({ text: item.standardId || "" })], borders: cellBorders }),
                        new TableCell({ children: [new Paragraph({ text: item.title || "" })], borders: cellBorders })
                    ]
                }));
                prelimChildren.push(new Table({ rows: [compHeader, ...compRows], width: { size: 100, type: WidthType.PERCENTAGE } }));
            } else {
                prelimChildren.push(new Paragraph({ text: "No compliance references defined." }));
            }

            prelimChildren.push(
                new Paragraph({
                    children: [
                        createBookmark('bm_sec_1_5_2', [new TextRun("1.5.2. Guidance Documents")])
                    ],
                    heading: HeadingLevel.HEADING_3,
                    spacing: { before: 200, after: 100 }
                }),
                new Paragraph({
                    children: [
                        createBookmark('bm_tab_1_5_2', [new TextRun({ text: "Table 1.5.2: Guidance Documents", italics: true })])
                    ],
                    spacing: { after: 60 }
                })
            );

            if (cleanGuidanceList && cleanGuidanceList.length > 0) {
                const guidHeader = new TableRow({
                    children: [
                        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Guidance ID / Document", bold: true })] })], borders: cellBorders, shading: { fill: "F1F5F9" }, width: { size: 35, type: WidthType.PERCENTAGE } }),
                        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Title / Source", bold: true })] })], borders: cellBorders, shading: { fill: "F1F5F9" }, width: { size: 65, type: WidthType.PERCENTAGE } })
                    ]
                });
                const guidRows = cleanGuidanceList.map(item => new TableRow({
                    children: [
                        new TableCell({ children: [new Paragraph({ text: item.guidanceId || "" })], borders: cellBorders }),
                        new TableCell({ children: [new Paragraph({ text: item.title || "" })], borders: cellBorders })
                    ]
                }));
                prelimChildren.push(new Table({ rows: [guidHeader, ...guidRows], width: { size: 100, type: WidthType.PERCENTAGE } }));
            } else {
                prelimChildren.push(new Paragraph({ text: "No guidance references defined." }));
            }

            // 1.6 Terms & Definitions
            prelimChildren.push(
                new Paragraph({
                    children: [
                        createBookmark('bm_sec_1_6', [new TextRun("1.6. Terms and Definitions")])
                    ],
                    heading: HeadingLevel.HEADING_2,
                    spacing: { before: 300, after: 100 }
                }),
                new Paragraph({
                    children: [
                        createBookmark('bm_tab_1_6_1', [new TextRun({ text: "Table 1.6.1: Terms and Definitions", italics: true })])
                    ],
                    spacing: { after: 60 }
                })
            );
            if (cleanGlossaryList && cleanGlossaryList.length > 0) {
                const glossaryHeader = new TableRow({
                    children: [
                        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Term", bold: true })] })], borders: cellBorders, shading: { fill: "F1F5F9" }, width: { size: 30, type: WidthType.PERCENTAGE } }),
                        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Definition", bold: true })] })], borders: cellBorders, shading: { fill: "F1F5F9" }, width: { size: 70, type: WidthType.PERCENTAGE } })
                    ]
                });
                const glossaryRows = cleanGlossaryList.map(item => new TableRow({
                    children: [
                        new TableCell({ children: [new Paragraph({ text: item.term || "" })], borders: cellBorders }),
                        new TableCell({ children: [new Paragraph({ text: item.definition || "" })], borders: cellBorders })
                    ]
                }));
                prelimChildren.push(new Table({ rows: [glossaryHeader, ...glossaryRows], width: { size: 100, type: WidthType.PERCENTAGE } }));
            }

            // 1.7 Acronyms & Abbreviations
            prelimChildren.push(
                new Paragraph({
                    children: [
                        createBookmark('bm_sec_1_7', [new TextRun("1.7. Acronyms and Abbreviations")])
                    ],
                    heading: HeadingLevel.HEADING_2,
                    spacing: { before: 300, after: 100 }
                }),
                new Paragraph({
                    children: [
                        createBookmark('bm_tab_1_7_1', [new TextRun({ text: "Table 1.7.1: Acronyms and Abbreviations", italics: true })])
                    ],
                    spacing: { after: 60 }
                })
            );
            if (cleanAcronymsList && cleanAcronymsList.length > 0) {
                const acronymHeader = new TableRow({
                    children: [
                        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Acronym", bold: true })] })], borders: cellBorders, shading: { fill: "F1F5F9" }, width: { size: 30, type: WidthType.PERCENTAGE } }),
                        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Full Definition", bold: true })] })], borders: cellBorders, shading: { fill: "F1F5F9" }, width: { size: 70, type: WidthType.PERCENTAGE } })
                    ]
                });
                const acronymRows = cleanAcronymsList.map(item => new TableRow({
                    children: [
                        new TableCell({ children: [new Paragraph({ text: item.acronym || "" })], borders: cellBorders }),
                        new TableCell({ children: [new Paragraph({ text: item.definition || "" })], borders: cellBorders })
                    ]
                }));
                prelimChildren.push(new Table({ rows: [acronymHeader, ...acronymRows], width: { size: 100, type: WidthType.PERCENTAGE } }));
            }
        }

        // 3. Section 2: Requirement Traceability Matrix (RTM) - HTG Landscape Section
        if (options.rtm) {
            const dateWritten = project.dateWritten || project.releaseDate || "-";
            const dateReviewed = project.dateReviewed || "-";

            rtmChildren.push(
                new Paragraph({
                    children: [
                        createBookmark('bm_sec_2', [new TextRun("2. Requirement Traceability Matrix (RTM)")])
                    ],
                    heading: HeadingLevel.HEADING_1,
                    spacing: { before: 200, after: 100 }
                }),
                new Paragraph({
                    text: "The RTM table below shows the traceability between the business requirements, stakeholder/user requirements, system requirements, hardware requirements and software requirements. The traceability ensures that all relevant requirements are aligned. The RTM table also shows the verification and validation (V&V) method that will be used to ensure that each requirement will be met.",
                    spacing: { after: 150 }
                })
            );

            // HTG Metadata Table
            const rtmMetaTable = new Table({
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({
                                children: [new Paragraph({ children: [new TextRun({ text: "REQUIREMENTS TRACEABILITY MATRIX", bold: true, size: 18 })], alignment: AlignmentType.CENTER })],
                                columnSpan: 4,
                                borders: cellBorders,
                                shading: { fill: "E2E8F0" }
                            })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Project name:", bold: true, size: 14 })] })], borders: cellBorders, shading: { fill: "F8FAFC" }, width: { size: 16, type: WidthType.PERCENTAGE } }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: project.name || "-", size: 14 })] })], borders: cellBorders, width: { size: 34, type: WidthType.PERCENTAGE } }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Written by:", bold: true, size: 14 })] })], borders: cellBorders, shading: { fill: "F8FAFC" }, width: { size: 16, type: WidthType.PERCENTAGE } }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: project.writtenBy || "-", size: 14 })] })], borders: cellBorders, width: { size: 34, type: WidthType.PERCENTAGE } })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Name of humanoid robot:", bold: true, size: 14 })] })], borders: cellBorders, shading: { fill: "F8FAFC" } }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: project.humanoidName || "-", size: 14 })] })], borders: cellBorders }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Date written:", bold: true, size: 14 })] })], borders: cellBorders, shading: { fill: "F8FAFC" } }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: dateWritten, size: 14 })] })], borders: cellBorders })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Document version number:", bold: true, size: 14 })] })], borders: cellBorders, shading: { fill: "F8FAFC" } }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: project.docVersion || "v1.0", size: 14 })] })], borders: cellBorders }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Reviewed by:", bold: true, size: 14 })] })], borders: cellBorders, shading: { fill: "F8FAFC" } }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: project.reviewedBy || "-", size: 14 })] })], borders: cellBorders })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Release Date:", bold: true, size: 14 })] })], borders: cellBorders, shading: { fill: "F8FAFC" } }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: project.releaseDate || "-", size: 14 })] })], borders: cellBorders }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Date reviewed:", bold: true, size: 14 })] })], borders: cellBorders, shading: { fill: "F8FAFC" } }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: dateReviewed, size: 14 })] })], borders: cellBorders })
                        ]
                    })
                ],
                width: { size: 100, type: WidthType.PERCENTAGE }
            });
            rtmChildren.push(rtmMetaTable);

            rtmChildren.push(
                new Paragraph({
                    children: [
                        createBookmark('bm_tab_2_1', [new TextRun({ text: "Table 2.1: Requirements Traceability Matrix", italics: true })])
                    ],
                    spacing: { before: 150, after: 100 }
                })
            );

            if (rtmData.length > 0) {
                const rtm17Cols = [
                    { name: "BR_ID", width: 4.5 },
                    { name: "BR", width: 10.5 },
                    { name: "Priority", width: 4.5 },
                    { name: "V&V", width: 5.5 },
                    { name: "UC_ID", width: 4.5 },
                    { name: "Stakeholder", width: 6.5 },
                    { name: "UC", width: 10.5 },
                    { name: "V&V", width: 5.5 },
                    { name: "FR_ID", width: 4.5 },
                    { name: "FR", width: 11.0 },
                    { name: "V&V", width: 5.5 },
                    { name: "HR_ID", width: 4.5 },
                    { name: "HR", width: 10.5 },
                    { name: "V&V", width: 5.0 },
                    { name: "SR_ID", width: 4.5 },
                    { name: "SR", width: 10.5 },
                    { name: "V&V", width: 5.0 }
                ];

                const rtmHeaderRow = new TableRow({
                    children: rtm17Cols.map(c => new TableCell({
                        children: [new Paragraph({ children: [new TextRun({ text: c.name, bold: true, size: 13 })] })],
                        borders: cellBorders,
                        shading: { fill: "F1F5F9" },
                        width: { size: c.width, type: WidthType.PERCENTAGE }
                    }))
                });

                const rtmTableRows = rtmData.map(row => {
                    const strDesc = row.str?.description ? row.str.description.replace(/\(.*?\)/, '').trim() || "—" : "—";
                    const strStakeholder = row.str ? (row.str.stakeholder || (row.str.description?.includes('(') ? row.str.description.match(/\((.*?)\)/)?.[1] : "—") || "—") : "—";

                    const cells = [
                        // BR
                        { text: row.br?.reqId || "—", bold: true, color: "1E3A8A", width: 4.5 },
                        { text: row.br?.description || "—", width: 10.5 },
                        { text: row.br?.priority || "—", bold: true, width: 4.5 },
                        { text: row.br?.vv || row.br?.v_and_v || "—", width: 5.5 },
                        // UC
                        { text: row.str?.reqId || "—", bold: true, color: "4338CA", width: 4.5 },
                        { text: strStakeholder, width: 6.5 },
                        { text: strDesc, width: 10.5 },
                        { text: row.str ? (row.str.vv || row.str.v_and_v || "—") : "—", width: 5.5 },
                        // FR
                        { text: row.syr?.reqId || "—", bold: true, color: "065F46", width: 4.5 },
                        { text: row.syr?.description || "—", width: 11.0 },
                        { text: row.syr ? (row.syr.vv || row.syr.v_and_v || "—") : "—", width: 5.5 },
                        // HR
                        { text: row.hr?.reqId || "—", bold: true, color: "92400E", width: 4.5 },
                        { text: row.hr?.description || "—", width: 10.5 },
                        { text: row.hr ? (row.hr.vv || row.hr.v_and_v || "—") : "—", width: 5.0 },
                        // SR
                        { text: row.sr?.reqId || "—", bold: true, color: "9F1239", width: 4.5 },
                        { text: row.sr?.description || "—", width: 10.5 },
                        { text: row.sr ? (row.sr.vv || row.sr.v_and_v || "—") : "—", width: 5.0 }
                    ];

                    return new TableRow({
                        children: cells.map(c => new TableCell({
                            children: [new Paragraph({ children: [new TextRun({ text: c.text, bold: !!c.bold, color: c.color, size: 13 })] })],
                            borders: cellBorders,
                            width: { size: c.width, type: WidthType.PERCENTAGE }
                        }))
                    });
                });

                rtmChildren.push(new Table({ rows: [rtmHeaderRow, ...rtmTableRows], width: { size: 100, type: WidthType.PERCENTAGE } }));
            } else {
                rtmChildren.push(new Paragraph({ text: "No requirement linkages found to display RTM matrix." }));
            }
        }

        // 4. Hierarchical Requirements Specification Sections (Sections 3, 4, 5, 6 - Portrait Section)
        const pb = projectBlocks || {};
        sectionOrder.forEach(sec => {
            if (!options[sec.key]) return;
            const blocks = pb[sec.key] || 
                           (sec.key === 'BusinessRS' ? pb['Business Requirements'] :
                            sec.key === 'StakeholderRS' ? pb['Stakeholder Requirements'] :
                            sec.key === 'SystemRS' ? pb['System Requirements'] :
                            sec.key === 'SoftwareRS' ? pb['Software Requirements'] : null) || [];
            if (!blocks || blocks.length === 0) return;

            bodyChildren.push(
                new Paragraph({
                    children: [
                        createBookmark(`bm_sec_${sec.num}`, [new TextRun(`${sec.num}. ${sec.title}`)])
                    ],
                    heading: HeadingLevel.HEADING_1,
                    spacing: { before: 400, after: 200 }
                })
            );

            const renumberInfo = {
                active: !!options?.renumberConsecutively,
                num: sec.num,
                defaultNum: sec.defaultNum
            };

            const usedDocxSecBookmarks = new Set(['bm_sec_cover', 'bm_sec_1', 'bm_sec_1_1', 'bm_sec_1_2', 'bm_sec_1_3', 'bm_sec_1_4', 'bm_sec_1_5', 'bm_sec_1_5_1', 'bm_sec_1_5_2', 'bm_sec_1_6', 'bm_sec_1_7', 'bm_sec_2']);
            blocks.forEach(block => {
                let displayBlockId = block.displayNumber || block.id;
                if (options?.renumberConsecutively && sec.defaultNum && sec.num !== sec.defaultNum) {
                    const origPrefix = String(sec.defaultNum);
                    if (displayBlockId.startsWith(origPrefix + '.')) {
                        displayBlockId = `${sec.num}.${displayBlockId.slice(origPrefix.length + 1)}`;
                    }
                }
                const depth = displayBlockId.split('.').length;
                let hLevel = HeadingLevel.HEADING_2;
                if (depth === 2) hLevel = HeadingLevel.HEADING_2;
                else if (depth === 3) hLevel = HeadingLevel.HEADING_3;
                else if (depth >= 4) hLevel = HeadingLevel.HEADING_4;

                const blockBm = makeUniqueId(`bm_sec_${displayBlockId.replace(/\./g, '_')}`, usedDocxSecBookmarks, '_');

                bodyChildren.push(
                    new Paragraph({
                        children: [
                            createBookmark(blockBm, [new TextRun(`${displayBlockId} ${block.title}`)])
                        ],
                        heading: hLevel,
                        spacing: { before: 240, after: 120 }
                    })
                );

                // Parse rich content (preserves custom tables, figures, images, and lists with unique bookmarks!)
                if (block.content) {
                    const blockPreFigures = figures.filter(f => f.sectionId === block.id);
                    const blockPreTables = tables.filter(t => t.sectionId === block.id);
                    const parsedContent = htmlToDocxElements(block.content, docx, createBookmark, block, renumberInfo, blockPreFigures, blockPreTables);
                    if (parsedContent.length > 0) {
                        bodyChildren.push(...parsedContent);
                    }
                }

                // Requirements are tracked in Section 2 (RTM) and not rendered as extra sub-tables under each section.
            });

            bodyChildren.push(new Paragraph({ children: [new PageBreak()] }));
        });

        // Build cached+live PAGEREF Table of Contents so page numbers are always visible immediately AND auto-update on open
        const tocRightTabTwips = Math.max(4000, 11906 - marginConfig.dxa.left - marginConfig.dxa.right);
        let maxEstWordPage = estBodyStartWord;
        const docxTocParagraphs = docxTocItems
            .filter(item => item.bookmark && emittedDocxBookmarks.has(item.bookmark))
            .map(item => {
                const textColor = item.isMain ? "0F172A" : (item.isTable ? "475569" : "334155");
                const fontSizeHalfPt = item.isMain ? 21 : (item.isTable ? 19 : 20);
                const estWordPage = item.anchorId === 'sec-cover' ? '1' :
                    item.anchorId === 'sec-1-2' ? '4' :
                    item.anchorId === 'sec-1-3' ? String(4 + estTocPagesWord) :
                    item.anchorId === 'sec-1-4' ? String(4 + estTocPagesWord + Math.max(0, Math.ceil(figures.length / 26))) :
                    toWordEstPage(item.page);
                if (parseInt(estWordPage, 10) > maxEstWordPage) maxEstWordPage = parseInt(estWordPage, 10);
                return new Paragraph({
                    tabStops: [{ type: TabStopType.RIGHT, position: tocRightTabTwips, leader: LeaderType.DOT }],
                    indent: item.depth > 1 ? { left: (item.depth - 1) * 240 } : undefined,
                    spacing: { before: item.isMain ? 80 : 20, after: item.isMain ? 40 : 20 },
                    children: [
                        new InternalHyperlink({
                            anchor: item.bookmark,
                            children: [
                                new TextRun({
                                    text: item.title,
                                    bold: !!item.isMain,
                                    italics: !!item.isTable,
                                    color: textColor,
                                    size: fontSizeHalfPt
                                })
                            ]
                        }),
                        new TextRun({ children: [new Tab()], color: "94A3B8", size: fontSizeHalfPt }),
                        ...createCachedFieldRuns(`PAGEREF ${item.bookmark} \\h`, estWordPage, {
                            bold: !!item.isMain,
                            color: textColor,
                            size: fontSizeHalfPt
                        })
                    ]
                });
            });
        prelimChildren.splice(tocInsertIndex, 0, ...docxTocParagraphs);

        // Assemble Running Headers and Footers with Explicit Right Tab Stops and Cached Dynamic Word Page Number Fields
        const footerFontStyle = { font: fontConfig.docxName, size: 16, color: "64748B" };
        const commonHeader = new Header({
            children: [
                new Paragraph({
                    tabStops: [{ type: TabStopType.RIGHT, position: tocRightTabTwips }],
                    border: { bottom: { color: "CBD5E1", size: 6, style: docx.BorderStyle.SINGLE, space: 4 } },
                    children: [
                        new TextRun({
                            text: `${project.name || 'Humanoid Requirement Specification'} - Requirement Specification`,
                            ...footerFontStyle
                        }),
                        new TextRun({
                            text: `\tVersion ${project.docVersion || 'v1.0'}`,
                            ...footerFontStyle
                        })
                    ]
                })
            ]
        });

        const commonFooter = new Footer({
            children: [
                new Paragraph({
                    tabStops: [{ type: TabStopType.RIGHT, position: tocRightTabTwips }],
                    border: { top: { color: "CBD5E1", size: 6, style: docx.BorderStyle.SINGLE, space: 4 } },
                    children: [
                        new TextRun({
                            text: "Confidential & Proprietary",
                            ...footerFontStyle
                        }),
                        new TextRun({
                            text: "\tPage ",
                            ...footerFontStyle
                        }),
                        ...createCachedFieldRuns("PAGE", "1", footerFontStyle),
                        new TextRun({
                            text: " of ",
                            ...footerFontStyle
                        }),
                        ...createCachedFieldRuns("NUMPAGES", String(maxEstWordPage), footerFontStyle)
                    ]
                })
            ]
        });

        // Assemble Multi-Section Document: Section 1 Portrait, Section 2 Landscape (RTM), Section 3 Portrait (Body)
        const docSections = [];

        docSections.push({
            properties: {
                titlePage: Boolean(options.includeCoverPage !== false),
                page: {
                    margin: marginConfig.dxa,
                    size: { orientation: docx.PageOrientation.PORTRAIT }
                }
            },
            headers: { default: commonHeader },
            footers: { default: commonFooter },
            children: prelimChildren
        });

        if (options.rtm && rtmChildren.length > 0) {
            docSections.push({
                properties: {
                    page: {
                        margin: { top: 720, bottom: 720, left: 720, right: 720 }, // 0.5 in margins for landscape RTM
                        size: { orientation: docx.PageOrientation.LANDSCAPE }
                    }
                },
                headers: { default: commonHeader },
                footers: { default: commonFooter },
                children: rtmChildren
            });
        }

        if (bodyChildren.length > 0) {
            docSections.push({
                properties: {
                    page: {
                        margin: marginConfig.dxa,
                        size: { orientation: docx.PageOrientation.PORTRAIT }
                    }
                },
                headers: { default: commonHeader },
                footers: { default: commonFooter },
                children: bodyChildren
            });
        }

        // Generate Document with Microsoft Word Margins and Typography Styles
        const doc = new Document({
            styles: {
                default: {
                    document: {
                        run: {
                            font: fontConfig.docxName,
                            size: numFontSize * 2, // half-points in Word (11pt = 22)
                            color: "1E293B",
                        },
                        paragraph: {
                            spacing: { line: 276, after: 100 }
                        }
                    },
                    heading1: {
                        run: {
                            font: fontConfig.docxName,
                            size: Math.round((numFontSize + 6) * 2),
                            bold: true,
                            color: "0F172A",
                        },
                        paragraph: {
                            spacing: { before: 360, after: 180 },
                            outlineLevel: 0
                        }
                    },
                    heading2: {
                        run: {
                            font: fontConfig.docxName,
                            size: Math.round((numFontSize + 3.5) * 2),
                            bold: true,
                            color: "1E293B",
                        },
                        paragraph: {
                            spacing: { before: 240, after: 120 },
                            outlineLevel: 1
                        }
                    },
                    heading3: {
                        run: {
                            font: fontConfig.docxName,
                            size: Math.round((numFontSize + 2) * 2),
                            bold: true,
                            color: "334155",
                        },
                        paragraph: {
                            spacing: { before: 180, after: 100 },
                            outlineLevel: 2
                        }
                    },
                    heading4: {
                        run: {
                            font: fontConfig.docxName,
                            size: Math.round((numFontSize + 1) * 2),
                            bold: true,
                            color: "475569",
                        },
                        paragraph: {
                            spacing: { before: 140, after: 80 },
                            outlineLevel: 3
                        }
                    }
                }
            },
            features: {
                updateFields: true
            },
            sections: docSections
        });

        const buffer = await docx.Packer.toBuffer(doc);
        
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        res.setHeader('Content-Disposition', `attachment; filename=${(project.name || 'document').replace(/\s+/g, '_')}_ReqSpec.docx`);
        res.send(buffer);

    } catch (err) {
        console.error('DOCX export error:', err);
        res.status(500).json({ error: 'Failed to generate Word document: ' + err.message });
    }
});

module.exports = router;
