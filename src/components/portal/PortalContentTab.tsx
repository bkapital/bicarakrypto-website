import React, { useEffect, useState, useRef, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import {
  ContentPost,
  MediaItem,
  StudentRecord,
  extractYouTubeId,
  formatKLDate,
  getSafeHttpUrl,
  SafeTextWithLinks,
} from './portalUtils';
import { ExternalLink, FileText, Plus, Search, Trash2, X, ZoomIn } from 'lucide-react';
import { isPortalAdminEmail } from './portalAccess';

interface PortalContentTabProps {
  student: StudentRecord;
  course?: 'cab' | 'kita';
}

type AudienceFilter = 'semua' | 'cab' | 'kita';
type PostKind = 'article' | 'youtube';
type ArticleBlock =
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'image'; file: File; previewUrl: string };
type SavedArticleBlock = { type: 'text'; text: string } | { type: 'image'; path: string };

const PAGE_SIZE = 20;
const ARTICLE_BODY_PREFIX = 'kita-article-v1:';

function getInlineArticleBlocks(body: string | null): SavedArticleBlock[] | null {
  if (!body?.startsWith(ARTICLE_BODY_PREFIX)) return null;
  try {
    const parsed: unknown = JSON.parse(body.slice(ARTICLE_BODY_PREFIX.length));
    if (!Array.isArray(parsed)) return null;
    const blocks = parsed.filter((block): block is SavedArticleBlock =>
      Boolean(block && typeof block === 'object' && (
        ((block as SavedArticleBlock).type === 'text' && typeof (block as { text?: unknown }).text === 'string') ||
        ((block as SavedArticleBlock).type === 'image' && typeof (block as { path?: unknown }).path === 'string')
      ))
    );
    return blocks.length === parsed.length ? blocks : null;
  } catch {
    return null;
  }
}

