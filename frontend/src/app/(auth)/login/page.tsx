import { Suspense } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { LoginForm } from '@/features/auth/components/LoginForm';

export default function LoginPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Welcome back</CardTitle>
        <CardDescription>Sign in to continue your travel story.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Suspense fallback={<Skeleton className="h-52 w-full" />}>
          <LoginForm />
        </Suspense>
        <p className="text-center text-xs text-(--color-muted-foreground)">
          New to TripKar?{' '}
          <Link href="/register" className="font-medium text-(--color-primary) hover:underline">
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
