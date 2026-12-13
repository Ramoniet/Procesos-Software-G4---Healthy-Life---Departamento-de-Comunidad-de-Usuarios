import { useApp } from '../app/AppContext.tsx';
import { PostList } from '../components/PostList.tsx';
import { Link } from 'react-router-dom';

/** Feed privado: muestra únicamente publicaciones de las amistades actuales. */
export function FeedPage() {
  const { currentUser, users, posts, comments } = useApp();
  const friendPosts = posts.filter((post) => currentUser.friendIds.includes(post.authorId));

  return (
    <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
      <header>
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          ← Volver a comunidades
        </Link>
        <h1 className="text-3xl font-bold text-secondary">Actividad de amigos</h1>
        <p className="mt-1 text-sm text-gray-500">
          Publicaciones de las personas que forman parte de tu red de amigos.
        </p>
      </header>
      <PostList
        posts={friendPosts}
        users={users}
        comments={comments}
        canComment={false}
        currentUserId={currentUser.id}
        onCreateComment={() => {}}
      />
    </main>
  );
}
