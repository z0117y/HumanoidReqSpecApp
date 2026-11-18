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
const buildRtmData = (projectBlocks) => {
    const allReqs = [];
    Object.keys(projectBlocks || {}).forEach(key => {
        const blocks = projectBlocks[key];
        if (Array.isArray(blocks)) {
            blocks.forEach(b => {
                if (b && b.requirements && Array.isArray(b.requirements)) {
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

    const rtmData = [];
    brs.forEach(br => {
        const linkedStrs = strs.filter(str => str.linkage === br.reqId);
        const directSyrs = syrs.filter(syr => syr.linkage === br.reqId);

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
            const dummyStr = { reqId: 'Direct', description: 'Direct Trace to BR' };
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
    'Table 2.1': 7,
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

const getFigurePageNum = (figNum, secId) => {
    if (figNum && HTG_FIGURES[figNum]) return HTG_FIGURES[figNum];
    return getSectionPageNum(secId);
};

const getTablePageNum = (tblNum, secId) => {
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

// Build complete hierarchical Table of Contents items with Clickable Navigation Anchors
const buildTocItems = (options, sectionOrder, projectBlocks, complianceList, guidanceList, glossaryList, acronymsList, project = null) => {
    const items = [];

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
        items.push({ title: '1. Project Details', page: '2', depth: 1, isMain: true, anchorId: 'sec-1', bookmark: 'bm_sec_1' });
        items.push({ title: '1.1. Document Identification Details', page: '2', depth: 2, isMain: false, anchorId: 'sec-1-1', bookmark: 'bm_sec_1_1' });
    }
    items.push({ title: '1.2. Table of Contents', page: '3', depth: 2, isMain: false, anchorId: 'sec-1-2', bookmark: 'bm_sec_1_2' });
    items.push({ title: '1.3. List of Figures', page: '5', depth: 2, isMain: false, anchorId: 'sec-1-3', bookmark: 'bm_sec_1_3' });
    items.push({ title: '1.4. List of Tables', page: '5', depth: 2, isMain: false, anchorId: 'sec-1-4', bookmark: 'bm_sec_1_4' });

    if (options.glossary) {
        items.push({ title: '1.5. References', page: '5', depth: 2, isMain: false, anchorId: 'sec-1-5', bookmark: 'bm_sec_1_5' });
        if (complianceList && complianceList.length > 0) {
            items.push({ title: '1.5.1. Compliance', page: '5', depth: 3, isMain: false, anchorId: 'sec-1-5-1', bookmark: 'bm_sec_1_5_1' });
        }
        if (guidanceList && guidanceList.length > 0) {
            items.push({ title: '1.5.2. Guidance', page: '5', depth: 3, isMain: false, anchorId: 'sec-1-5-2', bookmark: 'bm_sec_1_5_2' });
        }
        items.push({ title: '1.6. Terms and Definitions', page: '5', depth: 2, isMain: false, anchorId: 'sec-1-6', bookmark: 'bm_sec_1_6' });
        items.push({ title: '1.7. Acronyms and Abbreviations', page: '6', depth: 2, isMain: false, anchorId: 'sec-1-7', bookmark: 'bm_sec_1_7' });
    }

    // Section 2: Requirements Traceability Matrix
    if (options.rtm) {
        items.push({ title: '2. Requirement Traceability Matrix (RTM)', page: '7', depth: 1, isMain: true, anchorId: 'sec-2', bookmark: 'bm_sec_2' });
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
        
        const mainPage = getSectionPageNum(String(sec.num));
        items.push({ 
            title: `${sec.num}. ${sec.title}`, 
            page: String(mainPage), 
            depth: 1, 
            isMain: true, 
            anchorId: `sec-${sec.num}`,
            bookmark: `bm_sec_${sec.num}`
        });

        // Subsections with hierarchy indentation
        blocks.forEach(b => {
            if (!b || !b.id) return;
            const bIdStr = String(b.id);
            const depth = bIdStr.split('.').length;
            const pageNum = getSectionPageNum(bIdStr);
            const anchorSlug = bIdStr.replace(/\./g, '-');
            items.push({
                title: `${bIdStr}. ${b.title || ''}`,
                page: String(pageNum),
                depth: Math.min(depth, 4),
                isMain: false,
                isTable: false,
                anchorId: `sec-${anchorSlug}`,
                bookmark: `bm_sec_${bIdStr.replace(/\./g, '_')}`
            });

            // Include any custom or predefined standard tables under this section in the Table of Contents
            const blockTables = [];
            if (b.content && b.content.includes('<table')) {
                try {
                    const doc = parseHtmlDoc(b.content);
                    if (doc) {
                        const tblEls = doc.querySelectorAll('table');
                        tblEls.forEach((tbl, tIdx) => {
                            const capEl = tbl.querySelector('caption');
                            const capText = capEl ? capEl.textContent.replace(/^Table\s+[\d.]+\s*[:.]?\s*/i, '').trim() : '';
                            const cap = capText || tbl.getAttribute('data-caption') || `Table in ${b.title}`;
                            const num = tbl.getAttribute('data-table-num') || `Table ${b.id}.${tIdx + 1}`;
                            blockTables.push({ num, title: cap });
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
                    page: String(pageNum),
                    depth: Math.min(depth + 1, 5),
                    isMain: false,
                    isTable: true,
                    anchorId: `tab-${tblSlug}`,
                    bookmark: tblBm
                });
            });
        });
    });

    return items;
};

// Helper to extract Figures and Tables for List of Figures & List of Tables with anchors
const extractFiguresAndTables = (projectBlocks, complianceList, guidanceList, glossaryList, acronymsList, rtmData, exportOptions) => {
    const figures = [];
    const tables = [];

    // Standard Tables
    if (exportOptions.details) {
        tables.push({ num: 'Table 1.1', title: 'Document Identification Details', page: '2', anchorId: 'tab-1-1', bookmark: 'bm_tab_1_1' });
        tables.push({ num: 'Table 1.2', title: 'Document Revision History', page: '2', anchorId: 'tab-1-2', bookmark: 'bm_tab_1_2' });
    }
    if (exportOptions.glossary) {
        if (complianceList && complianceList.length > 0) tables.push({ num: 'Table 1.5.1', title: 'Compliance Standards', page: '5', anchorId: 'tab-1-5-1', bookmark: 'bm_tab_1_5_1' });
        if (guidanceList && guidanceList.length > 0) tables.push({ num: 'Table 1.5.2', title: 'Guidance Documents', page: '5', anchorId: 'tab-1-5-2', bookmark: 'bm_tab_1_5_2' });
        if (glossaryList && glossaryList.length > 0) tables.push({ num: 'Table 1.6.1', title: 'Terms and Definitions', page: '5', anchorId: 'tab-1-6-1', bookmark: 'bm_tab_1_6_1' });
        if (acronymsList && acronymsList.length > 0) tables.push({ num: 'Table 1.7.1', title: 'Acronyms and Abbreviations', page: '6', anchorId: 'tab-1-7-1', bookmark: 'bm_tab_1_7_1' });
    }
    if (exportOptions.rtm && rtmData.length > 0) {
        tables.push({ num: 'Table 2.1', title: 'Requirements Traceability Matrix (RTM)', page: '7', anchorId: 'tab-2-1', bookmark: 'bm_tab_2_1' });
    }

    // Scan blocks for figures and requirement tables
    const pb = projectBlocks || {};
    const sectionKeys = ['BusinessRS', 'StakeholderRS', 'SystemRS', 'SoftwareRS'];
    sectionKeys.forEach(key => {
        if (!exportOptions[key]) return;
        const blocks = pb[key] || 
                       (key === 'BusinessRS' ? pb['Business Requirements'] :
                        key === 'StakeholderRS' ? pb['Stakeholder Requirements'] :
                        key === 'SystemRS' ? pb['System Requirements'] :
                        key === 'SoftwareRS' ? pb['Software Requirements'] : null) || [];
        
        blocks.forEach(b => {
            // Check HTML content for <figure> and <img>
            let foundTbl = false;
            if (b.content) {
                try {
                    const doc = parseHtmlDoc(b.content);
                    if (doc) {
                        const figEls = doc.querySelectorAll('figure');
                        figEls.forEach((fig, idx) => {
                            const figNum = fig.getAttribute('data-figure-num') || `Figure ${b.id}.${idx + 1}`;
                            const capEl = fig.querySelector('figcaption');
                            const capText = capEl ? capEl.textContent.replace(/^Figure\s+[\d.]+\s*[:.]?\s*/i, '').trim() : '';
                            const caption = capText || fig.getAttribute('data-caption') || 'Diagram';
                            const figSlug = figNum.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                            const figBm = 'bm_fig_' + figNum.replace(/[^a-zA-Z0-9_]/g, '_');
                            figures.push({ num: figNum, title: caption, section: b.title, sectionId: b.id, page: String(getFigurePageNum(figNum, b.id)), anchorId: `fig-${figSlug}`, bookmark: figBm });
                        });

                        const imgEls = doc.querySelectorAll('img');
                        imgEls.forEach((img) => {
                            if (!img.closest('figure')) {
                                const alt = img.getAttribute('alt') || img.getAttribute('title') || 'Diagram / Image';
                                const figNum = `Figure ${b.id}.${figures.length + 1}`;
                                const figSlug = figNum.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                                const figBm = 'bm_fig_' + figNum.replace(/[^a-zA-Z0-9_]/g, '_');
                                figures.push({ num: figNum, title: alt, section: b.title, sectionId: b.id, page: String(getFigurePageNum(figNum, b.id)), anchorId: `fig-${figSlug}`, bookmark: figBm });
                            }
                        });

                        const tblEls = doc.querySelectorAll('table');
                        tblEls.forEach((tbl, idx) => {
                            foundTbl = true;
                            const capEl = tbl.querySelector('caption');
                            const capText = capEl ? capEl.textContent.replace(/^Table\s+[\d.]+\s*[:.]?\s*/i, '').trim() : '';
                            const caption = capText || tbl.getAttribute('data-caption') || `Table in ${b.title}`;
                            const tblNum = tbl.getAttribute('data-table-num') || `Table ${b.id}.${idx + 1}`;
                            const tblSlug = tblNum.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                            const tblBm = 'bm_tab_' + tblNum.replace(/[^a-zA-Z0-9_]/g, '_');
                            tables.push({ num: tblNum, title: caption, sectionId: b.id, page: String(getTablePageNum(tblNum, b.id)), anchorId: `tab-${tblSlug}`, bookmark: tblBm });
                        });
                    }
                } catch (e) {
                    console.warn('DOM parse error for figures and tables:', e);
                }
            }

            // If no table inside content, check standard skeleton
            if (!foundTbl && standardTableSkeletons[b.id]) {
                const skel = standardTableSkeletons[b.id];
                const tblNum = skel.tableNum;
                const caption = skel.caption || skel.title;
                const tblSlug = tblNum.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                const tblBm = 'bm_tab_' + tblNum.replace(/[^a-zA-Z0-9_]/g, '_');
                tables.push({ num: tblNum, title: caption, sectionId: b.id, page: String(getTablePageNum(tblNum, b.id)), anchorId: `tab-${tblSlug}`, bookmark: tblBm });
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
        const rtmData = buildRtmData(projectBlocks);
        const { figures, tables } = extractFiguresAndTables(projectBlocks, cleanComplianceList, cleanGuidanceList, cleanGlossaryList, cleanAcronymsList, rtmData, options);

        // Sections configuration
        const sectionOrder = [
            { key: 'BusinessRS', num: 3, title: 'Business Requirements Specification (BusinessRS)' },
            { key: 'StakeholderRS', num: 4, title: 'Stakeholder Requirements Specification (StakeholderRS)' },
            { key: 'SystemRS', num: 5, title: 'System Requirements Specification (SystemRS)' },
            { key: 'SoftwareRS', num: 6, title: 'Software Requirements Specification (SoftwareRS)' }
        ];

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
    .table-caption {
      font-style: italic;
      font-size: 9pt;
      font-weight: 600;
      color: #475569;
      margin-bottom: 4px;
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
  <div class="table-caption" id="tab-1-1">Table 1.1: Document Identification Details</div>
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

  <h2>Revision History</h2>
  <div class="table-caption" id="tab-1-2">Table 1.2: Document Revision History</div>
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
        const tocItems = buildTocItems(options, sectionOrder, projectBlocks, cleanComplianceList, cleanGuidanceList, cleanGlossaryList, cleanAcronymsList, project);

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
  <div class="table-caption" id="tab-1-5-1">Table 1.5.1: Compliance Standards</div>
  <table>
    <thead><tr><th style="width: 35%;">Standard ID</th><th style="width: 65%;">Title / Scope</th></tr></thead>
    <tbody>
      ${cleanComplianceList && cleanComplianceList.length > 0 ? cleanComplianceList.map(c => `
        <tr><td><strong>${c.standardId || ''}</strong></td><td>${c.title || ''}</td></tr>
      `).join('') : '<tr><td colspan="2" style="color: #64748b; font-style: italic;">No compliance standards defined.</td></tr>'}
    </tbody>
  </table>

  <h3 id="sec-1-5-2">1.5.2. Guidance</h3>
  <div class="table-caption" id="tab-1-5-2">Table 1.5.2: Guidance Documents</div>
  <table>
    <thead><tr><th style="width: 35%;">Guidance ID / Document</th><th style="width: 65%;">Title / Source</th></tr></thead>
    <tbody>
      ${cleanGuidanceList && cleanGuidanceList.length > 0 ? cleanGuidanceList.map(g => `
        <tr><td><strong>${g.guidanceId || ''}</strong></td><td>${g.title || ''}</td></tr>
      `).join('') : '<tr><td colspan="2" style="color: #64748b; font-style: italic;">No guidance references defined.</td></tr>'}
    </tbody>
  </table>

  <h2 id="sec-1-6">1.6. Terms and Definitions</h2>
  <div class="table-caption" id="tab-1-6-1">Table 1.6.1: Terms and Definitions</div>
  <table>
    <thead><tr><th style="width: 30%;">Term</th><th style="width: 70%;">Definition</th></tr></thead>
    <tbody>
      ${cleanGlossaryList && cleanGlossaryList.length > 0 ? cleanGlossaryList.map(item => `
        <tr><td><strong>${item.term || ''}</strong></td><td>${item.definition || ''}</td></tr>
      `).join('') : '<tr><td colspan="2" style="color: #64748b; font-style: italic;">No glossary terms defined.</td></tr>'}
    </tbody>
  </table>

  <h2 id="sec-1-7">1.7. Acronyms and Abbreviations</h2>
  <div class="table-caption" id="tab-1-7-1">Table 1.7.1: Acronyms and Abbreviations</div>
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

    <div class="table-caption" id="tab-2-1" style="font-size: 8pt; margin-bottom: 4px;">Table 2.1: Requirements Traceability Matrix</div>
    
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
          const strDesc = (row.str?.description || '-').replace(/\(.*?\)/, '').trim();
          const strStakeholder = row.str?.stakeholder || (row.str?.description?.includes('(') ? row.str.description.match(/\((.*?)\)/)?.[1] : 'Tourists') || 'Tourists';

          return `
          <tr>
            <!-- BR -->
            <td style="font-weight: bold; color: #1e3a8a;">${row.br?.reqId || '-'}</td>
            <td>${row.br?.description || '-'}</td>
            <td style="text-align: center; font-weight: 600;">${row.br?.priority || 'High'}</td>
            <td>${row.br?.vv || row.br?.v_and_v || 'User acceptance'}</td>

            <!-- UC / STR -->
            <td style="font-weight: bold; color: #4338ca;">${row.str?.reqId || '-'}</td>
            <td>${strStakeholder}</td>
            <td>${strDesc}</td>
            <td>${row.str?.vv || row.str?.v_and_v || 'Field trials'}</td>

            <!-- FR / SYR -->
            <td style="font-weight: bold; color: #065f46;">${row.syr?.reqId || '-'}</td>
            <td>${row.syr?.description || '-'}</td>
            <td>${row.syr?.vv || row.syr?.v_and_v || 'Simulation'}</td>

            <!-- HR -->
            <td style="font-weight: bold; color: #92400e;">${row.hr?.reqId || '-'}</td>
            <td>${row.hr?.description || '-'}</td>
            <td>${row.hr?.vv || row.hr?.v_and_v || 'Bench test'}</td>

            <!-- SR -->
            <td style="font-weight: bold; color: #9f1239;">${row.sr?.reqId || '-'}</td>
            <td>${row.sr?.description || '-'}</td>
            <td>${row.sr?.vv || row.sr?.v_and_v || 'API validation'}</td>
          </tr>
        `}).join('') : '<tr><td colspan="17" style="text-align: center; color: #64748b; font-style: italic; padding: 12px;">No cross-level requirement linkages defined to build RTM matrix.</td></tr>'}
      </tbody>
    </table>
  </div>
`;
        }

        // Helper to inject anchor IDs into HTML content (figures, tables, images)
        const injectAnchorsIntoContent = (content, blockId) => {
            if (!content) return '';
            try {
                const doc = parseHtmlDoc(content);
                if (!doc || !doc.body) return content;

                doc.querySelectorAll('figure').forEach((fig, idx) => {
                    const figNum = fig.getAttribute('data-figure-num') || `Figure ${blockId}.${idx + 1}`;
                    const figSlug = figNum.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                    fig.setAttribute('id', `fig-${figSlug}`);
                });

                doc.querySelectorAll('img').forEach((img, idx) => {
                    if (!img.closest('figure')) {
                        const figNum = `Figure ${blockId}.${idx + 1}`;
                        const figSlug = figNum.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                        img.setAttribute('id', `fig-${figSlug}`);
                    }
                });

                doc.querySelectorAll('table').forEach((tbl, idx) => {
                    const tblNum = tbl.getAttribute('data-table-num') || `Table ${blockId}.${idx + 1}`;
                    const tblSlug = tblNum.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                    tbl.setAttribute('id', `tab-${tblSlug}`);
                });

                return doc.body.innerHTML;
            } catch {
                return content;
            }
        };

        // Sections 3, 4, 5, 6
        const pb = projectBlocks || {};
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

            blocks.forEach(block => {
                const depth = block.id.split('.').length;
                const headingTag = depth <= 2 ? 'h2' : (depth === 3 ? 'h3' : 'h4');
                const blockAnchor = `sec-${block.id.replace(/\./g, '-')}`;

                html += `
  <${headingTag} id="${blockAnchor}">${block.id} ${block.title}</${headingTag}>
`;

                // Content (preserves images, custom tables, and rich text with anchors)
                if (block.content) {
                    html += `
  <div class="block-content" style="margin-bottom: 14px;">
    ${injectAnchorsIntoContent(block.content, block.id)}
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
        const strDesc = (row.str?.description || '-').replace(/\(.*?\)/, '').trim();
        const strStakeholder = row.str?.stakeholder || (row.str?.description?.includes('(') ? row.str.description.match(/\((.*?)\)/)?.[1] : 'Tourists') || 'Tourists';

        return `
        <tr>
          <!-- BR -->
          <td style="font-weight: bold; color: #1e3a8a;">${row.br?.reqId || '-'}</td>
          <td>${row.br?.description || '-'}</td>
          <td style="text-align: center; font-weight: 600;">${row.br?.priority || 'High'}</td>
          <td>${row.br?.vv || row.br?.v_and_v || 'User acceptance'}</td>

          <!-- UC / STR -->
          <td style="font-weight: bold; color: #4338ca;">${row.str?.reqId || '-'}</td>
          <td>${strStakeholder}</td>
          <td>${strDesc}</td>
          <td>${row.str?.vv || row.str?.v_and_v || 'Field trials'}</td>

          <!-- FR / SYR -->
          <td style="font-weight: bold; color: #065f46;">${row.syr?.reqId || '-'}</td>
          <td>${row.syr?.description || '-'}</td>
          <td>${row.syr?.vv || row.syr?.v_and_v || 'Simulation'}</td>

          <!-- HR -->
          <td style="font-weight: bold; color: #92400e;">${row.hr?.reqId || '-'}</td>
          <td>${row.hr?.description || '-'}</td>
          <td>${row.hr?.vv || row.hr?.v_and_v || 'Bench test'}</td>

          <!-- SR -->
          <td style="font-weight: bold; color: #9f1239;">${row.sr?.reqId || '-'}</td>
          <td>${row.sr?.description || '-'}</td>
          <td>${row.sr?.vv || row.sr?.v_and_v || 'API validation'}</td>
        </tr>
      `}).join('') : '<tr><td colspan="17" style="text-align: center; color: #64748b; font-style: italic; padding: 12px;">No cross-level requirement linkages defined to build RTM matrix.</td></tr>'}
    </tbody>
  </table>
</body>
</html>`;
};

export default buildHtmlDocument;
