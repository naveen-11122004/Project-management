import React from 'react';
import {
  X, Download, ExternalLink, FileText, HardDrive, User,
  Calendar, ShieldCheck, Image as ImageIcon, Layers } from
'lucide-react';
import { formatBytes, getCategoryBadge } from '../../utils/storageUtils';

import { Avatar } from './Avatar';
import { formatDate } from '../../utils/dateUtils';









export const FilePreviewModal = ({
  isOpen,
  onClose,
  attachment,
  uploader,
  taskTitle
}) => {
  if (!isOpen || !attachment) return null;

  const isImage =
  attachment.mimeType.startsWith('image/') ||
  /\.(png|jpe?g|gif|webp|svg)$/i.test(attachment.fileName);

  const isCloudLink = attachment.source === 'CLOUD_LINK';
  const badge = getCategoryBadge(attachment.category);

  const handleDownload = () => {
    if (isCloudLink) {
      window.open(attachment.fileUrl, '_blank');
      return;
    }

    const a = document.createElement('a');
    a.href = attachment.fileUrl;
    a.download = attachment.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-2xl shadow-2xl border border-slate-200/80 max-w-3xl w-full overflow-hidden flex flex-col max-h-[90vh]" }, /*#__PURE__*/

    React.createElement("div", { className: "p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3 overflow-hidden" }, /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shrink-0" },
    isImage ? /*#__PURE__*/React.createElement(ImageIcon, { className: "w-5 h-5" }) : /*#__PURE__*/React.createElement(FileText, { className: "w-5 h-5" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "truncate" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("h2", { className: "text-base font-bold text-slate-800 truncate" },
    attachment.fileName
    ), /*#__PURE__*/
    React.createElement("span", { className: `text-[11px] font-bold px-2 py-0.5 rounded-full border ${badge.bg} ${badge.text} shrink-0` },
    badge.label
    )
    ),
    taskTitle && /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 truncate" }, "Attached to: ", /*#__PURE__*/
    React.createElement("span", { className: "font-semibold text-slate-700" }, taskTitle)
    )

    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("button", {
      onClick: handleDownload,
      className: "btn-secondary py-1.5 px-3 text-xs flex items-center gap-1.5" },

    isCloudLink ? /*#__PURE__*/
    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(ExternalLink, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Open Resource")
    ) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(Download, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Download")
    )

    ), /*#__PURE__*/
    React.createElement("button", {
      onClick: onClose,
      className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors" }, /*#__PURE__*/

    React.createElement(X, { className: "w-5 h-5" })
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex-1 overflow-y-auto p-6 bg-slate-950/5 flex flex-col items-center justify-center min-h-[300px]" },
    isImage ? /*#__PURE__*/
    React.createElement("div", { className: "rounded-xl overflow-hidden shadow-lg border border-slate-200/80 bg-white max-h-[480px] max-w-full flex items-center justify-center" }, /*#__PURE__*/
    React.createElement("img", {
      src: attachment.fileUrl,
      alt: attachment.fileName,
      className: "max-h-[480px] max-w-full object-contain" }
    )
    ) :
    isCloudLink ? /*#__PURE__*/
    React.createElement("div", { className: "card p-8 text-center max-w-md bg-white border border-purple-100 shadow-md" }, /*#__PURE__*/
    React.createElement("div", { className: "w-16 h-16 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto mb-4 border border-purple-100" }, /*#__PURE__*/
    React.createElement(ExternalLink, { className: "w-8 h-8" })
    ), /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-slate-900 mb-1" }, "External Cloud Asset"

    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mb-5" }, "This deliverable is hosted externally on",
    ' ', /*#__PURE__*/
    React.createElement("span", { className: "font-semibold text-purple-700" },
    attachment.externalProvider || 'Cloud Storage'
    ), ". It consumes 0 MB of your account quota."

    ), /*#__PURE__*/
    React.createElement("a", {
      href: attachment.fileUrl,
      target: "_blank",
      rel: "noreferrer",
      className: "btn-primary py-2 px-4 text-xs inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-700 border-purple-600" }, /*#__PURE__*/

    React.createElement(ExternalLink, { className: "w-4 h-4" }), /*#__PURE__*/
    React.createElement("span", null, "Open in ", attachment.externalProvider || 'Browser')
    )
    ) : /*#__PURE__*/

    React.createElement("div", { className: "card p-8 text-center max-w-md bg-white border border-slate-200 shadow-md" }, /*#__PURE__*/
    React.createElement("div", { className: "w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4 border border-blue-100" }, /*#__PURE__*/
    React.createElement(FileText, { className: "w-8 h-8" })
    ), /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-slate-900 mb-1" },
    attachment.fileName
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mb-2" }, "Format: ",
    attachment.mimeType, " • Size: ", formatBytes(attachment.fileSize)
    ),
    attachment.description && /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100 mb-5 italic" }, "\"",
    attachment.description, "\""
    ), /*#__PURE__*/

    React.createElement("button", {
      onClick: handleDownload,
      className: "btn-primary py-2 px-4 text-xs inline-flex items-center gap-2" }, /*#__PURE__*/

    React.createElement(Download, { className: "w-4 h-4" }), /*#__PURE__*/
    React.createElement("span", null, "Download Attachment")
    )
    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "p-4 bg-white border-t border-slate-100 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-4" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-4 flex-wrap" },
    uploader && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Avatar, { name: uploader.name, color: uploader.avatarColor, size: "xs" }), /*#__PURE__*/
    React.createElement("span", null, "Uploaded by ", /*#__PURE__*/
    React.createElement("strong", { className: "text-slate-800" }, uploader.name)
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-1 text-slate-500" }, /*#__PURE__*/
    React.createElement(Calendar, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, formatDate(attachment.createdAt))
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1 text-slate-500" }, /*#__PURE__*/
    React.createElement(Layers, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null,
    attachment.source === 'CLOUD_LINK' ?
    'Cloud Linked (0 B)' :
    formatBytes(attachment.fileSize)
    )
    )
    ),

    attachment.storageKey && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 font-mono text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200/60" }, /*#__PURE__*/
    React.createElement(HardDrive, { className: "w-3 h-3 text-blue-500" }), /*#__PURE__*/
    React.createElement("span", { className: "truncate max-w-[280px]" }, attachment.storageKey)
    )

    )
    )
    ));

};