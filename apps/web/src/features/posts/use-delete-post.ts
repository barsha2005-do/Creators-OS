import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/toast";
import { api, errorMessage } from "@/lib/api";
import { keys } from "@/lib/queries";

export function useDeletePost(postId: string, onDeleted?: () => void) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: () => api(`/posts/${postId}`, "DELETE"),
    onSuccess: async () => {
      toast("Post deleted");
      onDeleted?.();
      // Only the lists: the post itself is gone, so fetching it again would fail.
      await queryClient.invalidateQueries({ queryKey: [...keys.posts, "list"] });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });
}
