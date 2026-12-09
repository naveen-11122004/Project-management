import React, { useState, useRef, useEffect } from 'react';
import {
  MessageSquare,
  X,
  Send,
  Minimize2,
  Maximize2,
  Zap,
  Sparkles,
  Paperclip,
  Check } from
'lucide-react';
import { useChatStore } from '../../../store/chatStore';
import { useAuthStore } from '../../../store/authStore';
import { Avatar } from '../../../components/common/Avatar';







export const ProjectChatDrawer = ({
  projectId,
  projectName,
  onOpenFullTab
}) => {
  const { currentUser } = useAuthStore();
  const { messages, sendMessage, simulateTeammateReply, typingUsers } = useChatStore();

  const [isOpen, setIsOpen] = useState(false);
  const [inputContent, setInputContent] = useState('');
  const messagesEndRef = useRef(null);

  const projectMessages = messages[projectId] || [];
  const currentTyping = typingUsers[projectId] || [];

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, projectMessages.length]);

  const handleSend = (e) => {
    if (e) e.preventDefault();
    if (!inputContent.trim()) return;

    sendMessage(projectId, inputContent.trim());
    setInputContent('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed bottom-6 right-6 z-40" },
    !isOpen ? /*#__PURE__*/
    /* Floating Chat Launcher Pill */
    React.createElement("button", {
      type: "button",
      onClick: () => setIsOpen(true),
      className: "flex items-center gap-2.5 px-4 py-3 rounded-full bg-slate-900 hover:bg-slate-800 text-white shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all duration-200 border border-slate-700/80 group" }, /*#__PURE__*/

    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(MessageSquare, { className: "w-5 h-5 text-brand-400 group-hover:rotate-6 transition-transform" }), /*#__PURE__*/
    React.createElement("span", { className: "absolute -top-1 -right-1 flex h-2.5 w-2.5" }, /*#__PURE__*/
    React.createElement("span", { className: "animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" }), /*#__PURE__*/
    React.createElement("span", { className: "relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" })
    )
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-bold font-display" }, "Project Chat"), /*#__PURE__*/
    React.createElement("span", { className: "px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold" },
    projectMessages.length
    )
    ) : /*#__PURE__*/

    /* Floating Chat Box */
    React.createElement("div", { className: "w-80 sm:w-96 h-[540px] bg-white rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-scale-in" }, /*#__PURE__*/

    React.createElement("div", { className: "px-4 py-3 bg-slate-900 text-white flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 rounded-xl bg-brand-500/20 border border-brand-400/30 flex items-center justify-center text-brand-400 flex-shrink-0" }, /*#__PURE__*/
    React.createElement(MessageSquare, { className: "w-4 h-4" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold truncate" }, projectName, " Live Chat"), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-400 flex items-center gap-1" }, /*#__PURE__*/
    React.createElement("span", { className: "w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" }), /*#__PURE__*/
    React.createElement("span", null, "Real-time channel")
    )
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-1" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => simulateTeammateReply(projectId),
      className: "p-1.5 text-slate-400 hover:text-brand-400 hover:bg-slate-800 rounded-lg transition-colors",
      title: "Simulate teammate reply" }, /*#__PURE__*/

    React.createElement(Zap, { className: "w-3.5 h-3.5 text-amber-400" })
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        setIsOpen(false);
        onOpenFullTab();
      },
      className: "p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors",
      title: "Open full-screen chat tab" }, /*#__PURE__*/

    React.createElement(Maximize2, { className: "w-3.5 h-3.5" })
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setIsOpen(false),
      className: "p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors",
      title: "Close chat" }, /*#__PURE__*/

    React.createElement(X, { className: "w-4 h-4" })
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin bg-slate-50/50" },
    projectMessages.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "h-full flex flex-col items-center justify-center text-center p-4 text-slate-400 text-xs" }, /*#__PURE__*/
    React.createElement(MessageSquare, { className: "w-8 h-8 mb-2 opacity-40" }), /*#__PURE__*/
    React.createElement("span", null, "No messages in this channel yet. Say hi to your team!")
    ) :

    projectMessages.map((msg) => {
      const isMe = msg.userId === currentUser?.id;
      return (/*#__PURE__*/
        React.createElement("div", {
          key: msg.id,
          className: `flex flex-col ${isMe ? 'items-end' : 'items-start'}` },

        !isMe && /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5 mb-1 px-1" }, /*#__PURE__*/
        React.createElement("span", { className: "text-[11px] font-bold text-slate-700" },
        msg.senderName
        ), /*#__PURE__*/
        React.createElement("span", { className: "text-[9px] text-slate-400 font-mono" },
        new Date(msg.createdAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit'
        })
        )
        ), /*#__PURE__*/


        React.createElement("div", {
          className: `max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-2xs ${
          isMe ?
          'bg-brand-600 text-white rounded-br-xs' :
          'bg-white border border-slate-200/80 text-slate-800 rounded-bl-xs'}` },


        msg.content
        )
        ));

    }), /*#__PURE__*/

    React.createElement("div", { ref: messagesEndRef })
    ),


    currentTyping.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "px-4 py-1 text-[11px] text-slate-500 bg-white border-t border-slate-100 flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement("span", { className: "w-1.5 h-1.5 rounded-full bg-brand-500 animate-pulse" }), /*#__PURE__*/
    React.createElement("span", null, currentTyping.join(', '), " is typing...")
    ), /*#__PURE__*/



    React.createElement("form", {
      onSubmit: handleSend,
      className: "p-3 bg-white border-t border-slate-100 flex items-center gap-2" }, /*#__PURE__*/

    React.createElement("input", {
      type: "text",
      value: inputContent,
      onChange: (e) => setInputContent(e.target.value),
      onKeyDown: handleKeyDown,
      placeholder: "Type message...",
      className: "input text-xs py-2 h-9 flex-1" }
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "submit",
      disabled: !inputContent.trim(),
      className: "btn-primary p-0 h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0 shadow-xs" }, /*#__PURE__*/

    React.createElement(Send, { className: "w-3.5 h-3.5" })
    )
    )
    )

    ));

};