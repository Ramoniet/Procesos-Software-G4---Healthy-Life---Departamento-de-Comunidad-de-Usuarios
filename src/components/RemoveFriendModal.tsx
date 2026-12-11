import type { User } from '../types/index.ts';

interface RemoveFriendModalProps {
    friend: User;
    onConfirm: () => void;
    onCancel: () => void;
}

export function RemoveFriendModal({ friend, onConfirm, onCancel }: RemoveFriendModalProps) {
    return (
        <div
            className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 animate-fade-in"
            role="presentation"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onCancel();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="remove-friend-title"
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
                                d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6v1h12v-1a6 6 0 00-6-6zM21 12h-6"
                            />
                        </svg>
                    </div>
                    <div>
                        <h2 id="remove-friend-title" className="text-lg font-bold text-secondary">
                            ¿Eliminar a {friend.name} de tus amigos?
                        </h2>
                        <p className="text-xs text-gray-400">Gestión de amistades</p>
                    </div>
                </div>

                <p className="text-sm text-gray-600 leading-relaxed">
                    Se quitará la amistad con{' '}
                    <span className="font-semibold text-secondary">{friend.name}</span> ({friend.email}) en
                    ambos perfiles. Si queréis volver a ser amigos, tendréis que enviar una nueva solicitud.
                </p>

                <div className="flex justify-end gap-3 mt-2">
                    <button
                        type="button"
                        onClick={onCancel}
                        className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer"
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 active:scale-95 rounded-lg transition-all cursor-pointer shadow-sm shadow-red-200"
                    >
                        Eliminar amistad
                    </button>
                </div>
            </div>
        </div>
    );
}
