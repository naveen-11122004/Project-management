import React, { useState } from 'react';
import { X, Download, FileText, FileSpreadsheet, Check } from 'lucide-react';
import { toast } from 'sonner';
import { exportProjectToExcel } from '../../utils/excelExport';
import { exportProjectToPdf } from '../../utils/pdfExport';

export const ExportProjectModal = ({
  project,
  tasks = [],
  sprints = [],
  pis = [],
  users = [],
  isOpen,
  onClose
}) => {
  const [format, setFormat] = useState('excel'); // 'excel' | 'pdf'
  const [isExporting, setIsExporting] = useState(false);

  if (!isOpen || !project) return null;

  const projectTasks = tasks.filter((t) => t.projectId === project.id);
  const projectSprints = sprints.filter((s) => s.projectId === project.id);

  const handleDownload = () => {
    try {
      setIsExporting(true);
      const options = {
        includeSprints: true,
        includeAcceptanceCriteria: true
      };

      if (format === 'excel') {
        const filename = exportProjectToExcel({
          project,
          tasks: projectTasks,
          sprints: projectSprints,
          pis,
          users,
          options
        });
        toast.success(`Downloaded: ${filename}`);
      } else {
        const filename = exportProjectToPdf({
          project,
          tasks: projectTasks,
          sprints: projectSprints,
          pis,
          users,
          options
        });
        toast.success(`Downloaded: ${filename}`);
      }

      setTimeout(() => {
        setIsExporting(false);
        onClose();
      }, 400);
    } catch (err) {
      console.error('Export failed:', err);
      toast.error('Failed to export project: ' + (err.message || 'Unknown error'));
      setIsExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <Download className="w-4 h-4 text-teal-600" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 leading-snug truncate">Export Project</h2>
              <p className="text-xs text-slate-500 truncate">
                {project.name} {project.key ? `(${project.key})` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Format Selector Body */}
        <div className="p-5 space-y-3">
          <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Choose Format
          </span>

          <div className="grid grid-cols-2 gap-3">
            {/* Option 1: Excel */}
            <button
              type="button"
              onClick={() => setFormat('excel')}
              className={`relative p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col items-start gap-2.5 ${
                format === 'excel'
                  ? 'border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600'
                  : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
              }`}
            >
              <div className="w-full flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                </div>
                {format === 'excel' && (
                  <div className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                )}
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">Excel Spreadsheet</div>
                <div className="text-[11px] text-slate-500 font-medium">.xlsx workbook</div>
              </div>
            </button>

            {/* Option 2: PDF */}
            <button
              type="button"
              onClick={() => setFormat('pdf')}
              className={`relative p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col items-start gap-2.5 ${
                format === 'pdf'
                  ? 'border-rose-600 bg-rose-50/40 ring-1 ring-rose-600'
                  : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
              }`}
            >
              <div className="w-full flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
                  <FileText className="w-3.5 h-3.5" />
                </div>
                {format === 'pdf' && (
                  <div className="w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                )}
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">PDF Document</div>
                <div className="text-[11px] text-slate-500 font-medium">.pdf report</div>
              </div>
            </button>
          </div>
        </div>

        {/* Clean Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-100 bg-slate-50/60">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200/50 rounded-lg transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleDownload}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white rounded-lg shadow-2xs transition cursor-pointer ${
              format === 'excel'
                ? 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800'
                : 'bg-rose-600 hover:bg-rose-700 active:bg-rose-800'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? 'Exporting...' : `Download ${format === 'excel' ? 'Excel' : 'PDF'}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
