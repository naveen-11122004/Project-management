import React from 'react';
















export const EmptyState = ({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction
}) => {
  return (/*#__PURE__*/
    React.createElement("div", { className: "flex flex-col items-center justify-center py-16 px-8 text-center animate-fade-in" },
    Icon && /*#__PURE__*/
    React.createElement("div", { className: "w-16 h-16 rounded-2xl bg-[#f0fdfa] flex items-center justify-center mb-5 border border-[#ccfbf1]" }, /*#__PURE__*/
    React.createElement(Icon, { className: "w-8 h-8 text-[#0d9488]/40" })
    ), /*#__PURE__*/

    React.createElement("h3", { className: "text-lg font-bold text-[#1a1d23] mb-2" }, title),
    description && /*#__PURE__*/
    React.createElement("p", { className: "text-sm text-[#9ca3af] max-w-sm leading-relaxed mb-6" }, description),

    (action || secondaryAction) && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3" },
    action && /*#__PURE__*/
    React.createElement("button", { className: "btn-primary", onClick: action.onClick },
    action.label
    ),

    secondaryAction && /*#__PURE__*/
    React.createElement("button", { className: "btn-secondary", onClick: secondaryAction.onClick },
    secondaryAction.label
    )

    )

    ));

};