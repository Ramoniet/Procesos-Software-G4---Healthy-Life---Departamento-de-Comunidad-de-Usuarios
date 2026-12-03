import type { Community, Comment, Post } from '../types/index.ts';

/** CHLS-92: el rol global no concede moderación en comunidades ajenas. */
export function canModerateCommunity(community: Community | undefined, userId: string): boolean {
  return Boolean(community && userId && community.adminId === userId);
}

/** Solo el administrador modera publicaciones ajenas; el autor puede retirar la suya. */
export function canDeletePost(post: Post, userId: string, isCommunityAdmin: boolean): boolean {
  return Boolean(userId && (isCommunityAdmin || post.authorId === userId));
}

/** Mantiene el criterio existente de CHLS-94 para comentarios. */
export function canDeleteComment(comment: Comment, userId: string, isCommunityAdmin: boolean): boolean {
  return Boolean(userId && (isCommunityAdmin || comment.authorId === userId));
}

/** CHLS-93: retirar una publicación del feed también retira sus comentarios asociados. */
export function withoutPost(posts: Post[], postId: string): Post[] {
  return posts.filter((post) => post.id !== postId);
}

export function withoutCommentsForPost(comments: Comment[], postId: string): Comment[] {
  return comments.filter((comment) => comment.postId !== postId);
}
