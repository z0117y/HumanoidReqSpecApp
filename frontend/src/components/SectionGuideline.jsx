import React, { useState } from 'react';
import { Info, BookOpen, ChevronDown } from 'lucide-react';
import { guidelineFigures, guidelineTables } from '../utils/guidelineExamples';

const TOKEN = /\[\[(figure|table):([\d.]+)\]\]/;
// Longer instructions show only their first part until the user opens them
const SHORT_LIMIT = 900;
const CITATION = /\([^()]*\b(?:19|20)\d{2}[a-z]?\)/;

function ExampleTable({ number, table }) {
  const cell = 'border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 align-top text-left whitespace-pre-line';
  return (
    <details open={Boolean(table.open)} className="rounded-xl border border-indigo-200/70 dark:border-indigo-800/70 bg-white dark:bg-slate-900">
      <summary className="cursor-pointer px-3 py-2 font-semibold text-indigo-800 dark:text-indigo-200">
        Table {number}. {table.caption}
      </summary>
      <div className="overflow-auto max-h-80 custom-scrollbar px-3 pb-3">
        <table className="w-full min-w-[560px] border-collapse text-[11px] text-slate-700 dark:text-slate-200">
          {table.head && (
            <thead className="bg-slate-100 dark:bg-slate-800">
              <tr>{table.head.map((h) => <th key={h.text || h} colSpan={h.span} className={`${cell} font-bold`}>{h.text || h}</th>)}</tr>
            </thead>
          )}
          <tbody>
            {table.rows.map((row, r) => (
              <tr key={r}>
                {row.map((value, c) => (
                  <td key={c} className={`${cell} ${!table.head && c === 0 ? 'font-semibold w-44' : ''}`}>{value}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {table.note && <p className="mt-2 mb-0">{table.note}</p>}
      </div>
    </details>
  );
}

function ExampleFigure({ number, figure }) {
  return (
    <details className="rounded-xl border border-indigo-200/70 dark:border-indigo-800/70 bg-white dark:bg-slate-900">
      <summary className="cursor-pointer px-3 py-2 font-semibold text-indigo-800 dark:text-indigo-200">
        Figure {number}. {figure.caption}
      </summary>
      <div className="px-3 pb-3">
        <img src={figure.src} alt={figure.caption} loading="lazy" className="mx-auto max-w-full max-h-[640px] rounded-lg bg-white" />
      </div>
    </details>
  );
}

// Shows the template instruction of a section, with its figures and example tables
export default function SectionGuideline({ text, onOpenReferences }) {
  const [expanded, setExpanded] = useState(false);
  if (!text) return null;

  const isLong = text.length > 600 || TOKEN.test(text);
  const canCollapse = text.replace(/\[\[.*?\]\]/g, '').length > SHORT_LIMIT;
  const shownText = canCollapse && !expanded ? text.split('\n\n')[0] : text;
  const parts = shownText.split(/(\[\[(?:figure|table):[\d.]+\]\])/).map((p) => p.trim()).filter(Boolean);

  return (
    <div data-testid="section-guideline" className={`${isLong && (expanded || !canCollapse) ? 'items-start' : 'items-center'} bg-indigo-50/60 dark:bg-indigo-950/50 border border-indigo-200/70 dark:border-indigo-800/70 rounded-2xl py-2.5 px-4 flex gap-3.5 text-xs text-indigo-950 dark:text-indigo-100 leading-relaxed shadow-xs`}>
      <div className="p-2 bg-indigo-100 dark:bg-indigo-900/80 border border-indigo-200 dark:border-indigo-700 rounded-xl text-indigo-700 dark:text-indigo-300 shadow-2xs flex items-center justify-center shrink-0">
        <Info className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0 flex flex-col items-stretch gap-2.5">
        {parts.map((part, i) => {
          const token = part.match(TOKEN);
          if (token?.[1] === 'figure' && guidelineFigures[token[2]]) {
            return <ExampleFigure key={i} number={token[2]} figure={guidelineFigures[token[2]]} />;
          }
          if (token?.[1] === 'table' && guidelineTables[token[2]]) {
            return <ExampleTable key={i} number={token[2]} table={guidelineTables[token[2]]} />;
          }
          return (
            <p key={i} className="font-normal text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed text-xs m-0">{part}</p>
          );
        })}
        {onOpenReferences && CITATION.test(shownText) && (
          <button
            type="button"
            onClick={onOpenReferences}
            className="self-start inline-flex items-center gap-1.5 font-semibold text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" /> View references
          </button>
        )}
      </div>
      {canCollapse && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={expanded ? 'Show less of the instruction' : 'Show the full instruction'}
          title={expanded ? 'Show less' : 'Show more'}
          onClick={() => setExpanded(!expanded)}
          className="shrink-0 self-start p-2 rounded-lg text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/80 cursor-pointer"
        >
          <ChevronDown className={`w-5 h-5 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </button>
      )}
    </div>
  );
}
