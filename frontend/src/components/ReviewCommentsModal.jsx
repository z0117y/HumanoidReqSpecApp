import React, { useState } from 'react';
import { 
  MessageSquare, Check, RotateCcw, Trash2, X, Send, 
  CheckCircle2, AlertCircle, Sparkles, Filter
} from 'lucide-react';

export default function ReviewCommentsModal({
  isOpen,
  onClose,
  targetId, // e.g. 'BR_1' or '3.6'
  targetTitle, // e.g. 'Requirement BR_1' or 'Section 3.6: Head & Vision'
  targetContext, // e.g. requirement description
  targetType = 'requirement', // 'requirement' | 'section'
  comments = [], // array of comment objects for this targetId
  onAddComment,
  onToggleResolveComment,
  onDeleteComment,
  currentUser,
  isLeader = false
}) {
  const [commentText, setCommentText] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'open' | 'resolved'

  if (!isOpen) return null;

  const currentDisplayName = currentUser?.user_metadata?.username || 
    currentUser?.user_metadata?.full_name || 
    currentUser?.name || 
    currentUser?.email?.split('@')[0] || 
    'Reviewer';

  const filteredComments = comments.filter(c => {
    const isResolved = c.status === 'resolved' || !!c.resolved;
    if (filter === 'open') return !isResolved;
    if (filter === 'resolved') return isResolved;
    return true;
  });

  const openCount = comments.filter(c => !(c.status === 'resolved' || !!c.resolved)).length;
  const resolvedCount = comments.filter(c => c.status === 'resolved' || !!c.resolved).length;

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (!commentText.trim()) return;

    onAddComment({
      id: `cmt_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      targetId,
      targetType,
      text: commentText.trim(),
      quotedContext: targetContext || '',
      authorName: currentDisplayName,
      authorId: currentUser?.id || null,
      authorEmail: currentUser?.email || '',
      status: 'open',
      resolved: false,
      createdAt: new Date().toISOString()
    });

    setCommentText('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const formatTimestamp = (isoStr) => {
    if (!isoStr) return '';
    try {
      const date = new Date(isoStr);
      return date.toLocaleDateString(undefined, { 
        month: 'short', 
        day: 'numeric',
        hour: '2-digit', 
        minute: '2-digit' 
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-[99999] p-4 animate-in fade-in duration-150">
      <div 
        className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[85vh] overflow-hidden text-slate-800 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  {targetType === 'requirement' ? `Comments: ${targetId}` : `Section Comments: ${targetId}`}
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                  {comments.length} {comments.length === 1 ? 'Comment' : 'Comments'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-sm">
                {targetTitle || targetContext || 'Review & verification comments'}
              </p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Target Context Quote (if provided) */}
        {targetContext && (
          <div className="px-4 py-2.5 bg-indigo-50/60 dark:bg-indigo-950/40 border-b border-indigo-100 dark:border-indigo-900/50 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
            <span className="text-indigo-600 dark:text-indigo-400 font-bold select-none text-base leading-none">❝</span>
            <div className="flex-1 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 block mb-0.5">
                Quoting Target Context
              </span>
              <p className="italic line-clamp-3 leading-relaxed text-slate-800 dark:text-slate-200">
                &ldquo;{targetContext}&rdquo;
              </p>
            </div>
          </div>
        )}

        {/* Filter Navigation */}
        <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs bg-white dark:bg-slate-900">
          <div className="flex items-center gap-1">
            <Filter className="w-3.5 h-3.5 text-slate-400 mr-1" />
            {[
              { id: 'all', label: `All (${comments.length})` },
              { id: 'open', label: `Open (${openCount})` },
              { id: 'resolved', label: `Resolved (${resolvedCount})` }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg font-semibold text-xs transition cursor-pointer ${
                  filter === tab.id
                    ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 border border-indigo-200/80 dark:border-indigo-800 font-bold'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-[11px] text-slate-400">
            {openCount > 0 ? (
              <span className="text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {openCount} unresolved
              </span>
            ) : (
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> All resolved
              </span>
            )}
          </span>
        </div>

        {/* Comments Scrollable List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[180px] max-h-[360px]">
          {filteredComments.length === 0 ? (
            <div className="text-center py-8 text-slate-400 dark:text-slate-500 space-y-2">
              <MessageSquare className="w-8 h-8 mx-auto opacity-40" />
              <p className="text-xs font-medium">
                {filter === 'all' 
                  ? 'No comments yet. Add a comment or question below!'
                  : `No ${filter} comments found.`}
              </p>
            </div>
          ) : (
            filteredComments.map((comment) => {
              const isResolved = comment.status === 'resolved' || !!comment.resolved;
              const canDelete = isLeader || (currentUser?.id && comment.authorId === currentUser.id);

              return (
                <div 
                  key={comment.id}
                  className={`border rounded-xl p-3.5 space-y-2 transition shadow-2xs ${
                    isResolved 
                      ? 'bg-slate-50/60 dark:bg-slate-900/40 border-slate-200/70 dark:border-slate-800 opacity-80'
                      : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-950 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-bold text-xs flex items-center justify-center">
                        {comment.authorName ? comment.authorName.charAt(0).toUpperCase() : '?'}
                      </div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {comment.authorName}
                        {currentUser?.id && comment.authorId === currentUser.id && (
                          <span className="text-[10px] text-slate-400 font-normal ml-1">(You)</span>
                        )}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {formatTimestamp(comment.createdAt)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {/* Resolve / Re-open Toggle */}
                      <button
                        type="button"
                        onClick={() => onToggleResolveComment(comment.id)}
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border flex items-center gap-1 transition cursor-pointer ${
                          isResolved 
                            ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
                            : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-400 hover:text-emerald-600'
                        }`}
                        title={isResolved ? "Click to Re-open discussion" : "Click to mark as Resolved"}
                      >
                        {isResolved ? (
                          <>
                            <Check className="w-3 h-3 stroke-[3]" /> Resolved
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3 h-3" /> Mark Resolved
                          </>
                        )}
                      </button>

                      {/* Delete comment */}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDeleteComment(comment.id)}
                          className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-1 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
                          title="Delete comment"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quoted Sentence / Context (if this comment was made on a specific sentence or context) */}
                  {comment.quotedContext && (
                    <div className="bg-indigo-50/70 dark:bg-indigo-950/40 border-l-2 border-indigo-500 px-3 py-1.5 rounded-r-lg text-xs text-slate-700 dark:text-slate-300 italic mb-2 flex items-start gap-2">
                      <span className="text-indigo-500 font-bold select-none text-sm leading-none shrink-0">❝</span>
                      <span className="line-clamp-3 leading-relaxed">{comment.quotedContext}</span>
                    </div>
                  )}

                  {/* Comment Text */}
                  <p className={`text-xs whitespace-pre-line leading-relaxed ${
                    isResolved ? 'text-slate-500 dark:text-slate-400 line-through' : 'text-slate-800 dark:text-slate-100 font-normal'
                  }`}>
                    {comment.text}
                  </p>

                  {/* Resolution note */}
                  {isResolved && comment.resolvedBy && (
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400 italic pt-1 border-t border-slate-100 dark:border-slate-800">
                      Resolved by {comment.resolvedBy} on {formatTimestamp(comment.resolvedAt)}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Comment Input Footer */}
        <form onSubmit={handleSubmit} className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90 space-y-2">
          <div className="flex items-center gap-2">
            <textarea
              rows={2}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Write a review comment or verification question... (Enter to submit)"
              className="flex-1 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-indigo-500 resize-none shadow-2xs"
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              className="px-3.5 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 shadow-xs cursor-pointer shrink-0"
              title="Post comment"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <div className="text-[10px] text-slate-400 px-1">
            <span>Press <kbd className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[9px]">Enter</kbd> to submit, <kbd className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[9px]">Shift+Enter</kbd> for new line</span>
          </div>
        </form>
      </div>
    </div>
  );
}
