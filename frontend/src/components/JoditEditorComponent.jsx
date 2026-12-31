import React, { useMemo, useRef, useEffect, useState, useCallback } from 'react';
import { createPortal, flushSync } from 'react-dom';
import JoditEditor from 'jodit-react';
import 'jodit/es5/jodit.min.css';
import { ArrowLeft, Minimize2 } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

// Save after a short pause in typing, and at least this often during non-stop typing
const AUTO_SAVE_PAUSE_MS = 2000;
const AUTO_SAVE_MAX_WAIT_MS = 15000;

// Put a new image in its own captioned figure, below the paragraph or figure the cursor is in.
// The editor's default adds it at the cursor, which can break a figure that is already there.
const insertImageAsFigure = (jodit, image, sectionNumber) => {
  const root = jodit.editor;
  const doc = root.ownerDocument;
  const src = typeof image === 'string' ? image : image.getAttribute('src');
  const figNum = `${sectionNumber}.${root.querySelectorAll('img').length + 1}`;

  const figure = doc.createElement('figure');
  figure.className = 'srs-figure';
  figure.setAttribute('data-figure-num', `Figure ${figNum}`);
  figure.setAttribute('style', 'text-align: center; margin: 24px 0; page-break-inside: avoid;');
  const img = doc.createElement('img');
  img.setAttribute('src', src);
  img.setAttribute('style', 'max-width: 95%; max-height: 480px; height: auto; display: inline-block;');
  const figcaption = doc.createElement('figcaption');
  figcaption.setAttribute('style', 'margin-top: 10px; font-size: 10.5pt; font-weight: bold; color: inherit; font-style: italic;');
  figcaption.textContent = `Figure ${figNum}. Image Caption (Click to edit)`;
  figure.append(img, figcaption);

  const selection = doc.getSelection();
  let block = selection?.rangeCount ? selection.getRangeAt(0).startContainer : null;
  if (block && block !== root && root.contains(block)) {
    while (block.parentNode !== root) block = block.parentNode;
    block.after(figure);
  } else {
    root.append(figure);
  }

  let nextLine = figure.nextElementSibling;
  if (nextLine?.tagName !== 'P') {
    nextLine = doc.createElement('p');
    nextLine.append(doc.createElement('br'));
    figure.after(nextLine);
  }
  jodit.s.focus();
  jodit.s.setCursorIn(nextLine, true);
  jodit.synchronizeValues();
};

