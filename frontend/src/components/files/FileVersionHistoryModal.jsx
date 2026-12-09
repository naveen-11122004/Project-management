import React from 'react';
import { X, Download, Clock, User, FileIcon, Eye } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { formatFileSize, canPreviewFile } from '../../utils/fileConfig';
import { formatDate } from '../../utils/dateUtils';
import { toast } from 'sonner';








export const FileVersionHistoryModal = ({
  isOpen,
  versionGroupId,
  onClose
}) => {
  const { fileRecords, users } = useAppStore();

  if (!isOpen || !versionGroupId) return null;

  const versions = fileRecords.
  filter((fr) => fr.versionGroupId === versionGroupId && !fr.isDeleted).
  sort((a, b) => b.version - a.version);

  if (versions.length === 0) return null;

  const firstVersion = versions[versions.length - 1];
  const isPreviewable = versions.length > 0 && canPreviewFile(versions[0].mimeType);

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 bg-[#001d35]/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", {
      className: "bg-white rounded-3xl border border-[#e0e2ec] shadow-modal w-full max-w-lg overflow-hidden animate-scale-in",
      onClick: (e) => e.stopPropagation() }, /*#__PURE__*/


    React.createElement("div", { className: "flex items-center justify-between px-6 py-4 border-b border-[#f1f3f4]" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-[#1a1d23]" }, "Version History"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#9ca3af] mt-0.5" }, firstVersion?.originalFileName)
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onClose,
      className: "p-1.5 rounded-full hover:bg-slate-100 text-[#747775] transition-colors" }, /*#__PURE__*/

    React.createElement(X, { className: "w-4 h-4" })
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "p-4 max-h-[400px] overflow-y-auto scrollbar-thin space-y-2" },
    versions.map((version, idx) => {
      const uploader = users.find((u) => u.id === version.uploadedById);
      const canPreviewVersion = canPreviewFile(version.mimeType);
      return (/*#__PURE__*/
        React.createElement("div", {
          key: version.id,
          className: `flex items-center gap-3 p-3 rounded-xl border transition-colors ${
          version.isLatestVersion ?
          'bg-[#f0fdfa] border-[#99f6e4]' :
          'bg-white border-slate-100'}` }, /*#__PURE__*/


        React.createElement("div", { className: "w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0" }, /*#__PURE__*/
        React.createElement(FileIcon, { className: "w-4 h-4 text-slate-500" })
        ), /*#__PURE__*/
        React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
        React.createElement("span", { className: "text-sm font-semibold text-slate-800" }, "Version ",
        version.version
        ),
        version.isLatestVersion && /*#__PURE__*/
        React.createElement("span", { className: "badge-teal text-[9px] px-1.5 py-0.5" }, "latest"),

        idx === versions.length - 1 && !version.isLatestVersion && /*#__PURE__*/
        React.createElement("span", { className: "badge-gray text-[9px] px-1.5 py-0.5" }, "original")

        ), /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-3 mt-0.5" }, /*#__PURE__*/
        React.createElement("span", { className: "text-[11px] text-slate-400 flex items-center gap-1" }, /*#__PURE__*/
        React.createElement(User, { className: "w-3 h-3" }), " ", uploader?.name || 'Unknown'
        ), /*#__PURE__*/
        React.createElement("span", { className: "text-[11px] text-slate-400 flex items-center gap-1" }, /*#__PURE__*/
        React.createElement(Clock, { className: "w-3 h-3" }), " ", formatDate(version.createdAt)
        ), /*#__PURE__*/
        React.createElement("span", { className: "text-[11px] text-slate-400" }, formatFileSize(version.fileSize))
        )
        ), /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1" },
        canPreviewVersion && /*#__PURE__*/
        React.createElement("button", {
          onClick: () => {
            toast.info(`Previewing version ${version.version} of "${version.fileName}"`);
          },
          className: "p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors",
          title: "Preview this version" }, /*#__PURE__*/

        React.createElement(Eye, { className: "w-3.5 h-3.5" })
        ), /*#__PURE__*/

        React.createElement("button", {
          onClick: () => {
            toast.success(`Downloading version ${version.version}...`);
          },
          className: "p-1.5 rounded-lg text-slate-400 hover:text-[#0d9488] hover:bg-[#f0fdfa] transition-colors",
          title: "Download this version" }, /*#__PURE__*/

        React.createElement(Download, { className: "w-3.5 h-3.5" })
        )
        )
        ));

    })
    ), /*#__PURE__*/


    React.createElement("div", { className: "px-6 py-3 border-t border-[#f1f3f4] bg-[#f8fafd]" }, /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] text-slate-400 text-center" },
    versions.length, " version", versions.length !== 1 ? 's' : '', " available"
    )
    )
    )
    ));

};