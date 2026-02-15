import { Alert, AlertDescription } from '@/components/ui/alert';
import { Info } from 'lucide-react';

interface PaymentPolicyBlurbProps {
  paymentType: 'fixed' | 'hourly';
  userType: 'builder' | 'subcontractor';
}

export default function PaymentPolicyBlurb({ paymentType, userType }: PaymentPolicyBlurbProps) {
  const isFixed = paymentType === 'fixed';
  const isBuilder = userType === 'builder';

  // Different terminology for fixed vs hourly
  const workUnit = isFixed ? 'milestones' : 'time logs';
  const actionVerb = isFixed ? 'approve & pay' : 'approve';

  return (
    <Alert className="bg-muted/50">
      <Info className="h-4 w-4" />
      <AlertDescription className="text-sm space-y-2">
        <p>
          <strong>Payment & Rating Policy:</strong>
        </p>
        <ul className="list-disc list-inside space-y-1 text-muted-foreground">
          {isBuilder ? (
            <>
              <li>
                Approve & pay within <strong className="text-foreground">7 days</strong> to maintain your 5★ rating
              </li>
              <li>
                Delays of <strong className="text-foreground">7–14 days</strong> result in a 4★ rating and you'll be blocked from posting new tenders
              </li>
              <li>
                Delays of <strong className="text-foreground">14–30 days</strong> result in a 3★ rating
              </li>
              <li>
                Delays beyond <strong className="text-foreground">30 days</strong> result in a late payment strike
              </li>
              <li>
                Avg 4★+ earns the <strong className="text-foreground">"Pays on Time"</strong> badge
              </li>
            </>
          ) : (
            <>
              <li>
                Builders must approve & pay within <strong className="text-foreground">7 days</strong> for a 5★ rating
              </li>
              <li>
                Delays of 7–14 days = 4★ + blocked from posting tenders; 14–30 days = 3★; 30+ days = strike recorded
              </li>
              <li>
                Avg 4★+ earns the <strong className="text-foreground">"Pays on Time"</strong> badge — check it before you quote
              </li>
            </>
          )}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
