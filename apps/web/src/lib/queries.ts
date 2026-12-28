import type {
  ActivityDto,
  AnalyticsDays,
  AnalyticsDto,
  AudienceThreadDto,
  ChannelDto,
  ContactDto,
  ConversationDto,
  DestinationDto,
  InsightsDto,
  InvitationDto,
  MemberDto,
  MessageDto,
  NotificationDto,
  PostCountsDto,
  PostDto,
  PostStatus,
  SearchDto,
  UnavailablePlatforms,
  UnreadCountsDto,
} from "@postroom/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "./api";

/** First segments of the query keys, for invalidating everything of a kind. */
export const keys = {
  posts: ["posts"],
  channels: ["channels"],
  analytics: ["analytics"],
  conversations: ["conversations"],
  audience: ["audience"],
  notifications: ["notifications"],
  team: ["team"],
  invitations: ["invitations"],
} as const;

export const POSTS_PER_PAGE = 18;

const isGoingOut = (post: PostDto) =>
  post.status === "publishing" ||
  (post.status === "scheduled" && post.scheduledAt !== null && Date.parse(post.scheduledAt) <= Date.now());

export function usePosts(status?: PostStatus, page = 0) {
  const search = new URLSearchParams({ limit: String(POSTS_PER_PAGE), offset: String(page * POSTS_PER_PAGE) });
  if (status) search.set("status", status);
  return useQuery({
    queryKey: [...keys.posts, "list", status ?? "all", page],
    queryFn: () => api<PostDto[]>(`/posts?${search}`),
    placeholderData: keepPreviousData,
    refetchInterval: (query) => (query.state.data?.some(isGoingOut) ? 2_000 : 20_000),
  });
}

/** Posts timed within a period, soonest first. */
export const usePostsBetween = (from: Date, to: Date) =>
  useQuery({
    queryKey: [...keys.posts, "list", "between", from.toISOString(), to.toISOString()],
    queryFn: () => {
      const search = new URLSearchParams({ from: from.toISOString(), to: to.toISOString(), limit: "200" });
      return api<PostDto[]>(`/posts?${search}`);
    },
    placeholderData: keepPreviousData,
  });

export const usePostCounts = () =>
  useQuery({
    queryKey: [...keys.posts, "list", "counts"],
    queryFn: () => api<PostCountsDto>("/posts/counts"),
    refetchInterval: 20_000,
  });

export const usePost = (id: string) =>
  useQuery({
    queryKey: [...keys.posts, "detail", id],
    queryFn: () => api<PostDto>(`/posts/${id}`),
    refetchInterval: (query) => (query.state.data && isGoingOut(query.state.data) ? 2_000 : false),
  });

export const useChannels = () =>
  useQuery({ queryKey: [...keys.channels, "list"], queryFn: () => api<ChannelDto[]>("/channels") });

export const useUnavailablePlatforms = () =>
  useQuery({
    queryKey: [...keys.channels, "unavailable"],
    queryFn: () => api<UnavailablePlatforms>("/channels/unavailable"),
  });

export const useDestinations = (channelId: string, enabled: boolean) =>
  useQuery({
    queryKey: [...keys.channels, "destinations", channelId],
    queryFn: () => api<DestinationDto[]>(`/channels/${channelId}/destinations`),
    enabled,
  });

export const useAnalytics = (days: AnalyticsDays) =>
  useQuery({
    queryKey: [...keys.analytics, days],
    queryFn: () => api<AnalyticsDto>(`/analytics?days=${days}`),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

/** Advice in the viewer's time zone. */
export const useInsights = () =>
  useQuery({
    queryKey: [...keys.analytics, "insights"],
    queryFn: () => {
      const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
      return api<InsightsDto>(`/analytics/insights?timeZone=${encodeURIComponent(timeZone)}`);
    },
    staleTime: 5 * 60_000,
  });

export const useTeam = () =>
  useQuery({ queryKey: [...keys.team, "members"], queryFn: () => api<MemberDto[]>("/team") });

export const useActivity = () =>
  useQuery({
    queryKey: [...keys.team, "activity"],
    queryFn: () => api<ActivityDto[]>("/team/activity"),
    refetchInterval: 30_000,
  });

export const useInvitations = () =>
  useQuery({
    queryKey: keys.invitations,
    queryFn: () => api<InvitationDto[]>("/invitations"),
    refetchInterval: 60_000,
  });

export const useSearch = (term: string) =>
  useQuery({
    queryKey: ["search", term],
    queryFn: () => api<SearchDto>(`/search?q=${encodeURIComponent(term)}`),
    enabled: term.length >= 2,
    placeholderData: keepPreviousData,
  });

export const useAudience = (enabled: boolean) =>
  useQuery({
    queryKey: [...keys.audience, "list"],
    queryFn: () => api<AudienceThreadDto[]>("/audience"),
    refetchInterval: 10_000,
    enabled,
  });

export const useConversations = () =>
  useQuery({
    queryKey: [...keys.conversations, "list"],
    queryFn: () => api<ConversationDto[]>("/conversations"),
    refetchInterval: 10_000,
  });

/** Messages come from another Postroom account or from a platform's audience. */
export type InboxSource = "conversations" | "audience";

export const useMessages = (source: InboxSource, id: string) =>
  useQuery({
    queryKey: [...keys[source], "messages", id],
    queryFn: () => api<MessageDto[]>(`/${source}/${id}/messages`),
    refetchInterval: 4_000,
  });

export const usePeople = (term: string) =>
  useQuery({
    queryKey: ["people", term],
    queryFn: () => api<ContactDto[]>(`/people?q=${encodeURIComponent(term)}`),
    enabled: term.length >= 2,
    placeholderData: keepPreviousData,
  });

export const NOTIFICATIONS_PER_PAGE = 20;

export const useNotifications = ({ unread = false, page = 0, limit = NOTIFICATIONS_PER_PAGE } = {}) =>
  useQuery({
    queryKey: [...keys.notifications, "list", unread, page, limit],
    queryFn: () => {
      const search = new URLSearchParams({
        unread: String(unread),
        limit: String(limit),
        offset: String(page * limit),
      });
      return api<NotificationDto[]>(`/notifications?${search}`);
    },
    placeholderData: keepPreviousData,
    refetchInterval: 20_000,
  });

export const useUnreadCounts = () =>
  useQuery({
    queryKey: [...keys.notifications, "unread"],
    queryFn: () => api<UnreadCountsDto>("/notifications/unread"),
    refetchInterval: 10_000,
  });
