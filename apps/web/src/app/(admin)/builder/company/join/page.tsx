'use client'
import { useMemo, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import PortalLayout from '@/components/portal/PortalLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

function JoinCompanyContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialCode = useMemo(() => searchParams.get('code') ?? '', [searchParams]);
  const [code, setCode] = useState(initialCode);
  const [submitting, setSubmitting] = useState(false);

  const handleJoin = async () => {
    if (!code.trim()) {
      toast({ title: 'Invite code required', description: 'Please enter your invite code.', variant: 'destructive' });
      return;
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.rpc('accept_builder_company_invite', { p_invite_code: code.trim() });
      if (error) throw error;
      if ((data as { success: boolean } | undefined)?.success === false) throw new Error((data as { error: string } | undefined)?.error ?? 'Unable to join');

      toast({
        title: 'Request sent',
        description: 'You’ve joined the company. A company admin must approve you before you get access.',
      });
      router.push('/builder/company' as Parameters<typeof router.push>[0]);
    } catch (e: unknown) {
      if (e instanceof Error) {
        toast({ title: 'Error', description: e.message, variant: 'destructive' });
      } else {
        toast({ title: 'Error', description: 'An unknown error occurred', variant: 'destructive' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalLayout type="builder">
      <div className="max-w-xl">
        <Card>
          <CardHeader>
            <CardTitle>Join a company</CardTitle>
            <CardDescription>
              Enter the invite code from your company admin. Your access will be pending until approved.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="code">Invite code</Label>
              <Input
                id="code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. 8F3A1B2C"
                autoCapitalize="characters"
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleJoin} disabled={submitting}>
                {submitting ? 'Joining…' : 'Join Company'}
              </Button>
              <Button variant="outline" onClick={() => router.push('/builder/company' as Parameters<typeof router.push>[0])}>
                Back
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </PortalLayout>
  );
}

export default function BuilderJoinCompanyPage() {
  return (
    <Suspense fallback={
      <PortalLayout type="builder">
        <div className="max-w-xl">
          <Card>
            <CardContent className="py-12 flex items-center justify-center">
              <div className="animate-pulse text-muted-foreground">Loading invite form...</div>
            </CardContent>
          </Card>
        </div>
      </PortalLayout>
    }>
      <JoinCompanyContent />
    </Suspense>
  );
}