const SignedImageMedia: React.FC<{
  path: string;
  onOpenLightbox: (url: string) => void;
}> = ({ path, onOpenLightbox }) => {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const { data, error } = await supabase.storage
          .from('content')
          .createSignedUrl(path, 3600);
        if (cancelled) return;
        if (error || !data?.signedUrl) {
          setFailed(true);
        } else {
          setSignedUrl(data.signedUrl);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [path]);

  if (failed) {
    return (
      <div className="w-full rounded-xl bg-white/[0.03] border border-white/[0.08] px-4 py-6 text-center text-xs text-white/45">
        Gambar tidak dapat dimuatkan.
      </div>
    );
  }

  if (!signedUrl) {
    return (
      <div className="w-full h-52 rounded-xl bg-white/[0.04] animate-pulse border border-white/[0.06]" />
    );
  }

  return (
    <button
      type="button"
      onClick={() => onOpenLightbox(signedUrl)}
      className="relative group w-full rounded-xl overflow-hidden border border-white/[0.08] bg-[#060B1E] block cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-[#5CF2C0]"
      title="Klik untuk lihat saiz penuh"
    >
      <img
        src={signedUrl}
        alt=""
        loading="lazy"
        className="w-full h-auto max-h-[520px] object-contain mx-auto"
      />
      <span className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-lg bg-[#060B1E]/85 border border-white/15 text-white/80 text-[11px] font-medium flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
        <ZoomIn className="w-3.5 h-3.5 text-[#5CF2C0]" />
        <span>Saiz penuh</span>
      </span>
    </button>
  );
};

const SignedCoverImage: React.FC<{ path: string; title: string; onOpen: () => void }> = ({ path, title, onOpen }) => {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    supabase.storage.from('content').createSignedUrl(path, 3600).then(({ data, error }) => {
      if (cancelled) return;
      if (error || !data?.signedUrl) setFailed(true);
      else setSignedUrl(data.signedUrl);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [path]);

  return (
    <button type="button" onClick={onOpen} aria-label={`Buka ${title}`} className="block aspect-video w-full overflow-hidden bg-[#060B1E] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#5CF2C0]">
      {signedUrl && !failed
        ? <img src={signedUrl} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" />
        : <div className="flex h-full items-center justify-center text-white/30"><FileText className="h-8 w-8" /></div>}
    </button>
  );
};

const PostPreviewCard: React.FC<{
  post: ContentPost;
  isAdmin: boolean;
  onOpen: (post: ContentPost) => void;
  onDelete: (post: ContentPost) => void;
}> = ({ post, isAdmin, onOpen, onDelete }) => {
  const media = Array.isArray(post.media) ? post.media : [];
  const inlineBlocks = getInlineArticleBlocks(post.body);
  const imageItem = media.find((item): item is Extract<MediaItem, { type: 'image' }> => item.type === 'image' && Boolean(item.path.trim()));
  const videoItem = media.find((item): item is Extract<MediaItem, { type: 'youtube' }> => item.type === 'youtube');
  const coverPath = inlineBlocks?.find((block): block is Extract<SavedArticleBlock, { type: 'image' }> => block.type === 'image')?.path
    || imageItem?.path;
  const videoId = videoItem ? extractYouTubeId(videoItem.url) : null;
  return (
    <article className="group overflow-hidden rounded-2xl border border-white/10 bg-[#0B1430] transition-colors hover:border-white/20">
      <div className="relative">
        {coverPath ? (
          <SignedCoverImage path={coverPath} title={post.title || 'kandungan'} onOpen={() => onOpen(post)} />
        ) : videoId ? (
          <button type="button" onClick={() => onOpen(post)} aria-label={`Buka ${post.title || 'video'}`} className="block aspect-video w-full overflow-hidden bg-[#060B1E]"><img src={`https://img.youtube.com/vi/${videoId}/hqdefault.jpg`} alt="" loading="lazy" className="h-full w-full object-cover" /></button>
        ) : (
          <button type="button" onClick={() => onOpen(post)} aria-label={`Buka ${post.title || 'kandungan'}`} className="flex aspect-video w-full items-center justify-center bg-[#060B1E] text-white/30"><FileText className="h-8 w-8" /></button>
        )}
        {isAdmin && <button type="button" onClick={() => onDelete(post)} aria-label={`Padam ${post.title || 'kandungan'}`} title="Padam kandungan" className="absolute right-3 top-3 rounded-lg border border-white/10 bg-[#060B1E]/85 p-2 text-white/65 transition-colors hover:bg-red-400/15 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>}
      </div>
      <button type="button" onClick={() => onOpen(post)} className="block w-full cursor-pointer p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#5CF2C0]">
        <h3 className="portal-user-content line-clamp-2 text-base font-semibold leading-snug text-white">{post.title || 'Kandungan tanpa tajuk'}</h3>
      </button>
    </article>
  );
};

const PostCard: React.FC<{
  post: ContentPost;
  isAdmin: boolean;
  onOpenLightbox: (url: string) => void;
  onDelete: (post: ContentPost) => void;
}> = ({ post, isAdmin, onOpenLightbox, onDelete }) => {
  const [expanded, setExpanded] = useState(false);
  const [isClamped, setIsClamped] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = bodyRef.current;
    if (!el || expanded) return;
    const check = () => {
      setIsClamped(el.scrollHeight > el.clientHeight + 2);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [post.body, expanded]);

  const audienceNorm = (post.audience || '').toLowerCase();
  const audienceBadge =
    audienceNorm === 'cab'
      ? {
          label: 'CAB',
          className: 'bg-[#5CF2C0]/15 text-[#5CF2C0] border-[#5CF2C0]/30',
        }
      : audienceNorm === 'kita'
      ? {
          label: 'KITA',
          className: 'bg-[#F2B417]/15 text-[#F2B417] border-[#F2B417]/30',
        }
      : {
          label: 'SEMUA',
          className: 'bg-white/[0.06] text-white/70 border-white/15',
        };

  const formattedDate = formatKLDate(post.published_at);
  const mediaList: MediaItem[] = Array.isArray(post.media) ? post.media : [];
  const inlineBlocks = getInlineArticleBlocks(post.body);
  const standaloneMedia = inlineBlocks ? mediaList.filter((item) => item?.type !== 'image') : mediaList;

  return (
    <article className="space-y-4 rounded-[20px] border border-white/[0.08] bg-[#0B1430] p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-3">
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wider uppercase border ${audienceBadge.className}`}
        >
          {audienceBadge.label}
        </span>

        <div className="flex items-center gap-3">
          <div className="text-xs text-white/50">
            {formattedDate}
            {post.edited_at ? ' · disunting' : ''}
          </div>
          {isAdmin && <button type="button" onClick={() => onDelete(post)} aria-label={`Padam ${post.title || 'kandungan'}`} title="Padam kandungan" className="rounded-lg p-2 text-white/50 transition-colors hover:bg-red-400/10 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>}
        </div>
      </div>

      {post.title && post.title.trim() && (
        <h3 className="portal-user-content text-lg sm:text-xl font-bold text-white tracking-[-0.02em] leading-snug">
          {post.title}
        </h3>
      )}

      {post.body && post.body.trim() && (
        <div className="space-y-2">
          <div
            ref={bodyRef}
            className={`portal-user-content text-sm text-white/80 leading-relaxed whitespace-pre-line break-words ${
              expanded ? '' : 'line-clamp-6'
            }`}
          >
            {inlineBlocks
              ? inlineBlocks.map((block, index) => block.type === 'text' ? (
                  <span key={`text-${index}`} className="block whitespace-pre-line">
                    <SafeTextWithLinks text={block.text} />
                  </span>
                ) : (
                  <span key={`image-${index}`} className="block py-2">
                    <SignedImageMedia path={block.path} onOpenLightbox={onOpenLightbox} />
                  </span>
                ))
              : <SafeTextWithLinks text={post.body} />}
          </div>
          {(isClamped || expanded) && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="text-xs font-semibold text-[#5CF2C0] hover:underline cursor-pointer"
            >
              {expanded ? 'Tutup' : 'Baca lagi'}
            </button>
          )}
        </div>
      )}

      {standaloneMedia.length > 0 && (
        <div className="space-y-3 pt-1">
          {standaloneMedia.map((item, idx) => {
            if (!item || typeof item !== 'object') return null;

            if (item.type === 'image' && typeof item.path === 'string' && item.path.trim()) {
              return (
                <SignedImageMedia
                  key={`img-${idx}-${item.path}`}
                  path={item.path}
                  onOpenLightbox={onOpenLightbox}
                />
              );
            }

            if (item.type === 'youtube' && typeof item.url === 'string') {
              const videoId = extractYouTubeId(item.url);
              if (!videoId) return null;
              return (
                <div
                  key={`yt-${idx}-${videoId}`}
                  className="relative w-full aspect-video rounded-xl overflow-hidden border border-white/[0.08] bg-[#060B1E]"
                >
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${videoId}`}
                    title={post.title || 'Video YouTube'}
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="absolute inset-0 w-full h-full border-0"
                  />
                </div>
              );
            }

            if (item.type === 'link' && typeof item.url === 'string') {
              const safeUrl = getSafeHttpUrl(item.url);
              if (!safeUrl) return null;
              let domain = '';
              try {
                domain = new URL(safeUrl).hostname.replace(/^www\./, '');
              } catch {
                domain = safeUrl;
              }
              return (
                <a
                  key={`lnk-${idx}-${safeUrl}`}
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#060B1E] border border-white/[0.08] hover:border-[#5CF2C0]/40 transition-colors group"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-semibold text-white group-hover:text-[#5CF2C0] transition-colors truncate">
                      {item.title && item.title.trim() ? item.title : safeUrl}
                    </div>
                    <div className="text-xs text-white/45 truncate">{domain}</div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-white/40 group-hover:text-[#5CF2C0] shrink-0 transition-colors" />
                </a>
              );
            }

            return null;
          })}
        </div>
      )}
    </article>
  );
};

