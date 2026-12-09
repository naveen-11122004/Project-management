import React, { useMemo, useRef, useState } from 'react';
import { MessageSquare, Pencil, Pin, Send, Trash2, Image as ImageIcon, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';

import {
  commentTextFromHtml,
  commentTextToHtml,
  isBlankCommentHtml } from
'../../utils/commentText';
import { formatTimeAgo } from '../../utils/dateUtils';
import { formatTransitionDateTime } from '../../utils/statusTransitions';
import { canModerateComments } from '../../utils/roleUtils';
import { Avatar } from '../common/Avatar';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { CommentContent } from '../common/RichTextEditor';





/**
 * Jira-style ACTIVITY → Comments thread: pinned comments first, then newest
 * first; author-only edit/delete (moderators may pin), a plain-text composer
 * at the bottom (Enter submits, Shift+Enter inserts a newline; disabled while
 * blank) and confirmation before deleting. Comments live on the work item in
 * the store and are persisted per-browser by utils/taskStatePersistence —
 * there is no backend, so other browsers/users do not see them.
 */
export const CommentsThread = ({ task, onImageClick }) => {
  const { users, addComment, editComment, deleteComment, toggleCommentPin } = useAppStore();
  const { currentUser } = useAuthStore();

  const [draft, setDraft] = useState('');
  const [pastedImages, setPastedImages] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState('');
  const [editImages, setEditImages] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const imageInputRef = useRef(null);

  const actorRole = currentUser?.role;
  const canModerate = canModerateComments(actorRole);

  // Pinned comments above regular ones; inside each group newest first.
  const ordered = useMemo(
    () =>
    [...(task?.comments || [])].sort((a, b) => {
      const pinned = Number(!!b.pinned) - Number(!!a.pinned);
      if (pinned !== 0) return pinned;
      return b.createdAt.localeCompare(a.createdAt);
    }),
    [task?.comments]
  );

  const escapeAttr = (str) =>
    String(str || 'Screenshot')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const extractImagesFromHtml = (html) => {
    if (!html) return [];
    const found = [];
    const regex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
    let m;
    while ((m = regex.exec(html)) !== null) {
      found.push({
        fileId: `img-${Date.now()}-${found.length}`,
        fileName: 'Screenshot.png',
        dataUrl: m[1]
      });
    }
    return found;
  };

  const readClipboardImages = (e, setter) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageItems = items.filter((item) => item.type && item.type.startsWith('image/'));
    if (imageItems.length === 0) return;
    e.preventDefault();
    imageItems.forEach((item) => {
      const file = item.getAsFile();
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        const ext = (file.type.split('/')[1] || 'png').replace(/[^a-z0-9]/gi, '');
        setter((prev) => [
          ...prev,
          {
            fileId: `cmt-img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            fileName: file.name || `screenshot_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${ext}`,
            fileSize: file.size || 0,
            fileType: file.type || 'image/png',
            dataUrl: reader.result,
            attachedAt: new Date().toISOString()
          }
        ]);
        toast.success('Screenshot pasted into comment');
      };
      reader.readAsDataURL(file);
    });
  };

  const handlePickCommentImages = (e) => {
    const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/'));
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        setPastedImages((prev) => [
          ...prev,
          {
            fileId: `cmt-img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            fileName: file.name || 'screenshot.png',
            fileSize: file.size || 0,
            fileType: file.type || 'image/png',
            dataUrl: reader.result,
            attachedAt: new Date().toISOString()
          }
        ]);
      };
      reader.readAsDataURL(file);
    });
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const buildCommentHtml = (text, images = []) => {
    const parts = [];
    if (text && text.trim()) parts.push(commentTextToHtml(text));
    images.forEach((img) => {
      parts.push(`<img src="${img.dataUrl}" alt="${escapeAttr(img.fileName)}" />`);
    });
    return parts.join('<br />');
  };

  const canSubmit = !!currentUser && (!isBlankCommentHtml(draft) || pastedImages.length > 0);

  const submit = () => {
    if (!currentUser || !canSubmit) return;
    const html = buildCommentHtml(draft, pastedImages);
    const ok = addComment(task.id, currentUser.id, html, pastedImages);
    if (ok) {
      setDraft('');
      setPastedImages([]);
      toast.success('Comment saved to database');
    } else {
      toast.error('Could not add the comment. Please try again.');
    }
  };

  const submitEdit = (commentId) => {
    if (!currentUser) return;
    if (isBlankCommentHtml(editDraft) && editImages.length === 0) {
      toast.error('A comment cannot be empty.');
      return;
    }
    const html = buildCommentHtml(editDraft, editImages);
    const ok = editComment(task.id, commentId, html, currentUser.id);
    if (ok) {
      setEditingId(null);
      setEditImages([]);
      toast.success('Comment updated');
    } else {
      toast.error('You can only edit your own comments.');
    }
  };

  const confirmDelete = () => {
    if (!currentUser || !deleteTarget) return;
    const ok = deleteComment(task.id, deleteTarget.id, currentUser.id);
    setDeleteTarget(null);
    if (ok) {
      toast.success('Comment deleted');
    } else {
      toast.error('You can only delete your own comments.');
    }
  };

  const handlePin = (comment) => {
    if (!currentUser) return;
    const ok = toggleCommentPin(task.id, comment.id, currentUser.id);
    if (!ok) toast.error('You do not have permission to pin this comment.');else
    toast.success(comment.pinned ? 'Comment unpinned' : 'Comment pinned');
  };

  // Enter submits, Shift+Enter inserts a newline (never on IME composition).
  const composerKeyDown = (
  e,
  onEnter) =>
  {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onEnter();
    }
  };

  const actionButtonClass =
  'p-1 rounded-md text-slate-400 hover:text-[#0d9488] hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/40 transition-colors';

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-3", "data-testid": "comments-thread" },
    ordered.length === 0 ? /*#__PURE__*/
    React.createElement("p", { className: "fe-meta text-center py-4 flex items-center justify-center gap-1.5" }, /*#__PURE__*/
    React.createElement(MessageSquare, { className: "w-3.5 h-3.5" }), " No comments yet. Be the first to comment."
    ) : /*#__PURE__*/

    React.createElement("div", { className: "space-y-2" },
    ordered.map((comment) => {
      const author = users.find((u) => u.id === comment.userId);
      const isAuthor = !!currentUser && comment.userId === currentUser.id;
      const isEditing = editingId === comment.id;

      return (/*#__PURE__*/
        React.createElement("div", {
          key: comment.id,
          className: "group/cmt flex items-start gap-3 p-3 rounded-xl bg-[#f8fafc] border border-[#e2e5ea]",
          "data-testid": "comment-item" }, /*#__PURE__*/

        React.createElement(Avatar, {
          name: author?.name || 'User',
          color: author?.avatarColor,
          size: "sm" }
        ), /*#__PURE__*/
        React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between mb-1 gap-2" }, /*#__PURE__*/
        React.createElement("span", { className: "flex items-center gap-2 min-w-0 flex-wrap" }, /*#__PURE__*/
        React.createElement("span", { className: "fe-control font-medium truncate" },
        author?.name || 'Unknown user'
        ),
        comment.pinned && /*#__PURE__*/
        React.createElement("span", { className: "inline-flex items-center gap-1 px-1.5 py-0.5 rounded badge-amber text-[9px]" }, /*#__PURE__*/
        React.createElement(Pin, { className: "w-2.5 h-2.5", "aria-hidden": "true" }), " Pinned"
        ), /*#__PURE__*/

        React.createElement("span", {
          className: "fe-meta flex-shrink-0",
          title: formatTransitionDateTime(comment.createdAt) },

        formatTimeAgo(comment.createdAt)
        ),
        comment.updatedAt && /*#__PURE__*/React.createElement("span", { className: "fe-meta" }, "(edited)")
        ), /*#__PURE__*/



        React.createElement("span", { className: "flex items-center gap-0.5 flex-shrink-0 opacity-0 group-hover/cmt:opacity-100 focus-within:opacity-100 transition-opacity" },
        (isAuthor || canModerate) && /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => handlePin(comment),
          className: actionButtonClass,
          "aria-label": comment.pinned ? 'Unpin comment' : 'Pin comment',
          title: comment.pinned ? 'Unpin comment' : 'Pin comment' }, /*#__PURE__*/

        React.createElement(Pin, { className: "w-3.5 h-3.5" })
        ),

        isAuthor && !isEditing && /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => {
            setEditDraft(commentTextFromHtml(comment.content));
            setEditImages(extractImagesFromHtml(comment.content));
            setEditingId(comment.id);
          },
          className: actionButtonClass,
          "aria-label": "Edit comment",
          title: "Edit comment" }, /*#__PURE__*/

        React.createElement(Pencil, { className: "w-3.5 h-3.5" })
        ),

        isAuthor && /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => setDeleteTarget(comment),
          className: `${actionButtonClass} hover:text-red-500 hover:bg-red-50`,
          "aria-label": "Delete comment",
          title: "Delete comment" }, /*#__PURE__*/

        React.createElement(Trash2, { className: "w-3.5 h-3.5" })
        )

        )
        ),

        isEditing ? /*#__PURE__*/
        React.createElement("div", { className: "space-y-2" }, /*#__PURE__*/
        React.createElement("textarea", {
          value: editDraft,
          onChange: (e) => setEditDraft(e.target.value),
          onPaste: (e) => readClipboardImages(e, setEditImages),
          onKeyDown: (e) => composerKeyDown(e, () => submitEdit(comment.id)),
          placeholder: "Edit your comment or paste (Ctrl+V) a screenshot…",
          "aria-label": "Edit comment",
          rows: 3,
          className: "w-full rounded-xl border border-[#e2e5ea] bg-white px-3 py-2 fe-control resize-y focus:outline-none focus:border-[#0d9488] focus:ring-2 focus:ring-[#0d9488]/15",
          autoFocus: true }
        ),
        editImages.length > 0 && /*#__PURE__*/
        React.createElement("div", { className: "flex flex-wrap gap-2" },
          editImages.map((img) =>
            React.createElement("div", { key: img.fileId, className: "relative group w-20 h-14 rounded-lg overflow-hidden border border-slate-200 bg-white" },
              React.createElement("img", { src: img.dataUrl, alt: img.fileName, className: "w-full h-full object-cover" }),
              React.createElement("button", {
                type: "button",
                onClick: () => setEditImages((prev) => prev.filter((i) => i.fileId !== img.fileId)),
                className: "absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/70 text-white hover:bg-red-600 cursor-pointer",
                title: "Remove screenshot"
              }, React.createElement(X, { className: "w-2.5 h-2.5" }))
            )
          )
        ), /*#__PURE__*/
        React.createElement("div", { className: "flex justify-end gap-2" }, /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => { setEditingId(null); setEditImages([]); },
          className: "btn-secondary btn-xs" },
        "Cancel"

        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => submitEdit(comment.id),
          disabled: isBlankCommentHtml(editDraft) && editImages.length === 0,
          className: "btn-primary btn-xs" },
        "Save"

        )
        )
        ) : /*#__PURE__*/

        React.createElement(CommentContent, { html: comment.content, onImageClick: onImageClick })

        )
        ));

    })
    ), /*#__PURE__*/



    React.createElement("div", { className: "pt-3 border-t border-[#eef0f3] space-y-2" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-start gap-3" }, /*#__PURE__*/
    React.createElement(Avatar, {
      name: currentUser?.name || 'You',
      color: currentUser?.avatarColor,
      size: "sm" }
    ), /*#__PURE__*/
    React.createElement("textarea", {
      value: draft,
      onChange: (e) => setDraft(e.target.value),
      onPaste: (e) => readClipboardImages(e, setPastedImages),
      onKeyDown: (e) => composerKeyDown(e, submit),
      placeholder: "Add a comment or paste (Ctrl+V) screenshot…",
      "aria-label": "Add a comment",
      rows: 3,
      disabled: !currentUser,
      className: "flex-1 min-w-0 min-h-[64px] rounded-xl border border-[#e2e5ea] bg-white px-3 py-2 fe-control resize-y focus:outline-none focus:border-[#0d9488] focus:ring-2 focus:ring-[#0d9488]/15 disabled:bg-slate-50" }
    )
    ),
    pastedImages.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "flex flex-wrap gap-2 pl-10" },
      pastedImages.map((img) =>
        React.createElement("div", { key: img.fileId, className: "relative w-24 h-16 rounded-lg overflow-hidden border border-teal-200 bg-white shadow-2xs" },
          React.createElement("img", {
            src: img.dataUrl,
            alt: img.fileName,
            onClick: () => onImageClick && onImageClick(img.dataUrl),
            className: "w-full h-full object-cover cursor-pointer"
          }),
          React.createElement("button", {
            type: "button",
            onClick: () => setPastedImages((prev) => prev.filter((i) => i.fileId !== img.fileId)),
            className: "absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/70 text-white hover:bg-red-600 cursor-pointer",
            title: "Remove screenshot"
          }, React.createElement(X, { className: "w-3 h-3" }))
        )
      )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between gap-2 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5 flex-wrap" },
      React.createElement("span", { className: "fe-meta" }, "Shift+Enter for new line • Ctrl+V to paste screenshot"),
      React.createElement("input", {
        ref: imageInputRef,
        type: "file",
        accept: "image/*",
        multiple: true,
        className: "hidden",
        onChange: handlePickCommentImages
      }),
      React.createElement("button", {
        type: "button",
        disabled: !currentUser,
        onClick: () => imageInputRef.current && imageInputRef.current.click(),
        className: "inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 transition cursor-pointer disabled:opacity-50"
      },
        React.createElement(ImageIcon, { className: "w-3 h-3" }),
        "Attach Screenshot"
      )
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: submit,
      disabled: !canSubmit,
      className: "btn-primary btn-sm",
      "data-testid": "add-comment" }, /*#__PURE__*/

    React.createElement(Send, { className: "w-3.5 h-3.5" }), " Add Comment"
    )
    ),
    !currentUser && /*#__PURE__*/
    React.createElement("p", { className: "fe-meta text-red-500" }, "Sign in to add a comment.")

    ), /*#__PURE__*/

    React.createElement(ConfirmDialog, {
      isOpen: !!deleteTarget,
      onClose: () => setDeleteTarget(null),
      onConfirm: confirmDelete,
      title: "Delete comment?",
      message: "This comment will be permanently removed from this work item. This cannot be undone.",
      confirmLabel: "Delete",
      danger: true }
    )
    ));

};