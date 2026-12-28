import React, { useState, useImperativeHandle, forwardRef } from 'react';
import { ShieldCheck, AlertCircle, X } from 'lucide-react';
import { formatProfileOption, resolveAuthorshipEntry } from '../utils/profileSearch';

/**
 * Shared authorship chip input distinguishing verified registered users
 * from self-typed external/unverified names, with auto-commit on Enter, comma, +Add, blur, or ref.commitPending().
 */
const AuthorshipField = forwardRef(function AuthorshipField(
  {
    label,
    entries = [],
    onChangeEntries,
    registeredUsers = [],
    onSearchProfiles,
    placeholder = 'Type username or external name...',
    extraContent = null,
  },
  ref
) {
  const [inputValue, setInputValue] = useState('');
  const [isResolving, setIsResolving] = useState(false);

  const mergeEntry = (list, entry) => {
    if (!entry?.name) return list;
    const exists = list.some((item) => item.name.toLowerCase() === entry.name.toLowerCase());
    return exists ? list : [...list, entry];
  };

  const commitInput = async (overrideRaw) => {
    const raw = (overrideRaw !== undefined ? overrideRaw : inputValue).trim().replace(/,$/, '').trim();
    if (!raw || isResolving) return entries;
    setInputValue('');
    setIsResolving(true);
    try {
      const resolved = await resolveAuthorshipEntry(raw, registeredUsers);
      if (resolved) {
        const next = mergeEntry(entries, resolved);
        if (next !== entries) onChangeEntries(next);
        return next;
      }
      return entries;
    } finally {
      setIsResolving(false);
    }
  };

  useImperativeHandle(ref, () => ({
    commitPending: () => commitInput(),
    hasPendingInput: () => Boolean(inputValue.trim()),
  }));

  const handleChange = (e) => {
    const val = e.target.value;
    setInputValue(val);
    if (onSearchProfiles) onSearchProfiles(val);
    const matchedUser = registeredUsers.find((u) => formatProfileOption(u) === val);
    if (matchedUser) {
      const entry = {
        name: matchedUser.username || matchedUser.email.split('@')[0],
        verified: true,
        email: matchedUser.email,
      };
      onChangeEntries((prev) => mergeEntry(prev, entry));
      setInputValue('');
    }
  };

  const handleKeyDown = (e) => {
    if ((e.key === 'Enter' || e.key === ',') && inputValue.trim()) {
      e.preventDefault();
      commitInput();
    }
  };

  const removeAt = (idx) => {
    onChangeEntries((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div>
      <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">
        {label}
      </label>
      <div className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg p-2 text-sm flex flex-wrap gap-2 items-center min-h-[44px] focus-within:ring-1 focus-within:ring-blue-500">
        {entries.map((entry, i) => {
          const isVerified = entry.verified === true;
          return (
            <span
              key={`${entry.name}-${i}`}
              title={
                isVerified
                  ? `Verified registered user${entry.email ? ` (${entry.email})` : ''}`
                  : 'External / self-typed name (not linked to a registered account)'
              }
              className={`px-2.5 py-1 rounded-full flex items-center gap-1.5 text-xs border ${
                isVerified
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                  : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
              }`}
            >
              {isVerified ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <span className="font-medium">{entry.name}</span>
              {!isVerified && (
                <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.2 rounded-full bg-amber-100 dark:bg-amber-900/70 text-amber-700 dark:text-amber-300">
                  External
                </span>
              )}
              <button
                type="button"
                onClick={() => removeAt(i)}
                className="ml-0.5 opacity-70 hover:opacity-100 cursor-pointer"
                aria-label={`Remove ${entry.name}`}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          );
        })}
        <input
          type="text"
          list="registered-users"
          value={inputValue}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onBlur={() => commitInput()}
          placeholder={placeholder}
          className="flex-1 min-w-[160px] outline-none text-sm bg-transparent text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-500"
        />
        {inputValue.trim() && (
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              commitInput();
            }}
            className="px-2.5 py-1 text-xs font-semibold bg-blue-50 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 rounded-md hover:bg-blue-100 dark:hover:bg-blue-900 cursor-pointer"
          >
            + Add
          </button>
        )}
      </div>
      {extraContent}
    </div>
  );
});

export default AuthorshipField;
