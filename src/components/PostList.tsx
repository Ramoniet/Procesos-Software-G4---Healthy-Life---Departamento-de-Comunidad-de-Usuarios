import type { Post, User, Comment } from '../types/index.ts';
import { PostCard } from './PostCard.tsx';

// HU-12, HU-14 y HU-15
interface PostListProps {
  posts: Post[];
  users: User[];
  comments: Comment[];
  canComment: boolean;
  currentUserId?: string;
  isCommunityAdmin?: boolean;
  onCreateComment: (postId: string, content: string) => void;
  onDeleteComment?: (commentId: string) => void;
  onDeletePost?: (postId: string) => void;
}

export function PostList({
  posts,
  users,
  comments,
  canComment,
  currentUserId,
  isCommunityAdmin = false,
  onCreateComment,
  onDeleteComment,
  onDeletePost,
}: PostListProps) {
  if (posts.length === 0) {
    return (
      <div className="text-center py-16 border-2 border-dashed border-gray-200 rounded-2xl">
        <span className="text-4xl">📝</span>

        <p className="text-gray-400 mt-3">
          Aún no hay publicaciones en esta comunidad.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {posts.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          author={users.find((user) => user.id === post.authorId)}
          comments={comments.filter((comment) => comment.postId === post.id)}
          users={users}
          canComment={canComment}
          currentUserId={currentUserId}
          isCommunityAdmin={isCommunityAdmin}
          onCreateComment={onCreateComment}
          onDeleteComment={onDeleteComment}
          onDeletePost={onDeletePost}
        />
      ))}
    </div>
  );
}