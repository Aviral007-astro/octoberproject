import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowBigUp, MessageSquare, Plus, Search, X } from 'lucide-react';
import { ForumCommunity, ForumPost } from '../types';
import { SketchFlutteringNotes, SketchOpenNotebook } from './HandIllustrations';

interface ForumViewProps {
  communities: ForumCommunity[];
  posts: ForumPost[];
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
  onUpvotePost: (postId: string) => void;
  onAddReply: (postId: string, body: string) => void;
}

export const ForumView: React.FC<ForumViewProps> = ({
  communities,
  posts,
  onCreatePost,
  onCreateCommunity,
  onUpvotePost,
  onAddReply,
}) => {
  const [selectedSlug, setSelectedSlug] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedPostId, setExpandedPostId] = useState<string | null>(posts[0]?.id || null);
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  const [showNewPost, setShowNewPost] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postType, setPostType] = useState<ForumPost['postType']>('doubt');
  const [postCommunityId, setPostCommunityId] = useState(communities[0]?.id || 'comm-craft');

  const [showNewCommunity, setShowNewCommunity] = useState(false);
  const [commName, setCommName] = useState('');
  const [commDesc, setCommDesc] = useState('');

  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      const matchesComm = selectedSlug === 'all' || p.communitySlug === selectedSlug;
      const q = searchQuery.trim().toLowerCase();
      const matchesQ =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.communitySlug.toLowerCase().includes(q);
      return matchesComm && matchesQ;
    });
  }, [posts, selectedSlug, searchQuery]);

  const handleSubmitPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() || !postBody.trim()) return;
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

  return (
    <div className="flex-1 h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Row */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <SketchFlutteringNotes className="w-12 h-10 text-[var(--ink-warm)] hidden sm:block shrink-0" />
            <div>
              <h1 className="font-editorial text-2xl md:text-3xl font-medium tracking-tight text-[var(--text-primary)]">
                Forum
              </h1>
              <p className="text-sm text-[var(--text-secondary)] mt-0.5">
                Join <span className="font-mono-nums text-[var(--ink-warm)]">o/</span> reader circles, ask craft doubts, and discuss books.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search o/ threads..."
                className="pl-9 pr-4 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] w-52"
              />
            </div>

            <button
              onClick={() => setShowNewPost(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Ask / Post
            </button>
          </div>
        </div>

        {/* 2-Column Layout: o/ Communities Rail + Feed */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Communities Sidebar */}
          <aside className="lg:col-span-4 indie-surface border p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-medium text-[var(--text-muted)]">October Circles (o/)</h2>
              <button
                onClick={() => setShowNewCommunity(true)}
                className="text-xs font-medium text-[var(--ink-warm)] hover:underline"
              >
                + Create o/
              </button>
            </div>

            <div className="space-y-1">
              <button
                onClick={() => setSelectedSlug('all')}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  selectedSlug === 'all'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60 border border-transparent'
                }`}
              >
                All o/ Communities
              </button>
              {communities.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedSlug(c.slug)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors ${
                    selectedSlug === c.slug
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60 border border-transparent'
                  }`}
                >
                  <p className="text-xs font-semibold">o/{c.slug}</p>
                  <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 mt-0.5">
                    {c.description}
                  </p>
                </button>
              ))}
            </div>
          </aside>

          {/* Feed Stream */}
          <div className="lg:col-span-8 divide-y divide-[var(--border-hairline)]/45 space-y-1">
            {filteredPosts.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <SketchOpenNotebook className="w-24 h-18 mx-auto text-[var(--text-muted)]" />
                <p className="font-editorial text-lg text-[var(--text-primary)]">
                  Quiet in this circle
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Start a question, reading discussion, or prompt in this community.
                </p>
              </div>
            ) : (
              filteredPosts.map((post) => {
                const isExpanded = expandedPostId === post.id;
                return (
                  <motion.article
                    layout
                    key={post.id}
                    className="indie-surface border p-5 space-y-3 transition-colors"
                  >
                    <div className="flex items-start gap-4">
                      {/* Upvote Column */}
                      <button
                        onClick={() => onUpvotePost(post.id)}
                        className="flex flex-col items-center gap-0.5 px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--ink-warm)] hover:text-[var(--ink-warm)] transition-colors shrink-0"
                      >
                        <ArrowBigUp className="w-4 h-4" />
                        <span className="font-mono-nums text-xs font-medium">{post.upvotes}</span>
                      </button>

                      {/* Post Body */}
                      <div className="flex-1 min-w-0 space-y-2">
                        <p className="text-xs text-[var(--text-muted)]">
                          <span className="text-[var(--ink-warm)] font-medium">
                            o/{post.communitySlug}
                          </span>{' '}
                          · Posted by {post.authorName} ·{' '}
                          <span className="capitalize">{post.postType}</span>
                        </p>

                        <button
                          onClick={() => setExpandedPostId(isExpanded ? null : post.id)}
                          className="text-left w-full"
                        >
                          <h3 className="font-editorial text-lg font-medium text-[var(--text-primary)] hover:text-[var(--ink-warm)] transition-colors">
                            {post.title}
                          </h3>
                        </button>

                        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                          {post.body}
                        </p>

                        <div className="pt-1 flex items-center gap-4 text-xs text-[var(--text-muted)]">
                          <button
                            onClick={() => setExpandedPostId(isExpanded ? null : post.id)}
                            className="flex items-center gap-1.5 hover:text-[var(--text-primary)]"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span className="font-mono-nums">
                              {post.replies?.length ?? post.replyCount} replies
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Expanded Threaded Replies */}
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-4 pt-4 border-t border-[var(--border-hairline)] space-y-3 pl-4 md:pl-14">
                            {(post.replies || []).map((rep) => (
                              <div
                                key={rep.id}
                                className="p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1"
                              >
                                <p className="text-xs font-medium text-[var(--text-primary)]">
                                  {rep.authorName}
                                </p>
                                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                  {rep.body}
                                </p>
                              </div>
                            ))}

                            <div className="flex gap-2 pt-1">
                              <input
                                type="text"
                                value={replyText[post.id] || ''}
                                onChange={(e) =>
                                  setReplyText((prev) => ({ ...prev, [post.id]: e.target.value }))
                                }
                                placeholder="Write a helpful reply or answer..."
                                className="flex-1 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                              />
                              <button
                                onClick={() => {
                                  const txt = replyText[post.id]?.trim();
                                  if (!txt) return;
                                  onAddReply(post.id, txt);
                                  setReplyText((prev) => ({ ...prev, [post.id]: '' }));
                                }}
                                className="px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90"
                              >
                                Reply
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.article>
                );
              })
            )}
          </div>
        </div>
      </div>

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
              className="w-full max-w-lg rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                  New Forum Post
                </h2>
                <button type="button" onClick={() => setShowNewPost(false)}>
                  <X className="w-4 h-4 text-[var(--text-muted)]" />
                </button>
              </div>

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
              className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-2xl"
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
                Create Community
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
