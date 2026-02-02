import { ReactNode, useEffect, useState } from 'react';
import { Navigate, Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { UserRole } from '@/lib/types';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Clock, Building2 } from 'lucide-react';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRole?: UserRole;
  requireAdmin?: boolean;
}

export default function ProtectedRoute({ children, allowedRole, requireAdmin }: ProtectedRouteProps) {
  const { user, profile, loading, hasDualAccess, signOut } = useAuth();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [checkingAdmin, setCheckingAdmin] = useState(requireAdmin ?? false);
  const [builderApprovalStatus, setBuilderApprovalStatus] = useState<string | null>(null);
  const [checkingApproval, setCheckingApproval] = useState(false);

  useEffect(() => {
    async function checkAdminStatus() {
      if (!requireAdmin || !user) {
        setCheckingAdmin(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', user.id)
          .eq('role', 'admin')
          .maybeSingle();

        if (error) {
          logger.error('Error checking admin status:', error);
          setIsAdmin(false);
        } else {
          setIsAdmin(!!data);
        }
      } catch (err) {
        logger.error('Error checking admin status:', err);
        setIsAdmin(false);
      } finally {
        setCheckingAdmin(false);
      }
    }

    checkAdminStatus();
  }, [requireAdmin, user]);

  // Check builder approval status
  useEffect(() => {
    async function checkBuilderApproval() {
      if (!profile || profile.role !== 'builder' || allowedRole !== 'builder') {
        setCheckingApproval(false);
        return;
      }

      setCheckingApproval(true);
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('application_status')
          .eq('id', profile.id)
          .single();

        if (error) {
          logger.error('Error checking builder approval:', error);
          setBuilderApprovalStatus(null);
        } else {
          setBuilderApprovalStatus(data?.application_status || null);
        }
      } catch (err) {
        logger.error('Error checking builder approval:', err);
        setBuilderApprovalStatus(null);
      } finally {
        setCheckingApproval(false);
      }
    }

    if (profile) {
      checkBuilderApproval();
    }
  }, [profile, allowedRole]);

  if (loading || checkingAdmin || checkingApproval) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Check admin requirement
  if (requireAdmin && isAdmin === false) {
    return <Navigate to="/" replace />;
  }

  if (!profile && !requireAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-muted-foreground">Loading profile...</div>
      </div>
    );
  }

  // Check builder approval status
  if (profile?.role === 'builder' && allowedRole === 'builder' && builderApprovalStatus === 'pending') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <div className="flex justify-center mb-4">
              <div className="p-3 bg-primary/10 rounded-full">
                <Clock className="h-8 w-8 text-primary" />
              </div>
            </div>
            <div className="flex items-center justify-center gap-2 mb-2">
              <Building2 className="h-5 w-5 text-muted-foreground" />
              <h2 className="text-xl font-bold">Application Pending</h2>
            </div>
            <p className="text-muted-foreground mb-6">
              Your builder application is currently under review. We'll notify you via email once your account has been approved.
            </p>
            <div className="bg-muted/50 rounded-lg p-3 mb-6 text-sm text-muted-foreground">
              Typical review time: 1-2 business days
            </div>
            <div className="flex flex-col gap-2">
              <Link to="/">
                <Button className="w-full">Return to Home</Button>
              </Link>
              <Button variant="ghost" onClick={signOut}>
                Sign Out
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Check if builder was rejected
  if (profile?.role === 'builder' && allowedRole === 'builder' && builderApprovalStatus === 'rejected') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <div className="flex justify-center mb-4">
              <div className="p-3 bg-destructive/10 rounded-full">
                <Building2 className="h-8 w-8 text-destructive" />
              </div>
            </div>
            <h2 className="text-xl font-bold mb-2">Application Not Approved</h2>
            <p className="text-muted-foreground mb-6">
              Unfortunately, your builder application was not approved at this time. Please contact our support team if you have any questions.
            </p>
            <div className="flex flex-col gap-2">
              <Link to="/contact">
                <Button className="w-full">Contact Support</Button>
              </Link>
              <Button variant="ghost" onClick={signOut}>
                Sign Out
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Allow dual access users to access both portals
  if (allowedRole && profile && profile.role !== allowedRole && !hasDualAccess) {
    const redirectPath = profile.role === 'builder' ? '/builder/dashboard' : '/subcontractor/dashboard';
    return <Navigate to={redirectPath} replace />;
  }

  return <>{children}</>;
}
