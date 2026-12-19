import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Save, X, Loader2, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../supabaseClient';
import { blockTemplates } from '../templateSchema';
import SignatureModal from '../components/SignatureModal';
import { getProjectSlug } from '../utils/slugUtils';
import {
  formatProfileOption,
  searchRegisteredProfiles,
  resolveProfileIdsByEmails,
  resolveRegisteredTeamMember
} from '../utils/profileSearch';

export default function CreateProject() {
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [teamError, setTeamError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  const runProfileSearch = (query) => {
    const cleaned = (query || '').trim();
    if (cleaned.length < 2) return;
    searchRegisteredProfiles(cleaned).then(matches => {
      if (matches.length > 0) setRegisteredUsers(matches);
    });
  };

  const [basicInfo, setBasicInfo] = useState({
    projectName: '',
    acquirer: '',
    robotName: '',
    description: ''
  });
  const [keywords, setKeywords] = useState([]);
  const [keywordInput, setKeywordInput] = useState('');
  const addKeyword = (e) => {
    if (e.key === 'Enter' && keywordInput.trim()) {
      e.preventDefault();
      const val = keywordInput.trim();
      if (!keywords.includes(val)) {
        setKeywords([...keywords, val]);
      }
      setKeywordInput('');
    }
  };

  // Dynamic Authorship Arrays
  const [writers, setWriters] = useState([]);
  const [writerInput, setWriterInput] = useState('');
  const handleWriterChange = (e) => {
    const val = e.target.value;
    setWriterInput(val);
    runProfileSearch(val);
    const matchedUser = registeredUsers.find(u => formatProfileOption(u) === val);
    if (matchedUser) {
      const name = matchedUser.username || matchedUser.email.split('@')[0];
      if (!writers.includes(name)) setWriters([...writers, name]);
      setWriterInput('');
    }
  };
  const addWriter = (e) => {
    if (e.key === 'Enter' && writerInput.trim()) {
      e.preventDefault();
      if (!writers.includes(writerInput.trim())) setWriters([...writers, writerInput.trim()]);
      setWriterInput('');
    }
  };

  const [reviewers, setReviewers] = useState([]);
  const [reviewerInput, setReviewerInput] = useState('');
  const handleReviewerChange = (e) => {
    const val = e.target.value;
    setReviewerInput(val);
    runProfileSearch(val);
    const matchedUser = registeredUsers.find(u => formatProfileOption(u) === val);
    if (matchedUser) {
      const name = matchedUser.username || matchedUser.email.split('@')[0];
      if (!reviewers.includes(name)) setReviewers([...reviewers, name]);
      setReviewerInput('');
    }
  };
  const addReviewer = (e) => {
    if (e.key === 'Enter' && reviewerInput.trim()) {
      e.preventDefault();
      if (!reviewers.includes(reviewerInput.trim())) setReviewers([...reviewers, reviewerInput.trim()]);
      setReviewerInput('');
    }
  };

  const [approvers, setApprovers] = useState([]);
  const updateApprover = (index, field, value) => {
    const updated = [...approvers];
    updated[index][field] = value;
    setApprovers(updated);
  };

  const [isSigModalOpen, setIsSigModalOpen] = useState(false);
  const [activeAppIndex, setActiveAppIndex] = useState(null);
  const handleSaveSignature = (saveData) => {
    if (activeAppIndex !== null) {
      if (typeof saveData === 'object' && saveData !== null) {
        const updated = [...approvers];
        if (saveData.signature) updated[activeAppIndex].signature = saveData.signature;
        if (saveData.chop) updated[activeAppIndex].chop = saveData.chop;
        if (saveData.signedAt) updated[activeAppIndex].signedAt = saveData.signedAt;
        setApprovers(updated);
      } else {
        updateApprover(activeAppIndex, 'signature', saveData);
      }
    }
  };

  // Dynamic Project Team
  const [team, setTeam] = useState([]);

  useEffect(() => {
    if (user) {
      if (writers.length === 0) {
        setWriters([user.name || '']);
      }
      if (team.length === 0) {
        setTeam([{ name: user.name || '', email: user.email || '', role: 'Leader' }]);
      }
    }
  }, [user]);
  const [teamInput, setTeamInput] = useState('');
  const [teamRole, setTeamRole] = useState('Member');
  const handleTeamMemberChange = (e) => {
    const val = e.target.value;
    setTeamInput(val);
    setTeamError('');
    runProfileSearch(val);
    const matchedUser = registeredUsers.find(u => formatProfileOption(u) === val);
    if (matchedUser) {
      const name = matchedUser.username || matchedUser.email.split('@')[0];
      const email = matchedUser.email;
      if (!team.some(m => m.email === email || m.name === name)) {
        setTeam([...team, { name, email, role: teamRole }]);
      }
      setTeamInput('');
    }
  };
  const addTeamMember = async (e) => {
    if (e.key === 'Enter' && teamInput.trim()) {
      e.preventDefault();
      setTeamError('');
      const { member, error } = await resolveRegisteredTeamMember(teamInput, registeredUsers);
      if (error || !member) {
        setTeamError(error || 'Only registered users can be added to Project team.');
        return;
      }
      if (!team.some(m => m.email.toLowerCase() === member.email.toLowerCase())) {
        setTeam([...team, { ...member, role: teamRole }]);
      }
      setTeamInput('');
    }
  };

  // Dynamic Requirement Types Selection
  const allReqTypes = [
    'Business Requirements Specification',
    'Stakeholder Requirements Specification',
    'System Requirements Specification',
    'Software Requirements Specification'
  ];
  const [selectedReqTypes, setSelectedReqTypes] = useState([]);
  const toggleReqType = (type) => {
    if (selectedReqTypes.includes(type)) {
      setSelectedReqTypes(selectedReqTypes.filter(t => t !== type));
    } else {
      setSelectedReqTypes([...selectedReqTypes, type]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (selectedReqTypes.length === 0) {
      alert("Please select at least one requirement specification type.");
      return;
    }
    if (teamError || teamInput.trim()) {
      alert(teamError || `Please press Enter to validate "${teamInput.trim()}" or clear the Project team input before submitting.`);
      return;
    }
    if (isSubmittingRef.current || isSubmitting) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    let createdProjectId = null;
    try {
      const sortedReqTypes = [...selectedReqTypes].sort((a, b) => allReqTypes.indexOf(a) - allReqTypes.indexOf(b));
      
      const newProject = {
        project_name: basicInfo.projectName || 'New Project',
        humanoid_name: basicInfo.robotName || 'Unknown Model',
        acquirer: basicInfo.acquirer || '',
        description: basicInfo.description || '',
        keywords: keywords.join(', '),
        doc_version: 'v1.0',
        release_date: new Date().toISOString().split('T')[0],
        written_by: writers.join(', '),
        reviewed_by: reviewers.join(', '),
        approvers: approvers.filter(a => a.name).map(a => `${a.name} (${a.signature || 'Pending'})`).join(', '),
        active_req_types: sortedReqTypes,
        created_by: user?.id,
        status: 'Draft'
      };

      // 1. Insert project
      const { data: projectData, error: projectError } = await supabase
        .from('projects')
        .insert([newProject])
        .select()
        .single();

      if (projectError) throw projectError;
      
      const projectId = projectData.project_id;
      createdProjectId = projectId;

      // 2. Insert team members into project_members
      const creatorEntry = { name: user?.name || 'Unknown', email: user?.email || '', role: 'Leader' };
      const teamWithCreator = [creatorEntry, ...team.filter(m => !(m.email === creatorEntry.email && m.name === creatorEntry.name))];
      const emails = teamWithCreator.map(m => m.email).filter(Boolean);

      const profileMap = await resolveProfileIdsByEmails(emails);
      const unresolvedMembers = teamWithCreator.filter(m => !m.email || !profileMap[m.email.toLowerCase()]);
      if (unresolvedMembers.length > 0) {
        const missingNames = unresolvedMembers.map(m => m.email || m.name).join(', ');
        throw new Error(`Could not resolve registered user(s): ${missingNames}. Please select registered users only.`);
      }

      const membersToInsertRaw = teamWithCreator.map(m => ({
        project_id: projectId,
        user_id: profileMap[m.email.toLowerCase()],
        role: m.role
      }));

      // Deduplicate by user_id to prevent constraint violation
      const seenUserIds = new Set();
      const membersToInsert = [];
      membersToInsertRaw.forEach(m => {
        if (!seenUserIds.has(m.user_id)) {
          seenUserIds.add(m.user_id);
          membersToInsert.push(m);
        }
      });

      if (membersToInsert.length > 0) {
        const { error: membersError } = await supabase
          .from('project_members')
          .insert(membersToInsert);
        if (membersError) throw membersError;
      }

      // 3. Seed document sections outline first (empty sections structure)
      const rawReqTabs = sortedReqTypes;
      const tabsToSeed = ['Project Details', 'Glossary & References', ...rawReqTabs];

      const sectionsToInsert = [];

      tabsToSeed.forEach((tab, index) => {
        let key = tab;
        if (tab.includes('Business')) key = 'BusinessRS';
        else if (tab.includes('Stakeholder')) key = 'StakeholderRS';
        else if (tab.includes('System')) key = 'SystemRS';
        else if (tab.includes('Software')) key = 'SoftwareRS';

        const templateBlocks = blockTemplates[key] || [];
        const targetPrefix = String(3 + index - 2); 
        const originalPrefix = templateBlocks[0]?.id?.split('.')[0];

        templateBlocks.forEach(b => {
          let blockId = b.id;
          if (originalPrefix && b.id.startsWith(originalPrefix) && !['Project Details', 'Glossary & References'].includes(tab)) {
            blockId = targetPrefix + b.id.substring(originalPrefix.length);
          }

          sectionsToInsert.push({
            project_id: projectId,
            section_type: key,
            section_id: blockId,
            title: b.title,
            content: b.content || '',
            is_default: true,
            created_by: user?.id || null
          });
        });
      });

      if (sectionsToInsert.length > 0) {
        let { error: secError } = await supabase
          .from('document_sections')
          .insert(sectionsToInsert);
        if (secError && (secError.message?.includes('is_default') || secError.message?.includes('created_by'))) {
          const fallbackSections = sectionsToInsert.map(s => ({
            project_id: s.project_id,
            section_type: s.section_type,
            section_id: s.section_id,
            title: s.title,
            content: s.content
          }));
          const retry = await supabase.from('document_sections').insert(fallbackSections);
          secError = retry.error;
        }
        if (secError) throw secError;
      }

      alert("Project created successfully!");
      try {
        const { data: allProjects } = await supabase.from('projects').select('project_id, project_name, humanoid_name');
        const slug = getProjectSlug(projectData, allProjects || [projectData]);
        navigate(`/project/${slug || projectId}`);
      } catch {
        navigate(`/project/${projectId}`);
      }
    } catch (err) {
      if (createdProjectId) {
        try {
          await supabase.from('projects').delete().eq('project_id', createdProjectId);
        } catch (rollbackErr) {
          console.error('Rollback cleanup failed for half-created project:', rollbackErr);
        }
      }
      console.error('Error creating project:', err);
      alert('Error creating project: ' + err.message);
    } finally {
      setIsSubmitting(false);
      isSubmittingRef.current = false;
    }
  };

  return (
    <>
      <div className="max-w-5xl mx-auto space-y-6 animate-fade-in-up pb-20">
        <div className="flex items-center space-x-4 mb-4">
          <button onClick={() => navigate(-1)} className="p-2 bg-white dark:bg-slate-800 text-gray-600 dark:text-slate-300 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700 transition flex items-center justify-center font-medium text-sm">
            <span className="mr-1">&larr;</span> Back
          </button>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-slate-100 tracking-tight">Create Project</h2>
        </div>
        
        <datalist id="registered-users">
          {registeredUsers.map((u, idx) => (
            <option key={idx} value={`${u.username || u.email.split('@')[0]} (${u.email})`} />
          ))}
        </datalist>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <div className="bg-[#F8F9FA] dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-slate-800">
              <h3 className="font-semibold text-gray-800 dark:text-slate-200 text-sm">Basic Information</h3>
            </div>
            <div className="p-6 bg-white dark:bg-slate-900 space-y-5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Project name</label>
                <input type="text" required className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg p-2.5 text-sm focus:ring-1 focus:ring-blue-500 outline-none" 
                  value={basicInfo.projectName} onChange={e => setBasicInfo({...basicInfo, projectName: e.target.value})} />
              </div>
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Acquirer / Purchaser</label>
                  <input type="text" className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg p-2.5 text-sm focus:ring-1 focus:ring-blue-500 outline-none" 
                    value={basicInfo.acquirer} onChange={e => setBasicInfo({...basicInfo, acquirer: e.target.value})} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Name of humanoid robot</label>
                  <input type="text" required className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg p-2.5 text-sm focus:ring-1 focus:ring-blue-500 outline-none" 
                    value={basicInfo.robotName} onChange={e => setBasicInfo({...basicInfo, robotName: e.target.value})} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Description / Remark (optional)</label>
                <textarea rows={2} className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg p-2.5 text-sm focus:ring-1 focus:ring-blue-500 outline-none" 
                  value={basicInfo.description} onChange={e => setBasicInfo({...basicInfo, description: e.target.value})} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Keywords (Press Enter to add)</label>
                <div className="w-full border border-gray-200 dark:border-slate-700 rounded-lg p-2 text-sm flex flex-wrap gap-2 items-center min-h-[44px] focus-within:ring-1 focus-within:ring-blue-500 bg-white dark:bg-slate-800">
                  {keywords.map((keyword, i) => (
                    <span key={i} className="bg-[#E8EEFB] dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 px-3 py-1.5 rounded-full flex items-center text-xs font-medium border border-transparent dark:border-blue-800/40">
                      {keyword} <X className="w-3 h-3 ml-2 text-blue-400 cursor-pointer hover:text-blue-800 dark:hover:text-blue-200" onClick={() => setKeywords(keywords.filter((_, idx) => idx !== i))} />
                    </span>
                  ))}
                  <input 
                    type="text" 
                    value={keywordInput} 
                    onChange={e => setKeywordInput(e.target.value)} 
                    onKeyDown={addKeyword} 
                    placeholder="Type and press Enter..." 
                    className="flex-1 min-w-[150px] outline-none text-sm bg-transparent text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-500" 
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Authorship & approval Dynamic Inputs */}
          <div className="bg-[#F8F9FA] dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-slate-800">
              <h3 className="font-semibold text-gray-800 dark:text-slate-200 text-sm">Authorship & approval</h3>
            </div>
            <div className="p-6 bg-white dark:bg-slate-900 space-y-5">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Written by</label>
                  <div className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg p-2 text-sm flex flex-wrap gap-2 items-center min-h-[44px]">
                    {writers.map((writer, i) => (
                      <span key={i} className="bg-[#E8EEFB] dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 px-3 py-1 rounded-full flex items-center text-xs border border-transparent dark:border-blue-800/40">
                        {writer} <X className="w-3 h-3 ml-2 text-blue-400 cursor-pointer hover:text-blue-800 dark:hover:text-blue-200" onClick={() => setWriters(writers.filter((_, idx) => idx !== i))} />
                      </span>
                    ))}
                    <input type="text" list="registered-users" value={writerInput} onChange={handleWriterChange} onKeyDown={addWriter} placeholder="Type and enter..." className="flex-1 min-w-[150px] outline-none text-sm bg-transparent text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-500" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Reviewed by</label>
                  <div className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg p-2 text-sm flex flex-wrap gap-2 items-center min-h-[44px]">
                    {reviewers.map((reviewer, i) => (
                      <span key={i} className="bg-[#E8EEFB] dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 px-3 py-1 rounded-full flex items-center text-xs border border-transparent dark:border-blue-800/40">
                        {reviewer} <X className="w-3 h-3 ml-2 text-blue-400 cursor-pointer hover:text-blue-800 dark:hover:text-blue-200" onClick={() => setReviewers(reviewers.filter((_, idx) => idx !== i))} />
                      </span>
                    ))}
                    <input type="text" list="registered-users" value={reviewerInput} onChange={handleReviewerChange} onKeyDown={addReviewer} placeholder="Type and enter..." className="flex-1 min-w-[150px] outline-none text-sm bg-transparent text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-500" />
                  </div>
                </div>
              </div>

              {/* Approvers Dynamic Rows */}
              <div className="border-t border-gray-100 dark:border-slate-800 pt-4">
                <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-2">Approvers (Name and Signature)</label>
                <div className="space-y-3">
                  {approvers.map((approver, idx) => {
                    const hasSig = approver.signature && approver.signature !== 'Pending' && approver.signature.startsWith('data:');
                    return (
                      <div key={approver.id} className="flex gap-4 items-center">
                        <input 
                          type="text" 
                          list="registered-users"
                          placeholder="Select or Type Approver Name" 
                          value={approver.name} 
                          onChange={e => updateApprover(idx, 'name', e.target.value)} 
                          className="flex-1 border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg p-2 text-sm focus:ring-1 focus:ring-blue-500 outline-none" 
                        />
                        <div className="flex-1 flex items-center space-x-3">
                          {hasSig ? (
                            <div className="flex items-center space-x-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg px-3 py-1">
                              <img src={approver.signature} alt="Sig" className="h-8 object-contain dark:bg-white/90 dark:rounded p-0.5" />
                              <button 
                                type="button" 
                                onClick={() => updateApprover(idx, 'signature', 'Pending')} 
                                className="text-xs text-red-500 hover:text-red-700 font-semibold cursor-pointer"
                              >
                                Clear
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveAppIndex(idx);
                                setIsSigModalOpen(true);
                              }}
                              className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-semibold transition cursor-pointer"
                            >
                              Draw Signature
                            </button>
                          )}
                        </div>
                        <button 
                          type="button" 
                          onClick={() => setApprovers(approvers.filter((_, i) => i !== idx))} 
                          className="text-red-400 hover:text-red-600 transition-colors p-1 cursor-pointer"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    );
                  })}
                  <div>
                    <button 
                      type="button" 
                      onClick={() => setApprovers([...approvers, { id: Date.now(), name: '', signature: 'Pending' }])} 
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 cursor-pointer"
                    >
                      + Add Approver
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Project Team Dynamic */}
          <div className="bg-[#F8F9FA] dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-slate-800">
              <h3 className="font-semibold text-gray-800 dark:text-slate-200 text-sm">Project team</h3>
            </div>
            <div className="p-6 bg-white dark:bg-slate-900 space-y-4">
              
              {team.map((member, i) => (
                <div key={i} className="flex items-center justify-between border-b border-gray-100 dark:border-slate-800 pb-3">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-gray-200 dark:bg-slate-800 rounded-full flex items-center justify-center"><User className="w-5 h-5 text-gray-500 dark:text-slate-400" /></div>
                    <div>
                      <div className="text-sm font-semibold text-gray-900 dark:text-slate-100">{member.name}</div>
                      <div className="text-xs text-gray-500 dark:text-slate-400">{member.email}</div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-4">
                    <span className={`${member.role === 'Leader' ? 'bg-[#E8EEFB] dark:bg-blue-950/60 text-blue-800 dark:text-blue-300' : 'bg-green-100 dark:bg-emerald-950/60 text-green-800 dark:text-emerald-300'} text-xs px-4 py-1.5 rounded-full font-medium`}>{member.role}</span>
                    <button type="button" onClick={() => setTeam(team.filter((_, idx) => idx !== i))} className="text-red-400 hover:text-red-600 cursor-pointer"><X className="w-4 h-4" /></button>
                  </div>
                </div>
              ))}

               {/* Add Member Form */}
               <div className="pt-4 space-y-2">
                 <div className="flex items-center space-x-3 bg-gray-50 dark:bg-slate-800 p-4 rounded-xl border border-gray-100 dark:border-slate-700">
                   <select value={teamRole} onChange={e => setTeamRole(e.target.value)} className="border border-gray-200 dark:border-slate-700 rounded-lg p-2.5 text-sm outline-none bg-white dark:bg-slate-700 font-medium text-gray-700 dark:text-slate-200 shadow-sm">
                     <option value="Member" className="dark:bg-slate-800">Member</option>
                     <option value="Leader" className="dark:bg-slate-800">Leader</option>
                   </select>
                   <input type="text" list="registered-users" placeholder="Search registered username or email and press Enter..." value={teamInput} onChange={handleTeamMemberChange} onKeyDown={addTeamMember} className="flex-1 border border-gray-200 dark:border-slate-700 rounded-lg p-2.5 text-sm outline-none bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-500 focus:ring-1 focus:ring-blue-500 shadow-sm" />
                 </div>
                 {teamError && (
                   <p className="text-xs font-medium text-red-600 dark:text-red-400 px-1">{teamError}</p>
                 )}
               </div>
            </div>
          </div>

          {/* Dynamic Requirement Types Selection */}
          <div className="bg-[#F8F9FA] dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-slate-800">
              <h3 className="font-semibold text-gray-800 dark:text-slate-200 text-sm">Requirement specification types</h3>
            </div>
            <div className="p-6 bg-white dark:bg-slate-900 space-y-4">
              <p className="text-sm text-gray-600 dark:text-slate-400">Select all requirement specification types this project covers. Only selected types will appear as tabs in your workspace.</p>
              <div className="flex flex-wrap gap-3">
                {allReqTypes.map(type => (
                  <button 
                    type="button" 
                    key={type} 
                    onClick={() => toggleReqType(type)}
                    className={`border px-4 py-2 rounded-full text-sm transition-colors font-medium
                      ${selectedReqTypes.includes(type) ? 'border-blue-500 bg-[#E8EEFB] dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 dark:border-blue-500/60' : 'border-gray-300 dark:border-slate-700 text-gray-600 dark:text-slate-300 hover:border-gray-500 dark:hover:border-slate-500 bg-white dark:bg-slate-800'}
                    `}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex justify-end space-x-4 pt-4">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => navigate('/')}
              className="px-6 py-2 border border-gray-300 dark:border-slate-700 text-gray-700 dark:text-slate-300 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-slate-800 transition disabled:opacity-50"
            >
              Discard
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center px-6 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold rounded-lg text-sm shadow-sm transition cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Creating project...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" /> Create project
                </>
              )}
            </button>
          </div>

        </form>
      </div>

      {/* Creation Loading Modal Popup (UAT-08 Guard) */}
      {isSubmitting && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[99999] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 max-w-sm w-full shadow-2xl border border-slate-100 dark:border-slate-800 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto shadow-inner">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Creating Project Workspace</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Seeding document sections, setting up team roles, and initializing IEEE 29148 templates. Please wait a moment...
              </p>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
              <div className="h-full bg-indigo-600 rounded-full animate-pulse w-3/4"></div>
            </div>
          </div>
        </div>
      )}
      <SignatureModal
        isOpen={isSigModalOpen}
        onClose={() => {
          setIsSigModalOpen(false);
          setActiveAppIndex(null);
        }}
        onSave={handleSaveSignature}
        approverName={approvers[activeAppIndex]?.name}
      />
    </>
  );
}
