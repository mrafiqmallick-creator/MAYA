import { useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  Crown,
  Image as ImageIcon,
  LogIn,
  Menu,
  MessageSquare,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { ChatSession, PlanTier } from '../types';
import { getDateGroup } from '../utils/id';
import { MayaLogo } from './Icons';

interface SidebarProps {
  chats: ChatSession[];
  activeChatId: string | null;
  collapsed: boolean;
  mobileOpen: boolean;
  isLiveMode: boolean;
  plan: PlanTier;
  isOwner: boolean;
  accountName?: string | null;
  pendingApprovalCount: number;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onRenameChat: (id: string, title: string) => void;
  onTogglePin: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onOpenSearch: () => void;
  onOpenGems: () => void;
  onOpenAgent: () => void;
  onOpenStudio: () => void;
  onOpenLibrary: () => void;
  onOpenAuth: () => void;
  onOpenUpgrade: () => void;
  onOpenOwnerPanel: () => void;
  onOpenSettings: () => void;
}

const GROUP_ORDER = ['Pinned', 'Today', 'Yesterday', 'Previous 7 days', 'Older'];

export function Sidebar({
  chats,
  activeChatId,
  collapsed,
  mobileOpen,
  isLiveMode,
  plan,
  isOwner,
  accountName,
  pendingApprovalCount,
  onToggleCollapse,
  onCloseMobile,
  onNewChat,
  onSelectChat,
  onRenameChat,
  onTogglePin,
  onDeleteChat,
  onOpenSearch,
  onOpenGems,
  onOpenAgent,
  onOpenStudio,
  onOpenLibrary,
  onOpenAuth,
  onOpenUpgrade,
  onOpenOwnerPanel,
  onOpenSettings,
}: SidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  const grouped = new Map<string, ChatSession[]>();
  const sorted = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);

  for (const chat of sorted) {
    const label = chat.pinned ? 'Pinned' : getDateGroup(chat.updatedAt);
    const list = grouped.get(label) ?? [];
    list.push(chat);
    grouped.set(label, list);
  }

  const startRename = (chat: ChatSession) => {
    setEditingId(chat.id);
    setDraftTitle(chat.title);
  };

  const commitRename = (id: string) => {
    const trimmed = draftTitle.trim();
    if (trimmed) onRenameChat(id, trimmed);
    setEditingId(null);
  };

  const showLabels = !collapsed || mobileOpen;

  return (
    <>
      <div
        className={`sidebar-backdrop ${mobileOpen ? 'mobile-open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside
        id="maya-sidebar"
        className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}
        aria-label="Sidebar navigation"
      >
        <div className="sidebar-top">
          {showLabels && (
            <div className="sidebar-brand">
              <MayaLogo size={22} />
              <span>MAYA</span>
            </div>
          )}
          <button
            id="btn-sidebar-toggle"
            type="button"
            className="icon-btn sm"
            onClick={mobileOpen ? onCloseMobile : onToggleCollapse}
            title={showLabels ? 'Collapse sidebar' : 'Expand sidebar'}
            aria-label={showLabels ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        <button
          id="btn-new-chat"
          type="button"
          className="sidebar-new-chat"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          title="New chat (Ctrl+Alt+N)"
        >
          <Plus size={18} />
          {showLabels && (
            <>
              <span>New chat</span>
              <span className="shortcut-hint">Alt+N</span>
            </>
          )}
        </button>

        {showLabels && (
          <button
            id="btn-open-search"
            type="button"
            className="sidebar-search-btn"
            onClick={() => {
              onOpenSearch();
              onCloseMobile();
            }}
          >
            <Search size={15} />
            <span>Search chats</span>
            <kbd>Ctrl+K</kbd>
          </button>
        )}

        <div className="sidebar-nav-section">
          <button
            id="nav-agent"
            type="button"
            className="sidebar-nav-btn"
            onClick={() => {
              onOpenAgent();
              onCloseMobile();
            }}
            title="AI Assistant & Autonomous Agent (Premium)"
          >
            <Bot size={17} />
            {showLabels && (
              <>
                <span>AI Agent</span>
                {plan === 'free' && (
                  <span className="model-tier-tag" style={{ marginLeft: 'auto' }}>
                    Pro
                  </span>
                )}
              </>
            )}
          </button>
          <button
            id="nav-gems"
            type="button"
            className="sidebar-nav-btn"
            onClick={() => {
              onOpenGems();
              onCloseMobile();
            }}
            title="Gems — Custom AI Assistants"
          >
            <Sparkles size={17} />
            {showLabels && <span>Gems</span>}
          </button>
          <button
            id="nav-studio"
            type="button"
            className="sidebar-nav-btn"
            onClick={() => {
              onOpenStudio();
              onCloseMobile();
            }}
            title="Image Studio"
          >
            <ImageIcon size={17} />
            {showLabels && <span>Image Studio</span>}
          </button>
          <button
            id="nav-library"
            type="button"
            className="sidebar-nav-btn"
            onClick={() => {
              onOpenLibrary();
              onCloseMobile();
            }}
            title="Prompt Library"
          >
            <BookOpen size={17} />
            {showLabels && <span>Prompt Library</span>}
          </button>
        </div>

        {showLabels && (
          <div className="sidebar-scroll">
            {chats.length === 0 ? (
              <div className="sidebar-empty">
                Your conversations will appear here. Start a new chat or explore Gems.
              </div>
            ) : (
              GROUP_ORDER.filter((g) => grouped.has(g)).map((group) => (
                <div key={group}>
                  <div className="sidebar-group-label">{group}</div>
                  {grouped.get(group)!.map((chat) => {
                    const isActive = chat.id === activeChatId;
                    const isEditing = editingId === chat.id;
                    return (
                      <div
                        key={chat.id}
                        className={`chat-item ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          if (!isEditing) {
                            onSelectChat(chat.id);
                            onCloseMobile();
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !isEditing) {
                            onSelectChat(chat.id);
                            onCloseMobile();
                          }
                        }}
                      >
                        {chat.pinned ? <Pin size={13} style={{ flexShrink: 0 }} /> : <MessageSquare size={14} style={{ flexShrink: 0, opacity: 0.7 }} />}
                        {isEditing ? (
                          <>
                            <input
                              className="chat-item-rename-input"
                              value={draftTitle}
                              autoFocus
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setDraftTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitRename(chat.id);
                                if (e.key === 'Escape') setEditingId(null);
                              }}
                              onBlur={() => commitRename(chat.id)}
                            />
                            <button
                              type="button"
                              className="chat-action-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                commitRename(chat.id);
                              }}
                              aria-label="Save title"
                            >
                              <Check size={13} />
                            </button>
                          </>
                        ) : (
                          <>
                            <span className="chat-item-title" title={chat.title}>
                              {chat.title}
                            </span>
                            <div className="chat-item-actions" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                className="chat-action-btn"
                                title={chat.pinned ? 'Unpin' : 'Pin'}
                                aria-label={chat.pinned ? 'Unpin chat' : 'Pin chat'}
                                onClick={() => onTogglePin(chat.id)}
                              >
                                <Pin size={12} />
                              </button>
                              <button
                                type="button"
                                className="chat-action-btn"
                                title="Rename"
                                aria-label="Rename chat"
                                onClick={() => startRename(chat)}
                              >
                                <Pencil size={12} />
                              </button>
                              <button
                                type="button"
                                className="chat-action-btn danger"
                                title="Delete"
                                aria-label="Delete chat"
                                onClick={() => onDeleteChat(chat.id)}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        )}

        <div className="sidebar-footer" style={{ marginTop: showLabels ? undefined : 'auto' }}>
          {isOwner && (
            <button
              id="nav-owner-approvals"
              type="button"
              className="sidebar-nav-btn"
              onClick={() => {
                onOpenOwnerPanel();
                onCloseMobile();
              }}
              title="Owner Payment Approvals"
            >
              <ShieldCheck size={17} style={{ color: 'var(--success)' }} />
              {showLabels && (
                <>
                  <span>Approvals</span>
                  {pendingApprovalCount > 0 && (
                    <span className="pending-count-badge">{pendingApprovalCount}</span>
                  )}
                </>
              )}
            </button>
          )}
          <button
            id="nav-upgrade"
            type="button"
            className="sidebar-nav-btn"
            onClick={() => {
              onOpenUpgrade();
              onCloseMobile();
            }}
            title={plan === 'free' ? 'Upgrade to Lifetime Premium (₹99)' : 'View Plan'}
          >
            <Crown size={17} style={{ color: plan === 'free' ? 'var(--amber)' : 'var(--accent)' }} />
            {showLabels && (
              <>
                <span>
                  {plan === 'owner'
                    ? 'Owner · Free'
                    : plan === 'lifetime'
                      ? 'Lifetime Pro'
                      : 'Upgrade ₹99'}
                </span>
                {plan === 'free' && (
                  <span className="model-tier-tag" style={{ marginLeft: 'auto' }}>
                    Lifetime
                  </span>
                )}
              </>
            )}
          </button>
          <button
            id="nav-auth"
            type="button"
            className="sidebar-nav-btn"
            onClick={() => {
              onOpenAuth();
              onCloseMobile();
            }}
            title={accountName ? `Signed in as ${accountName}` : 'Login / Register'}
          >
            <LogIn size={17} />
            {showLabels && (
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {accountName ? accountName : 'Login / Register'}
              </span>
            )}
          </button>
          <button
            id="nav-settings"
            type="button"
            className="sidebar-nav-btn"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            title="Settings & API Key"
          >
            <Settings size={17} />
            {showLabels && (
              <>
                <span>Settings</span>
                <span
                  className={`sidebar-status-dot ${isLiveMode ? 'live' : 'demo'}`}
                  style={{ marginLeft: 'auto' }}
                  title={isLiveMode ? 'Live Gemini API connected' : 'Demo mode active'}
                />
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
