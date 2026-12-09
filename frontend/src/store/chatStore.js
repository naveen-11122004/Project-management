import { create } from 'zustand';
import { persist } from 'zustand/middleware';


import { useAuthStore } from './authStore';
import { useAppStore } from './appStore';























const defaultChannels = (projectId) => [
{
  id: `${projectId}-ch-general`,
  projectId,
  name: 'general-discussion',
  topic: 'Main channel for project updates, announcements, and team standup',
  isDefault: true
},
{
  id: `${projectId}-ch-arch`,
  projectId,
  name: 'architecture-sync',
  topic: 'API design, database schemas, and technical RFCs'
},
{
  id: `${projectId}-ch-qa`,
  projectId,
  name: 'bugs-and-releases',
  topic: 'Release candidates, staging validation, and blocker escalations'
}];


const initialSeedMessages = {};

export const useChatStore = create()(
  persist(
    (set, get) => ({
      messages: initialSeedMessages,
      channels: {},
      activeChannel: {},
      typingUsers: {},
      unreadCounts: {},

      sendMessage: (projectId, content, replyTo, attachments) => {
        const currentUser = useAuthStore.getState().currentUser;
        if (!currentUser || !content.trim()) return;

        const newMessage = {
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          projectId,
          userId: currentUser.id,
          senderName: currentUser.name,
          senderRole: currentUser.role,
          senderAvatarColor: currentUser.avatarColor,
          senderAvatarUrl: currentUser.avatarUrl,
          content: content.trim(),
          createdAt: new Date().toISOString(),
          replyTo,
          attachments,
          reactions: []
        };

        set((state) => {
          const currentMsgs = state.messages[projectId] || [];
          return {
            messages: {
              ...state.messages,
              [projectId]: [...currentMsgs, newMessage]
            }
          };
        });

        // Add to project audit activities
        useAppStore.getState().addActivity({
          organizationId: currentUser.organizationId,
          userId: currentUser.id,
          projectId,
          action: 'posted in project live chat',
          entityType: 'PROJECT',
          entityId: projectId,
          entityTitle: content.slice(0, 45) + (content.length > 45 ? '...' : ''),
          createdAt: new Date().toISOString()
        });
      },

      toggleReaction: (projectId, messageId, emoji, userId) => {
        set((state) => {
          const projectMsgs = state.messages[projectId] || [];
          const updated = projectMsgs.map((m) => {
            if (m.id !== messageId) return m;

            const reactions = [...(m.reactions || [])];
            const existingIdx = reactions.findIndex((r) => r.emoji === emoji);

            if (existingIdx >= 0) {
              const existing = reactions[existingIdx];
              const hasReacted = existing.userIds.includes(userId);

              if (hasReacted) {
                const newUserIds = existing.userIds.filter((id) => id !== userId);
                if (newUserIds.length === 0) {
                  reactions.splice(existingIdx, 1);
                } else {
                  reactions[existingIdx] = {
                    ...existing,
                    count: newUserIds.length,
                    userIds: newUserIds
                  };
                }
              } else {
                reactions[existingIdx] = {
                  ...existing,
                  count: existing.count + 1,
                  userIds: [...existing.userIds, userId]
                };
              }
            } else {
              reactions.push({
                emoji,
                count: 1,
                userIds: [userId]
              });
            }

            return { ...m, reactions };
          });

          return {
            messages: {
              ...state.messages,
              [projectId]: updated
            }
          };
        });
      },

      pinMessage: (projectId, messageId) => {
        set((state) => {
          const projectMsgs = state.messages[projectId] || [];
          return {
            messages: {
              ...state.messages,
              [projectId]: projectMsgs.map((m) =>
              m.id === messageId ? { ...m, pinned: !m.pinned } : m
              )
            }
          };
        });
      },

      deleteMessage: (projectId, messageId) => {
        set((state) => {
          const projectMsgs = state.messages[projectId] || [];
          return {
            messages: {
              ...state.messages,
              [projectId]: projectMsgs.filter((m) => m.id !== messageId)
            }
          };
        });
      },

      setActiveChannel: (projectId, channelId) => {
        set((state) => ({
          activeChannel: {
            ...state.activeChannel,
            [projectId]: channelId
          }
        }));
      },

      markProjectChatRead: (projectId) => {
        set((state) => ({
          unreadCounts: {
            ...state.unreadCounts,
            [projectId]: 0
          }
        }));
      },

      simulateTeammateReply: (projectId, contextPrompt) => {
        const potentialSenders = [
        {
          name: 'Administrator',
          role: 'ADMIN',
          avatarColor: '#172554',
          replies: [
          'Approved from security standpoint! Pipeline is looking green.',
          'I have verified the federation logs and everything checked out.',
          'Great milestone progress. Let me know if staging credentials need refreshing.']

        },
        {
          name: 'Hariharan',
          role: 'PROJECT_MANAGER',
          avatarColor: '#2563eb',
          replies: [
          'Thanks for the update! Sprint burndown velocity is right on track.',
          'Added to our sprint agenda for tomorrow.',
          'Acknowledged. Let me notify the stakeholders right away.']

        },
        {
          name: 'Sethu',
          role: 'DESIGNER',
          avatarColor: '#0f766e',
          replies: [
          'Got it! Reviewing design assets and components now.',
          'Pull request is up and all integration tests passed on branch.',
          'Reviewed the transition criteria — looks good to move forward.']

        }];


        const sender = potentialSenders[Math.floor(Math.random() * potentialSenders.length)];
        const replyText =
        contextPrompt || sender.replies[Math.floor(Math.random() * sender.replies.length)];

        // Set typing indicator
        set((state) => ({
          typingUsers: {
            ...state.typingUsers,
            [projectId]: [...(state.typingUsers[projectId] || []), sender.name]
          }
        }));

        // After 1.4s, send message and clear typing indicator
        setTimeout(() => {
          const replyMessage = {
            id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            projectId,
            userId: `u-sim-${sender.name.toLowerCase().replace(/\s+/g, '-')}`,
            senderName: sender.name,
            senderRole: sender.role,
            senderAvatarColor: sender.avatarColor,
            content: replyText,
            createdAt: new Date().toISOString(),
            reactions: [{ emoji: '👍', count: 1, userIds: ['system'] }]
          };

          set((state) => {
            const currentMsgs = state.messages[projectId] || [];
            const activeTyping = (state.typingUsers[projectId] || []).filter(
              (name) => name !== sender.name
            );
            return {
              messages: {
                ...state.messages,
                [projectId]: [...currentMsgs, replyMessage]
              },
              typingUsers: {
                ...state.typingUsers,
                [projectId]: activeTyping
              }
            };
          });
        }, 1400);
      }
    }),
    {
      name: 'flowexec-project-chat'
    }
  )
);