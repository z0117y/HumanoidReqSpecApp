import { standardTableSkeletons } from './utils/standardTableSkeletons';

const getInitialContent = (id) => standardTableSkeletons[id]?.html || '';

export const blockTemplates = {
  "BusinessRS": [
    { id: '3.1', title: 'BusinessRS overview', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.1') },
    { id: '3.2', title: 'Business purpose', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.2') },
    { id: '3.3', title: 'Business scope', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.3') },
    { id: '3.4', title: 'Business overview', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.4') },
    { id: '3.5', title: 'Major stakeholders', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.5') },
    { id: '3.6', title: 'Business management requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.6') },
    { id: '3.6.1', title: 'Business environment', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.6.1') },
    { id: '3.6.2', title: 'Mission, goals and objective', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.6.2') },
    { id: '3.6.3', title: 'Business model', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.6.3') },
    { id: '3.6.4', title: 'Information environment', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.6.4') },
    { id: '3.7', title: 'Business operational requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.7') },
    { id: '3.7.1', title: 'Business processes', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.7.1') },
    { id: '3.7.2', title: 'Business operational policies and rules', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.7.2') },
    { id: '3.7.3', title: 'Business operational constraints', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.7.3') },
    { id: '3.7.4', title: 'Business operational modes and states', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.7.4') },
    { id: '3.7.5', title: 'Business operational quality', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.7.5') },
    { id: '3.7.6', title: 'Business structure', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.7.6') },
    { id: '3.8', title: 'Preliminary operational concept of proposed system', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.8') },
    { id: '3.8.1', title: 'Preliminary operational concept', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.8.1') },
    { id: '3.8.2', title: 'Preliminary operational scenario', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.8.2') },
    { id: '3.9', title: 'Project Constraints', requirement: '', reqId: '', linkage: '', content: getInitialContent('3.9') }
  ],
  "StakeholderRS": [
    { id: '4.1', title: 'StakeholderRS overview', requirement: '', reqId: '', linkage: '', content: getInitialContent('4.1') },
    { id: '4.2', title: 'System operational requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('4.2') },
    { id: '4.2.1', title: 'System processes', requirement: '', reqId: '', linkage: '', content: getInitialContent('4.2.1') },
    { id: '4.2.2', title: 'System operational policies and rules', requirement: '', reqId: '', linkage: '', content: getInitialContent('4.2.2') },
    { id: '4.2.3', title: 'System operational constraints', requirement: '', reqId: '', linkage: '', content: getInitialContent('4.2.3') },
    { id: '4.2.4', title: 'System operational modes and states', requirement: '', reqId: '', linkage: '', content: getInitialContent('4.2.4') },
    { id: '4.2.5', title: 'System operational quality', requirement: '', reqId: '', linkage: '', content: getInitialContent('4.2.5') },
    { 
      id: '4.3', 
      title: 'Stakeholders/Users requirements', 
      requirement: '', 
      reqId: '', 
      linkage: '', 
      content: getInitialContent('4.3'),
      requirements: [
        { reqId: 'STR_1', description: '', priority: 'High', vv: 'Demonstration', linkage: '' }
      ]
    },
    { id: '4.4', title: 'Detailed Life-cycle concepts of proposed system', requirement: '', reqId: '', linkage: '', content: getInitialContent('4.4') },
    { id: '4.4.1', title: 'Operational concept', requirement: '', reqId: '', linkage: '', content: getInitialContent('4.4.1') },
    { id: '4.4.2', title: 'Operational scenarios', requirement: '', reqId: '', linkage: '', content: getInitialContent('4.4.2') },
    { id: '4.4.3', title: 'Acquisition concept', requirement: '', reqId: '', linkage: '', content: getInitialContent('4.4.3') },
    { id: '4.4.4', title: 'Deployment concept', requirement: '', reqId: '', linkage: '', content: getInitialContent('4.4.4') },
    { id: '4.4.5', title: 'Support concept', requirement: '', reqId: '', linkage: '', content: getInitialContent('4.4.5') },
    { id: '4.4.6', title: 'Retirement concept', requirement: '', reqId: '', linkage: '', content: getInitialContent('4.4.6') }
  ],
  "SystemRS": [
    { id: '5.1', title: 'SystemRS Overview', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.1') },
    { id: '5.2', title: 'System Purpose', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.2') },
    { id: '5.3', title: 'System Scope', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.3') },
    { id: '5.4', title: 'System Overview', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.4') },
    { id: '5.4.1', title: 'System context', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.4.1') },
    { id: '5.4.2', title: 'System functions', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.4.2') },
    { id: '5.4.3', title: 'User characteristics', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.4.3') },
    { id: '5.5', title: 'System requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5') },
    { id: '5.5.1', title: 'Existing Humanoid to be used in this project', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.1') },
    { id: '5.5.2', title: 'Physical Characteristics', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.2') },
    { id: '5.5.2.1', title: 'Physical requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.2.1') },
    { id: '5.5.2.2', title: 'Adaptability requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.2.2') },
    { id: '5.5.3', title: 'Hardware Requirement', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.3') },
    { 
      id: '5.5.3.1', 
      title: 'Head', 
      requirement: '', 
      reqId: '', 
      linkage: '', 
      content: getInitialContent('5.5.3.1'),
      requirements: [
        { reqId: 'HR_1', description: '', priority: 'High', vv: 'Demonstration', linkage: '' }
      ]
    },
    { id: '5.5.3.2', title: 'Body', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.3.2') },
    { id: '5.5.3.3', title: 'Arms', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.3.3') },
    { id: '5.5.3.4', title: 'Mobile base', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.3.4') },
    { id: '5.5.4', title: 'Internal Software requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.4') },
    { id: '5.5.5', title: 'System Interface requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.5') },
    { id: '5.5.5.1', title: 'External interface requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.5.1') },
    { id: '5.5.5.2', title: 'Internal interface requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.5.2') },
    { id: '5.5.6', title: 'Functional requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.6') },
    { 
      id: '5.5.6.1', 
      title: 'Kinematic and mechanical requirements', 
      requirement: '', 
      reqId: '', 
      linkage: '', 
      content: getInitialContent('5.5.6.1'),
      requirements: [
        { reqId: 'SYR_1', description: '', priority: 'High', vv: 'Test', linkage: '' }
      ]
    },
    { id: '5.5.6.2', title: 'Vision, Auditory and Tactile perception requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.6.2') },
    { id: '5.5.6.3', title: 'Behavioral and interaction requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.6.3') },
    { id: '5.5.6.4', title: 'Task requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.6.4') },
    { id: '5.5.6.5', title: 'Other Functional requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.6.5') },
    { id: '5.5.7', title: 'Usability requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.7') },
    { id: '5.5.8', title: 'Performance requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.8') },
    { id: '5.5.9', title: 'Security requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.9') },
    { id: '5.5.10', title: 'Safety requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.10') },
    { id: '5.5.11', title: 'System operations', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.11') },
    { id: '5.5.11.1', title: 'Human system integration requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.11.1') },
    { id: '5.5.11.2', title: 'Maintainability requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.11.2') },
    { id: '5.5.11.3', title: 'Reliability requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.11.3') },
    { id: '5.5.11.4', title: 'Other quality requirements (Availability, Compatibility, Portability)', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.11.4') },
    { id: '5.5.12', title: 'System modes and states', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.12') },
    { id: '5.5.13', title: 'Environmental requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.13') },
    { id: '5.5.14', title: 'Information Management requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.14') },
    { id: '5.5.15', title: 'Policy and regulation requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.15') },
    { id: '5.5.16', title: 'System life cycle sustainment requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.16') },
    { id: '5.5.17', title: 'Packaging, handling, shipping and transportation requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.5.17') },
    { id: '5.6', title: 'Assumptions and dependencies', requirement: '', reqId: '', linkage: '', content: getInitialContent('5.6') }
  ],
  "SoftwareRS": [
    { id: '6.1', title: 'SoftwareRS Overview', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.1') },
    { id: '6.2', title: 'Purpose of the Software Product', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.2') },
    { id: '6.3', title: 'Scope of the Software Product', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.3') },
    { id: '6.4', title: 'Software Product Perspective', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.4') },
    { id: '6.4.1', title: 'System interfaces', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.4.1') },
    { id: '6.4.2', title: 'User interfaces', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.4.2') },
    { id: '6.4.3', title: 'Hardware interfaces', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.4.3') },
    { id: '6.4.4', title: 'Software interfaces', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.4.4') },
    { id: '6.4.5', title: 'Communications interfaces', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.4.5') },
    { id: '6.4.6', title: 'Memory constraints', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.4.6') },
    { id: '6.4.7', title: 'Operations', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.4.7') },
    { id: '6.4.8', title: 'Site adaptation requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.4.8') },
    { id: '6.4.9', title: 'Interfaces with services', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.4.9') },
    { id: '6.5', title: 'Product functions (Summary)', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.5') },
    { id: '6.6', title: 'User characteristics', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.6') },
    { id: '6.7', title: 'Limitations', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.7') },
    { id: '6.8', title: 'Assumptions and dependencies', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.8') },
    { id: '6.9', title: 'Apportioning of requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.9') },
    { id: '6.10', title: 'Software requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.10') },
    { id: '6.10.1', title: 'External Interface', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.10.1') },
    { 
      id: '6.10.2', 
      title: 'Functions', 
      requirement: '', 
      reqId: '', 
      linkage: '', 
      content: getInitialContent('6.10.2'),
      requirements: [
        { reqId: 'SWR_1', description: '', priority: 'High', vv: 'Test', linkage: '' }
      ]
    },
    { id: '6.10.3', title: 'Usability requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.10.3') },
    { id: '6.10.4', title: 'Performance requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.10.4') },
    { id: '6.10.5', title: 'Logical database requirements', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.10.5') },
    { id: '6.10.6', title: 'Design constraints', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.10.6') },
    { id: '6.10.7', title: 'Standards compliance', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.10.7') },
    { id: '6.10.8', title: 'Supporting information', requirement: '', reqId: '', linkage: '', content: getInitialContent('6.10.8') }
  ]
};

const getTemplateBlocks = (tabKey) => {
  const tab = String(tabKey || '');
  let cleanTab = tab;
  if (tab.includes('Business')) cleanTab = 'BusinessRS';
  else if (tab.includes('Stakeholder')) cleanTab = 'StakeholderRS';
  else if (tab.includes('System')) cleanTab = 'SystemRS';
  else if (tab.includes('Software')) cleanTab = 'SoftwareRS';

  return blockTemplates[cleanTab] || [];
};

export const isDefaultSection = (tabKey, blockId) => {
  if (!tabKey || !blockId) return false;
  return getTemplateBlocks(tabKey).some(b => b.id === blockId);
};

// The number a standard section has in the template. A section keeps its title, but its number
// changes when others are added before it. Returns null for sections added by users.
export const getStandardSectionId = (tabKey, block) => {
  if (!block || block.isDefault === false) return null;
  const title = (block.title || '').trim().toLowerCase();
  return getTemplateBlocks(tabKey).find(b => b.title.trim().toLowerCase() === title)?.id || null;
};
