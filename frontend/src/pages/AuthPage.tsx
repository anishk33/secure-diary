import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthForm } from '../components/auth/AuthForm';
import { useAuthStore } from '../store/authStore';
import { BookOpen } from 'lucide-react';

export default function AuthPage() {
    const navigate = useNavigate();
    const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

    useEffect(() => {
        if (isAuthenticated) {
            navigate('/');
        }
    }, [isAuthenticated, navigate]);

    return (
        <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 py-12">
            {/* Brand header */}
            <div className="mb-8 flex flex-col items-center gap-2 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md">
                    <BookOpen className="h-6 w-6" />
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">Secure Diary</h1>
                <p className="text-sm text-muted-foreground max-w-xs">
                    Private, encrypted, and always accessible — only you hold the key.
                </p>
            </div>

            {/* Auth card */}
            <AuthForm />

            {/* Footer */}
            <p className="mt-8 text-xs text-muted-foreground text-center max-w-xs">
                Your entries are encrypted end-to-end. We never see your data.
            </p>
        </div>
    );
}
