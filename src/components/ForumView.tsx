import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowBigUp,
  ArrowLeft,
  BookmarkPlus,
  BookOpen,
  CalendarCheck,
  Check,
  Copy,
  Flag,
  Flame,
  HeartHandshake,
  Highlighter,
  KeyRound,
  Lock,
  MessageSquare,
  Plus,
  Search,
  Send,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CritiqueExchangeItem,
  ForumCommunity,
  ForumPost,
  ReadingFeedbackMode,
  UserProfile,
  WritingDocument,
  WritingGroup,
  WritingGroupMember,
} from '../types';
import { removeWritingGroupMemberInCloud, writingGroupDocId } from '../services/storageService';
import { SafetyVerdict, screenFieldsForSafety } from '../utils/safetyModeration';
import { LegalModalTab, ReportTargetContext } from './LegalSafetyModal';
import { SafetyNoticeBanner } from './SafetyNoticeBanner';

interface ForumViewProps {
  communities: ForumCommunity[];
  joinedCommunityIds: string[];
  posts: ForumPost[];
  writingGroups: WritingGroup[];
  documents?: WritingDocument[];
  critiqueQueue?: CritiqueExchangeItem[];
  critiqueKarma?: number;
  profile: UserProfile;
  currentUserId: string;
  currentUserName: string;
  onCreatePost: (payload: {
    communityId: string;
    communitySlug: string;
    title: string;
    body: string;
    postType: ForumPost['postType'];
  }) => void;
  onCreateCommunity: (payload: { slug: string; name: string; description: string }) => void;
  onToggleJoinCommunity: (communityId: string) => void;
  onUpdateWritingGroups: (groups: WritingGroup[]) => void;
  onUpvotePost: (postId: string) => void;
  onAddReply: (postId: string, body: string) => void;
  onSubmitCritiqueFeedback?: (itemId: string, body: string, quotedLine?: string) => void;
  onHighlightCritiqueLine?: (itemId: string, lineText: string, note?: string) => void;
  onSaveInspirationLine?: (title: string, quoteText: string) => void;
  onPostToCritiqueExchange?: (item: Omit<CritiqueExchangeItem, 'id' | 'critiques' | 'createdAt'>) => void;
  onSyncWritingGroup?: (group: WritingGroup) => void;
  onJoinGroupByCode?: (code: string) => Promise<WritingGroup | null>;
  initialCommunitySlug?: string | null;
  onOpenLegal?: (tab?: LegalModalTab) => void;
  onReportContent?: (target: ReportTargetContext) => void;
}

function getDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLastNDays(n: number): { key: string; shortLabel: string; dayNum: string }[] {
  const out: { key: string; shortLabel: string; dayNum: string }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const dt = new Date(Date.now() - i * 86_400_000);
    out.push({
      key: getDateKey(dt),
      shortLabel: dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
      dayNum: String(dt.getDate()),
    });
  }
  return out;
}

