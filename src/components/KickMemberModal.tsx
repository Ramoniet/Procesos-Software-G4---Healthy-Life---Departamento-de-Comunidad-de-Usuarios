import type { User } from '../types/index.ts';

interface KickMemberModalProps {
    member: User;
    communityName: string;
    onCancel: () => void;
    onConfirm?: () => void;
}

export function KickMemberModal({
    member,
    communityName,
    onCancel,
    onConfirm,
}: KickMemberModalProps) {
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
                aria-labelledby="kick-member-title"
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
                        <h2 id="kick-member-title" className="text-lg font-bold text-secondary">
                            Expulsar miembro
                        </h2>
                        <p className="text-xs text-gray-400">Gestión de convivencia de la comunidad</p>
                    </div>
                </div>

                <p className="text-sm text-gray-600 leading-relaxed">
                    ¿Estás seguro de que deseas expulsar a{' '}
                    <span className="font-semibold text-secondary">{member.name}</span> ({member.email}) de{' '}
                    <span className="font-semibold text-secondary">{communityName}</span>? Este usuario dejará
                    de poder participar en la comunidad.
                </p>

                {!onConfirm && (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                        Vista previa de interfaz (CHLS-96). La acción de expulsión se habilitará en CHLS-97.
                    </p>
                )}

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
                        disabled={!onConfirm}
                        title={!onConfirm ? 'Se implementará en CHLS-97' : 'Confirmar expulsión del miembro'}
                        className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 active:scale-95 rounded-lg transition-all cursor-pointer shadow-sm shadow-red-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100"
                    >
                        Sí, expulsar
                    </button>
                </div>
            </div>
        </div>
    );
}