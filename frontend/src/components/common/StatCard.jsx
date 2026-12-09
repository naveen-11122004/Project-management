import React from 'react';

import { TrendingUp, TrendingDown, Minus } from 'lucide-react';















export const StatCard = ({
  title,
  value,
  icon: Icon,
  iconColor = '#0d9488',
  iconBg = '#ccfbf1',
  trend,
  trendLabel,
  badge,
  badgeColor = 'badge-gray',
  onClick,
  compact = false
}) => {
  const getTrendIcon = () => {
    if (trend === undefined) return null;
    if (trend > 0) return /*#__PURE__*/React.createElement(TrendingUp, { className: "w-3.5 h-3.5" });
    if (trend < 0) return /*#__PURE__*/React.createElement(TrendingDown, { className: "w-3.5 h-3.5" });
    return /*#__PURE__*/React.createElement(Minus, { className: "w-3.5 h-3.5" });
  };

  const getTrendColor = () => {
    if (trend === undefined) return 'text-[#4b5563]';
    if (trend > 0) return 'text-[#059669] bg-[#d1fae5] px-2 py-0.5 rounded-lg font-semibold';
    if (trend < 0) return 'text-[#dc2626] bg-[#fee2e2] px-2 py-0.5 rounded-lg font-semibold';
    return 'text-[#4b5563] bg-[#f1f5f9] px-2 py-0.5 rounded-lg font-semibold';
  };

  return (/*#__PURE__*/
    React.createElement("div", {
      className: `stat-card ${compact ? '!p-3 sm:!p-3.5' : ''} ${onClick ? 'cursor-pointer' : ''}`,
      onClick: onClick }, /*#__PURE__*/

    React.createElement("div", { className: `flex items-center justify-between ${compact ? 'mb-1.5' : 'mb-3'}` }, /*#__PURE__*/
    React.createElement("span", { className: `${compact ? 'text-[11px]' : 'text-xs'} font-bold uppercase tracking-wider text-[#9ca3af]` }, title), /*#__PURE__*/
    React.createElement("div", { className: `${compact ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl'} flex items-center justify-center`, style: { backgroundColor: iconBg } }, /*#__PURE__*/
    React.createElement(Icon, { className: `${compact ? 'w-4 h-4' : 'w-5 h-5'}`, style: { color: iconColor } })
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-baseline justify-between gap-2" }, /*#__PURE__*/
    React.createElement("div", { className: `${compact ? 'text-xl sm:text-2xl' : 'text-2xl lg:text-3xl'} font-bold text-[#1a1d23] tracking-tight` }, value),
    badge && /*#__PURE__*/React.createElement("span", { className: badgeColor }, badge)
    ),

    trend !== undefined && /*#__PURE__*/
    React.createElement("div", { className: `flex items-center gap-2 ${compact ? 'mt-2 pt-2' : 'mt-3 pt-3'} border-t border-[#f1f5f9]` }, /*#__PURE__*/
    React.createElement("span", { className: `inline-flex items-center gap-1 text-xs ${getTrendColor()}` },
    getTrendIcon(), /*#__PURE__*/
    React.createElement("span", null, Math.abs(trend), "%")
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs text-[#9ca3af] truncate" }, trendLabel || 'vs previous period')
    )

    ));

};