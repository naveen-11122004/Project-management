import React from 'react';
import { Calendar, X, Filter } from 'lucide-react';
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, addDays } from 'date-fns';












export const DateRangeFilter = ({
  fromDate,
  toDate,
  onFromDateChange,
  onToDateChange,
  onClear,
  label = 'Due Date Range',
  className = '',
  compact = false,
  years
}) => {
  const isActive = Boolean(fromDate || toDate);

  const yearOptions = React.useMemo(() => {
    const currentYear = new Date().getFullYear();
    const minBaselineYear = Math.min(2024, currentYear);
    const defaultYears = [];
    for (let y = minBaselineYear; y <= currentYear; y += 1) {
      defaultYears.push(y);
    }
    const provided = Array.isArray(years)
      ? years.map((y) => Number(y)).filter((y) => Number.isInteger(y) && y >= 2000 && y <= 2100)
      : [];
    return Array.from(new Set([...defaultYears, ...provided])).sort((a, b) => a - b);
  }, [years]);

  const applyToday = () => {
    const today = format(new Date(), 'yyyy-MM-dd');
    onFromDateChange(today);
    onToDateChange(today);
  };

  const applyThisWeek = () => {
    const now = new Date();
    const start = format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const end = format(endOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd');
    onFromDateChange(start);
    onToDateChange(end);
  };

  const applyThisMonth = () => {
    const now = new Date();
    const start = format(startOfMonth(now), 'yyyy-MM-dd');
    const end = format(endOfMonth(now), 'yyyy-MM-dd');
    onFromDateChange(start);
    onToDateChange(end);
  };

  const applyNext30Days = () => {
    const now = new Date();
    const start = format(now, 'yyyy-MM-dd');
    const end = format(addDays(now, 30), 'yyyy-MM-dd');
    onFromDateChange(start);
    onToDateChange(end);
  };

  const applyYear = (year) => {
    onFromDateChange(`${year}-01-01`);
    onToDateChange(`${year}-12-31`);
  };

  if (compact) {
    return (/*#__PURE__*/
      React.createElement("div", { className: `flex items-center flex-wrap gap-2 text-xs ${className}` }, /*#__PURE__*/
      React.createElement("div", { className: "flex items-center gap-1 text-[#747775] font-medium" }, /*#__PURE__*/
      React.createElement(Calendar, { className: "w-3.5 h-3.5 text-[#1a73e8]" }), /*#__PURE__*/
      React.createElement("span", null, label, ":")
      ), /*#__PURE__*/
      React.createElement("div", { className: "flex items-center gap-1 bg-white border border-[#c4c7c5] rounded-xl px-2 py-1 shadow-2xs focus-within:border-[#1a73e8]" }, /*#__PURE__*/
      React.createElement("span", { className: "text-[11px] text-[#747775] font-semibold" }, "From"), /*#__PURE__*/
      React.createElement("input", {
        type: "date",
        min: "2020-01-01",
        max: "2035-12-31",
        value: fromDate,
        onChange: (e) => onFromDateChange(e.target.value),
        className: "bg-transparent text-xs text-[#1f1f1f] focus:outline-none cursor-pointer" }
      )
      ), /*#__PURE__*/
      React.createElement("div", { className: "flex items-center gap-1 bg-white border border-[#c4c7c5] rounded-xl px-2 py-1 shadow-2xs focus-within:border-[#1a73e8]" }, /*#__PURE__*/
      React.createElement("span", { className: "text-[11px] text-[#747775] font-semibold" }, "To"), /*#__PURE__*/
      React.createElement("input", {
        type: "date",
        min: "2020-01-01",
        max: "2035-12-31",
        value: toDate,
        onChange: (e) => onToDateChange(e.target.value),
        className: "bg-transparent text-xs text-[#1f1f1f] focus:outline-none cursor-pointer" }
      )
      ), /*#__PURE__*/

      React.createElement("div", { className: "flex items-center gap-1 flex-wrap" },
      yearOptions.map((yr) => /*#__PURE__*/
      React.createElement("button", {
        key: yr,
        type: "button",
        onClick: () => applyYear(yr),
        className: "px-2 py-1 rounded-lg text-[11px] font-medium bg-[#f0f4f9] hover:bg-[#e0e8f6] text-[#444746] transition-colors" },
      String(yr)

      )
      ), /*#__PURE__*/
      React.createElement("button", {
        type: "button",
        onClick: applyToday,
        className: "px-2 py-1 rounded-lg text-[11px] font-medium bg-[#f0f4f9] hover:bg-[#e0e8f6] text-[#444746] transition-colors" },
      "Today"

      ), /*#__PURE__*/
      React.createElement("button", {
        type: "button",
        onClick: applyThisMonth,
        className: "px-2 py-1 rounded-lg text-[11px] font-medium bg-[#f0f4f9] hover:bg-[#e0e8f6] text-[#444746] transition-colors" },
      "This Month"

      ),
      isActive && /*#__PURE__*/
      React.createElement("button", {
        type: "button",
        onClick: onClear,
        className: "px-2 py-1 rounded-lg text-[11px] font-bold bg-[#fce8e6] text-[#c5221f] hover:bg-[#fad2cf] transition-colors flex items-center gap-1 ml-1" }, /*#__PURE__*/

      React.createElement(X, { className: "w-3 h-3" }), "Clear"

      )

      )
      ));

  }

  return (/*#__PURE__*/
    React.createElement("div", { className: `bg-white rounded-2xl p-3.5 border border-[#e0e2ec] shadow-2xs space-y-2.5 ${className}` }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between gap-2 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("div", { className: "w-7 h-7 rounded-lg bg-[#e8f0fe] flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(Calendar, { className: "w-4 h-4 text-[#1a73e8]" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-[#1f1f1f]" }, label), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#747775]" }, "Filter items by from-date to to-date")
    )
    ),

    isActive && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e8f0fe] text-[#0b57d0] text-[10px] font-bold" }, /*#__PURE__*/
    React.createElement(Filter, { className: "w-3 h-3" }), " Filter Active"
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onClear,
      className: "text-xs text-[#c5221f] font-bold hover:underline flex items-center gap-1" }, /*#__PURE__*/

    React.createElement(X, { className: "w-3.5 h-3.5" }), " Clear Filter"
    )
    )

    ), /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1" }, /*#__PURE__*/
    React.createElement("div", { className: "flex flex-col gap-1" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-semibold text-[#444746]" }, "From Date"), /*#__PURE__*/
    React.createElement("input", {
      type: "date",
      min: "2020-01-01",
      max: "2035-12-31",
      value: fromDate,
      onChange: (e) => onFromDateChange(e.target.value),
      className: "w-full bg-[#f8fafd] border border-[#c4c7c5] rounded-xl px-3 py-1.5 text-xs text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8] focus:bg-white transition-colors" }
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex flex-col gap-1" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-semibold text-[#444746]" }, "To Date"), /*#__PURE__*/
    React.createElement("input", {
      type: "date",
      min: "2020-01-01",
      max: "2035-12-31",
      value: toDate,
      onChange: (e) => onToDateChange(e.target.value),
      className: "w-full bg-[#f8fafd] border border-[#c4c7c5] rounded-xl px-3 py-1.5 text-xs text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8] focus:bg-white transition-colors" }
    )
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-1.5 pt-1 border-t border-[#f1f3f4] flex-wrap" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-[#747775] uppercase tracking-wider mr-1" }, "Presets:"),
    yearOptions.map((yr) => /*#__PURE__*/
    React.createElement("button", {
      key: yr,
      type: "button",
      onClick: () => applyYear(yr),
      className: "px-2 py-0.5 rounded-lg text-[11px] font-medium bg-[#f0f4f9] hover:bg-[#e0e8f6] text-[#1f1f1f] transition-colors" },
    String(yr)

    )
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: applyToday,
      className: "px-2 py-0.5 rounded-lg text-[11px] font-medium bg-[#f0f4f9] hover:bg-[#e0e8f6] text-[#1f1f1f] transition-colors" },
    "Today"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: applyThisWeek,
      className: "px-2 py-0.5 rounded-lg text-[11px] font-medium bg-[#f0f4f9] hover:bg-[#e0e8f6] text-[#1f1f1f] transition-colors" },
    "This Week"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: applyThisMonth,
      className: "px-2 py-0.5 rounded-lg text-[11px] font-medium bg-[#f0f4f9] hover:bg-[#e0e8f6] text-[#1f1f1f] transition-colors" },
    "This Month"

    )
    )
    ));

};