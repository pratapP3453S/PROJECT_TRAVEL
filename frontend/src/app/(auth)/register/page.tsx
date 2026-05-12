import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RegisterForm } from '@/features/auth/components/RegisterForm';

export default function RegisterPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Join TripKar</CardTitle>
        <CardDescription>
          Travelers share trips. Agencies sell packages. Pick your side — you can always switch
          later.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <RegisterForm />
        <p className="text-center text-xs text-(--color-muted-foreground)">
          Already have an account?{' '}
          <Link href="/login" className="font-medium text-(--color-primary) hover:underline">
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
