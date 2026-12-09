import React from 'react';
import { Paperclip, Plus, Upload } from 'lucide-react';
import { EmptyState } from '../common/EmptyState';
import { FileItem } from './FileItem';
import { useAuthStore } from '../../store/authStore';
import { canUploadFiles } from '../../utils/roleUtils';









export const FileAttachmentList = ({
  files,
  onUploadClick,
  canDelete = true,
  onVersionHistory
}) => {
  const { currentUser } = useAuthStore();
  const userRole = currentUser?.role || 'MEMBER';
  const canUpload = canUploadFiles(userRole);

  if (files.length === 0) {
    return (/*#__PURE__*/
      React.createElement(EmptyState, {
        icon: Paperclip,
        title: "No attachments",
        description: "Upload files to attach them to this task.",
        action: onUploadClick && canUpload ? { label: 'Attach File', onClick: onUploadClick } : undefined }
      ));

  }

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-2" },
    files.map((record) => /*#__PURE__*/
    React.createElement(FileItem, {
      key: record.id,
      record: record,
      canDelete: canDelete,
      onVersionHistory: onVersionHistory }
    )
    )
    ));

};