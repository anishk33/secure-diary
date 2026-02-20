import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { deriveKeys, generateSalt } from '@/services/cryptoService';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import zxcvbn from 'zxcvbn';
import { Loader2, AlertCircle } from 'lucide-react';
import { db } from '@/services/db';

const authSchema = z.object({
    email: z.string().email(),
    password: z.string().min(12, 'Password must be at least 12 characters'),
});

type AuthFormData = z.infer<typeof authSchema>;

const strengthLabels = ['Very Weak', 'Weak', 'Fair', 'Strong', 'Very Strong'];
const strengthColors = [
    'bg-red-500',
    'bg-orange-500',
    'bg-yellow-500',
    'bg-emerald-400',
    'bg-emerald-600',
];

export function AuthForm() {
    const location = useLocation();
    const navigate = useNavigate();
    const [isLogin, setIsLogin] = useState(location.pathname !== '/signup');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [passwordScore, setPasswordScore] = useState<number | null>(null);

    useEffect(() => {
        setIsLogin(location.pathname !== '/signup');
        setError(null);
        setPasswordScore(null);
    }, [location.pathname]);

    const login = useAuthStore((state) => state.login);

    const { register, handleSubmit, formState: { errors }, watch } = useForm<AuthFormData>({
        resolver: zodResolver(authSchema),
    });

    const password = watch('password');

    // Update strength meter on password change during signup
    useEffect(() => {
        if (!isLogin && password) {
            const result = zxcvbn(password);
            setPasswordScore(result.score);
        } else {
            setPasswordScore(null);
        }
    }, [password, isLogin]);

    const onSubmit = async (data: AuthFormData) => {
        setLoading(true);
        setError(null);
        try {
            let salt: Uint8Array;
            const isCloud = true;

            if (isLogin) {
                const storedSalt = await db.settings.get(`user_salt_${data.email}`);
                if (!storedSalt) {
                    throw new Error('Login on a new device is not yet supported — please sign in on the original device first.');
                }
                salt = storedSalt.value as Uint8Array;
            } else {
                salt = generateSalt();
            }

            const { encryptionKey, authKey } = await deriveKeys(data.password, salt);

            if (isLogin) {
                await authService.signIn({ email: data.email, password: authKey });
            } else {
                await authService.signUp({
                    email: data.email,
                    password: authKey,
                    accountType: isCloud ? 'cloud' : 'local',
                });
                await db.settings.put({ key: `user_salt_${data.email}`, value: salt });
            }

            login(data.email, encryptionKey);
            navigate('/');
        } catch (err: unknown) {
            const e = err as Error & { response?: { data?: { error?: string } } };
            console.error(e);
            setError(e.response?.data?.error || e.message || 'Failed to authenticate.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Card className="w-full max-w-sm shadow-lg">
            <CardHeader className="space-y-1">
                <CardTitle className="text-2xl font-bold">
                    {isLogin ? 'Sign In' : 'Create Account'}
                </CardTitle>
                <CardDescription>
                    {isLogin
                        ? 'Enter your credentials to access your diary.'
                        : 'Choose a strong password — it encrypts all your data.'}
                </CardDescription>
            </CardHeader>

            <CardContent>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                    {/* Email */}
                    <div className="space-y-1.5">
                        <Label htmlFor="email">Email</Label>
                        <Input
                            id="email"
                            type="email"
                            autoComplete={isLogin ? 'email' : 'username'}
                            placeholder="name@example.com"
                            {...register('email')}
                        />
                        {errors.email && (
                            <p className="text-xs text-destructive">{errors.email.message}</p>
                        )}
                    </div>

                    {/* Password */}
                    <div className="space-y-1.5">
                        <Label htmlFor="password">Password</Label>
                        <Input
                            id="password"
                            type="password"
                            autoComplete={isLogin ? 'current-password' : 'new-password'}
                            placeholder="••••••••••••"
                            {...register('password')}
                        />
                        {errors.password && (
                            <p className="text-xs text-destructive">{errors.password.message}</p>
                        )}

                        {/* Password strength meter — shown only during signup */}
                        {!isLogin && passwordScore !== null && (
                            <div className="space-y-1 pt-1">
                                <div className="flex gap-1">
                                    {[0, 1, 2, 3, 4].map((i) => (
                                        <div
                                            key={i}
                                            className={`h-1 flex-1 rounded-full transition-colors ${i <= passwordScore
                                                    ? strengthColors[passwordScore]
                                                    : 'bg-muted'
                                                }`}
                                        />
                                    ))}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Strength: <span className="font-medium">{strengthLabels[passwordScore]}</span>
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Error */}
                    {error && (
                        <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                            <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                            {error}
                        </div>
                    )}

                    {/* Submit */}
                    <Button type="submit" disabled={loading} className="w-full gap-2">
                        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                        {isLogin ? 'Sign In' : 'Create Account'}
                    </Button>
                </form>

                {/* Toggle between sign-in / sign-up */}
                <p className="mt-4 text-center text-sm text-muted-foreground">
                    {isLogin ? "Don't have an account?" : 'Already have an account?'}{' '}
                    <Link
                        to={isLogin ? '/signup' : '/login'}
                        className="font-medium text-foreground underline-offset-4 hover:underline"
                    >
                        {isLogin ? 'Create one' : 'Sign in'}
                    </Link>
                </p>
            </CardContent>
        </Card>
    );
}