export const PortalContentTab: React.FC<PortalContentTabProps> = ({ student, course }) => {
  const [filter, setFilter] = useState<AudienceFilter>(course || 'semua');
  const [posts, setPosts] = useState<ContentPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [postToView, setPostToView] = useState<ContentPost | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showComposer, setShowComposer] = useState(false);
  const [postToDelete, setPostToDelete] = useState<ContentPost | null>(null);
  const [deletingPost, setDeletingPost] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [postKind, setPostKind] = useState<PostKind>('article');
  const [postAudience, setPostAudience] = useState<AudienceFilter>(course || (student.has_cab ? 'cab' : 'kita'));
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [articleBlocks, setArticleBlocks] = useState<ArticleBlock[]>([{ id: crypto.randomUUID(), type: 'text', text: '' }]);
  const articleImageUrls = useRef(new Set<string>());
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<'all' | 'article' | 'video'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    let cancelled = false;
    supabase.auth.getUser().then(({ data, error }) => {
      if (!cancelled && !error) setIsAdmin(isPortalAdminEmail(data.user?.email));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => () => {
    articleImageUrls.current.forEach((url) => URL.revokeObjectURL(url));
    articleImageUrls.current.clear();
  }, []);

  const fetchPosts = useCallback(
    async (offset: number, append: boolean, activeFilter: AudienceFilter) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);

      try {
        let query = supabase
          .from('content_posts')
          .select('id, audience, title, body, media, published_at, edited_at')
          .order('published_at', { ascending: false });

        if (activeFilter === 'cab') {
          query = query.in('audience', ['cab', 'all']);
        } else if (activeFilter === 'kita') {
          query = query.in('audience', ['kita', 'all']);
        }

        const { data, error } = await query.range(offset, offset + PAGE_SIZE - 1);

        if (error) {
          setErrorMsg('Kandungan tidak dapat dimuatkan buat masa ini. Sila cuba lagi.');
          return;
        }

        const rows = (data || []) as ContentPost[];
        setHasMore(rows.length === PAGE_SIZE);
        if (append) {
          setPosts((prev) => {
            const seen = new Set(prev.map((p) => p.id));
            const next = rows.filter((r) => !seen.has(r.id));
            return [...prev, ...next];
          });
        } else {
          setPosts(rows);
        }
      } catch {
        setErrorMsg('Kandungan tidak dapat dimuatkan buat masa ini. Sila cuba lagi.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    setFilter(course || 'semua');
  }, [course]);

  useEffect(() => {
    fetchPosts(0, false, filter);
  }, [filter, fetchPosts]);

  // Close lightbox on Escape
  useEffect(() => {
    if (!lightboxUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxUrl(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxUrl]);

  const filterChips: Array<{ key: AudienceFilter; label: string }> = course
    ? [{ key: course, label: 'Semua kandungan' }]
    : [
        { key: 'semua', label: 'Semua' },
        ...(student.has_cab ? [{ key: 'cab' as const, label: 'CAB' }] : []),
        ...(student.has_kita ? [{ key: 'kita' as const, label: 'KITA' }] : []),
      ];
  const visiblePosts = posts.filter((post) => {
    const hasVideo = Array.isArray(post.media) && post.media.some((item) => item?.type === 'youtube' && extractYouTubeId(item.url));
    const matchesKind = kindFilter === 'all' || (kindFilter === 'video' ? hasVideo : !hasVideo);
    const needle = searchTerm.trim().toLocaleLowerCase();
    const matchesSearch = !needle || `${post.title || ''} ${post.body || ''}`.toLocaleLowerCase().includes(needle);
    return matchesKind && matchesSearch;
  });

  const createImageBlock = (file: File): ArticleBlock => {
    const previewUrl = URL.createObjectURL(file);
    articleImageUrls.current.add(previewUrl);
    return { id: crypto.randomUUID(), type: 'image', file, previewUrl };
  };

  const appendArticleImages = (files: File[]) => {
    const imageBlocks = files.map(createImageBlock);
    if (!imageBlocks.length) return;
    setArticleBlocks((current) => {
      const next = [...current];
      const last = next[next.length - 1];
      if (last?.type === 'text' && !last.text.trim()) next.pop();
      return [...next, ...imageBlocks, { id: crypto.randomUUID(), type: 'text', text: '' }];
    });
  };

  const publishPost = async (event: React.FormEvent) => {
    event.preventDefault();
    const title = postTitle.trim();
    const description = postBody.trim();
    const validVideo = postKind !== 'youtube' || Boolean(extractYouTubeId(youtubeUrl));
    const invalidImage = articleBlocks.some((block) => block.type === 'image' && (!['image/png', 'image/jpeg', 'image/webp'].includes(block.file.type) || block.file.size > 8 * 1024 * 1024));
    if (!title || !validVideo || invalidImage) {
      setPublishError(!title ? 'Masukkan tajuk kandungan.' : !validVideo ? 'Masukkan pautan video YouTube yang sah.' : 'Gambar mestilah PNG, JPG atau WebP dan tidak melebihi 8 MB setiap satu.');
      return;
    }
    setPublishing(true);
    setPublishError(null);
    let failureStep: 'image-upload' | 'article-publish' = 'image-upload';
    try {
      const uploadedImages: MediaItem[] = [];
      const savedBlocks: SavedArticleBlock[] = [];
      for (const block of postKind === 'article' ? articleBlocks : []) {
        if (block.type === 'text') {
          savedBlocks.push({ type: 'text', text: block.text });
          continue;
        }
        const file = block.file;
        const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
        const path = `articles/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from('content')
          .upload(path, file, { contentType: file.type, cacheControl: '3600', upsert: false });
        if (uploadError) throw uploadError;
        uploadedImages.push({ type: 'image', path });
        savedBlocks.push({ type: 'image', path });
      }
      const body = postKind === 'youtube'
        ? description || null
        : uploadedImages.length
          ? `${ARTICLE_BODY_PREFIX}${JSON.stringify(savedBlocks)}`
          : articleBlocks.filter((block): block is Extract<ArticleBlock, { type: 'text' }> => block.type === 'text').map((block) => block.text).join('\n').trim() || null;
      failureStep = 'article-publish';
      const { error } = await supabase.from('content_posts').insert({
        audience: postAudience === 'semua' ? 'all' : postAudience,
        title,
        body: body || null,
        media: postKind === 'youtube'
          ? [{ type: 'youtube', url: youtubeUrl.trim() }]
          : uploadedImages,
        published_at: new Date().toISOString(),
        edited_at: null,
      });
      if (error) throw error;
      setShowComposer(false);
      setPostTitle('');
      setPostBody('');
      setYoutubeUrl('');
      articleImageUrls.current.forEach((url) => URL.revokeObjectURL(url));
      articleImageUrls.current.clear();
      setArticleBlocks([{ id: crypto.randomUUID(), type: 'text', text: '' }]);
      await fetchPosts(0, false, filter);
    } catch {
      setPublishError(failureStep === 'image-upload'
        ? 'Gambar tidak dapat dimuat naik. Semak akses Storage dan saiz/format gambar, kemudian cuba lagi.'
        : 'Artikel tidak dapat diterbitkan. Semak akses pentadbir dan cuba lagi.');
    } finally {
      setPublishing(false);
    }
  };

  const deletePost = async () => {
    if (!postToDelete) return;
    setDeletingPost(true);
    setDeleteError(null);
    const imagePaths = new Set<string>();
    for (const item of postToDelete.media || []) {
      if (item?.type === 'image' && typeof item.path === 'string') imagePaths.add(item.path);
    }
    for (const block of getInlineArticleBlocks(postToDelete.body) || []) {
      if (block.type === 'image') imagePaths.add(block.path);
    }

    try {
      const { error } = await supabase.from('content_posts').delete().eq('id', postToDelete.id);
      if (error) throw error;
      setPosts((current) => current.filter((post) => post.id !== postToDelete.id));
      setPostToView((current) => current?.id === postToDelete.id ? null : current);
      setPostToDelete(null);
      if (imagePaths.size) {
        const { error: cleanupError } = await supabase.storage.from('content').remove([...imagePaths]);
        if (cleanupError) setDeleteError('Kandungan telah dipadam, tetapi sebahagian gambar gagal dibersihkan.');
      }
    } catch {
      setDeleteError('Kandungan tidak dapat dipadam. Semak akses pentadbir dan cuba lagi.');
    } finally {
      setDeletingPost(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-white/55">Video pembelajaran dan artikel untuk kelas anda.</p>
        {isAdmin && <button type="button" onClick={() => { setPublishError(null); setPostAudience(course || (student.has_cab ? 'cab' : 'kita')); setShowComposer(true); }} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#5CF2C0] px-4 text-sm font-semibold text-[#060B1E]"><Plus className="h-4 w-4" />Terbitkan kandungan</button>}
      </div>
      {/* Filter chips */}
      <div className="flex items-center gap-2 overflow-x-auto touch-scroll pb-1">
        {filterChips.map((chip) => {
          const isActive = filter === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() => setFilter(chip.key)}
              className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#5CF2C0] text-[#060B1E] border-[#5CF2C0]'
                  : 'bg-[#0B1430] text-white/70 border-white/[0.08] hover:border-white/25 hover:text-white'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 overflow-x-auto touch-scroll">
          {([{ key: 'all', label: 'Semua jenis' }, { key: 'video', label: 'Video' }, { key: 'article', label: 'Artikel' }] as const).map((item) => (
            <button key={item.key} type="button" onClick={() => setKindFilter(item.key)} className={`min-h-9 rounded-full border px-3 text-xs font-semibold whitespace-nowrap ${kindFilter === item.key ? 'border-[#5CF2C0]/40 bg-[#5CF2C0]/10 text-[#5CF2C0]' : 'border-white/10 text-white/60 hover:text-white'}`}>{item.label}</button>
          ))}
        </div>
        <label className="flex min-h-10 items-center gap-2 rounded-lg border border-white/10 bg-[#0B1430] px-3 sm:w-72">
          <Search className="h-4 w-4 shrink-0 text-white/45" />
          <input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Cari kandungan..." aria-label="Cari kandungan" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-white/40" />
        </label>
      </div>

      {isAdmin && showComposer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowComposer(false); }}>
          <form onSubmit={publishPost} className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border border-white/10 bg-[#0B1430] p-5 shadow-2xl sm:p-6">
            <div className="flex items-center justify-between"><h2 className="text-lg font-bold text-white">Terbitkan kandungan</h2><button type="button" onClick={() => setShowComposer(false)} aria-label="Tutup" className="rounded-lg p-2 text-white/60 hover:bg-white/10"><X className="h-5 w-5" /></button></div>
            <label className="block space-y-1.5 text-sm text-white/75"><span>Jenis kandungan</span><select value={postKind} onChange={(event) => setPostKind(event.target.value as PostKind)} className="min-h-11 w-full rounded-lg border border-white/10 bg-[#060B1E] px-3 text-white"><option value="article">Artikel</option><option value="youtube">Video YouTube</option></select></label>
            {!course && <label className="block space-y-1.5 text-sm text-white/75"><span>Kelas</span><select value={postAudience} onChange={(event) => setPostAudience(event.target.value as AudienceFilter)} className="min-h-11 w-full rounded-lg border border-white/10 bg-[#060B1E] px-3 text-white"><option value="cab">CAB</option><option value="kita">KITA</option><option value="semua">Semua pelajar</option></select></label>}
            <label className="block space-y-1.5 text-sm text-white/75"><span>Tajuk</span><input value={postTitle} onChange={(event) => setPostTitle(event.target.value)} maxLength={180} required className="min-h-11 w-full rounded-lg border border-white/10 bg-[#060B1E] px-3 text-white" /></label>
            {postKind === 'youtube' && <label className="block space-y-1.5 text-sm text-white/75"><span>Pautan YouTube</span><input type="url" value={youtubeUrl} onChange={(event) => setYoutubeUrl(event.target.value)} required placeholder="https://www.youtube.com/watch?v=..." className="min-h-11 w-full rounded-lg border border-white/10 bg-[#060B1E] px-3 text-white placeholder:text-white/30" /></label>}
            {postKind === 'youtube' ? (
              <label className="block space-y-1.5 text-sm text-white/75"><span>Penerangan</span><textarea value={postBody} onChange={(event) => setPostBody(event.target.value)} rows={3} className="w-full rounded-lg border border-white/10 bg-[#060B1E] p-3 text-white" /></label>
            ) : (
              <div className="space-y-2 text-sm text-white/75">
                <p>Tulis teks di setiap ruang. Untuk letak gambar di tengah artikel, klik ruang teks pada kedudukan itu dan tampal gambar dengan Cmd+V atau Ctrl+V.</p>
                <div className="space-y-3 rounded-lg border border-white/10 bg-[#060B1E] p-3">
                  {articleBlocks.map((block, index) => block.type === 'text' ? (
                    <textarea
                      key={block.id}
                      value={block.text}
                      onChange={(event) => setArticleBlocks((current) => current.map((item) => item.id === block.id && item.type === 'text' ? { ...item, text: event.target.value } : item))}
                      onPaste={(event) => {
                        const files = Array.from(event.clipboardData.items)
                          .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
                          .map((item) => item.getAsFile())
                          .filter((file): file is File => Boolean(file));
                        if (!files.length) return;
                        event.preventDefault();
                        const before = block.text.slice(0, event.currentTarget.selectionStart);
                        const after = block.text.slice(event.currentTarget.selectionEnd);
                        const pastedBlocks = files.map(createImageBlock);
                        setArticleBlocks((current) => [
                          ...current.slice(0, index),
                          ...(before ? [{ id: crypto.randomUUID(), type: 'text' as const, text: before }] : []),
                          ...pastedBlocks,
                          { id: crypto.randomUUID(), type: 'text' as const, text: after },
                          ...current.slice(index + 1),
                        ]);
                      }}
                      rows={Math.max(3, Math.min(8, block.text.split('\n').length + 2))}
                      placeholder="Tulis artikel di sini..."
                      aria-label={`Perenggan ${index + 1}`}
                      className="w-full resize-y rounded-lg border border-white/10 bg-[#0B1430] p-3 text-white placeholder:text-white/30"
                    />
                  ) : (
                    <figure key={block.id} className="relative rounded-lg border border-white/10 bg-[#0B1430] p-2">
                      <img src={block.previewUrl} alt={block.file.name} className="mx-auto max-h-64 rounded object-contain" />
                      <figcaption className="mt-2 flex items-center justify-between gap-3 text-xs text-white/55"><span className="truncate">{block.file.name}</span><button type="button" onClick={() => { URL.revokeObjectURL(block.previewUrl); articleImageUrls.current.delete(block.previewUrl); setArticleBlocks((current) => current.filter((item) => item.id !== block.id)); }} aria-label={`Buang ${block.file.name}`} className="rounded p-1 text-white/60 hover:bg-white/10"><X className="h-4 w-4" /></button></figcaption>
                    </figure>
                  ))}
                </div>
                <label className="block space-y-1.5"><span>Atau pilih gambar (PNG, JPG atau WebP; maksimum 8 MB setiap satu)</span><input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={(event) => { appendArticleImages(Array.from(event.target.files || [])); event.target.value = ''; }} className="block w-full text-xs text-white/65 file:mr-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:text-white" /></label>
              </div>
            )}
            {publishError && <p role="alert" className="text-sm text-red-300">{publishError}</p>}
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setShowComposer(false)} className="min-h-10 rounded-lg border border-white/10 px-4 text-sm text-white/70">Batal</button><button type="submit" disabled={publishing} className="min-h-10 rounded-lg bg-[#5CF2C0] px-4 text-sm font-semibold text-[#060B1E] disabled:opacity-50">{publishing ? 'Menerbitkan…' : 'Terbitkan'}</button></div>
          </form>
        </div>
      )}

      {isAdmin && postToDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4" role="presentation">
          <div role="dialog" aria-modal="true" aria-labelledby="delete-content-title" className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#0B1430] p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="rounded-xl bg-red-400/10 p-2 text-red-300"><Trash2 className="h-5 w-5" /></span>
              <div>
                <h2 id="delete-content-title" className="font-bold text-white">Padam kandungan?</h2>
                <p className="mt-1 text-sm text-white/65">“{postToDelete.title || 'Kandungan tanpa tajuk'}” akan dipadam bersama gambar yang dilampirkan.</p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" disabled={deletingPost} onClick={() => setPostToDelete(null)} className="min-h-10 rounded-lg border border-white/10 px-4 text-sm text-white/70 disabled:opacity-50">Batal</button>
              <button type="button" disabled={deletingPost} onClick={() => void deletePost()} className="min-h-10 rounded-lg bg-red-400 px-4 text-sm font-semibold text-[#16070B] disabled:opacity-50">{deletingPost ? 'Memadam…' : 'Padam kandungan'}</button>
            </div>
          </div>
        </div>
      )}
      {postToView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setPostToView(null); }}>
          <div role="dialog" aria-modal="true" aria-label={postToView.title || 'Kandungan'} className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-[20px] bg-[#060B1E] p-2 shadow-2xl sm:p-4">
            <div className="flex justify-end pb-2"><button type="button" onClick={() => setPostToView(null)} aria-label="Tutup kandungan" className="rounded-lg border border-white/10 px-3 py-2 text-sm text-white/70 hover:bg-white/5">Tutup</button></div>
            <PostCard
              post={postToView}
              isAdmin={isAdmin}
              onOpenLightbox={(url) => setLightboxUrl(url)}
              onDelete={(selected) => { setDeleteError(null); setPostToDelete(selected); }}
            />
          </div>
        </div>
      )}
      {deleteError && <p role="alert" className="rounded-xl border border-red-300/20 bg-red-300/5 px-4 py-3 text-sm text-red-200">{deleteError}</p>}

      {/* Content states */}
      {loading ? (
        <div className="space-y-5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="rounded-[20px] bg-[#0B1430] border border-white/[0.08] p-6 space-y-4 animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="h-5 w-16 rounded-full bg-white/[0.08]" />
                <div className="h-4 w-32 rounded bg-white/[0.06]" />
              </div>
              <div className="h-6 w-2/3 rounded bg-white/[0.08]" />
              <div className="space-y-2">
                <div className="h-4 w-full rounded bg-white/[0.05]" />
                <div className="h-4 w-5/6 rounded bg-white/[0.05]" />
                <div className="h-4 w-3/4 rounded bg-white/[0.05]" />
              </div>
            </div>
          ))}
        </div>
      ) : errorMsg ? (
        <div className="rounded-[20px] bg-[#0B1430] border border-[#E5484D]/30 p-6 text-center space-y-3">
          <p className="text-sm text-white/80">{errorMsg}</p>
          <button
            type="button"
            onClick={() => fetchPosts(0, false, filter)}
            className="px-4 py-2 rounded-lg bg-[#5CF2C0] text-[#060B1E] text-xs font-semibold cursor-pointer"
          >
            Cuba lagi
          </button>
        </div>
      ) : visiblePosts.length === 0 ? (
        <div className="rounded-[20px] bg-[#0B1430] border border-white/[0.08] p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6 text-[#5CF2C0]/80" />
          </div>
          <p className="text-sm text-white/65 max-w-sm mx-auto leading-relaxed">
            {posts.length === 0 ? 'Belum ada kandungan lagi. Kandungan eksklusif akan muncul di sini.' : 'Tiada kandungan sepadan dengan carian atau penapis ini.'}
          </p>
          {hasMore && <button type="button" onClick={() => fetchPosts(posts.length, true, filter)} disabled={loadingMore} className="text-xs font-semibold text-[#5CF2C0] disabled:opacity-50">{loadingMore ? 'Memuatkan...' : 'Muat lagi'}</button>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {visiblePosts.map((post) => (
            <PostPreviewCard
              key={post.id}
              post={post}
              isAdmin={isAdmin}
              onOpen={(selected) => setPostToView(selected)}
              onDelete={(selected) => { setDeleteError(null); setPostToDelete(selected); }}
            />
          ))}

          {hasMore && (
            <div className="flex justify-center pt-2 sm:col-span-2 xl:col-span-3 2xl:col-span-4">
              <button
                type="button"
                onClick={() => fetchPosts(posts.length, true, filter)}
                disabled={loadingMore}
                className="min-h-[44px] px-6 py-2.5 rounded-lg bg-[#0B1430] border border-white/[0.12] hover:border-[#5CF2C0]/50 text-white hover:text-[#5CF2C0] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {loadingMore ? 'Memuatkan...' : 'Muat lagi'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Tutup gambar"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt=""
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90vh] object-contain rounded-xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
