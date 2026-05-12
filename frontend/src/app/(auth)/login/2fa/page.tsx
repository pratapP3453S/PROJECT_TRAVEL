import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { TwoFactorChallengeForm } from '@/features/auth/components/TwoFactorChallengeForm';

export default function TwoFactorChallengePage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Two-factor verification</CardTitle>
        <CardDescription>One more step to keep your account safe.</CardDescription>
      </CardHeader>
      <CardContent>
        <TwoFactorChallengeForm />
      </CardContent>
    </Card>
  );
}
