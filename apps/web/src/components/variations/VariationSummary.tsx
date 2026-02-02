import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowUp, ArrowDown, DollarSign, TrendingUp } from 'lucide-react';
import { JobVariation } from './VariationList';

interface VariationSummaryProps {
  variations: JobVariation[];
  originalTotal: number;
  currentTotal: number;
}

export default function VariationSummary({
  variations,
  originalTotal,
  currentTotal,
}: VariationSummaryProps) {
  const approvedVariations = variations.filter(v => v.status === 'approved');
  const pendingVariations = variations.filter(v => v.status === 'pending');
  
  const totalApprovedChange = approvedVariations.reduce((sum, v) => sum + v.amount_change, 0);
  const totalPendingChange = pendingVariations.reduce((sum, v) => sum + v.amount_change, 0);
  
  const approvedDaysChange = approvedVariations.reduce((sum, v) => sum + v.days_change, 0);
  const pendingDaysChange = pendingVariations.reduce((sum, v) => sum + v.days_change, 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <TrendingUp className="h-5 w-5" />
          Variation Summary
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Original Contract</p>
            <p className="text-lg font-semibold">${originalTotal.toLocaleString()}</p>
          </div>
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Current Value</p>
            <p className="text-lg font-semibold">${currentTotal.toLocaleString()}</p>
          </div>
        </div>

        {totalApprovedChange !== 0 && (
          <div className={`flex items-center justify-between p-3 rounded-lg ${
            totalApprovedChange > 0 ? 'bg-green-50 dark:bg-green-950' : 'bg-red-50 dark:bg-red-950'
          }`}>
            <span className="text-sm font-medium">Approved Variations</span>
            <span className={`flex items-center gap-1 font-semibold ${
              totalApprovedChange > 0 ? 'text-green-600' : 'text-red-600'
            }`}>
              {totalApprovedChange > 0 ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
              ${Math.abs(totalApprovedChange).toLocaleString()}
            </span>
          </div>
        )}

        {pendingVariations.length > 0 && (
          <div className="flex items-center justify-between p-3 rounded-lg bg-yellow-50 dark:bg-yellow-950">
            <span className="text-sm font-medium flex items-center gap-2">
              Pending Variations
              <Badge variant="secondary">{pendingVariations.length}</Badge>
            </span>
            {totalPendingChange !== 0 && (
              <span className={`flex items-center gap-1 font-semibold ${
                totalPendingChange > 0 ? 'text-green-600' : 'text-red-600'
              }`}>
                {totalPendingChange > 0 ? '+' : '-'}${Math.abs(totalPendingChange).toLocaleString()}
              </span>
            )}
          </div>
        )}

        {(approvedDaysChange !== 0 || pendingDaysChange !== 0) && (
          <div className="border-t pt-3 mt-3">
            <p className="text-sm text-muted-foreground mb-2">Timeline Changes</p>
            <div className="flex items-center gap-4 text-sm">
              {approvedDaysChange !== 0 && (
                <span className="flex items-center gap-1">
                  <Badge variant={approvedDaysChange > 0 ? 'secondary' : 'outline'}>
                    {approvedDaysChange > 0 ? '+' : ''}{approvedDaysChange} days approved
                  </Badge>
                </span>
              )}
              {pendingDaysChange !== 0 && (
                <span className="flex items-center gap-1">
                  <Badge variant="outline">
                    {pendingDaysChange > 0 ? '+' : ''}{pendingDaysChange} days pending
                  </Badge>
                </span>
              )}
            </div>
          </div>
        )}

        <div className="text-xs text-muted-foreground pt-2 border-t">
          Total variations: {variations.length} ({approvedVariations.length} approved, {pendingVariations.length} pending)
        </div>
      </CardContent>
    </Card>
  );
}
