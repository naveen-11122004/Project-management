import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';













export const ConfirmDialog = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  loading = false
}) => {
  if (!isOpen) return null;

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center" }, /*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 bg-black/50", onClick: onClose }), /*#__PURE__*/
    React.createElement("div", { className: "relative bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6" }, /*#__PURE__*/
    React.createElement("button", {
      onClick: onClose,
      className: "absolute top-4 right-4 text-gray-400 hover:text-gray-600" }, /*#__PURE__*/

    React.createElement(X, { className: "h-5 w-5" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-start gap-4" }, /*#__PURE__*/
    React.createElement("div", { className: `p-2 rounded-full ${danger ? 'bg-red-100' : 'bg-yellow-100'}` },
    danger ? /*#__PURE__*/
    React.createElement(Trash2, { className: "h-5 w-5 text-red-600" }) : /*#__PURE__*/

    React.createElement(AlertTriangle, { className: "h-5 w-5 text-yellow-600" })

    ), /*#__PURE__*/
    React.createElement("div", { className: "flex-1" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-lg font-semibold text-gray-900 mb-2" }, title), /*#__PURE__*/
    React.createElement("p", { className: "text-gray-600 mb-6" }, message), /*#__PURE__*/
    React.createElement("div", { className: "flex gap-3 justify-end" }, /*#__PURE__*/
    React.createElement("button", {
      onClick: onClose,
      disabled: loading,
      className: "px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50" },

    cancelLabel
    ), /*#__PURE__*/
    React.createElement("button", {
      onClick: onConfirm,
      disabled: loading,
      className: `px-4 py-2 text-white rounded-lg disabled:opacity-50 ${
      danger ?
      'bg-red-600 hover:bg-red-700' :
      'bg-blue-600 hover:bg-blue-700'}` },


    loading ? 'Processing...' : confirmLabel
    )
    )
    )
    )
    )
    ));

};