import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { User, Save, X, AlertTriangle, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDialog } from '../context/DialogContext';
import { supabase } from '../supabaseClient';
import SignatureModal from '../components/SignatureModal';
import { resolveProjectStatus, statusAfterSignatureChange } from '../utils/projectStatus';
import AuthorshipField from '../components/AuthorshipField';
import { isUuid, extractUuid, getProjectSlug, resolveProjectByIdentifier } from '../utils/slugUtils';
import {
  formatProfileOption,
  searchRegisteredProfiles,
  resolveProfileIdsByEmails,
  resolveRegisteredTeamMember,
  parseAuthorshipEntries,
  verifyAuthorshipEntries,
  serializeAuthorshipNames
} from '../utils/profileSearch';

export default function EditProject() {
  const navigate = useNavigate();
  const { id: routeIdentifier } = useParams();
  const { user } = useAuth();
  const { showAlert, showError, showConfirm } = useDialog();
  const [resolvedId, setResolvedId] = useState(() => extractUuid(routeIdentifier) || (isUuid(routeIdentifier) ? routeIdentifier : null));
  
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [teamError, setTeamError] = useState('');
  const [originalReqTypes, setOriginalReqTypes] = useState([]);
  const [showConfirmUnselectModal, setShowConfirmUnselectModal] = useState(false);
  const [unselectedTypesList, setUnselectedTypesList] = useState([]);
  const [initialState, setInitialState] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);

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
  const commitPendingKeyword = () => {
    const val = keywordInput.trim();
    if (!val) return keywords;
    const next = keywords.includes(val) ? keywords : [...keywords, val];
    if (next !== keywords) setKeywords(next);
    setKeywordInput('');
    return next;
  };
  const addKeyword = (e) => {
    if ((e.key === 'Enter' || e.key === ',') && keywordInput.trim()) {
      e.preventDefault();
      commitPendingKeyword();
    }
  };
  const [status, setStatus] = useState('Draft');

  const [docVersion, setDocVersion] = useState('v1.0');
  const [releaseDate, setReleaseDate] = useState('');
  const [projectCreatedDate, setProjectCreatedDate] = useState('');
  const [dateWritten, setDateWritten] = useState('');
  const [dateReviewed, setDateReviewed] = useState('');

  // Dynamic Authorship Arrays ({ name, verified, email })
  const [writers, setWriters] = useState([]);
  const [reviewers, setReviewers] = useState([]);
  const writerFieldRef = useRef(null);
  const reviewerFieldRef = useRef(null);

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
      const changes = {};
      if (typeof saveData === 'object' && saveData !== null) {
        if (saveData.signature) changes.signature = saveData.signature;
        if (saveData.chop) changes.chop = saveData.chop;
        if (saveData.signedAt) changes.signedAt = saveData.signedAt;
      } else {
        changes.signature = saveData;
      }
      const updated = approvers.map((a, i) => i === activeAppIndex ? { ...a, ...changes } : a);
      setApprovers(updated);
      setStatus(prev => statusAfterSignatureChange(prev, updated));
    }
  };

  // Dynamic Project Team
  const [team, setTeam] = useState([]);
  const [originalTeam, setOriginalTeam] = useState([]);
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

  useEffect(() => {
    let isCancelled = false;
    const fetchProject = async () => {
      try {
        if (!routeIdentifier) return;

        let targetProjectId = extractUuid(routeIdentifier) || (isUuid(routeIdentifier) ? routeIdentifier : null);
        let projectData = null;

        if (targetProjectId) {
          const { data, error } = await supabase
            .from('projects')
            .select('*')
            .eq('project_id', targetProjectId)
            .maybeSingle();
          if (!error && data) {
            projectData = data;
          }
        }

        if (!projectData) {
          const { data, error } = await resolveProjectByIdentifier(routeIdentifier, supabase, user?.id, user?.email);
          if (error) throw error;
          projectData = data;
        }

        if (!projectData) {
          throw new Error(`Project "${routeIdentifier}" could not be found.`);
        }

        const currentProjectId = projectData.project_id;
        if (isCancelled) return;
        setResolvedId(currentProjectId);

        setBasicInfo({
          projectName: projectData.project_name || '',
          acquirer: projectData.acquirer || '',
          robotName: projectData.humanoid_name || '',
          description: projectData.description || ''
        });
        if (projectData.keywords) {
          setKeywords(projectData.keywords.split(', ').filter(Boolean));
        } else {
          setKeywords([]);
        }
        if (projectData.doc_version) {
          setDocVersion(projectData.doc_version);
        }
        if (projectData.release_date) {
          setReleaseDate(projectData.release_date);
        }
        if (projectData.created_at) {
          setProjectCreatedDate(String(projectData.created_at).split('T')[0]);
        }

        // Fetch docMeta from document_setup for dates and verified authorship entries
        let loadedDateWritten = '';
        let loadedDateReviewed = '';
        let parsedDocMeta = {};
        try {
          const { data: docMetaRow } = await supabase
            .from('document_setup')
            .select('value')
            .eq('project_id', currentProjectId)
            .eq('key', '__DOC_META__')
            .maybeSingle();

          if (docMetaRow?.value) {
            parsedDocMeta = JSON.parse(docMetaRow.value) || {};
            if (parsedDocMeta.dateWritten) {
              loadedDateWritten = parsedDocMeta.dateWritten.replace(/\//g, '-');
              setDateWritten(loadedDateWritten);
            }
            if (parsedDocMeta.dateReviewed) {
              loadedDateReviewed = parsedDocMeta.dateReviewed.replace(/\//g, '-');
              setDateReviewed(loadedDateReviewed);
            }
          }
        } catch (e) {
          console.debug('Error loading docMeta in EditProject:', e);
        }
        const loadedStatus = resolveProjectStatus(projectData.status, parsedDocMeta.docStatus);
        setStatus(loadedStatus);
        const initialWriterEntries = await verifyAuthorshipEntries(
          parseAuthorshipEntries(projectData.written_by, parsedDocMeta.writerEntries)
        );
        const initialReviewerEntries = await verifyAuthorshipEntries(
          parseAuthorshipEntries(projectData.reviewed_by, parsedDocMeta.reviewerEntries)
        );
        if (isCancelled) return;
        setWriters(initialWriterEntries);
        setReviewers(initialReviewerEntries);
        if (projectData.active_req_types) {
          const normalized = projectData.active_req_types.map(t => t.endsWith('Specification') ? t : `${t} Specification`);
          setSelectedReqTypes(normalized);
          setOriginalReqTypes(normalized);
        }
        if (projectData.approvers) {
          try {
            const parsed = JSON.parse(projectData.approvers);
            if (Array.isArray(parsed)) {
              setApprovers(parsed);
            } else {
              throw new Error('Not an array');
            }
          } catch {
            const list = projectData.approvers.split(', ').map((str, idx) => {
              const match = str.match(/(.*?)\s*\((.*)\)/);
              if (match) {
                return {
                  id: idx,
                  name: match[1].trim(),
                  signature: match[2].trim(),
                  role: 'Approver',
                  chop: null,
                  signedAt: null
                };
              }
              return {
                id: idx,
                name: str.trim(),
                signature: '',
                role: 'Approver',
                chop: null,
                signedAt: null
              };
            });
            setApprovers(list);
          }
        } else {
          setApprovers([]);
        }

        // Fetch creator's profile if available
        let creatorProfile = null;
        if (projectData.created_by) {
          const { data: creatorData } = await supabase
            .from('profiles')
            .select('username, email')
            .eq('id', projectData.created_by)
            .single();
          creatorProfile = creatorData;
        }

        // Fetch team members from project_members
        const { data: membersData, error: membersError } = await supabase
          .from('project_members')
          .select('*, profiles(username, email)')
          .eq('project_id', currentProjectId);

        if (membersError) throw membersError;

        let loadedTeam = [];
        if (membersData) {
          loadedTeam = membersData.map(m => ({
            name: m.profiles?.username || m.profiles?.email?.split('@')[0] || 'Unknown',
            email: m.profiles?.email || '',
            role: m.role
          }));
        }

        if (creatorProfile) {
          const creatorEmail = creatorProfile.email;
          const hasCreator = loadedTeam.some(m => m.email.toLowerCase() === creatorEmail.toLowerCase());
          if (!hasCreator) {
            loadedTeam.unshift({
              name: creatorProfile.username || creatorEmail.split('@')[0] || 'Leader',
              email: creatorEmail,
              role: 'Leader'
            });
          }
        }
        setTeam(loadedTeam);
        setOriginalTeam(loadedTeam);

        // Snapshot initial state to detect "No changes" on save (UAT-12 fix)
        const loadedKeywords = projectData.keywords ? projectData.keywords.split(', ').filter(Boolean) : [];
        const loadedWriters = initialWriterEntries;
        const loadedReviewers = initialReviewerEntries;
        const loadedReqTypes = projectData.active_req_types ? projectData.active_req_types.map(t => t.endsWith('Specification') ? t : `${t} Specification`) : [];
        
        let parsedApproversList = [];
        if (projectData.approvers) {
          try {
            const parsed = JSON.parse(projectData.approvers);
            if (Array.isArray(parsed)) parsedApproversList = parsed;
          } catch {
            parsedApproversList = projectData.approvers.split(', ').map((str, idx) => {
              const match = str.match(/(.*?)\s*\((.*)\)/);
              return {
                id: idx,
                name: match ? match[1].trim() : str.trim(),
                signature: match ? match[2].trim() : '',
                role: 'Approver',
                chop: null,
                signedAt: null
              };
            });
          }
        }

        setInitialState({
          projectName: projectData.project_name || '',
          robotName: projectData.humanoid_name || '',
          acquirer: projectData.acquirer || '',
          description: projectData.description || '',
          keywords: loadedKeywords,
          status: loadedStatus,
          docVersion: projectData.doc_version || 'v1.0',
          releaseDate: projectData.release_date || '',
          dateWritten: loadedDateWritten || '',
          dateReviewed: loadedDateReviewed || '',
          writers: loadedWriters,
          reviewers: loadedReviewers,
          approvers: parsedApproversList,
          selectedReqTypes: loadedReqTypes,
          team: loadedTeam
        });
      } catch (err) {
        console.error('Error fetching project:', err);
      }
    };

    fetchProject();
    return () => { isCancelled = true; };
  }, [routeIdentifier, user?.id]);

  const mapToBlockKey = (type) => {
    if (type.includes('Business')) return 'BusinessRS';
    if (type.includes('Stakeholder')) return 'StakeholderRS';
    if (type.includes('System')) return 'SystemRS';
    if (type.includes('Software')) return 'SoftwareRS';
    return type;
  };

  const hasNoChanges = () => {
    if (!initialState) return false;
    return (
      (basicInfo.projectName || '') === (initialState.projectName || '') &&
      (basicInfo.robotName || '') === (initialState.robotName || '') &&
      (basicInfo.acquirer || '') === (initialState.acquirer || '') &&
      (basicInfo.description || '') === (initialState.description || '') &&
      status === initialState.status &&
      docVersion === initialState.docVersion &&
      (releaseDate || '') === (initialState.releaseDate || '') &&
      (dateWritten || '') === (initialState.dateWritten || '') &&
      (dateReviewed || '') === (initialState.dateReviewed || '') &&
      JSON.stringify(keywords) === JSON.stringify(initialState.keywords) &&
      !keywordInput.trim() &&
      JSON.stringify(writers) === JSON.stringify(initialState.writers) &&
      !writerFieldRef.current?.hasPendingInput() &&
      JSON.stringify(reviewers) === JSON.stringify(initialState.reviewers) &&
      !reviewerFieldRef.current?.hasPendingInput() &&
      JSON.stringify(approvers.filter(a => a.name)) === JSON.stringify(initialState.approvers.filter(a => a.name)) &&
      JSON.stringify([...selectedReqTypes].sort()) === JSON.stringify([...initialState.selectedReqTypes].sort()) &&
      JSON.stringify(team) === JSON.stringify(initialState.team)
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (selectedReqTypes.length === 0) {
      showAlert({
        type: 'warning',
        title: 'Specification Type Required',
        message: 'Please select at least one requirement specification type before saving.',
      });
      return;
    }
    if (projectCreatedDate && releaseDate && releaseDate < projectCreatedDate) {
      showAlert({
        type: 'warning',
        title: 'Invalid Release Date',
        message: `Release Date (${releaseDate}) cannot be earlier than the project creation date (${projectCreatedDate}).`,
      });
      return;
    }
    if (dateWritten && dateReviewed && dateReviewed < dateWritten) {
      showAlert({
        type: 'warning',
        title: 'Invalid Review Date',
        message: `Date Reviewed (${dateReviewed}) cannot be earlier than Date Written (${dateWritten}).`,
      });
      return;
    }
    if (teamError || teamInput.trim()) {
      showAlert({
        type: 'warning',
        title: 'Confirm Project Team Member',
        message: teamError || `Please press Enter to add "${teamInput.trim()}" as a team member, or clear the Project team input before saving.`,
      });
      return;
    }
    const finalKeywords = commitPendingKeyword();
    const finalWriters = (await writerFieldRef.current?.commitPending()) || writers;
    const finalReviewers = (await reviewerFieldRef.current?.commitPending()) || reviewers;
    const pendingChanged = (
      JSON.stringify(finalKeywords) !== JSON.stringify(initialState?.keywords || []) ||
      JSON.stringify(finalWriters) !== JSON.stringify(initialState?.writers || []) ||
      JSON.stringify(finalReviewers) !== JSON.stringify(initialState?.reviewers || [])
    );
    if (hasNoChanges() && !pendingChanged) {
      showAlert({
        type: 'info',
        title: 'No Changes Made',
        message: 'No changes were detected. Your project details are already up to date.',
      });
      return;
    }
    if (isSavingRef.current || isSaving) return;

    const unselected = originalReqTypes.filter(t => !selectedReqTypes.includes(t));
    if (unselected.length > 0) {
      setUnselectedTypesList(unselected);
      setShowConfirmUnselectModal(true);
    } else {
      await saveProjectChanges({ keywords: finalKeywords, writers: finalWriters, reviewers: finalReviewers });
    }
  };

  const saveProjectChanges = async (overrides = null) => {
    if (isSavingRef.current || isSaving) return;
    const effectiveKeywords = Array.isArray(overrides)
      ? overrides
      : (overrides?.keywords || commitPendingKeyword());
    const effectiveWriters = overrides?.writers || (await writerFieldRef.current?.commitPending()) || writers;
    const effectiveReviewers = overrides?.reviewers || (await reviewerFieldRef.current?.commitPending()) || reviewers;
    const targetProjectId = resolvedId || extractUuid(routeIdentifier) || (isUuid(routeIdentifier) ? routeIdentifier : null);
    if (!targetProjectId || !isUuid(targetProjectId)) {
      showAlert({
        type: 'error',
        title: 'Project Not Found',
        message: 'We could not identify this project to save your changes. Please reload the page and try again.',
      });
      return;
    }
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      const sortedReqTypes = [...selectedReqTypes].sort((a, b) => allReqTypes.indexOf(a) - allReqTypes.indexOf(b));

      const { error } = await supabase
        .from('projects')
        .update({
          project_name: basicInfo.projectName,
          humanoid_name: basicInfo.robotName,
          acquirer: basicInfo.acquirer,
          description: basicInfo.description,
          keywords: effectiveKeywords.join(', '),
          doc_version: docVersion || 'v1.0',
          release_date: releaseDate || null,
          written_by: serializeAuthorshipNames(effectiveWriters),
          reviewed_by: serializeAuthorshipNames(effectiveReviewers),
          approvers: JSON.stringify(approvers.filter(a => a.name)),
          active_req_types: sortedReqTypes,
          status: status
        })
        .eq('project_id', targetProjectId);

      if (error) throw error;

      // Update project members only if the team list actually changed
      const teamChanged = JSON.stringify(team) !== JSON.stringify(originalTeam);
      if (teamChanged) {
        try {
          // Query user profiles for team emails
          const emails = team.map(m => m.email).filter(Boolean);
          const profileMap = await resolveProfileIdsByEmails(emails);
          const unresolvedMembers = team.filter(m => !m.email || !profileMap[m.email.toLowerCase()]);
          if (unresolvedMembers.length > 0) {
            const missingNames = unresolvedMembers.map(m => m.email || m.name).join(', ');
            throw new Error(`Could not resolve registered user(s): ${missingNames}. Please remove unregistered entries or select registered users.`);
          }

          const membersToInsertRaw = team.map(m => ({
            project_id: targetProjectId,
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
            // Upsert new/updated members first so we do not wipe out existing leader permissions
            const { error: upsertErr } = await supabase
              .from('project_members')
              .upsert(membersToInsert, { onConflict: 'project_id,user_id' });
            
            if (upsertErr) throw upsertErr;

            // Remove only members that were intentionally removed from the team list
            const currentMemberIds = membersToInsert.map(m => m.user_id);
            const { data: dbMembers } = await supabase
              .from('project_members')
              .select('user_id')
              .eq('project_id', targetProjectId);

            if (dbMembers) {
              const toRemove = dbMembers
                .filter(m => !currentMemberIds.includes(m.user_id))
                .map(m => m.user_id);

              if (toRemove.length > 0) {
                await supabase
                  .from('project_members')
                  .delete()
                  .eq('project_id', targetProjectId)
                  .in('user_id', toRemove);
              }
            }
          }
        } catch (memberErr) {
          console.warn('Could not update project members due to permission constraints:', memberErr);
          // If only member updating had an RLS constraint, warn instead of crashing project info save
          if (memberErr?.message?.includes('violates row-level security policy')) {
            await showAlert({
              type: 'warning',
              title: 'Details Saved With Notice',
              message: 'Your project details were saved, but team member changes could not be applied because only the original Project Leader can update the team.',
            });
          } else {
            throw memberErr;
          }
        }
      }

      // 3. Handle unselected requirement types: delete their sections and requirements
      const unselected = originalReqTypes.filter(t => !selectedReqTypes.includes(t));
      if (unselected.length > 0) {
        const unselectedKeys = unselected.map(mapToBlockKey);
        const { error: deleteSecError } = await supabase
          .from('document_sections')
          .delete()
          .eq('project_id', targetProjectId)
          .in('section_type', unselectedKeys);
        if (deleteSecError) throw deleteSecError;
      }

      // 4. Renumber remaining sections to keep continuous sequential order
      const activeKeys = sortedReqTypes.map(mapToBlockKey);

      for (let i = 0; i < activeKeys.length; i++) {
        const key = activeKeys[i];
        const targetPrefix = String(3 + i);

        const { data: sections, error: fetchSecError } = await supabase
          .from('document_sections')
          .select('doc_section, section_id')
          .eq('project_id', targetProjectId)
          .eq('section_type', key);

        if (fetchSecError) throw fetchSecError;

        if (sections) {
          for (const s of sections) {
            const oldPrefix = s.section_id.split('.')[0];
            if (oldPrefix !== targetPrefix) {
              const newSectionId = targetPrefix + s.section_id.substring(oldPrefix.length);
              const { error: updateSecError } = await supabase
                .from('document_sections')
                .update({ section_id: newSectionId })
                .eq('doc_section', s.doc_section);
              if (updateSecError) throw updateSecError;
            }
          }
        }
      }

      // Sync dateWritten, dateReviewed, and docStatus to document_setup __DOC_META__
      try {
        const { data: existingMetaRow } = await supabase
          .from('document_setup')
          .select('*')
          .eq('project_id', targetProjectId)
          .eq('key', '__DOC_META__')
          .maybeSingle();

        let currentMeta = {};
        if (existingMetaRow?.value) {
          try { currentMeta = JSON.parse(existingMetaRow.value); } catch { /* ignore meta JSON error */ }
        }
        const updatedMeta = {
          ...currentMeta,
          dateWritten: dateWritten ? dateWritten.replace(/-/g, '/') : (currentMeta.dateWritten || releaseDate || ''),
          dateReviewed: dateReviewed ? dateReviewed.replace(/-/g, '/') : (currentMeta.dateReviewed || ''),
          docStatus: status === 'Completed' || status === 'Final' ? 'Final' : 'Draft',
          writerEntries: effectiveWriters,
          reviewerEntries: effectiveReviewers
        };

        await supabase.from('document_setup').delete().eq('project_id', targetProjectId).eq('key', '__DOC_META__');
        await supabase.from('document_setup').insert([{
          project_id: targetProjectId,
          entry_type: 'Guidance',
          key: '__DOC_META__',
          value: JSON.stringify(updatedMeta)
        }]);
      } catch (metaErr) {
        console.warn('Error syncing docMeta in EditProject:', metaErr);
      }

      await showAlert({
        type: 'success',
        title: 'Changes Saved',
        message: 'Your project details have been updated.',
      });
      try {
        const { data: allProjects } = await supabase.from('projects').select('project_id, project_name, humanoid_name');
        const updatedSlug = getProjectSlug(
          { project_id: targetProjectId, project_name: basicInfo.projectName, humanoid_name: basicInfo.robotName },
          allProjects || []
        );
        navigate(`/project/${updatedSlug || targetProjectId}`);
      } catch {
        navigate(`/project/${targetProjectId}`);
      }
    } catch (err) {
      console.error('Error updating project:', err);
      showError(err, 'Unable to Save Changes', 'We could not save your project changes right now. Please try again.');
    } finally {
      setIsSaving(false);
      isSavingRef.current = false;
    }
  };

  const handleDelete = async () => {
    const targetProjectId = resolvedId || extractUuid(routeIdentifier) || (isUuid(routeIdentifier) ? routeIdentifier : null);
    if (!targetProjectId || !isUuid(targetProjectId)) {
      showAlert({
        type: 'error',
        title: 'Project Not Found',
        message: 'We could not identify this project to delete it. Please reload the page and try again.',
      });
      return;
    }
    const confirmed = await showConfirm({
      title: 'Delete Project Permanently?',
      message: 'Are you sure you want to delete this project? All specification sections, requirements, and comments will be permanently removed.',
      confirmText: 'Delete Project',
      cancelText: 'Cancel',
      destructive: true,
    });
    if (confirmed) {
      try {
        const { error } = await supabase
          .from('projects')
          .delete()
          .eq('project_id', targetProjectId);

        if (error) throw error;

        await showAlert({
          type: 'success',
          title: 'Project Deleted',
          message: 'The project has been removed.',
        });
        navigate('/');
      } catch (err) {
        console.error('Error deleting project:', err);
        showError(err, 'Unable to Delete Project', 'We could not delete this project right now. Only the Project Leader can delete it.');
      }
    }
  };

  return (
    <>
      <div className="max-w-5xl mx-auto space-y-6 animate-fade-in-up pb-20">
      <div className="flex items-center space-x-4 mb-4">
        <button onClick={() => navigate(-1)} className="p-2 bg-white dark:bg-slate-800 text-gray-600 dark:text-slate-300 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700 transition flex items-center justify-center font-medium text-sm">
          <span className="mr-1">&larr;</span> Back
        </button>
        <h2 className="text-2xl font-semibold text-gray-900 dark:text-slate-100 tracking-tight">Edit Project Details</h2>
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
            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Status</label>
                <select 
                  className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg p-2.5 text-sm focus:ring-1 focus:ring-blue-500 outline-none cursor-pointer" 
                  value={status} onChange={e => setStatus(e.target.value)}
                >
                  <option value="Draft">Draft</option>
                  <option value="Final">Final</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Release Date</label>
                <input 
                  type="date" 
                  min={projectCreatedDate || undefined}
                  value={releaseDate} 
                  onChange={e => setReleaseDate(e.target.value)} 
                  className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg p-2.5 text-sm focus:ring-1 focus:ring-blue-500 outline-none cursor-pointer" 
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Description / Remark (optional)</label>
              <textarea rows={2} className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg p-2.5 text-sm focus:ring-1 focus:ring-blue-500 outline-none" 
                value={basicInfo.description} onChange={e => setBasicInfo({...basicInfo, description: e.target.value})} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Keywords (Press Enter or click Add)</label>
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
                  onBlur={commitPendingKeyword}
                  placeholder="Type keyword and press Enter..." 
                  className="flex-1 min-w-[150px] outline-none text-sm bg-transparent text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-500" 
                />
                {keywordInput.trim() && (
                  <button
                    type="button"
                    onMouseDown={(e) => { e.preventDefault(); commitPendingKeyword(); }}
                    className="px-2.5 py-1 text-xs font-semibold bg-blue-50 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 rounded-md hover:bg-blue-100 dark:hover:bg-blue-900 cursor-pointer"
                  >
                    + Add
                  </button>
                )}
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <AuthorshipField
                ref={writerFieldRef}
                label="Written by"
                entries={writers}
                onChangeEntries={setWriters}
                registeredUsers={registeredUsers}
                onSearchProfiles={runProfileSearch}
                extraContent={
                  <div className="mt-2.5">
                    <label className="block text-[11px] font-semibold text-gray-500 dark:text-slate-400 mb-1">Date Written</label>
                    <input 
                      type="date" 
                      value={dateWritten} 
                      onChange={e => setDateWritten(e.target.value)} 
                      className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg p-2 text-sm focus:ring-1 focus:ring-blue-500 outline-none cursor-pointer" 
                    />
                  </div>
                }
              />
              <AuthorshipField
                ref={reviewerFieldRef}
                label="Reviewed by"
                entries={reviewers}
                onChangeEntries={setReviewers}
                registeredUsers={registeredUsers}
                onSearchProfiles={runProfileSearch}
                extraContent={
                  <div className="mt-2.5">
                    <label className="block text-[11px] font-semibold text-gray-500 dark:text-slate-400 mb-1">Date Reviewed</label>
                    <input 
                      type="date" 
                      min={dateWritten || undefined}
                      value={dateReviewed} 
                      onChange={e => setDateReviewed(e.target.value)} 
                      className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg p-2 text-sm focus:ring-1 focus:ring-blue-500 outline-none cursor-pointer" 
                    />
                  </div>
                }
              />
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
                            {approver.chop && (
                              <img src={approver.chop} alt="Seal" className="h-8 object-contain ml-1 dark:bg-white/90 dark:rounded p-0.5" />
                            )}
                            <button 
                              type="button" 
                              onClick={() => {
                                const updated = approvers.map((a, i) => i === idx ? { ...a, signature: 'Pending', chop: null, signedAt: null } : a);
                                setApprovers(updated);
                                setStatus(prev => statusAfterSignatureChange(prev, updated));
                              }} 
                              className="text-xs text-red-500 hover:text-red-700 font-semibold ml-1 cursor-pointer"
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
                            Add Signature / Chop
                          </button>
                        )}
                      </div>
                      <button 
                        type="button" 
                        onClick={() => setApprovers(approvers.filter((_, i) => i !== idx))} 
                        className="text-red-400 hover:text-red-600 transition-colors p-1"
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
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300"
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
                  <button type="button" onClick={() => setTeam(team.filter((_, idx) => idx !== i))} className="text-red-400 hover:text-red-600"><X className="w-4 h-4" /></button>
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
        <div className="flex justify-between items-center pt-4">
          <button type="button" onClick={handleDelete} className="px-6 py-2 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 font-medium rounded-lg text-sm border border-red-100 dark:border-red-900/50 hover:bg-red-100 dark:hover:bg-red-900/60 transition">
            Delete Project
          </button>
          <div className="flex space-x-4">
            <button type="button" onClick={() => navigate(-1)} className="px-6 py-2 border border-gray-300 dark:border-slate-700 text-gray-700 dark:text-slate-300 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-slate-800 transition">
              Discard
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center px-6 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold rounded-lg text-sm shadow-sm transition cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving changes...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" /> Save changes
                </>
              )}
            </button>
          </div>
        </div>

      </form>
      </div>
      <SignatureModal
        isOpen={isSigModalOpen}
        onClose={() => {
          setIsSigModalOpen(false);
          setActiveAppIndex(null);
        }}
        onSave={handleSaveSignature}
        approverName={approvers[activeAppIndex]?.name}
      />

      {/* Confirmation Modal for Unselecting Requirement Types */}
      {showConfirmUnselectModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 dark:border-slate-800 animate-in zoom-in duration-200">
            <div className="flex items-center space-x-3 text-amber-600 dark:text-amber-400 mb-4">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-lg font-bold text-gray-900 dark:text-slate-100">Confirm Changes to Specifications</h3>
            </div>
            
            <div className="space-y-3 text-sm text-gray-600 dark:text-slate-300">
              <p>
                You have unselected the following requirement specification types:
              </p>
              <ul className="list-disc pl-5 space-y-1 font-semibold text-gray-800 dark:text-slate-200">
                {unselectedTypesList.map((t, idx) => (
                  <li key={idx}>{t}</li>
                ))}
              </ul>
              
              <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 rounded-xl p-4 text-amber-800 dark:text-amber-300 space-y-2 mt-2">
                <p className="font-semibold text-xs uppercase tracking-wider">⚠️ Important Warning:</p>
                <p className="text-xs">
                  All written sections, text, and specific requirements belonging to these unselected specifications will be <strong>permanently deleted</strong>. This action cannot be undone.
                </p>
                <p className="text-xs">
                  The remaining specification sections will be automatically renumbered (e.g. 4.x, 5.x) to maintain a continuous, sequential numbering order.
                </p>
              </div>
            </div>

            <div className="flex justify-end space-x-3 mt-6">
              <button
                type="button"
                onClick={() => {
                  setShowConfirmUnselectModal(false);
                }}
                className="px-4 py-2 border border-gray-300 dark:border-slate-700 text-gray-700 dark:text-slate-300 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowConfirmUnselectModal(false);
                  await saveProjectChanges();
                }}
                className="px-6 py-2 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 transition"
              >
                Confirm & Save
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
