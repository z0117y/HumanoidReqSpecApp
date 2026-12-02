// Auto-generated client-side high-fidelity HTML specification generator
// Provides 0ms instantaneous Print Preview and zero-failure fallback
import { standardTableSkeletons } from './standardTableSkeletons.js';

// Universal browser/client safe DOM parser helper (zero external dependencies)
const parseHtmlDoc = (htmlString) => {
    if (typeof DOMParser !== 'undefined') {
        try {
            const parser = new DOMParser();
            return parser.parseFromString(htmlString || '', 'text/html');
        } catch {
            return null;
        }
    }
    return null;
};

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
        } catch {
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
export const calculateDocumentPages = (options = {}, sectionOrder = [], projectBlocks = {}, complianceList = [], guidanceList = [], glossaryList = [], acronymsList = [], rtmData = []) => {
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

// Helper: Extract accurate table metadata from DOM element (including preceding .table-caption)
const extractTableMetadata = (tbl, block, tIdx, renumberInfo = null) => {
    const fallbackNum = tbl?.getAttribute?.('data-table-num') || 
        (standardTableSkeletons[block?.id]?.tableNum) || 
        `Table ${block?.id || '0'}.${tIdx + 1}`;
    const fallbackTitle = tbl?.getAttribute?.('data-caption') || 
        (standardTableSkeletons[block?.id]?.caption) || 
        (standardTableSkeletons[block?.id]?.title) || 
        (block?.title ? (block.title.toLowerCase().includes('requirement') ? `${block.title} Specifications` : `${block.title} Matrix`) : 'Specification Table');

    let result = null;

    // 1. Direct caption inside table
    const capEl = tbl?.querySelector ? tbl.querySelector('caption') : null;
    if (capEl && capEl.textContent.trim()) {
        result = parseTableCaption(capEl.textContent, fallbackNum, fallbackTitle);
    }

    // 2. Preceding element(s) - check up to 4 siblings backwards
    if (!result) {
        let prev = tbl?.previousElementSibling;
        let step = 0;
        while (prev && step < 4) {
            if (prev.tagName === 'TABLE') break;
            const capTarget = prev.classList?.contains('table-caption') ? prev : 
                              prev.querySelector ? prev.querySelector('.table-caption') : null;
            if (capTarget && capTarget.textContent.trim()) {
                result = parseTableCaption(capTarget.textContent, fallbackNum, fallbackTitle);
                break;
            }
            const text = prev.textContent.trim();
            if (/^Table\s+[\d.]+/i.test(text)) {
                result = parseTableCaption(text, fallbackNum, fallbackTitle);
                break;
            }
            prev = prev.previousElementSibling;
            step++;
        }
    }

    // 3. Parent container
    if (!result) {
        const parent = tbl?.parentElement;
        if (parent) {
            const parentCap = parent.querySelector ? parent.querySelector('.table-caption') : null;
            if (parentCap && parentCap.textContent.trim()) {
                result = parseTableCaption(parentCap.textContent, fallbackNum, fallbackTitle);
            }
        }
    }

    // 4. Attributes
    if (!result && tbl?.getAttribute?.('data-caption')) {
        result = { num: fallbackNum, title: tbl.getAttribute('data-caption').trim() };
    }

    // 5. Standard skeleton fallback
    if (!result && standardTableSkeletons[block?.id]) {
        const skel = standardTableSkeletons[block.id];
        result = { num: skel.tableNum, title: skel.caption || skel.title };
    }

    if (!result) {
        result = { num: fallbackNum, title: fallbackTitle };
    }

    // Consecutive renumbering adjustment if chapter was renumbered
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

// Helper: Extract accurate figure metadata from DOM element
const extractFigureMetadata = (fig, block, idx, renumberInfo = null) => {
    const fallbackNum = fig?.getAttribute?.('data-figure-num') || `Figure ${block?.id || '0'}.${idx + 1}`;
    const fallbackTitle = fig?.getAttribute?.('data-caption') || (block?.title ? `${block.title} Diagram` : 'System Diagram');

    let result = null;

    // 1. Direct figcaption inside figure
    const capEl = fig?.querySelector ? fig.querySelector('figcaption') : null;
    if (capEl && capEl.textContent.trim()) {
        result = parseFigureCaption(capEl.textContent, fallbackNum, fallbackTitle);
    }

    // 2. Preceding or following siblings
    if (!result) {
        const prev = fig?.previousElementSibling;
        if (prev && (prev.classList?.contains('figure-caption') || /^Figure\s+[\d.]+/i.test(prev.textContent.trim()))) {
            result = parseFigureCaption(prev.textContent, fallbackNum, fallbackTitle);
        }
    }
    if (!result) {
        const next = fig?.nextElementSibling;
        if (next && (next.classList?.contains('figure-caption') || /^Figure\s+[\d.]+/i.test(next.textContent.trim()))) {
            result = parseFigureCaption(next.textContent, fallbackNum, fallbackTitle);
        }
    }

    // 3. Child image attributes
    if (!result) {
        const imgEl = fig?.querySelector ? fig.querySelector('img') : null;
        if (imgEl) {
            const alt = imgEl.getAttribute('alt') || imgEl.getAttribute('title');
            if (alt && /^Figure\s+[\d.]+/i.test(alt)) {
                result = parseFigureCaption(alt, fallbackNum, fallbackTitle);
            } else if (alt) {
                result = { num: fallbackNum, title: alt.trim() };
            }
        }
    }

    if (!result && fig?.getAttribute?.('data-caption')) {
        result = { num: fallbackNum, title: fig.getAttribute('data-caption').trim() };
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

// Helper: Extract image metadata for standalone images
const extractImageMetadata = (img, block, idx, renumberInfo = null) => {
    const fallbackNum = `Figure ${block?.id || '0'}.${idx + 1}`;
    const fallbackTitle = img?.getAttribute?.('alt') || img?.getAttribute?.('title') || (block?.title ? `${block.title} Diagram` : 'System Diagram');

    let result = null;
    const prev = img?.previousElementSibling;
    if (prev && (prev.classList?.contains('figure-caption') || /^Figure\s+[\d.]+/i.test(prev.textContent.trim()))) {
        result = parseFigureCaption(prev.textContent, fallbackNum, fallbackTitle);
    }
    if (!result) {
        const next = img?.nextElementSibling;
        if (next && (next.classList?.contains('figure-caption') || /^Figure\s+[\d.]+/i.test(next.textContent.trim()))) {
            result = parseFigureCaption(next.textContent, fallbackNum, fallbackTitle);
        }
    }
    if (!result) {
        const alt = img?.getAttribute?.('alt') || img?.getAttribute?.('title');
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
const buildTocItems = (options, sectionOrder, projectBlocks, complianceList, guidanceList, glossaryList, acronymsList, project = null, preExtractedTables = null, rtmData = []) => {
    const pageMap = calculateDocumentPages(options, sectionOrder, projectBlocks, complianceList, guidanceList, glossaryList, acronymsList, rtmData);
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

            // Fast & 100% consistent table linking: Use pre-extracted tables list (including pre-deduplicated anchors/bookmarks)
            let blockTables = [];
            if (preExtractedTables && Array.isArray(preExtractedTables)) {
                blockTables = preExtractedTables.filter(t => t.sectionId === b.id);
            } else if (b.content && b.content.includes('<table')) {
                try {
                    const doc = parseHtmlDoc(b.content);
                    if (doc) {
                        const tblEls = doc.querySelectorAll('table');
                        tblEls.forEach((tbl, tIdx) => {
                            const meta = extractTableMetadata(tbl, b, tIdx, renumberInfo);
                            blockTables.push(meta);
                        });
                    }
                } catch (e) {
                    console.warn('DOM parse error for block tables:', e);
                }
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
            if (b.content) {
                try {
                    const doc = parseHtmlDoc(b.content);
                    if (doc) {
                        const figEls = doc.querySelectorAll('figure');
                        figEls.forEach((fig, idx) => {
                            const meta = extractFigureMetadata(fig, b, idx, renumberInfo);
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

                        const imgEls = doc.querySelectorAll('img');
                        let standaloneImgIdx = 0;
                        imgEls.forEach((img) => {
                            if (!img.closest('figure')) {
                                const sIdx = standaloneImgIdx++;
                                const meta = extractImageMetadata(img, b, sIdx, renumberInfo);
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

                        const tblEls = doc.querySelectorAll('table');
                        tblEls.forEach((tbl, idx) => {
                            foundTbl = true;
                            const meta = extractTableMetadata(tbl, b, idx, renumberInfo);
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
                } catch (e) {
                    console.warn('DOM parse error for figures and tables:', e);
                }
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

export const buildHtmlDocument = (data) => {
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

        const pageMap = calculateDocumentPages(options, sectionOrder, projectBlocks, cleanComplianceList, cleanGuidanceList, cleanGlossaryList, cleanAcronymsList, rtmData);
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
            try {
                const doc = parseHtmlDoc(content);
                if (!doc || !doc.body) return content;

                doc.querySelectorAll('figure').forEach((fig, idx) => {
                    const meta = extractFigureMetadata(fig, block, idx, renumberInfo);
                    const preFig = preFigures.find(f => f.sourceType === 'figure' && f.localIdx === idx);
                    const figAnchorId = preFig?.anchorId || `fig-${meta.num.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}`;
                    fig.setAttribute('id', figAnchorId);
                    const figCap = fig.querySelector('figcaption');
                    if (figCap) {
                        figCap.innerHTML = `<h5 class="figure-caption">${meta.num}: ${meta.title}</h5>`;
                    } else {
                        const newCap = doc.createElement('figcaption');
                        newCap.innerHTML = `<h5 class="figure-caption">${meta.num}: ${meta.title}</h5>`;
                        fig.appendChild(newCap);
                    }
                });

                let standaloneImgIdx = 0;
                doc.querySelectorAll('img').forEach((img) => {
                    if (!img.closest('figure')) {
                        const sIdx = standaloneImgIdx++;
                        const meta = extractImageMetadata(img, block, sIdx, renumberInfo);
                        const preImg = preFigures.find(f => f.sourceType === 'standalone-img' && f.localIdx === sIdx);
                        const figAnchorId = preImg?.anchorId || `fig-${meta.num.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}`;
                        img.setAttribute('id', figAnchorId);
                    }
                });

                doc.querySelectorAll('table').forEach((tbl, idx) => {
                    const meta = extractTableMetadata(tbl, block, idx, renumberInfo);
                    const preTbl = preTables.find(t => t.sourceType === 'table' && t.localIdx === idx);
                    const tblAnchorId = preTbl?.anchorId || `tab-${meta.num.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}`;

                    // Tag only the preceding .table-caption with tblAnchorId so #anchor jumps cleanly above the caption (no duplicate id)
                    let prev = tbl.previousElementSibling;
                    let step = 0;
                    let capFound = false;
                    while (prev && step < 4) {
                        if (prev.tagName === 'TABLE') break;
                        if (prev.classList?.contains('table-caption')) {
                            prev.outerHTML = `<h5 class="table-caption" id="${tblAnchorId}">${meta.num}: ${meta.title}</h5>`;
                            capFound = true;
                            break;
                        }
                        const innerCap = prev.querySelector?.('.table-caption');
                        if (innerCap) {
                            innerCap.outerHTML = `<h5 class="table-caption" id="${tblAnchorId}">${meta.num}: ${meta.title}</h5>`;
                            capFound = true;
                            break;
                        }
                        prev = prev.previousElementSibling;
                        step++;
                    }
                    if (!capFound) {
                        tbl.insertAdjacentHTML('beforebegin', `<h5 class="table-caption" id="${tblAnchorId}">${meta.num}: ${meta.title}</h5>`);
                    }
                });

                return doc.body.innerHTML;
            } catch {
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

    return { html, project, marginConfig, fontConfig, pageMap };
};

/**
 * Builds standalone Landscape A4 HTML for the RTM Matrix page,
 * matching 100% pixel-for-pixel the formal specification export.
 */
export const buildStandaloneRtmHtml = ({ project = {}, projectBlocks = {}, docMeta = {} } = {}) => {
    const rtmData = buildRtmData(projectBlocks);
    const dateWritten = docMeta?.dateWritten || project.dateWritten || project.releaseDate || '-';
    const dateReviewed = docMeta?.dateReviewed || project.dateReviewed || '-';
    const projName = project.name || project.project_name || 'Humanoid Tourist Guide';
    const docVersion = project.docVersion || project.version || 'v2.0';

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${projName} - Requirements Traceability Matrix</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 10mm 12mm;
      @bottom-right {
        content: counter(page);
      }
    }
    * {
      box-sizing: border-box;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #0f172a;
      background-color: #ffffff;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .rtm-running-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 8pt;
      color: #475569;
      border-bottom: 1px solid #94a3b8;
      padding-bottom: 4px;
      margin-bottom: 8px;
    }
    .rtm-title {
      margin-top: 0;
      margin-bottom: 6px;
      font-size: 13.5pt;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.2px;
      text-transform: uppercase;
    }
    .rtm-intro {
      font-size: 8pt;
      margin-bottom: 8px;
      line-height: 1.35;
      color: #1e293b;
    }
    .rtm-meta-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 8px;
      font-size: 7.2pt;
      table-layout: fixed;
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
      font-size: 8pt;
      color: #0f172a;
      letter-spacing: 0.5px;
    }
    .table-caption {
      font-size: 7.8pt;
      font-style: italic;
      font-weight: 600;
      color: #334155;
      margin-bottom: 4px;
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
    @media print {
      body {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
    }
  </style>
</head>
<body>
  <div class="rtm-running-header">
    <span>${projName} - Requirement Specification</span>
    <span>Version ${docVersion}</span>
  </div>

  <h1 class="rtm-title">2. REQUIREMENT TRACEABILITY MATRIX (RTM)</h1>
  <p class="rtm-intro">The RTM table below shows the traceability between the business requirements, stakeholder/user requirements, system requirements, hardware requirements and software requirements. The traceability ensures that all relevant requirements are aligned. The RTM table also shows the verification and validation (V&amp;V) method that will be used to ensure that each requirement will be met.</p>

  <table class="rtm-meta-table">
    <thead>
      <tr>
        <th colspan="4" class="rtm-meta-title">REQUIREMENTS TRACEABILITY MATRIX</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="width: 16%; font-weight: bold; background-color: #f8fafc;">Project name:</td>
        <td style="width: 34%;">${projName}</td>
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
        <td>${docVersion}</td>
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

  <div class="table-caption">Table 2.1: Requirements Traceability Matrix</div>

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
</body>
</html>`;
};

/** Return A4 portrait/landscape printable area dimensions in millimetres for a margin preset. */
export const getPrintViewportDimensionsMm = (marginPreset) => {
    switch ((marginPreset || '').toLowerCase()) {
        case 'narrow':
            return { portWmm: 184.6, portHmm: 271.6, landHmm: 190 };
        case 'moderate':
            return { portWmm: 171.9, portHmm: 246.2, landHmm: 190 };
        case 'wide':
            return { portWmm: 108.4, portHmm: 246.2, landHmm: 190 };
        case 'normal':
        default:
            return { portWmm: 159.2, portHmm: 246.2, landHmm: 190 };
    }
};

/**
 * Measure laid-out DOM geometry at exact A4 print width, lock deterministic page breaks,
 * and inject the matching physical page numbers into every TOC, LOF, and LOT entry.
 */
export const paginatePrintDocument = (doc, marginPreset = 'normal') => {
    if (!doc || !doc.body) return { totalPages: 1, anchors: {} };
    const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
    if (!win) return { totalPages: 1, anchors: {} };

    const { portHmm, landHmm } = getPrintViewportDimensionsMm(marginPreset);
    const MM_TO_PX = 96 / 25.4;
    const EXACT_PORT_H = portHmm * MM_TO_PX;
    const SAFE_PORT_H = EXACT_PORT_H * 0.96;
    const EXACT_LAND_H = landHmm * MM_TO_PX;
    const anchors = {};
    let curPage = 1;
    let cursorY = 0;
    let prevMb = 0;

    // Prevent Windows 17px vertical scrollbars in offscreen print iframes from narrowing line wrapping
    const prevHtmlOverflow = doc.documentElement.style.overflow;
    doc.documentElement.style.overflow = 'hidden';

    const recordIdsInside = (el, p) => {
        if (el.id && !anchors[el.id]) anchors[el.id] = p;
        el.querySelectorAll?.('[id]').forEach((c) => {
            if (!anchors[c.id]) anchors[c.id] = p;
        });
    };

    const forceBreakBefore = (el) => {
        el.style.breakBefore = 'page';
        el.style.pageBreakBefore = 'always';
    };

    const getFirstLeafHeight = (el) => {
        if (!el) return 0;
        if (el.classList?.contains('block-content')) {
            return el.firstElementChild ? getFirstLeafHeight(el.firstElementChild) : 0;
        }
        if (el.tagName === 'TABLE') {
            const thead = el.querySelector('thead')?.getBoundingClientRect().height || 0;
            const firstTr = el.querySelector('tbody tr, tr')?.getBoundingClientRect().height || 0;
            return Math.min(el.getBoundingClientRect().height, thead + firstTr);
        }
        return Math.min(el.getBoundingClientRect().height, 160);
    };

    const advanceTallBlock = (height) => {
        if (height <= EXACT_PORT_H) {
            cursorY += height;
            return;
        }
        const total = cursorY + height;
        const extra = Math.floor(total / EXACT_PORT_H);
        curPage += extra;
        cursorY = total % EXACT_PORT_H;
        prevMb = 0;
    };

    const walk = (nodes) => {
        for (let i = 0; i < nodes.length; i++) {
            const el = nodes[i];
            if (!el || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue;
            const cls = typeof el.className === 'string' ? el.className : '';

            if (cls.includes('cover-container')) {
                recordIdsInside(el, 1);
                curPage = 1;
                cursorY = SAFE_PORT_H;
                prevMb = 0;
                continue;
            }
            if (cls.includes('page-break')) {
                if (cursorY > 0) {
                    curPage++;
                    cursorY = 0;
                    prevMb = 0;
                }
                continue;
            }
            if (cls.includes('rtm-landscape-page')) {
                if (cursorY > 0) {
                    curPage++;
                    cursorY = 0;
                    prevMb = 0;
                }
                recordIdsInside(el, curPage);
                // Measure RTM at true A4 landscape printable width (273mm = 297mm - 2*12mm) so portrait iframe never inflates height
                const prevW = el.style.width;
                el.style.width = '273mm';
                const h = el.getBoundingClientRect().height;
                el.style.width = prevW;
                curPage += Math.max(1, Math.ceil(Math.max(1, h - 4) / EXACT_LAND_H));
                cursorY = 0;
                prevMb = 0;
                continue;
            }

            const isContainer = cls.includes('block-content') ||
                (el.tagName === 'DIV' && (el.querySelector('.toc-item') || el.querySelector('table, figure, h1, h2, h3, h4, h5')));
            if (isContainer) {
                walk([...el.children]);
                continue;
            }

            if ((el.tagName === 'UL' || el.tagName === 'OL') && el.getBoundingClientRect().height > SAFE_PORT_H) {
                el.style.pageBreakInside = 'auto';
                el.style.breakInside = 'auto';
                walk([...el.children]);
                continue;
            }

            if (el.tagName === 'TABLE') {
                const r = el.getBoundingClientRect();
                const cs = win.getComputedStyle(el);
                const mt = parseFloat(cs.marginTop) || 0;
                const mb = parseFloat(cs.marginBottom) || 0;
                const gap = cursorY === 0 ? 0 : Math.max(prevMb, mt);

                if (r.height <= SAFE_PORT_H) {
                    if (cursorY > 0 && cursorY + gap + r.height > SAFE_PORT_H) {
                        forceBreakBefore(el);
                        curPage++;
                        cursorY = 0;
                        prevMb = 0;
                    }
                    const g = cursorY === 0 ? 0 : Math.max(prevMb, mt);
                    recordIdsInside(el, curPage);
                    cursorY += g + r.height;
                    prevMb = mb;
                } else {
                    el.style.pageBreakInside = 'auto';
                    el.style.breakInside = 'auto';
                    if (cursorY > 0 && gap > 0) cursorY += gap;
                    const theadH = el.querySelector('thead')?.getBoundingClientRect().height || 0;
                    const firstRowH = el.querySelector('tbody tr, tr')?.getBoundingClientRect().height || 40;
                    if (cursorY > 0 && cursorY + theadH + firstRowH > SAFE_PORT_H) {
                        forceBreakBefore(el);
                        curPage++;
                        cursorY = 0;
                    }
                    recordIdsInside(el, curPage);
                    if (theadH > 0) cursorY += theadH;
                    const rows = [...el.querySelectorAll('tbody > tr, :scope > tr')];
                    for (const tr of rows) {
                        if (tr.closest('thead')) continue;
                        const rh = tr.getBoundingClientRect().height;
                        if (cursorY > 0 && cursorY + rh > SAFE_PORT_H) {
                            forceBreakBefore(tr);
                            curPage++;
                            cursorY = theadH;
                        }
                        advanceTallBlock(rh);
                    }
                    prevMb = mb;
                }
                continue;
            }

            const r = el.getBoundingClientRect();
            const cs = win.getComputedStyle(el);
            const mt = parseFloat(cs.marginTop) || 0;
            const mb = parseFloat(cs.marginBottom) || 0;
            if (r.height === 0) {
                recordIdsInside(el, curPage);
                continue;
            }
            const isHeadingOrCaption = /^H[1-6]$/.test(el.tagName) || cls.includes('table-caption') || cls.includes('figure-caption');
            const lookahead = isHeadingOrCaption ? getFirstLeafHeight(nodes[i + 1]) : 0;
            const gap = cursorY === 0 ? 0 : Math.max(prevMb, mt);

            if (cursorY > 0 && cursorY + gap + r.height + lookahead > SAFE_PORT_H) {
                forceBreakBefore(el);
                curPage++;
                cursorY = 0;
                prevMb = 0;
            }
            const g = cursorY === 0 ? 0 : Math.max(prevMb, mt);
            recordIdsInside(el, curPage);
            advanceTallBlock(g + r.height);
            prevMb = mb;
        }
    };

    try {
        walk([...doc.body.children]);
    } finally {
        doc.documentElement.style.overflow = prevHtmlOverflow;
    }

    doc.querySelectorAll('.toc-item').forEach((item) => {
        const link = item.querySelector('a.toc-link');
        const pageEl = item.querySelector('.toc-page');
        if (link && pageEl) {
            const href = link.getAttribute('href') || '';
            const id = href.startsWith('#') ? href.slice(1) : '';
            if (id && anchors[id]) {
                pageEl.textContent = String(anchors[id]);
            }
        }
    });

    return { totalPages: curPage, anchors };
};

export default buildHtmlDocument;
