// Rules that keep the project status and the approver signatures consistent.

// True when at least one approver is listed and every listed approver has signed.
export const allApproversSigned = (approvers = []) => {
  const named = approvers.filter(a => a?.name);
  return named.length > 0 && named.every(a => a.signature && a.signature !== 'Pending');
};

// The status to show. Members can sign but cannot update the project record, so a
// document that became Final through signatures is recognised from its docStatus.
export const resolveProjectStatus = (projectStatus, docStatus) => {
  if (docStatus === 'Final' && projectStatus !== 'Completed') return 'Final';
  return projectStatus || docStatus || 'Draft';
};

// The status after a signature is added or cleared.
export const statusAfterSignatureChange = (currentStatus, approvers) => {
  if (allApproversSigned(approvers)) return currentStatus === 'Completed' ? 'Completed' : 'Final';
  return currentStatus === 'Final' ? 'Draft' : currentStatus;
};