function computeStreak(logs: Record<string, number>): number {
  let streak = 0;
  const todayKey = getDateKey(new Date());
  const startOffset = (logs[todayKey] || 0) > 0 ? 0 : 1;
  for (let i = startOffset; i < 365; i++) {
    const key = getDateKey(new Date(Date.now() - i * 86_400_000));
    if ((logs[key] || 0) > 0) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

export const ForumView: React.FC<ForumViewProps> = ({
  communities,
  joinedCommunityIds,
  posts,
  writingGroups,
  documents = [],
  critiqueQueue = [],
  critiqueKarma = 2,
  profile,
  currentUserId,
  currentUserName,
  onCreatePost,
  onCreateCommunity,
  onToggleJoinCommunity,
  onUpdateWritingGroups,
  onUpvotePost,
  onAddReply,
  onSubmitCritiqueFeedback,
  onHighlightCritiqueLine,
  onSaveInspirationLine,
  onPostToCritiqueExchange,
  onSyncWritingGroup,
  onJoinGroupByCode,
  initialCommunitySlug,
  onOpenLegal,
  onReportContent,
}) => {
  const [forumSection, setForumSection] = useState<'discussions' | 'critique' | 'groups'>(
    initialCommunitySlug ? 'discussions' : 'critique'
  );
  const [safetyBlock, setSafetyBlock] = useState<SafetyVerdict | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string>(initialCommunitySlug || 'all');

  useEffect(() => {
    if (initialCommunitySlug) {
      setForumSection('discussions');
      setSelectedSlug(initialCommunitySlug);
    }
  }, [initialCommunitySlug]);
  const [feedScope, setFeedScope] = useState<'all' | 'joined'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [fullScreenPostId, setFullScreenPostId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  // Evening Reading Circle & Reciprocal Critique state
  const [activeCircleItemId, setActiveCircleItemId] = useState<string>('');
  const [showCircleComposer, setShowCircleComposer] = useState(false);
  const [circleTextSize, setCircleTextSize] = useState<'cozy' | 'large'>('cozy');
  const [circleWarmPaper, setCircleWarmPaper] = useState(false);
  const [circleMarginTab, setCircleMarginTab] = useState<'notes' | 'highlights'>('notes');
  const [critiqueDrafts, setCritiqueDrafts] = useState<Record<string, string>>({});
  const [selectedLineMap, setSelectedLineMap] = useState<Record<string, string>>({});
  const [lineNoteMap, setLineNoteMap] = useState<Record<string, string>>({});
  const [critiqueToast, setCritiqueToast] = useState('');
  const [showSubmitCritique, setShowSubmitCritique] = useState(false);
  const [critTitle, setCritTitle] = useState('');
  const [critGenre, setCritGenre] = useState('Short Fiction');
  const [critFeedbackMode, setCritFeedbackMode] = useState<ReadingFeedbackMode>('encouragement');
  const [critExcerpt, setCritExcerpt] = useState('');
  const [critQuestion, setCritQuestion] = useState('');
  const [critSourceDocId, setCritSourceDocId] = useState('');

  const [showNewPost, setShowNewPost] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postType, setPostType] = useState<ForumPost['postType']>('doubt');
  const [postCommunityId, setPostCommunityId] = useState(communities[0]?.id || 'comm-craft');

  const [showNewCommunity, setShowNewCommunity] = useState(false);
  const [commName, setCommName] = useState('');
  const [commDesc, setCommDesc] = useState('');

  // Writing Groups & Consistency Tracker state
  const [activeGroupId, setActiveGroupId] = useState<string>(writingGroups[0]?.id || '');
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupGoalWords, setGroupGoalWords] = useState(300);
  const [inviteInput, setInviteInput] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [todayWordsInput, setTodayWordsInput] = useState('350');
  const [copiedCode, setCopiedCode] = useState(false);

  const todayKey = useMemo(() => getDateKey(new Date()), []);
  const last14Days = useMemo(() => getLastNDays(14), []);

  const activeFullScreenPost = useMemo(
    () => (fullScreenPostId ? posts.find((p) => p.id === fullScreenPostId) || null : null),
    [fullScreenPostId, posts]
  );

  useEffect(() => {
    if (!fullScreenPostId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullScreenPostId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullScreenPostId]);

  const selectedCommunity = useMemo(
    () => (selectedSlug === 'all' ? null : communities.find((c) => c.slug === selectedSlug) || null),
    [communities, selectedSlug]
  );

  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      const matchesComm = selectedSlug === 'all' || p.communitySlug === selectedSlug;
      const matchesJoined =
        selectedSlug !== 'all' || feedScope === 'all' || joinedCommunityIds.includes(p.communityId);
      const q = searchQuery.trim().toLowerCase();
      const matchesQ =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.communitySlug.toLowerCase().includes(q);
      return matchesComm && matchesJoined && matchesQ;
    });
  }, [posts, selectedSlug, feedScope, joinedCommunityIds, searchQuery]);

  const activeGroup = useMemo(
    () => writingGroups.find((g) => g.id === activeGroupId) || writingGroups[0] || null,
    [writingGroups, activeGroupId]
  );

  const isMemberOfActiveGroup = useMemo(() => {
    if (!activeGroup) return false;
    return activeGroup.members.some(
      (m) => m.id === currentUserId || m.id === 'local-writer' || m.handle === profile.handle
    );
  }, [activeGroup, currentUserId, profile.handle]);

  const handleSubmitPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() || !postBody.trim()) return;
    const verdict = screenFieldsForSafety([postTitle, postBody], 'forum_post');
    if (!verdict.allowed) {
      setSafetyBlock(verdict);
      return;
    }
    setSafetyBlock(null);
    const comm = communities.find((c) => c.id === postCommunityId) || communities[0];
    onCreatePost({
      communityId: comm.id,
      communitySlug: comm.slug,
      title: postTitle.trim(),
      body: postBody.trim(),
      postType,
    });
    setPostTitle('');
    setPostBody('');
    setShowNewPost(false);
  };

  const handleSubmitCommunity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commName.trim()) return;
    const verdict = screenFieldsForSafety([commName, commDesc], 'circle_create');
    if (!verdict.allowed) {
      setSafetyBlock(verdict);
      return;
    }
    setSafetyBlock(null);
    const slug = commName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 32) || 'BookCircle';
    onCreateCommunity({
      slug,
      name: commName.trim(),
      description: commDesc.trim() || 'Community book discussions and reading doubts.',
    });
    setCommName('');
    setCommDesc('');
    setShowNewCommunity(false);
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    const verdict = screenFieldsForSafety([groupName, groupDesc], 'circle_create');
    if (!verdict.allowed) {
      setSafetyBlock(verdict);
      return;
    }
    setSafetyBlock(null);
    const now = Date.now();
    const randomTag = crypto.randomUUID().replaceAll('-', '').slice(0, 28).toUpperCase();
    const newMember: WritingGroupMember = {
      id: currentUserId,
      name: profile.displayName || currentUserName,
      handle: profile.handle || 'october_writer',
      avatarColor: profile.avatarColor || '#D4A359',
      avatarUrl: profile.avatarUrl,
      dailyGoalWords: Math.max(50, groupGoalWords),
      logs: {
        [todayKey]: Number(todayWordsInput) > 0 ? Number(todayWordsInput) : 0,
      },
    };
    const inviteCode = `OCT-${randomTag}`;
    const nextGroup: WritingGroup = {
      id: writingGroupDocId(inviteCode),
      creatorId: currentUserId,
      memberIds: [currentUserId],
      name: groupName.trim(),
      description:
        groupDesc.trim() || 'Accountability pact for daily writing consistency and gentle check-ins.',
      inviteCode,
      dailyGoalWords: Math.max(50, groupGoalWords),
      createdAt: now,
      members: [newMember],
    };
    const next = [nextGroup, ...writingGroups];
    onUpdateWritingGroups(next);
    onSyncWritingGroup?.(nextGroup);
    setActiveGroupId(nextGroup.id);
    setGroupName('');
    setGroupDesc('');
    setShowNewGroup(false);
  };

  const handleJoinGroup = (group: WritingGroup) => {
    const already = group.members.some(
      (m) => m.id === currentUserId || m.id === 'local-writer' || m.handle === profile.handle
    );
    if (already) return;
    if (group.revokedMemberIds?.includes(currentUserId)) {
      setInviteError('Your access was revoked. Contact the group host.');
      return;
    }
    if (onJoinGroupByCode && currentUserId !== 'local-writer' && !group.isDemoSample) {
      void onJoinGroupByCode(group.inviteCode).then((joined) => {
        if (joined) setActiveGroupId(joined.id);
        else setInviteError('Could not join. The invite may be invalid or your access revoked.');
      });
      return;
    }
    const me: WritingGroupMember = {
      id: currentUserId,
      name: profile.displayName || currentUserName,
      handle: profile.handle || 'october_writer',
      avatarColor: profile.avatarColor || '#D4A359',
      avatarUrl: profile.avatarUrl,
      dailyGoalWords: group.dailyGoalWords,
      logs: {},
    };
    const updatedGroup: WritingGroup = {
      ...group,
      memberIds: Array.from(new Set([...(group.memberIds || []), currentUserId])),
      members: [me, ...group.members],
    };
    const next = writingGroups.map((g) => (g.id === group.id ? updatedGroup : g));
    onUpdateWritingGroups(next);
    onSyncWritingGroup?.(updatedGroup);
    setActiveGroupId(group.id);
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = inviteInput.trim().toUpperCase();
    if (!code) return;
    const match = writingGroups.find((g) => g.inviteCode.toUpperCase() === code);
    if (match) {
      setInviteError('');
      handleJoinGroup(match);
      setActiveGroupId(match.id);
      setInviteInput('');
      return;
    }
    if (onJoinGroupByCode) {
      setInviteError('');
      const joinedRemote = await onJoinGroupByCode(code);
      if (joinedRemote) {
        setActiveGroupId(joinedRemote.id);
        setInviteInput('');
        return;
      }
    }
    setInviteError('Could not join. Check the invite code and your access with the group host.');
  };

  const handleLogTodayConsistency = (wordsToAdd: number, replace = false) => {
    if (!activeGroup) return;
    const safeWords = Math.max(0, Math.round(wordsToAdd));
    let updatedTarget: WritingGroup | null = null;
    const next = writingGroups.map((g) => {
      if (g.id !== activeGroup.id) return g;
      const hasMe = g.members.some(
        (m) => m.id === currentUserId || m.id === 'local-writer' || m.handle === profile.handle
      );
      const updatedMembers = hasMe
        ? g.members.map((m) => {
            if (m.id !== currentUserId && m.id !== 'local-writer' && m.handle !== profile.handle) {
              return m;
            }
            const currentVal = m.logs[todayKey] || 0;
            return {
              ...m,
              name: profile.displayName || m.name,
              handle: profile.handle || m.handle,
              avatarColor: profile.avatarColor || m.avatarColor,
              avatarUrl: profile.avatarUrl,
              logs: {
                ...m.logs,
                [todayKey]: replace ? safeWords : currentVal + safeWords,
              },
            };
          })
        : [
            {
              id: currentUserId,
              name: profile.displayName || currentUserName,
              handle: profile.handle || 'october_writer',
              avatarColor: profile.avatarColor || '#D4A359',
              avatarUrl: profile.avatarUrl,
              dailyGoalWords: g.dailyGoalWords,
              logs: { [todayKey]: safeWords },
            },
            ...g.members,
          ];
      updatedTarget = {
        ...g,
        memberIds: Array.from(new Set([...(g.memberIds || []), currentUserId])),
        members: updatedMembers,
      };
      return updatedTarget;
    });
    onUpdateWritingGroups(next);
    if (updatedTarget) {
      onSyncWritingGroup?.(updatedTarget);
    }
  };

  const copyInviteCode = (code: string) => {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1600);
  };

  return (
    <div className="flex-1 h-full overflow-y-auto px-6 md:px-12 py-10">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Warm Illustrative Reading Circle Masthead */}
        <header className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-8 space-y-3">
              <div>
                <p className="text-[12px] font-medium text-[var(--ink-warm)]">
                  Evening Salon
                </p>
                <h1 className="font-editorial text-2xl md:text-3xl font-medium tracking-tight text-[var(--text-primary)] mt-0.5">
                  Reading Circle
                </h1>
                <p className="text-sm text-[var(--text-secondary)] mt-1.5 max-w-xl leading-relaxed">
                  Read a fellow writer&apos;s pages, highlight lines that stayed with you, and share thoughtful human feedback in a calm, safe space.
                </p>
              </div>

              <div className="pt-1">
                {forumSection === 'discussions' ? (
                  <button
                    type="button"
                    onClick={() => setShowNewPost(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Start Discussion
                  </button>
                ) : forumSection === 'critique' ? (
                  <button
                    type="button"
                    onClick={() => setShowSubmitCritique(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Share Excerpt
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowNewGroup(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New Writing Circle
                  </button>
                )}
              </div>
            </div>
          </div>

          <nav
            aria-label="Reading Circle sections"
            className="flex items-center justify-between gap-4 border-b border-[var(--border-hairline)]/70 overflow-x-auto"
          >
            <div className="flex items-center gap-6">
              {(
                [
                  { id: 'critique', label: 'Evening Table', icon: HeartHandshake },
                  { id: 'groups', label: 'Writing Circles', icon: Users },
                  { id: 'discussions', label: 'Craft Discussions', icon: MessageSquare },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = forumSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setForumSection(tab.id)}
                    className={`pb-3 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[var(--ink-warm)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 ${active ? 'text-[var(--ink-warm)]' : 'opacity-70'}`}
                    />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="pb-3 hidden sm:flex items-center gap-2 text-xs text-[var(--text-muted)] whitespace-nowrap shrink-0">
              <span>Circle Karma</span>
              <span className="font-editorial text-base font-medium text-[var(--ink-warm)] font-mono-nums">
                {critiqueKarma}
              </span>
            </div>
          </nav>
        </header>

        <SafetyNoticeBanner
          verdict={safetyBlock}
          onDismiss={() => setSafetyBlock(null)}
          onOpenLegal={onOpenLegal}
        />

        {forumSection === 'discussions' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Communities Sidebar */}
            <aside className="lg:col-span-4 indie-surface border p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-medium text-[var(--text-muted)]">
                  October Circles ({joinedCommunityIds.length} joined)
                </h2>
                <button
                  type="button"
                  onClick={() => setShowNewCommunity(true)}
                  className="text-xs font-medium text-[var(--ink-warm)] hover:underline"
                >
                  + Create o/
                </button>
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedSlug('all')}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    selectedSlug === 'all'
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60 border border-transparent'
                  }`}
                >
                  All o/ Communities
                </button>

                {communities.map((c) => {
                  const joined = joinedCommunityIds.includes(c.id);
                  return (
                    <div
                      key={c.id}
                      className={`flex items-start justify-between gap-2 px-3 py-2.5 rounded-lg transition-colors ${
                        selectedSlug === c.slug
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60 border border-transparent'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedSlug(c.slug)}
                        className="flex-1 min-w-0 text-left"
                      >
                        <p className="text-xs font-semibold truncate">o/{c.slug}</p>
                        <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 mt-0.5">
                          {c.description}
                        </p>
                        <p className="text-[10px] font-mono-nums text-[var(--text-muted)] mt-1">
                          {c.memberCount ?? 1} members
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleJoinCommunity(c.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors shrink-0 whitespace-nowrap flex items-center gap-1 ${
                          joined
                            ? 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-warm)] hover:text-[var(--text-primary)]'
                            : 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90'
                        }`}
                      >
                        {joined ? (
                          <>
                            <UserCheck className="w-3 h-3" />
                            Joined
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3 h-3" />
                            Join
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* Feed Stream */}
            <div className="lg:col-span-8 space-y-4">
              {/* Filter & Search Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {selectedSlug === 'all' && (
                    <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                      <button
                        type="button"
                        onClick={() => setFeedScope('all')}
                        className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                          feedScope === 'all'
                            ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        All Posts
                      </button>
                      <button
                        type="button"
                        onClick={() => setFeedScope('joined')}
                        className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                          feedScope === 'joined'
                            ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        Joined Circles
                      </button>
                    </div>
                  )}
                </div>

                <div className="relative flex-1 sm:flex-initial">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search o/ threads..."
                    className="pl-9 pr-4 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] w-full sm:w-64"
                  />
                </div>
              </div>

              {/* Active Community Header */}
              {selectedCommunity && (
                <div className="indie-surface border p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                      o/{selectedCommunity.slug} — {selectedCommunity.name}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {selectedCommunity.description}
                    </p>
                    <p className="text-[11px] font-mono-nums text-[var(--text-muted)] mt-1">
                      {selectedCommunity.memberCount ?? 1} members
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleJoinCommunity(selectedCommunity.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors shrink-0 flex items-center gap-1.5 ${
                      joinedCommunityIds.includes(selectedCommunity.id)
                        ? 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-warm)]'
                        : 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90'
                    }`}
                  >
                    {joinedCommunityIds.includes(selectedCommunity.id) ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Joined Circle
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        Join Circle
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Posts List — clicking any post opens it full screen */}
              <div className="space-y-3">
                {filteredPosts.length === 0 ? (
                  <div className="py-12 text-center space-y-2 indie-surface border">
                    <p className="font-editorial text-lg text-[var(--text-primary)]">
                      No posts yet
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {feedScope === 'joined' && joinedCommunityIds.length === 0
                        ? 'Join a group on the left to see its posts.'
                        : 'Start a post or question.'}
                    </p>
                  </div>
                ) : (
                  filteredPosts.map((post) => (
                    <motion.article
                      layout
                      key={post.id}
                      className="indie-surface border p-5 space-y-3 hover:border-[var(--ink-warm)]/55 transition-colors"
                    >
                      <div className="flex items-start gap-4">
                        <button
                          type="button"
                          onClick={() => onUpvotePost(post.id)}
                          className="flex flex-col items-center gap-0.5 px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--ink-warm)] hover:text-[var(--ink-warm)] transition-colors shrink-0"
                        >
                          <ArrowBigUp className="w-4 h-4" />
                          <span className="font-mono-nums text-xs font-medium">{post.upvotes}</span>
                        </button>

                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setFullScreenPostId(post.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setFullScreenPostId(post.id);
                            }
                          }}
                          className="flex-1 min-w-0 space-y-2 cursor-pointer text-left focus:outline-none"
                        >
                          <p className="text-xs text-[var(--text-muted)]">
                            <span className="text-[var(--ink-warm)] font-medium">
                              o/{post.communitySlug}
                            </span>{' '}
                            · Posted by {post.authorName} ·{' '}
                            <span className="capitalize">{post.postType}</span>
                          </p>

                          <h3 className="font-editorial text-lg font-medium text-[var(--text-primary)] hover:text-[var(--ink-warm)] transition-colors">
                            {post.title}
                          </h3>

                          <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-3">
                            {post.body}
                          </p>

                          <div className="pt-1 flex items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
                            <span className="flex items-center gap-1.5 hover:text-[var(--text-primary)]">
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span className="font-mono-nums">
                                {post.replies?.length ?? post.replyCount} replies
                              </span>
                            </span>
                            <span className="text-[11px] font-medium text-[var(--ink-warm)]">
                              Open full thread →
                            </span>
                          </div>
                        </div>
                      </div>
                    </motion.article>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : forumSection === 'critique' ? (
          /* Serene Evening Reading Salon — One Piece in Focus at a Time */
          <div className="space-y-6">
            {critiqueToast && (
              <div className="px-4 py-2.5 rounded-[6px] border border-[var(--ink-warm)]/40 bg-[var(--ink-warm)]/10 text-xs text-[var(--text-primary)] flex items-center justify-between">
                <span>{critiqueToast}</span>
                <button type="button" onClick={() => setCritiqueToast('')}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {critiqueQueue.length === 0 ? (
              <div className="py-16 text-center space-y-2 border border-dashed border-[var(--border-hairline)] rounded-[6px]">
                <p className="font-editorial text-xl text-[var(--text-primary)]">
                  The evening reading table is quiet
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Share an excerpt above to start tonight&apos;s reading circle.
                </p>
              </div>
            ) : (
              (() => {
                const activeIndex = Math.max(
                  0,
                  critiqueQueue.findIndex((i) => i.id === activeCircleItemId)
                );
                const activeItem = critiqueQueue[activeIndex] || critiqueQueue[0];
                const draft = critiqueDrafts[activeItem.id] || '';
                const charsLeft = Math.max(0, 40 - draft.trim().length);
                const selectedLine = selectedLineMap[activeItem.id] || '';
                const lines = activeItem.excerpt
                  .split(/\n+/)
                  .map((l) => l.trim())
                  .filter(Boolean);
                const activeModeLabel =
                  activeItem.feedbackMode === 'encouragement'
                    ? 'Seeking Encouragement'
                    : activeItem.feedbackMode === 'interpretation'
                      ? 'Seeking Interpretation'
                      : 'Seeking Detailed Criticism';
                const promptStarters =
                  activeItem.feedbackMode === 'encouragement'
                    ? [
                        'The moment that stayed with me most was ',
                        'I loved the quiet atmosphere you built when ',
                      ]
                    : activeItem.feedbackMode === 'interpretation'
                      ? [
                          'Reading between the lines, I sensed that ',
                          'The shift in mood felt strongest when ',
                        ]
                      : [
                          'The pacing worked really well around ',
                          'One small question I lingered on as a reader: ',
                        ];
                const activeReadMin =
                  activeItem.readTimeMin || Math.max(1, Math.round(activeItem.wordCount / 160));
                const composerVisible = showCircleComposer || draft.trim().length > 0;
                const highlightCount = activeItem.highlightedLines?.length || 0;
                const noteCount = activeItem.critiques.length;

                const goToPiece = (idx: number) => {
                  const target = critiqueQueue[idx];
                  if (!target) return;
                  setActiveCircleItemId(target.id);
                  setShowCircleComposer(false);
                };

                return (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-9 items-start">
                    {/* Left Column: Editorial Table of Contents */}
                    <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-6">
                      <div className="space-y-1 px-1">
                        <p className="text-xs font-medium text-[var(--text-primary)]">
                          Tonight&apos;s Reading Table
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                          Read at your own pace. Highlight a favorite line or leave a gentle note to earn +1 Circle Karma.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        {critiqueQueue.map((item, idx) => {
                          const isCurrent = item.id === activeItem.id;
                          const readMin =
                            item.readTimeMin || Math.max(1, Math.round(item.wordCount / 160));
                          const modeShort =
                            item.feedbackMode === 'encouragement'
                              ? 'Encouragement'
                              : item.feedbackMode === 'interpretation'
                                ? 'Interpretation'
                                : 'Criticism';
                          const hasParticipated =
                            item.critiques.some((c) => c.reviewerName === currentUserName) ||
                            (item.highlightedLines || []).some(
                              (h) => h.readerName === currentUserName
                            );

                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => goToPiece(idx)}
                              className={`w-full text-left px-4 py-3.5 rounded-[6px] border transition-all flex items-start gap-3 ${
                                isCurrent
                                  ? 'border-[var(--ink-warm)]/60 bg-[var(--bg-surface)] shadow-sm'
                                  : 'border-transparent hover:bg-[var(--bg-surface)]/65'
                              }`}
                            >
                              <span
                                className={`text-[11px] font-mono-nums pt-0.5 shrink-0 ${
                                  isCurrent ? 'text-[var(--ink-warm)] font-semibold' : 'text-[var(--text-muted)]'
                                }`}
                              >
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-start justify-between gap-2">
                                  <p
                                    className={`font-editorial text-[15.5px] leading-snug ${
                                      isCurrent
                                        ? 'text-[var(--text-primary)] font-medium'
                                        : 'text-[var(--text-secondary)]'
                                    }`}
                                  >
                                    {item.title}
                                  </p>
                                  {hasParticipated && (
                                    <Check
                                      aria-label="Responded"
                                      className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-1"
                                    />
                                  )}
                                </div>
                                <p className="text-[11px] text-[var(--text-muted)]">
                                  {item.authorName} · {item.genre} ·{' '}
                                  <span className="font-mono-nums">{readMin} min</span>
                                </p>
                                <p className="text-[11px] text-[var(--ink-warm)]/85">
                                  {modeShort}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="px-2 pt-3 border-t border-[var(--border-hairline)]/60 space-y-2 text-[11px] text-[var(--text-muted)]">
                        <p className="flex items-center gap-1.5">
                          <Lock className="w-3 h-3 shrink-0" />
                          Private to circle members to protect first-publication rights.
                        </p>
                        <p className="font-mono-nums">
                          Karma ready to share:{' '}
                          <span className="text-[var(--text-primary)] font-medium">
                            {critiqueKarma} / 2
                          </span>
                        </p>
                      </div>
                    </aside>

                    {/* Right Column: Serene Literary Reading Sheet */}
                    <article className="lg:col-span-8 space-y-6 min-w-0">
                      <div
                        style={
                          circleWarmPaper
                            ? {
                                backgroundColor: '#F7F2E7',
                                color: '#241E18',
                                borderColor: 'rgba(84, 62, 40, 0.18)',
                              }
                            : undefined
                        }
                        className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--paper-surface)] p-6 sm:p-9 md:p-11 space-y-7 transition-colors"
                      >
                        {/* Top Reading Comfort Bar */}
                        <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] opacity-75">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="font-medium" style={circleWarmPaper ? { color: '#9C4D2B' } : { color: 'var(--ink-warm)' }}>
                              {activeItem.genre}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-nums">{activeReadMin} min read</span>
                            <span aria-hidden="true">·</span>
                            <span>{activeModeLabel}</span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setCircleTextSize((s) => (s === 'cozy' ? 'large' : 'cozy'))
                              }
                              title="Toggle reading text size"
                              className="px-2 py-1 rounded border border-current/20 text-[11px] font-medium hover:opacity-100"
                            >
                              {circleTextSize === 'cozy' ? 'Aa Larger' : 'Aa Cozy'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setCircleWarmPaper((v) => !v)}
                              title="Toggle warm paper reading sheet"
                              className="px-2 py-1 rounded border border-current/20 text-[11px] font-medium hover:opacity-100"
                            >
                              {circleWarmPaper ? 'Theme Paper' : 'Warm Paper'}
                            </button>
                            {onReportContent && (
                              <button
                                type="button"
                                onClick={() =>
                                  onReportContent({
                                    targetType: 'critique_piece',
                                    targetId: activeItem.id,
                                    targetTitle: activeItem.title,
                                    targetAuthor: activeItem.authorName,
                                  })
                                }
                                title="Report safety or legal concern"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-current/20 text-[11px] font-medium hover:opacity-100"
                              >
                                <Flag className="w-3 h-3" />
                                <span>Report</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Piece Title & Author Guidance */}
                        <header className="space-y-3 pb-6 border-b border-current/10">
                          <h2 className="font-editorial text-2xl sm:text-3xl font-medium tracking-tight leading-tight">
                            {activeItem.title}
                          </h2>
                          <p className="text-xs opacity-75">
                            Written by <span className="font-medium opacity-100">{activeItem.authorName}</span>
                          </p>
                          {activeItem.feedbackWanted && (
                            <p className="text-xs leading-relaxed opacity-85 pt-1 max-w-2xl">
                              <span className="opacity-65">Author&apos;s note — </span>
                              {activeItem.feedbackWanted}
                            </p>
                          )}
                        </header>

                        {/* Clickable Line-by-Line Reading Surface */}
                        <div
                          className={`space-y-3 font-editorial max-w-[62ch] ${
                            circleTextSize === 'large'
                              ? 'text-[19px] leading-[1.95]'
                              : 'text-[16.5px] leading-[1.88]'
                          }`}
                        >
                          {lines.map((line, lIdx) => {
                            const isPicked = selectedLine === line;
                            const prevHighlights = (activeItem.highlightedLines || []).filter(
                              (h) => h.lineText === line
                            );
                            return (
                              <button
                                key={lIdx}
                                type="button"
                                onClick={() =>
                                  setSelectedLineMap((prev) => ({
                                    ...prev,
                                    [activeItem.id]: isPicked ? '' : line,
                                  }))
                                }
                                className={`block w-full text-left px-3 py-1.5 -mx-3 rounded-lg transition-colors ${
                                  isPicked
                                    ? 'bg-amber-400/28'
                                    : prevHighlights.length > 0
                                      ? 'bg-amber-400/14 hover:bg-amber-400/22'
                                      : 'hover:bg-current/[0.05]'
                                }`}
                              >
                                {line}
                              </button>
                            );
                          })}
                        </div>

                        {/* Active Line-Highlight Popover Strip */}
                        {selectedLine ? (
                          <div className="rounded-[6px] border border-[var(--ink-warm)]/45 bg-[var(--bg-canvas)] text-[var(--text-primary)] p-4 space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-editorial italic text-sm text-[var(--text-primary)]">
                                “{selectedLine}”
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedLineMap((prev) => ({ ...prev, [activeItem.id]: '' }))
                                }
                                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={lineNoteMap[activeItem.id] || ''}
                                onChange={(e) =>
                                  setLineNoteMap((prev) => ({
                                    ...prev,
                                    [activeItem.id]: e.target.value,
                                  }))
                                }
                                placeholder="Why did this line stay with you? (optional)"
                                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--ink-warm)]"
                              />
                              {onHighlightCritiqueLine && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const noteVal = (lineNoteMap[activeItem.id] || '').trim();
                                    if (noteVal) {
                                      const verdict = screenFieldsForSafety([noteVal], 'critique_note');
                                      if (!verdict.allowed) {
                                        setSafetyBlock(verdict);
                                        return;
                                      }
                                    }
                                    setSafetyBlock(null);
                                    onHighlightCritiqueLine(
                                      activeItem.id,
                                      selectedLine,
                                      noteVal || undefined
                                    );
                                    setLineNoteMap((prev) => ({ ...prev, [activeItem.id]: '' }));
                                    setSelectedLineMap((prev) => ({
                                      ...prev,
                                      [activeItem.id]: '',
                                    }));
                                    setCircleMarginTab('highlights');
                                    setCritiqueToast(
                                      'Line highlighted for the author. +1 Circle Karma earned.'
                                    );
                                  }}
                                  className="px-3.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <Highlighter className="w-3.5 h-3.5" />
                                  Highlight (+1 Karma)
                                </button>
                              )}
                              {onSaveInspirationLine && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSaveInspirationLine(
                                      `Inspiration from ${activeItem.title}`,
                                      selectedLine
                                    );
                                    setCritiqueToast('Saved line to your Story Canvas.');
                                  }}
                                  className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <BookmarkPlus className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                                  Save to Canvas
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <p className="text-[11px] opacity-65 flex items-center gap-1.5 pt-2">
                            <Highlighter className="w-3 h-3" />
                            Tap any line above to highlight it for {activeItem.authorName} or keep it as inspiration.
                          </p>
                        )}
                      </div>

                      {/* Quiet Response Area with Guided Kind-Feedback Prompts */}
                      {!composerVisible ? (
                        <div className="flex flex-wrap items-center justify-between gap-4 px-1">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setShowCircleComposer(true)}
                              className="px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 whitespace-nowrap"
                            >
                              Leave a note for {activeItem.authorName}
                            </button>
                            <span className="text-xs text-[var(--text-muted)]">
                              +1 Circle Karma
                            </span>
                          </div>

                          {/* Smooth Piece-to-Piece Navigation */}
                          {critiqueQueue.length > 1 && (
                            <div className="flex items-center gap-3 text-xs">
                              <button
                                type="button"
                                disabled={activeIndex === 0}
                                onClick={() => goToPiece(activeIndex - 1)}
                                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                              >
                                ← Previous
                              </button>
                              <span className="text-[11px] font-mono-nums text-[var(--text-muted)]">
                                {activeIndex + 1} / {critiqueQueue.length}
                              </span>
                              <button
                                type="button"
                                disabled={activeIndex >= critiqueQueue.length - 1}
                                onClick={() => goToPiece(activeIndex + 1)}
                                className="text-[var(--ink-warm)] font-medium hover:underline disabled:opacity-30"
                              >
                                Next piece →
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (draft.trim().length < 40 || !onSubmitCritiqueFeedback) return;
                            const verdict = screenFieldsForSafety([draft], 'critique_note');
                            if (!verdict.allowed) {
                              setSafetyBlock(verdict);
                              return;
                            }
                            setSafetyBlock(null);
                            onSubmitCritiqueFeedback(
                              activeItem.id,
                              draft.trim(),
                              selectedLine || undefined
                            );
                            setCritiqueDrafts((prev) => ({ ...prev, [activeItem.id]: '' }));
                            setSelectedLineMap((prev) => ({ ...prev, [activeItem.id]: '' }));
                            setShowCircleComposer(false);
                            setCircleMarginTab('notes');
                            setCritiqueToast(
                              'Your note was sent to the author. +1 Circle Karma earned.'
                            );
                          }}
                          className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-medium text-[var(--text-primary)]">
                              Note for {activeItem.authorName}{' '}
                              <span className="font-normal text-[var(--text-muted)]">
                                · {activeModeLabel}
                              </span>
                            </p>
                          </div>

                          {/* Tailored Gentle Starters */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] text-[var(--text-muted)] mr-1">
                              Gentle starters:
                            </span>
                            {promptStarters.map((starter) => (
                              <button
                                key={starter}
                                type="button"
                                onClick={() =>
                                  setCritiqueDrafts((prev) => ({
                                    ...prev,
                                    [activeItem.id]: prev[activeItem.id]
                                      ? `${prev[activeItem.id].trim()} ${starter}`
                                      : starter,
                                  }))
                                }
                                className="px-2.5 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--ink-warm)] transition-colors"
                              >
                                “{starter.trim()}…”
                              </button>
                            ))}
                          </div>

                          <textarea
                            rows={3}
                            autoFocus
                            value={draft}
                            onChange={(e) =>
                              setCritiqueDrafts((prev) => ({
                                ...prev,
                                [activeItem.id]: e.target.value,
                              }))
                            }
                            placeholder="Share what resonated, how you read a moment, or one gentle note for the author..."
                            className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] leading-relaxed focus:outline-none focus:border-[var(--ink-warm)]"
                          />

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] text-[var(--text-muted)] font-mono-nums">
                              {charsLeft > 0
                                ? `${charsLeft} more characters for a thoughtful note`
                                : 'Ready to send (+1 Circle Karma)'}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setShowCircleComposer(false)}
                                className="px-3 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={charsLeft > 0}
                                className="px-4 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] disabled:opacity-40 hover:opacity-90 flex items-center gap-1.5"
                              >
                                <Send className="w-3.5 h-3.5" />
                                Send Note
                              </button>
                            </div>
                          </div>
                        </form>
                      )}

                      {/* Quiet Tabbed Reader Margin Below */}
                      {(noteCount > 0 || highlightCount > 0) && (
                        <section className="pt-4 border-t border-[var(--border-hairline)]/60 space-y-4">
                          <div className="flex items-center gap-5 text-xs border-b border-[var(--border-hairline)]/50">
                            <button
                              type="button"
                              onClick={() => setCircleMarginTab('notes')}
                              className={`pb-2.5 font-medium border-b-2 -mb-px transition-colors ${
                                circleMarginTab === 'notes'
                                  ? 'border-[var(--ink-warm)] text-[var(--text-primary)]'
                                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              Reader Notes ({noteCount})
                            </button>
                            <button
                              type="button"
                              onClick={() => setCircleMarginTab('highlights')}
                              className={`pb-2.5 font-medium border-b-2 -mb-px transition-colors ${
                                circleMarginTab === 'highlights'
                                  ? 'border-[var(--ink-warm)] text-[var(--text-primary)]'
                                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              Highlighted Lines ({highlightCount})
                            </button>
                          </div>

                          {circleMarginTab === 'notes' ? (
                            noteCount === 0 ? (
                              <p className="text-xs text-[var(--text-muted)]">
                                No written notes yet — be the first reader to leave one above.
                              </p>
                            ) : (
                              <div className="space-y-3">
                                {activeItem.critiques.map((c) => (
                                  <div
                                    key={c.id}
                                    className="rounded-[6px] bg-[var(--bg-surface)]/75 border border-[var(--border-hairline)]/70 p-4 text-xs space-y-1.5"
                                  >
                                    <p className="font-medium text-[var(--text-primary)]">
                                      {c.reviewerName}
                                    </p>
                                    {c.quotedLine && (
                                      <p className="font-editorial italic text-xs text-[var(--ink-warm)]">
                                        “{c.quotedLine}”
                                      </p>
                                    )}
                                    <p className="text-[var(--text-secondary)] leading-relaxed">
                                      {c.body}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )
                          ) : highlightCount === 0 ? (
                            <p className="text-xs text-[var(--text-muted)]">
                              No lines highlighted yet — click any line in the piece above.
                            </p>
                          ) : (
                            <div className="space-y-2.5">
                              {(activeItem.highlightedLines || []).map((hl) => (
                                <div
                                  key={hl.id}
                                  className="rounded-[6px] bg-amber-400/10 px-4 py-3 text-xs space-y-1"
                                >
                                  <p className="font-editorial italic text-sm text-[var(--text-primary)]">
                                    “{hl.lineText}”
                                  </p>
                                  <p className="text-[11px] text-[var(--text-secondary)]">
                                    — {hl.readerName}
                                    {hl.note ? `: ${hl.note}` : ''}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </section>
                      )}
                    </article>
                  </div>
                );
              })()
            )}
          </div>
        ) : (
          /* Cozy Writing Circles & Daily Consistency Tracker */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Groups Rail */}
            <aside className="lg:col-span-4 space-y-4">
              <div className="indie-surface border p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-medium text-[var(--text-muted)]">
                    Writing Groups ({writingGroups.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowNewGroup(true)}
                    className="text-xs font-medium text-[var(--ink-warm)] hover:underline"
                  >
                    + Create group
                  </button>
                </div>

                <div className="space-y-1.5">
                  {writingGroups.map((grp) => {
                    const active = activeGroup?.id === grp.id;
                    const memberCount = grp.members.length;
                    return (
                      <button
                        key={grp.id}
                        type="button"
                        onClick={() => setActiveGroupId(grp.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors ${
                          active
                            ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold truncate">{grp.name}</span>
                          <span className="text-[10px] font-mono-nums text-[var(--ink-warm)] shrink-0">
                            {grp.dailyGoalWords}w/day
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 mt-0.5">
                          {grp.description}
                        </p>
                        <p className="text-[10px] font-mono-nums text-[var(--text-muted)] mt-1">
                          {memberCount} writers · Code {grp.inviteCode}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Join by Invite Code */}
              <form onSubmit={handleJoinByCode} className="indie-surface border p-4 space-y-2.5">
                <label className="text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                  Join Group by Invite Code
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    aria-label="Writing group invite code"
                    value={inviteInput}
                    onChange={(e) => setInviteInput(e.target.value)}
                    placeholder="e.g., OCT-INK"
                    className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-nums uppercase text-[var(--text-primary)]"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90 shrink-0"
                  >
                    Join
                  </button>
                </div>
                {inviteError && <p className="text-[11px] text-amber-400">{inviteError}</p>}
              </form>
            </aside>

            {/* Active Group Consistency Tracker */}
            <div className="lg:col-span-8 space-y-5">
              {activeGroup ? (
                <>
                  <div className="indie-surface border p-5 flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                        {activeGroup.name}
                      </h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {activeGroup.description}
                      </p>
                      <p className="text-[11px] font-mono-nums text-[var(--text-muted)] pt-1">
                        Daily target: {activeGroup.dailyGoalWords} words · {activeGroup.members.length} members
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyInviteCode(activeGroup.inviteCode)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-nums text-[var(--text-primary)] hover:border-[var(--ink-warm)]"
                      >
                        {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedCode ? 'Copied' : activeGroup.inviteCode}
                      </button>

                      {!isMemberOfActiveGroup && (
                        <button
                          type="button"
                          onClick={() => handleJoinGroup(activeGroup)}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          Join Group
                        </button>
                      )}
                    </div>
                  </div>

                  {/* My Daily Check-in Strip */}
                  <div className="indie-surface border p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <CalendarCheck className="w-4 h-4 text-[var(--ink-warm)]" />
                        <h3 className="text-sm font-medium text-[var(--text-primary)]">
                          Log Today&apos;s Consistency ({todayKey})
                        </h3>
                      </div>
                      <span className="text-xs text-[var(--text-muted)]">
                        Compare your daily streak alongside your group
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {[150, 300, 500, 1000].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => handleLogTodayConsistency(preset)}
                          className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-nums text-[var(--text-primary)] hover:border-[var(--ink-warm)] transition-colors"
                        >
                          +{preset}w
                        </button>
                      ))}

                      <div className="flex items-center gap-2 ml-auto">
                        <input
                          type="number"
                          min={0}
                          max={50000}
                          aria-label="Words written today"
                          value={todayWordsInput}
                          onChange={(e) => setTodayWordsInput(e.target.value)}
                          className="w-24 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-nums text-[var(--text-primary)]"
                        />
                        <button
                          type="button"
                          onClick={() => handleLogTodayConsistency(Number(todayWordsInput) || 0, true)}
                          className="px-3.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90 whitespace-nowrap"
                        >
                          Set Today&apos;s Words
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Group Member Comparison Table & 14-Day Grid */}
                  <div className="indie-surface border p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                        14-Day Daily Consistency Comparison
                      </h3>
                      <span className="text-[11px] font-mono-nums text-[var(--text-muted)]">
                        Goal: {activeGroup.dailyGoalWords} words/day
                      </span>
                    </div>

                    <div className="space-y-3">
                      {activeGroup.members
                        .slice()
                        .sort((a, b) => {
                          const aDays = last14Days.filter((d) => (a.logs[d.key] || 0) > 0).length;
                          const bDays = last14Days.filter((d) => (b.logs[d.key] || 0) > 0).length;
                          return bDays - aDays;
                        })
                        .map((member) => {
                          const isMe =
                            member.id === currentUserId ||
                            member.id === 'local-writer' ||
                            member.handle === profile.handle;
                          const displayAvatar = isMe ? profile.avatarUrl : member.avatarUrl;
                          const displayName = isMe ? profile.displayName || member.name : member.name;
                          const streak = computeStreak(member.logs);
                          const activeDays14 = last14Days.filter((d) => (member.logs[d.key] || 0) > 0).length;
                          const consistencyPct = Math.round((activeDays14 / 14) * 100);
                          const todayWords = member.logs[todayKey] || 0;
                          const hitToday = todayWords >= activeGroup.dailyGoalWords;

                          return (
                            <div
                              key={member.id}
                              className="p-3.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 space-y-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {displayAvatar ? (
                                    <img
                                      src={displayAvatar}
                                      alt={displayName}
                                      referrerPolicy="no-referrer"
                                      className="w-8 h-8 rounded-full object-cover border border-[var(--border-hairline)] shrink-0"
                                    />
                                  ) : (
                                    <div
                                      className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-[#141416] shrink-0"
                                      style={{ backgroundColor: member.avatarColor || '#D4A359' }}
                                    >
                                      {displayName.charAt(0).toUpperCase()}
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                      {displayName} {isMe ? '(You)' : ''}
                                    </p>
                                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                                      @{isMe ? profile.handle : member.handle}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-4 text-xs font-mono-nums">
                                  {(activeGroup.ownerId || activeGroup.creatorId) === currentUserId && member.id !== currentUserId && !activeGroup.isDemoSample && (
                                    <button type="button"
                                      aria-label={`Remove ${displayName} from group`}
                                      onClick={async () => {
                                        const removed = await removeWritingGroupMemberInCloud(activeGroup.id, member.id, currentUserId);
                                        if (!removed) { setInviteError('Could not remove this member. Please try again.'); return; }
                                        onUpdateWritingGroups(writingGroups.map((group) => group.id === activeGroup.id ? {
                                          ...group,
                                          memberIds: (group.memberIds || []).filter((id) => id !== member.id),
                                          revokedMemberIds: Array.from(new Set([...(group.revokedMemberIds || []), member.id])),
                                          members: group.members.filter((item) => item.id !== member.id),
                                        } : group));
                                      }}
                                      className="rounded px-2 py-1 border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                                      Remove
                                    </button>
                                  )}
                                  <span className="flex items-center gap-1 text-[var(--ink-warm)]">
                                    <Flame className="w-3.5 h-3.5" />
                                    {streak}d streak
                                  </span>
                                  <span className="text-[var(--text-primary)]">
                                    {consistencyPct}% ({activeDays14}/14d)
                                  </span>
                                  <span
                                    className={
                                      hitToday
                                        ? 'text-emerald-400 font-medium'
                                        : todayWords > 0
                                        ? 'text-[var(--ink-warm)]'
                                        : 'text-[var(--text-muted)]'
                                    }
                                  >
                                    Today: {todayWords}w
                                  </span>
                                </div>
                              </div>

                              {/* 14-day aligned consistency tiles */}
                              <div className="grid grid-cols-14 gap-1.5">
                                {last14Days.map((day) => {
                                  const words = member.logs[day.key] || 0;
                                  const goalMet = words >= activeGroup.dailyGoalWords;
                                  const partial = words > 0 && !goalMet;
                                  return (
                                    <div
                                      key={day.key}
                                      title={`${day.shortLabel}: ${words} words`}
                                      className="flex flex-col items-center gap-1"
                                    >
                                      <div
                                        className={`w-full h-5 rounded border transition-colors ${
                                          goalMet
                                            ? 'bg-[var(--ink-warm)] border-[var(--ink-warm)]'
                                            : partial
                                            ? 'bg-[var(--ink-warm)]/40 border-[var(--ink-warm)]/50'
                                            : 'bg-[var(--bg-surface)] border-[var(--border-hairline)]'
                                        }`}
                                      />
                                      <span className="text-[9px] font-mono-nums text-[var(--text-muted)]">
                                        {day.dayNum}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="indie-surface border p-12 text-center space-y-2">
                  <p className="font-editorial text-lg text-[var(--text-primary)]">
                    No writing groups yet
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Create a writing group to invite friends and track daily consistency together.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Full-Screen Post Reader Overlay */}
      <AnimatePresence>
        {activeFullScreenPost && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-y-auto flex flex-col"
          >
            {/* Full-screen top bar */}
            <header className="sticky top-0 z-20 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-6 md:px-10 py-3.5 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setFullScreenPostId(null)}
                className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Forum
              </button>

              <div className="flex items-center gap-3">
                <span className="text-xs font-mono-nums text-[var(--ink-warm)]">
                  o/{activeFullScreenPost.communitySlug}
                </span>

                <button
                  type="button"
                  onClick={() => onToggleJoinCommunity(activeFullScreenPost.communityId)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    joinedCommunityIds.includes(activeFullScreenPost.communityId)
                      ? 'border border-[var(--border-hairline)] text-[var(--ink-warm)]'
                      : 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90'
                  }`}
                >
                  {joinedCommunityIds.includes(activeFullScreenPost.communityId) ? 'Joined' : 'Join o/'}
                </button>

                <button
                  type="button"
                  onClick={() => onUpvotePost(activeFullScreenPost.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-nums text-[var(--text-primary)] hover:border-[var(--ink-warm)]"
                >
                  <ArrowBigUp className="w-4 h-4 text-[var(--ink-warm)]" />
                  {activeFullScreenPost.upvotes}
                </button>

                {onReportContent && (
                  <button
                    type="button"
                    onClick={() =>
                      onReportContent({
                        targetType: 'forum_post',
                        targetId: activeFullScreenPost.id,
                        targetTitle: activeFullScreenPost.title,
                        targetAuthor: activeFullScreenPost.authorName,
                      })
                    }
                    title="Report post"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>Report</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setFullScreenPostId(null)}
                  aria-label="Close post"
                  className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Full-screen reading body */}
            <div className="flex-1 w-full max-w-3xl mx-auto px-6 py-10 space-y-8">
              <article className="space-y-5 border-b border-[var(--border-hairline)] pb-8">
                <p className="text-xs text-[var(--text-muted)]">
                  <span className="text-[var(--ink-warm)] font-medium">
                    o/{activeFullScreenPost.communitySlug}
                  </span>{' '}
                  · Posted by {activeFullScreenPost.authorName} ·{' '}
                  <span className="capitalize">{activeFullScreenPost.postType}</span> ·{' '}
                  {new Date(activeFullScreenPost.createdAt).toLocaleDateString()}
                </p>

                <h2 className="font-editorial text-2xl md:text-4xl font-medium tracking-tight text-[var(--text-primary)] leading-snug">
                  {activeFullScreenPost.title}
                </h2>

                <div className="text-base text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap">
                  {activeFullScreenPost.body}
                </div>
              </article>

              {/* Full-Screen Replies Thread */}
              <section className="space-y-4">
                <h3 className="text-sm font-medium text-[var(--text-primary)] flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[var(--ink-warm)]" />
                  Replies ({activeFullScreenPost.replies?.length ?? activeFullScreenPost.replyCount})
                </h3>

                <div className="space-y-3">
                  {(activeFullScreenPost.replies || []).map((rep) => (
                    <div
                      key={rep.id}
                      className="p-4 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {rep.authorName}
                        </span>
                        <span className="text-[11px] font-mono-nums text-[var(--text-muted)]">
                          {new Date(rep.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap">
                        {rep.body}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Reply Composer */}
                <div className="pt-2 space-y-2.5">
                  <SafetyNoticeBanner
                    verdict={safetyBlock}
                    onDismiss={() => setSafetyBlock(null)}
                    onOpenLegal={onOpenLegal}
                  />
                  <textarea
                    rows={3}
                    value={replyText[activeFullScreenPost.id] || ''}
                    onChange={(e) =>
                      setReplyText((prev) => ({
                        ...prev,
                        [activeFullScreenPost.id]: e.target.value,
                      }))
                    }
                    placeholder="Write a thoughtful reply or answer..."
                    className="w-full px-4 py-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        const txt = replyText[activeFullScreenPost.id]?.trim();
                        if (!txt) return;
                        const verdict = screenFieldsForSafety([txt], 'forum_reply');
                        if (!verdict.allowed) {
                          setSafetyBlock(verdict);
                          return;
                        }
                        setSafetyBlock(null);
                        onAddReply(activeFullScreenPost.id, txt);
                        setReplyText((prev) => ({ ...prev, [activeFullScreenPost.id]: '' }));
                      }}
                      className="px-5 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90"
                    >
                      Post Reply
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* New Post Modal */}
      <AnimatePresence>
        {showNewPost && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          >
            <motion.form
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onSubmit={handleSubmitPost}
              className="w-full max-w-lg rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                  New Forum Post
                </h2>
                <button type="button" onClick={() => setShowNewPost(false)}>
                  <X className="w-4 h-4 text-[var(--text-muted)]" />
                </button>
              </div>
              <SafetyNoticeBanner
                verdict={safetyBlock}
                onDismiss={() => setSafetyBlock(null)}
                onOpenLegal={onOpenLegal}
              />

              <div className="grid grid-cols-2 gap-3">
                <select
                  value={postCommunityId}
                  onChange={(e) => setPostCommunityId(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                >
                  {communities.map((c) => (
                    <option key={c.id} value={c.id}>
                      o/{c.slug}
                    </option>
                  ))}
                </select>

                <select
                  value={postType}
                  onChange={(e) => setPostType(e.target.value as ForumPost['postType'])}
                  className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                >
                  <option value="doubt">Doubt / Question</option>
                  <option value="discussion">Book Discussion</option>
                  <option value="review">Book Review</option>
                  <option value="prompt">Writing Prompt</option>
                </select>
              </div>

              <input
                type="text"
                required
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder="Title (e.g., How do you handle unreliable narrators?)"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
              />

              <textarea
                rows={4}
                required
                value={postBody}
                onChange={(e) => setPostBody(e.target.value)}
                placeholder="Share context, book chapters, or questions for the circle..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
              />

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90"
              >
                Publish Post
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* New Community Modal */}
      <AnimatePresence>
        {showNewCommunity && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          >
            <motion.form
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onSubmit={handleSubmitCommunity}
              className="w-full max-w-md rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                  Create o/ Circle
                </h2>
                <button type="button" onClick={() => setShowNewCommunity(false)}>
                  <X className="w-4 h-4 text-[var(--text-muted)]" />
                </button>
              </div>

              <input
                type="text"
                required
                value={commName}
                onChange={(e) => setCommName(e.target.value)}
                placeholder="Circle Name (e.g., Cozy Mystery Readers)"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
              />

              <textarea
                rows={3}
                value={commDesc}
                onChange={(e) => setCommDesc(e.target.value)}
                placeholder="What books, genres, or writing doubts is this circle for?"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
              />

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90"
              >
                Create &amp; Join Community
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* New Writing Group Modal */}
      <AnimatePresence>
        {showNewGroup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          >
            <motion.form
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onSubmit={handleCreateGroup}
              className="w-full max-w-md rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                  Create Writing Group
                </h2>
                <button type="button" onClick={() => setShowNewGroup(false)}>
                  <X className="w-4 h-4 text-[var(--text-muted)]" />
                </button>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">Group Name</label>
                <input
                  type="text"
                  required
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g., Sunday Fantasy Sprint Club"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Daily Word Goal
                </label>
                <input
                  type="number"
                  min={50}
                  max={10000}
                  step={50}
                  value={groupGoalWords}
                  onChange={(e) => setGroupGoalWords(Math.max(50, Number(e.target.value) || 300))}
                  className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm font-mono-nums text-[var(--text-primary)]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">Description</label>
                <textarea
                  rows={3}
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="What is your group writing together and when do you check in?"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90"
              >
                Create Circle &amp; Generate Invite Code
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Submit Excerpt to Reciprocal Critique Exchange Modal */}
      <AnimatePresence>
        {showSubmitCritique && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
            onClick={() => setShowSubmitCritique(false)}
          >
            <motion.form
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                if (!critTitle.trim() || !critExcerpt.trim() || !onPostToCritiqueExchange) return;
                if (critiqueKarma < 2) return;
                const verdict = screenFieldsForSafety(
                  [critTitle, critExcerpt, critQuestion],
                  'critique_excerpt'
                );
                if (!verdict.allowed) {
                  setSafetyBlock(verdict);
                  return;
                }
                setSafetyBlock(null);
                const wc = critExcerpt.trim().split(/\s+/).filter(Boolean).length;
                onPostToCritiqueExchange({
                  docId: critSourceDocId || undefined,
                  title: critTitle.trim(),
                  authorName: profile.displayName || currentUserName,
                  authorHandle: profile.handle || 'october_writer',
                  genre: critGenre.trim() || 'Short Fiction',
                  readTimeMin: Math.max(1, Math.round(wc / 160)),
                  feedbackMode: critFeedbackMode,
                  wordCount: wc,
                  excerpt: critExcerpt.trim(),
                  feedbackWanted:
                    critQuestion.trim() || 'Looking for genuine reader reactions and lines that stood out.',
                  highlightedLines: [],
                });
                setCritTitle('');
                setCritExcerpt('');
                setCritQuestion('');
                setCritSourceDocId('');
                setShowSubmitCritique(false);
                setCritiqueToast('Your piece is now in the Evening Reading Circle (-2 Karma).');
              }}
              className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                    Share to Your Reading Circle
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Costs 2 Circle Karma · You currently have {critiqueKarma} Karma
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSubmitCritique(false)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <SafetyNoticeBanner
                verdict={safetyBlock}
                onDismiss={() => setSafetyBlock(null)}
                onOpenLegal={onOpenLegal}
              />

              {critiqueKarma < 2 && (
                <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs text-amber-200">
                  Respond to or highlight a line on {2 - critiqueKarma} more piece{2 - critiqueKarma === 1 ? '' : 's'} to unlock your sharing slot.
                </div>
              )}

              {documents.length > 0 && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                    Pull Excerpt From Your Notebook (Optional)
                  </label>
                  <select
                    value={critSourceDocId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setCritSourceDocId(id);
                      const found = documents.find((d) => d.id === id);
                      if (found) {
                        setCritTitle(found.title);
                        const plain = found.contentHtml
                          .replace(/<\/(p|h1|h2|h3|blockquote|li)>/gi, '\n')
                          .replace(/<[^>]+>/g, '')
                          .replace(/\n{3,}/g, '\n')
                          .trim()
                          .slice(0, 1400);
                        setCritExcerpt(plain);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                  >
                    <option value="">Paste manually instead...</option>
                    {documents
                      .filter((d) => d.ownerId === currentUserId || d.ownerId === 'local-writer')
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.title} ({d.wordCount} words)
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  What kind of response are you hoping for?
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'encouragement', label: 'Encouragement' },
                      { id: 'interpretation', label: 'Interpretation' },
                      { id: 'detailed-criticism', label: 'Detailed Craft' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setCritFeedbackMode(mode.id)}
                      className={`py-2 px-2 rounded-lg border text-xs font-medium transition-colors ${
                        critFeedbackMode === mode.id
                          ? 'border-[var(--ink-warm)] bg-[var(--ink-warm)]/15 text-[var(--text-primary)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">Title</label>
                  <input
                    required
                    value={critTitle}
                    onChange={(e) => setCritTitle(e.target.value)}
                    placeholder="e.g., Chapter 1 Opening — Working Draft"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">Form / Genre</label>
                  <input
                    value={critGenre}
                    onChange={(e) => setCritGenre(e.target.value)}
                    placeholder="Poetry / Essay"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Excerpt (Private to Reading Circle)
                </label>
                <textarea
                  required
                  rows={5}
                  value={critExcerpt}
                  onChange={(e) => setCritExcerpt(e.target.value)}
                  placeholder="Paste your poem, personal essay, or scene..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] leading-relaxed"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Author&apos;s Note for Readers
                </label>
                <input
                  value={critQuestion}
                  onChange={(e) => setCritQuestion(e.target.value)}
                  placeholder="e.g., Highlight whichever line lingered with you longest..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                />
              </div>

              <button
                type="submit"
                disabled={critiqueKarma < 2 || !critTitle.trim() || !critExcerpt.trim()}
                className="w-full py-2.5 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] disabled:opacity-40 hover:opacity-90"
              >
                Share to Reading Circle (-2 Karma)
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
