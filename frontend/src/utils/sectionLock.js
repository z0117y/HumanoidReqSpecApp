// Section locking rules, kept free of React and Supabase so they can be tested on their own.
//
// Every open browser shares a "claim" through realtime presence:
//   { userId, userName, role, activeTab, activeSectionId, lockSince, lockTakeover }
// All browsers apply the same rule to the same claims, so they agree on one holder.

export const flattenPresenceState = (state) =>
  Object.values(state || {}).flat().filter(p => p && p.userId);

const claimsFor = (claims, tab, sectionId) =>
  (claims || []).filter(c => c.activeTab === tab && c.activeSectionId === sectionId);

// The latest takeover wins; otherwise whoever opened the section first; user ID settles a tie.
export const getSectionLockHolder = (claims, tab, sectionId) => {
  if (!sectionId) return null;
  const [holder] = claimsFor(claims, tab, sectionId).sort((a, b) =>
    (b.lockTakeover || 0) - (a.lockTakeover || 0) ||
    (a.lockSince || 0) - (b.lockSince || 0) ||
    String(a.userId).localeCompare(String(b.userId))
  );
  return holder || null;
};

// Joining always queues behind the people already there, even if this computer's clock is slow.
export const createSectionClaim = (claims, tab, sectionId, { takeover = false, now = Date.now() } = {}) => {
  const existing = claimsFor(claims, tab, sectionId);
  return {
    lockSince: Math.max(now, ...existing.map(c => (c.lockSince || 0) + 1)),
    lockTakeover: takeover ? Math.max(0, ...existing.map(c => c.lockTakeover || 0)) + 1 : 0
  };
};

// Fingerprint of the parts of a section that are saved, used to save only what changed.
export const sectionFingerprint = (block) => JSON.stringify([
  block.id,
  block.title || '',
  block.content || '',
  (block.requirements || []).map(r => [r.reqId, r.description || '', r.priority || 'Medium', r.vv || '', r.linkage || ''])
]);
