import { useState } from 'react';
import type { Post, User, Comment } from '../types/index.ts';
import { CreateCommentForm } from './CreateCommentForm.tsx';
import { canDeletePost, canDeleteComment } from '../utils/moderationPermissions.ts';

// HU-12, HU-14 y HU-15
interface PostCardProps {
  post: Post;
  author?: User;
  comments: Comment[];
  users: User[];
  canComment: boolean;
  currentUserId?: string;
  isCommunityAdmin?: boolean;
  onCreateComment: (postId: string, content: string) => void;
  onDeleteComment?: (commentId: string) => void;
  onDeletePost?: (postId: string) => void;
}

export function PostCard({
  post,
  author,
  comments,
  users,
  canComment,
  currentUserId,
  isCommunityAdmin = false,
  onCreateComment,
  onDeleteComment,
  onDeletePost,
}: PostCardProps) {
  const [showDeletePostConfirmation, setShowDeletePostConfirmation] = useState(false);
  const mayDeletePost = Boolean(onDeletePost) && canDeletePost(post, currentUserId ?? '', isCommunityAdmin);
  const handleConfirmDeletePost = () => {
    if (!mayDeletePost || !onDeletePost) return;
    onDeletePost(post.id);
    setShowDeletePostConfirmation(false);
  };
  const [commentToDelete, setCommentToDelete] = useState<Comment | null>(null);

  const handleConfirmDeleteComment = () => {
    if (!commentToDelete || !onDeleteComment) return;
    onDeleteComment(commentToDelete.id);
    setCommentToDelete(null);
  };

  return (
    <article className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <span className="font-semibold text-secondary">
          {author?.name ?? 'Usuario desconocido'}
        </span>

        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400">
            {new Date(post.createdAt).toLocaleDateString('es-ES')}
          </span>
          {mayDeletePost && (
            <button
              type="button"
              onClick={() => setShowDeletePostConfirmation(true)}
              className="text-xs font-medium text-red-600 hover:bg-red-50 px-2 py-1 rounded-md cursor-pointer"
              aria-label={`Eliminar publicación: ${post.title}`}
            >
              Eliminar publicación
            </button>
          )}
        </div>
      </div>

      <h3 className="text-lg font-bold text-secondary mb-2">
        {post.title}
      </h3>

      <p className="text-sm text-gray-600">
        {post.content}
      </p>

      <div className="mt-4 border-t pt-4">
        <h4 className="text-sm font-semibold text-secondary mb-2">
          Comentarios ({comments.length})
        </h4>

        {comments.length === 0 ? (
          <p className="text-xs text-gray-400">
            No hay comentarios todavía.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {comments.map((comment) => {
              const commentAuthor = users.find(
                (user) => user.id === comment.authorId
              );
              const canDelete =
                Boolean(onDeleteComment) &&
                canDeleteComment(comment, currentUserId ?? '', isCommunityAdmin);

              return (
                <div
                  key={comment.id}
                  className="bg-gray-50 rounded-lg p-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-secondary">
                        {commentAuthor?.name ?? 'Usuario desconocido'}
                      </span>
                      <span className="text-[11px] text-gray-400">
                        {new Date(comment.createdAt).toLocaleDateString('es-ES')}
                      </span>
                    </div>

                    <p className="text-sm text-gray-600 mt-0.5 break-words">
                      {comment.content}
                    </p>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setCommentToDelete(comment)}
                      title="Eliminar comentario"
                      aria-label="Eliminar comentario"
                      className="shrink-0 inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-100/80 rounded-md transition-colors cursor-pointer"
                    >
                      <svg
                        className="w-3.5 h-3.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                      Eliminar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {canComment && (
          <CreateCommentForm
            onSubmit={(content) => onCreateComment(post.id, content)}
          />
        )}
      </div>

      {/* CHLS-93 — Confirmación explícita antes de borrar una publicación y sus comentarios. */}
      {showDeletePostConfirmation && mayDeletePost && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowDeletePostConfirmation(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`delete-post-title-${post.id}`}
            className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl flex flex-col gap-4"
          >
            <h2 id={`delete-post-title-${post.id}`} className="text-lg font-bold text-secondary">
              Eliminar publicación
            </h2>
            <p className="text-sm text-gray-600">
              ¿Quieres eliminar «{post.title}»? La publicación y sus {comments.length} comentario(s) dejarán de mostrarse. Esta acción no se puede deshacer.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowDeletePostConfirmation(false)}
                className="px-4 py-2 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeletePost}
                className="px-4 py-2 text-sm text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
              >
                Sí, eliminar publicación
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmación para eliminar comentario (HU-15 / CHLS-94) */}
      {commentToDelete && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 animate-fade-in"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCommentToDelete(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-comment-title"
            className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl flex flex-col gap-4 border border-gray-100"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              </div>
              <h2 id="delete-comment-title" className="text-lg font-bold text-secondary">
                Eliminar comentario
              </h2>
            </div>

            <p className="text-sm text-gray-600 leading-relaxed">
              ¿Estás seguro de que deseas eliminar este comentario? Esta acción no se puede deshacer.
            </p>

            <blockquote className="text-xs text-gray-600 bg-gray-50 border-l-4 border-red-300 rounded-r-lg p-3 italic break-words">
              "{commentToDelete.content}"
            </blockquote>

            <div className="flex justify-end gap-3 mt-2">
              <button
                type="button"
                onClick={() => setCommentToDelete(null)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteComment}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 active:scale-95 rounded-lg transition-all cursor-pointer shadow-sm shadow-red-200"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}