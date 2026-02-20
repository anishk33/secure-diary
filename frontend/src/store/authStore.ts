import { create } from 'zustand';

interface AuthState {
    user: {
        email: string;
        id?: string;
    } | null;
    encryptionKey: CryptoKey | null;
    authToken: string | null;
    isAuthenticated: boolean;
    login: (email: string, key: CryptoKey, token?: string) => void;
    logout: () => void;
    checkAuth: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
    user: null,
    encryptionKey: null,
    authToken: null,
    isAuthenticated: false,

    login: (email, key, token) => set({
        user: { email },
        encryptionKey: key,
        authToken: token || null,
        isAuthenticated: true
    }),

    logout: () => set({
        user: null,
        encryptionKey: null,
        authToken: null,
        isAuthenticated: false
    }),

    checkAuth: () => {
        // For local-only MVP, we are authenticated if we have the encryption key in memory.
        // Persistence across reloads requires deriving key again (login).
        // So checking auth is just checking state.
        const { encryptionKey, isAuthenticated } = get();
        if (!encryptionKey && isAuthenticated) {
            // If somehow we have isAuthenticated=true but no key (shouldn't happen with this logic), logout.
            set({ isAuthenticated: false });
        }
    }
}));