export default function JoditEditorComponent({ value, onChange, placeholder, onTextSelect, readOnly = false, sectionId }) {
  const editor = useRef(null);
  const wrapperRef = useRef(null);
  const pushedHistoryRef = useRef(false);
  const [isFullsize, setIsFullsize] = useState(false);
  const { isDark } = useTheme();
  const sectionNumberRef = useRef('');
  useEffect(() => {
    sectionNumberRef.current = String(sectionId || '').split('|').pop();
  }, [sectionId]);

  const config = useMemo(() => ({
    readonly: readOnly,
    placeholder: placeholder || 'Start typing...',
    defaultMode: '1',
    statusbar: true,
    showWordsCounter: true,
    showCharsCounter: true,
    height: 380,
    theme: isDark ? 'dark' : 'default',
    askBeforePasteHTML: false,
    askBeforePasteFromWord: false,
    uploader: {
      insertImageAsBase64URI: true,
      imagesExtensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'],
      // Images are kept inside the document, so any file that reaches this step is not supported
      customUploadFunction: async () => ({
        success: false,
        data: { messages: ['This file cannot be added. Please choose a PNG, JPG, GIF, WebP or SVG image.'] }
      })
    },
    events: {
      afterInit: (jodit) => {
        jodit.s.insertImage = (image) => insertImageAsFigure(jodit, image, sectionNumberRef.current);
      }
    },
    buttons: [
      'bold', 'italic', 'underline', 'strikethrough', '|',
      'ul', 'ol', '|',
      'outdent', 'indent', '|',
      'font', 'fontsize', 'brush', 'paragraph', '|',
      'table', 'link', 'image', '|',
      'align', 'undo', 'redo', '|',
      'hr', 'eraser', 'fullsize', 'source'
    ]
  }), [placeholder, isDark, readOnly]);

  const autoSaveRef = useRef({ timer: null, since: 0 });
  const latestRef = useRef({ value, onChange });
  useEffect(() => {
    latestRef.current = { value, onChange };
  });

  const cancelAutoSave = useCallback(() => {
    clearTimeout(autoSaveRef.current.timer);
    autoSaveRef.current = { timer: null, since: 0 };
  }, []);

  // Never carry a waiting save over to another section or into read-only mode
  useEffect(() => cancelAutoSave, [sectionId, readOnly, cancelAutoSave]);

  const scheduleAutoSave = () => {
    // Text loaded by the app also counts as a change, so only react while the user is in the editor
    if (readOnly || !wrapperRef.current?.contains(document.activeElement)) return;
    const pending = autoSaveRef.current;
    if (!pending.since) pending.since = Date.now();
    clearTimeout(pending.timer);
    const delay = Math.min(AUTO_SAVE_PAUSE_MS, Math.max(0, pending.since + AUTO_SAVE_MAX_WAIT_MS - Date.now()));
    pending.timer = setTimeout(() => {
      cancelAutoSave();
      const text = editor.current?.value;
      const latest = latestRef.current;
      if (typeof text !== 'string' || text === (latest.value || '')) return;
      // Update in one step: a letter typed halfway would make the editor reset its text and cursor
      flushSync(() => latest.onChange?.(text, { autoSave: true }));
    }, delay);
  };

  useEffect(() => {
    const handleSelectionChange = () => {
      const selection = window.getSelection();
      if (!selection) return;
      const text = selection.toString().trim();

      if (wrapperRef.current && selection.anchorNode) {
        const isInsideEditor = wrapperRef.current.contains(selection.anchorNode);
        if (isInsideEditor) {
          if (text) {
            let coords = null;
            try {
              if (selection.rangeCount > 0) {
                const range = selection.getRangeAt(0);
                const rect = range.getBoundingClientRect();
                if (rect && (rect.width > 0 || rect.height > 0)) {
                  coords = {
                    top: rect.top,
                    right: rect.right,
                    bottom: rect.bottom,
                    left: rect.left,
                    width: rect.width,
                    height: rect.height
                  };
                }
              }
            } catch {
              /* ignore selection rect error */
            }
            if (onTextSelect) onTextSelect(text, coords);
          }
        }
      }
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, [onTextSelect]);

  // Intercept Tab and Shift+Tab inside the editor to allow nesting and un-nesting lists easily
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Tab') {
        const selection = window.getSelection();
        if (!selection || !selection.anchorNode) return;
        
        if (!wrapper.contains(selection.anchorNode)) return;

        e.preventDefault();
        e.stopPropagation();

        if (e.shiftKey) {
          document.execCommand('outdent', false, null);
        } else {
          document.execCommand('indent', false, null);
        }

        const wysiwygEl = wrapper.querySelector('.jodit-wysiwyg');
        if (wysiwygEl && onChange) {
          onChange(wysiwygEl.innerHTML);
        }
      }
    };

    wrapper.addEventListener('keydown', handleKeyDown, true);
    return () => wrapper.removeEventListener('keydown', handleKeyDown, true);
  }, [onChange]);

  const exitFullsize = useCallback(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const container = wrapper.querySelector('.jodit-container.jodit_fullsize');
    if (!container) return;
    const toggleBtn = wrapper.querySelector('.jodit-toolbar-button_fullsize button, .jodit-ui-button[data-ref="fullsize"]');
    if (toggleBtn) {
      toggleBtn.click();
    } else {
      container.classList.remove('jodit_fullsize');
      setIsFullsize(false);
    }
  }, []);

  // Track Jodit fullsize toggle so users get Esc key, visible Exit button, and safe Browser Back
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const syncFullsizeState = () => {
      const active = Boolean(wrapper.querySelector('.jodit-container.jodit_fullsize'));
      setIsFullsize(active);
    };
    const observer = new MutationObserver(syncFullsizeState);
    observer.observe(wrapper, { attributes: true, attributeFilter: ['class'], subtree: true });
    syncFullsizeState();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isFullsize) {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        if (window.history.state?.joditFullsize) {
          window.history.back();
        }
      }
      return;
    }

    if (!window.history.state?.joditFullsize) {
      window.history.pushState({ ...(window.history.state || {}), joditFullsize: true }, '');
      pushedHistoryRef.current = true;
    }

    const handleEsc = (e) => {
      if (e.key === 'Escape' || (e.metaKey && e.key === '.')) {
        e.preventDefault();
        exitFullsize();
      }
    };
    const handlePopState = () => {
      pushedHistoryRef.current = false;
      exitFullsize();
    };

    window.addEventListener('keydown', handleEsc);
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('keydown', handleEsc);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isFullsize, exitFullsize]);

  return (
    <div 
      ref={wrapperRef}
      className="jodit-editor-wrapper border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-white dark:bg-slate-900 focus-within:border-indigo-400 focus-within:ring-1 focus-within:ring-indigo-100 dark:focus-within:ring-indigo-900 transition-all"
    >
      <JoditEditor
        key={isDark ? 'jodit-dark' : 'jodit-light'}
        ref={editor}
        value={value || ''}
        config={config}
        onChange={scheduleAutoSave}
        onBlur={(newContent) => {
          cancelAutoSave();
          if (onChange) {
            onChange(newContent);
          }
        }}
      />
      {isFullsize && createPortal(
        <div
          className="fixed top-0 left-0 right-0 h-11 z-[1000000] flex items-center justify-between px-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 shadow-sm"
          role="region"
          aria-label="Fullscreen editor header"
        >
          <button
            type="button"
            onClick={exitFullsize}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition cursor-pointer"
            title="Back to Section Editor (Esc)"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Section</span>
          </button>
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="hidden sm:inline font-medium">Fullscreen Editor</span>
            <button
              type="button"
              onClick={exitFullsize}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Exit Fullscreen (Esc)"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exit (Esc)</span>
            </button>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

