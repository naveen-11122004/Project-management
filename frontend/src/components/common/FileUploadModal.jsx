import React, { useState, useRef } from 'react';
import {
  X, UploadCloud, Link2, File, CheckCircle2, AlertTriangle,
  HardDrive, ShieldAlert, Sparkles, ExternalLink, Loader2 } from
'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import {
  formatBytes,
  generateObjectStorageKey,
  detectCloudProvider,
  validateUploadQuota,
  getCategoryBadge } from
'../../utils/storageUtils';

import { toast } from 'sonner';









export const FileUploadModal = ({
  isOpen,
  onClose,
  taskId,
  projectId,
  onUploadSuccess
}) => {
  const { currentUser } = useAuthStore();
  const {
    organization,
    uploadTaskAttachment,
    getOrganizationStorageStats,
    getUserStorageUsed
  } = useAppStore();

  const [activeTab, setActiveTab] = useState('DIRECT_UPLOAD');
  const [category, setCategory] = useState('DELIVERABLE');
  const [description, setDescription] = useState('');

  // Direct Upload State
  const [selectedFile, setSelectedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef(null);

  // Cloud Link State
  const [cloudUrl, setCloudUrl] = useState('');
  const [cloudTitle, setCloudTitle] = useState('');

  if (!isOpen || !currentUser) return null;

  const orgStats = getOrganizationStorageStats();
  const userUsedBytes = getUserStorageUsed(currentUser.id);
  const userQuotaPercent = Math.min(
    100,
    Math.round(userUsedBytes / orgStats.perUserLimitBytes * 100)
  );

  const resetForm = () => {
    setSelectedFile(null);
    setCloudUrl('');
    setCloudTitle('');
    setDescription('');
    setUploadProgress(0);
    setIsUploading(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
    }
  };

  // Direct upload submit
  const handleDirectUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error('Please select a file to upload');
      return;
    }

    // Client-side guardrail pre-check
    const validation = validateUploadQuota({
      fileSizeBytes: selectedFile.size,
      currentOrgUsedBytes: orgStats.usedBytes,
      orgLimitBytes: orgStats.limitBytes,
      currentUserUsedBytes: userUsedBytes,
      userLimitBytes: orgStats.perUserLimitBytes,
      maxFileSizeBytes: orgStats.maxFileSizeBytes
    });

    if (!validation.allowed) {
      toast.error(validation.reason || 'Storage quota limit exceeded');
      return;
    }

    setIsUploading(true);
    setUploadProgress(15);

    // Simulate presigned S3 direct-upload with progress
    const interval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 90) {
          clearInterval(interval);
          return 90;
        }
        return prev + 25;
      });
    }, 120);

    setTimeout(() => {
      clearInterval(interval);
      setUploadProgress(100);

      // Create object storage decoupled S3 key
      const tempId = `${Date.now()}`;
      const storageKey = generateObjectStorageKey(
        organization.id,
        projectId,
        tempId,
        selectedFile.name
      );

      // Create blob URL for inline previewing
      const fileUrl = URL.createObjectURL(selectedFile);

      const res = uploadTaskAttachment(taskId, {
        userId: currentUser.id,
        fileName: selectedFile.name,
        fileUrl,
        fileSize: selectedFile.size,
        mimeType: selectedFile.type || 'application/octet-stream',
        storageKey,
        source: 'DIRECT_UPLOAD',
        category,
        version: 1,
        description: description.trim() || undefined
      });

      setIsUploading(false);

      if (res.success && res.attachment) {
        toast.success(`Attached "${selectedFile.name}" successfully!`);
        if (onUploadSuccess) onUploadSuccess(res.attachment);
        handleClose();
      } else {
        toast.error(res.error || 'Failed to attach file');
      }
    }, 700);
  };

  // Cloud Link submit
  const handleCloudLinkSubmit = (e) => {
    e.preventDefault();
    if (!cloudUrl.trim()) {
      toast.error('Please enter a valid URL');
      return;
    }

    const provider = detectCloudProvider(cloudUrl);
    const fileName =
    cloudTitle.trim() || (
    provider !== 'OTHER' ? `${provider.replace(/_/g, ' ')} Asset` : 'External Cloud Asset');

    const res = uploadTaskAttachment(taskId, {
      userId: currentUser.id,
      fileName,
      fileUrl: cloudUrl.trim(),
      fileSize: 0, // Cloud links consume 0 bytes of local storage!
      mimeType: 'text/uri-list',
      source: 'CLOUD_LINK',
      category,
      externalProvider: provider,
      description: description.trim() || undefined
    });

    if (res.success && res.attachment) {
      toast.success(`Linked "${fileName}" (0 bytes storage consumed)!`);
      if (onUploadSuccess) onUploadSuccess(res.attachment);
      handleClose();
    } else {
      toast.error(res.error || 'Failed to attach link');
    }
  };

  // Pre-validate selected file for inline warning
  const fileValidationError = selectedFile ?
  validateUploadQuota({
    fileSizeBytes: selectedFile.size,
    currentOrgUsedBytes: orgStats.usedBytes,
    orgLimitBytes: orgStats.limitBytes,
    currentUserUsedBytes: userUsedBytes,
    userLimitBytes: orgStats.perUserLimitBytes,
    maxFileSizeBytes: orgStats.maxFileSizeBytes
  }) :
  null;

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-2xl shadow-2xl border border-slate-200/80 max-w-lg w-full overflow-hidden flex flex-col max-h-[92vh]" }, /*#__PURE__*/

    React.createElement("div", { className: "p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100" }, /*#__PURE__*/
    React.createElement(UploadCloud, { className: "w-5 h-5" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-base font-bold text-slate-800" }, "Add Task Asset"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500" }, "Upload direct files or attach zero-footprint cloud links"

    )
    )
    ), /*#__PURE__*/
    React.createElement("button", {
      onClick: handleClose,
      className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors" }, /*#__PURE__*/

    React.createElement(X, { className: "w-5 h-5" })
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "bg-slate-900 text-slate-200 px-5 py-3 text-xs flex items-center justify-between gap-4 border-b border-slate-800" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(HardDrive, { className: "w-4 h-4 text-blue-400 shrink-0" }), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("span", { className: "font-medium text-slate-300" }, "Your Storage Quota: "), /*#__PURE__*/
    React.createElement("span", { className: "font-bold text-white" },
    formatBytes(userUsedBytes), " / ", formatBytes(orgStats.perUserLimitBytes)
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-400 ml-1" }, "(", userQuotaPercent, "% used)")
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "hidden sm:flex items-center gap-1.5 bg-slate-800 px-2 py-0.5 rounded text-[11px] text-blue-300 border border-slate-700" }, /*#__PURE__*/
    React.createElement("span", null, "Cap: ", formatBytes(orgStats.maxFileSizeBytes), "/file")
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex border-b border-slate-200 bg-slate-100/60 p-1.5 gap-1.5" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setActiveTab('DIRECT_UPLOAD'),
      className: `flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
      activeTab === 'DIRECT_UPLOAD' ?
      'bg-white text-blue-700 shadow-xs border border-slate-200/60' :
      'text-slate-600 hover:text-slate-900'}` }, /*#__PURE__*/


    React.createElement(UploadCloud, { className: "w-4 h-4 text-blue-600" }), /*#__PURE__*/
    React.createElement("span", null, "Direct S3/R2 Upload")
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setActiveTab('CLOUD_LINK'),
      className: `flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
      activeTab === 'CLOUD_LINK' ?
      'bg-white text-purple-700 shadow-xs border border-slate-200/60' :
      'text-slate-600 hover:text-slate-900'}` }, /*#__PURE__*/


    React.createElement(Link2, { className: "w-4 h-4 text-purple-600" }), /*#__PURE__*/
    React.createElement("span", null, "Cloud Storage Link"), /*#__PURE__*/
    React.createElement("span", { className: "bg-emerald-100 text-emerald-800 font-semibold text-[10px] px-1.5 py-0.2 rounded-full" }, "0 bytes"

    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "p-5 space-y-4 overflow-y-auto" }, /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block text-xs font-bold text-slate-700 mb-1.5" }, "Deliverable Category"

    ), /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-3 sm:grid-cols-5 gap-1.5" },

    ['DELIVERABLE', 'SPEC', 'DESIGN', 'DOCUMENT', 'PROOF'].
    map((cat) => {
      const badge = getCategoryBadge(cat);
      const isSelected = category === cat;
      return (/*#__PURE__*/
        React.createElement("button", {
          key: cat,
          type: "button",
          onClick: () => setCategory(cat),
          className: `px-2 py-1.5 rounded-lg text-xs font-semibold border transition-all text-center ${
          isSelected ?
          `${badge.bg} ${badge.text} ring-2 ring-blue-500/20 font-bold shadow-xs` :
          'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}` },


        badge.label
        ));

    })
    )
    ),


    activeTab === 'DIRECT_UPLOAD' && /*#__PURE__*/
    React.createElement("div", { className: "space-y-4" }, /*#__PURE__*/

    React.createElement("div", {
      onDragOver: (e) => e.preventDefault(),
      onDrop: handleDrop,
      onClick: () => fileInputRef.current?.click(),
      className: `border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
      selectedFile ?
      'border-blue-300 bg-blue-50/30' :
      'border-slate-300 hover:border-blue-400 bg-slate-50/50 hover:bg-slate-50'}` }, /*#__PURE__*/


    React.createElement("input", {
      ref: fileInputRef,
      type: "file",
      onChange: handleFileChange,
      className: "hidden" }
    ),
    selectedFile ? /*#__PURE__*/
    React.createElement("div", { className: "flex flex-col items-center" }, /*#__PURE__*/
    React.createElement("div", { className: "w-12 h-12 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center mb-2" }, /*#__PURE__*/
    React.createElement(File, { className: "w-6 h-6" })
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-sm font-bold text-slate-800 break-all" },
    selectedFile.name
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mt-0.5" },
    formatBytes(selectedFile.size), " • Click or drop to replace"
    )
    ) : /*#__PURE__*/

    React.createElement("div", { className: "flex flex-col items-center" }, /*#__PURE__*/
    React.createElement("div", { className: "w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mb-2" }, /*#__PURE__*/
    React.createElement(UploadCloud, { className: "w-6 h-6" })
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-sm font-semibold text-slate-700" }, "Click to browse or drag file here"

    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-400 mt-1" }, "Max file size cap: ",
    formatBytes(orgStats.maxFileSizeBytes)
    )
    )

    ),


    fileValidationError && !fileValidationError.allowed && /*#__PURE__*/
    React.createElement("div", { className: "p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-700 animate-shake" }, /*#__PURE__*/
    React.createElement(ShieldAlert, { className: "w-4 h-4 text-red-500 shrink-0 mt-0.5" }), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("span", { className: "font-bold" }, "Upload Blocked: "), /*#__PURE__*/
    React.createElement("span", null, fileValidationError.reason)
    )
    ),



    isUploading && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5 p-3 bg-blue-50/60 rounded-xl border border-blue-100" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between text-xs font-semibold text-blue-800" }, /*#__PURE__*/
    React.createElement("span", { className: "flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement(Loader2, { className: "w-3.5 h-3.5 animate-spin text-blue-600" }), "Presigned URL direct transmission..."

    ), /*#__PURE__*/
    React.createElement("span", null, uploadProgress, "%")
    ), /*#__PURE__*/
    React.createElement("div", { className: "w-full h-2 bg-blue-200/60 rounded-full overflow-hidden" }, /*#__PURE__*/
    React.createElement("div", {
      className: "h-full bg-blue-600 rounded-full transition-all duration-200",
      style: { width: `${uploadProgress}%` } }
    )
    )
    ), /*#__PURE__*/



    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block text-xs font-bold text-slate-700 mb-1" }, "Description / Version Notes (Optional)"

    ), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: description,
      onChange: (e) => setDescription(e.target.value),
      placeholder: "e.g. Final signed off mockup from Iteration 2",
      className: "input-field text-xs" }
    )
    ), /*#__PURE__*/


    React.createElement("button", {
      type: "button",
      onClick: handleDirectUpload,
      disabled: Boolean(
        !selectedFile ||
        isUploading ||
        fileValidationError && !fileValidationError.allowed
      ),
      className: "btn-primary w-full py-2.5 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed" },

    isUploading ? /*#__PURE__*/
    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(Loader2, { className: "w-4 h-4 animate-spin" }), /*#__PURE__*/
    React.createElement("span", null, "Uploading directly to Object Storage...")
    ) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(UploadCloud, { className: "w-4 h-4" }), /*#__PURE__*/
    React.createElement("span", null, "Attach File")
    )

    )
    ),



    activeTab === 'CLOUD_LINK' && /*#__PURE__*/
    React.createElement("div", { className: "space-y-4" }, /*#__PURE__*/
    React.createElement("div", { className: "p-3 bg-purple-50/70 border border-purple-100 rounded-xl text-xs text-purple-900 flex items-start gap-2.5" }, /*#__PURE__*/
    React.createElement(Sparkles, { className: "w-4 h-4 text-purple-600 shrink-0 mt-0.5" }), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("p", { className: "font-bold" }, "Zero Storage Footprint"), /*#__PURE__*/
    React.createElement("p", { className: "text-purple-700 mt-0.5" }, "Link work directly from Figma, Google Drive, OneDrive, or Dropbox. Links consume 0 MB of your account quota!"

    )
    )
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block text-xs font-bold text-slate-700 mb-1" }, "Resource URL ", /*#__PURE__*/
    React.createElement("span", { className: "text-red-500" }, "*")
    ), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement("input", {
      type: "url",
      value: cloudUrl,
      onChange: (e) => setCloudUrl(e.target.value),
      placeholder: "https://figma.com/file/... or https://drive.google.com/...",
      className: "input-field text-xs pl-8",
      required: true }
    ), /*#__PURE__*/
    React.createElement(ExternalLink, { className: "w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" })
    )
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block text-xs font-bold text-slate-700 mb-1" }, "Title / Asset Label"

    ), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: cloudTitle,
      onChange: (e) => setCloudTitle(e.target.value),
      placeholder: "e.g. Figma Mobile Design System v2",
      className: "input-field text-xs" }
    )
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block text-xs font-bold text-slate-700 mb-1" }, "Notes / Context (Optional)"

    ), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: description,
      onChange: (e) => setDescription(e.target.value),
      placeholder: "e.g. Client view-only link for staging review",
      className: "input-field text-xs" }
    )
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: handleCloudLinkSubmit,
      disabled: !cloudUrl.trim(),
      className: "btn-primary w-full py-2.5 flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 border-purple-600 disabled:opacity-50" }, /*#__PURE__*/

    React.createElement(Link2, { className: "w-4 h-4" }), /*#__PURE__*/
    React.createElement("span", null, "Attach Cloud Link")
    )
    )

    )
    )
    ));

};