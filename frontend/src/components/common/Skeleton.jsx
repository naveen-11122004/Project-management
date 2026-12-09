import React from 'react';

export const SkeletonBlock = ({ className = '' }) => /*#__PURE__*/
React.createElement("div", { className: `animate-pulse bg-slate-200 rounded-lg ${className}` });


export const SkeletonText = ({ className = '' }) => /*#__PURE__*/
React.createElement("div", { className: `animate-pulse bg-slate-200 rounded ${className}` });


export const StatCardSkeleton = () => /*#__PURE__*/
React.createElement("div", { className: "card p-5" }, /*#__PURE__*/
React.createElement("div", { className: "flex items-center justify-between mb-4" }, /*#__PURE__*/
React.createElement(SkeletonBlock, { className: "w-10 h-10 rounded-xl" }), /*#__PURE__*/
React.createElement(SkeletonBlock, { className: "w-12 h-5 rounded-full" })
), /*#__PURE__*/
React.createElement(SkeletonText, { className: "w-16 h-7 mb-2" }), /*#__PURE__*/
React.createElement(SkeletonText, { className: "w-24 h-4" })
);


export const ProjectCardSkeleton = () => /*#__PURE__*/
React.createElement("div", { className: "card p-6" }, /*#__PURE__*/
React.createElement("div", { className: "flex items-start justify-between mb-4" }, /*#__PURE__*/
React.createElement("div", { className: "flex-1" }, /*#__PURE__*/
React.createElement(SkeletonText, { className: "w-48 h-5 mb-2" }), /*#__PURE__*/
React.createElement(SkeletonText, { className: "w-32 h-4" })
), /*#__PURE__*/
React.createElement(SkeletonBlock, { className: "w-20 h-6 rounded-full" })
), /*#__PURE__*/
React.createElement(SkeletonBlock, { className: "w-full h-2 rounded-full mb-4" }), /*#__PURE__*/
React.createElement("div", { className: "flex gap-4" }, /*#__PURE__*/
React.createElement(SkeletonText, { className: "w-20 h-4" }), /*#__PURE__*/
React.createElement(SkeletonText, { className: "w-20 h-4" })
)
);


export const TaskRowSkeleton = () => /*#__PURE__*/
React.createElement("div", { className: "flex items-center gap-4 px-4 py-3 border-b border-slate-100" }, /*#__PURE__*/
React.createElement(SkeletonBlock, { className: "w-4 h-4 rounded" }), /*#__PURE__*/
React.createElement(SkeletonText, { className: "flex-1 h-4" }), /*#__PURE__*/
React.createElement(SkeletonText, { className: "w-20 h-5 rounded-full" }), /*#__PURE__*/
React.createElement(SkeletonText, { className: "w-24 h-4" }), /*#__PURE__*/
React.createElement(SkeletonBlock, { className: "w-7 h-7 rounded-full" })
);


export const DashboardSkeleton = () => /*#__PURE__*/
React.createElement("div", { className: "space-y-6 animate-fade-in" }, /*#__PURE__*/
React.createElement("div", null, /*#__PURE__*/
React.createElement(SkeletonText, { className: "w-48 h-7 mb-2" }), /*#__PURE__*/
React.createElement(SkeletonText, { className: "w-64 h-5" })
), /*#__PURE__*/
React.createElement("div", { className: "grid grid-cols-2 lg:grid-cols-4 gap-4" },
[...Array(4)].map((_, i) => /*#__PURE__*/React.createElement(StatCardSkeleton, { key: i }))
), /*#__PURE__*/
React.createElement("div", { className: "grid grid-cols-1 lg:grid-cols-2 gap-4" },
[...Array(2)].map((_, i) => /*#__PURE__*/React.createElement(ProjectCardSkeleton, { key: i }))
)
);