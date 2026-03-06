'use client'
import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { Star, Clock, Shield, AlertTriangle, CheckCircle, User } from 'lucide-react';
import { calculateGST, formatCurrency } from '@/lib/gst';
import { getBidTotalAmount } from '@/lib/bid-utils';
import { format } from 'date-fns';
import { PRICING_TYPE_LABELS } from '@/lib/types';
import { SubcontractorProfileLink } from '@/components/profile/SubcontractorProfileLink';

interface ComparisonBid {
  id: string;
  subcontractor_id: string;
  subcontractor: {
    full_name: string;
    company_name: string | null;
    subcontractor_profile?: {
      is_gst_registered?: boolean;
      years_experience?: number | null;
    }[];
  };
  amount: number;
  estimated_days: number | null;
  message: string | null;
  exclusions?: string | null;
  inclusions?: string | null;
  pricing_type?: string;
  hourly_rate?: number;
  estimated_hours?: number;
  margin_percent?: number | null;
  is_gst_inclusive?: boolean;
  status: string;
  created_at: string;
}

interface TenderComparisonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bids: ComparisonBid[];
  ratings: Map<string, { avgRating: number; totalReviews: number }>;
  insuranceRequired?: boolean;
}

export default function TenderComparisonDialog({
  open,
  onOpenChange,
  bids,
  ratings,
  insuranceRequired,
}: TenderComparisonDialogProps) {
  const [selectedBidIds, setSelectedBidIds] = useState<Set<string>>(
    new Set(bids.filter(b => b.status === 'pending').map(b => b.id))
  );

  const selectedBids = bids.filter(b => selectedBidIds.has(b.id));

  const toggleBid = (id: string) => {
    setSelectedBidIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const getPrice = (bid: ComparisonBid) => {
    const total = getBidTotalAmount(bid);
    const subProfile = bid.subcontractor.subcontractor_profile?.[0];
    if (subProfile?.is_gst_registered) {
      return calculateGST(total, bid.is_gst_inclusive ?? true, true).incGst;
    }
    return total;
  };

  const lowestPrice = selectedBids.length > 0
    ? Math.min(...selectedBids.map(getPrice))
    : 0;

  const hasAnyExclusions = selectedBids.some(b => b.exclusions?.trim());
  const hasAnyInclusions = selectedBids.some(b => b.inclusions?.trim());

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className=" max-h-[90vh] sm:w-1/2">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            Tender Comparison
          </DialogTitle>
          <DialogDescription>
            Compare bids side-by-side to level the playing field. Pay attention to exclusions — a cheaper bid may cost more once you add back missing scope.
          </DialogDescription>
        </DialogHeader>

        {/* Bid Selector */}
        {bids.length > 2 && (
          <div className="flex flex-wrap gap-2 pb-2 border-b">
            {bids.filter(b => b.status === 'pending').map(bid => (
              <label key={bid.id} className="flex items-center gap-2 cursor-pointer text-sm">
                <Checkbox
                  checked={selectedBidIds.has(bid.id)}
                  onCheckedChange={() => toggleBid(bid.id)}
                />
                <SubcontractorProfileLink
                  profileId={bid.subcontractor_id}
                  displayName={bid.subcontractor.company_name || bid.subcontractor.full_name}
                  companyName={bid.subcontractor.company_name ? bid.subcontractor.full_name : null}
                  className="text-sm"
                />
              </label>
            ))}
          </div>
        )}

        <ScrollArea className="max-h-[60vh]">
          {selectedBids.length < 2 ? (
            <p className="text-center text-muted-foreground py-8">
              Select at least 2 bids to compare.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-3 font-semibold text-muted-foreground w-36">Criteria</th>
                    {selectedBids.map(bid => (
                      <th key={bid.id} className="p-3 text-left min-w-[180px]">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5 text-muted-foreground" />
                            <SubcontractorProfileLink
                              profileId={bid.subcontractor_id}
                              displayName={bid.subcontractor.company_name || bid.subcontractor.full_name}
                              companyName={bid.subcontractor.company_name ? bid.subcontractor.full_name : null}
                              className="font-semibold truncate"
                            />
                          </div>
                          {bid.subcontractor.company_name && (
                            <p className="text-xs text-muted-foreground truncate">{bid.subcontractor.full_name}</p>
                          )}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {/* Price Row */}
                  <tr className="border-b bg-muted/30">
                    <td className="p-3 font-medium">Price</td>
                    {selectedBids.map(bid => {
                      const price = getPrice(bid);
                      const isLowest = price === lowestPrice;
                      const subProfile = bid.subcontractor.subcontractor_profile?.[0];
                      return (
                        <td key={bid.id} className="p-3">
                          <div className="space-y-1">
                            <span className={`font-bold text-base ${isLowest ? 'text-emerald-600' : 'text-foreground'}`}>
                              {formatCurrency(price)}
                            </span>
                            {subProfile?.is_gst_registered && (
                              <p className="text-xs text-muted-foreground">inc GST</p>
                            )}
                            {isLowest && (
                              <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs">
                                Lowest
                              </Badge>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  {/* Pricing Type */}
                  <tr className="border-b">
                    <td className="p-3 font-medium">Type</td>
                    {selectedBids.map(bid => (
                      <td key={bid.id} className="p-3">
                        <Badge variant="outline" className="text-xs">
                          {PRICING_TYPE_LABELS[bid.pricing_type as keyof typeof PRICING_TYPE_LABELS] ?? bid.pricing_type ?? 'Fixed Fee'}
                        </Badge>
                        {bid.pricing_type === 'hourly' && bid.hourly_rate != null && (
                          <p className="text-xs text-muted-foreground mt-1">${bid.hourly_rate}/hr</p>
                        )}
                        {bid.pricing_type === 'cost_plus' && bid.margin_percent != null && (
                          <p className="text-xs text-muted-foreground mt-1">+ {bid.margin_percent}% margin</p>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* Timeline Row */}
                  <tr className="border-b bg-muted/30">
                    <td className="p-3 font-medium">Timeline</td>
                    {selectedBids.map(bid => (
                      <td key={bid.id} className="p-3">
                        {bid.estimated_days ? (
                          <span className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                            {bid.estimated_days} days
                          </span>
                        ) : bid.estimated_hours ? (
                          <span className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                            Est. {bid.estimated_hours} hrs
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Not specified</span>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* Rating Row */}
                  <tr className="border-b">
                    <td className="p-3 font-medium">Rating</td>
                    {selectedBids.map(bid => {
                      const rating = ratings.get(bid.subcontractor_id);
                      return (
                        <td key={bid.id} className="p-3">
                          {rating && rating.totalReviews > 0 ? (
                            <div className="flex items-center gap-1">
                              <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                              <span className="font-medium">{rating.avgRating.toFixed(1)}</span>
                              <span className="text-xs text-muted-foreground">({rating.totalReviews})</span>
                            </div>
                          ) : (
                            <Badge variant="secondary" className="text-xs">New</Badge>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Experience Row */}
                  <tr className="border-b bg-muted/30">
                    <td className="p-3 font-medium">Experience</td>
                    {selectedBids.map(bid => {
                      const exp = bid.subcontractor.subcontractor_profile?.[0]?.years_experience;
                      return (
                        <td key={bid.id} className="p-3">
                          {exp ? `${exp} years` : <span className="text-muted-foreground">—</span>}
                        </td>
                      );
                    })}
                  </tr>

                  {/* GST Status */}
                  <tr className="border-b">
                    <td className="p-3 font-medium">GST Registered</td>
                    {selectedBids.map(bid => {
                      const isGst = bid.subcontractor.subcontractor_profile?.[0]?.is_gst_registered;
                      return (
                        <td key={bid.id} className="p-3">
                          {isGst ? (
                            <CheckCircle className="h-4 w-4 text-emerald-500" />
                          ) : (
                            <span className="text-muted-foreground text-xs">No</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Exclusions Row - THE KEY ROW */}
                  <tr className="border-b bg-amber-50/50 dark:bg-amber-950/20">
                    <td className="p-3 font-medium">
                      <div className="flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                        Exclusions
                      </div>
                    </td>
                    {selectedBids.map(bid => (
                      <td key={bid.id} className="p-3">
                        {bid.exclusions?.trim() ? (
                          <p className="text-sm text-amber-700 dark:text-amber-400 whitespace-pre-wrap">
                            {bid.exclusions}
                          </p>
                        ) : (
                          <span className="text-sm font-medium text-destructive">Not Specified</span>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* Inclusions Row */}
                  <tr className="border-b bg-emerald-50/50 dark:bg-emerald-950/20">
                    <td className="p-3 font-medium">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
                        Inclusions
                      </div>
                    </td>
                    {selectedBids.map(bid => (
                      <td key={bid.id} className="p-3">
                        {bid.inclusions?.trim() ? (
                          <p className="text-sm whitespace-pre-wrap">{bid.inclusions}</p>
                        ) : (
                          <span className="text-sm font-medium text-destructive">Not Specified</span>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* Message Row */}
                  <tr className="border-b">
                    <td className="p-3 font-medium">Notes</td>
                    {selectedBids.map(bid => (
                      <td key={bid.id} className="p-3">
                        {bid.message ? (
                          <p className="text-sm text-muted-foreground whitespace-pre-wrap line-clamp-4">
                            {bid.message}
                          </p>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* Date Submitted */}
                  <tr>
                    <td className="p-3 font-medium">Submitted</td>
                    {selectedBids.map(bid => (
                      <td key={bid.id} className="p-3 text-sm text-muted-foreground">
                        {format(new Date(bid.created_at), 'dd MMM yyyy')}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </ScrollArea>

        {hasAnyExclusions && selectedBids.length >= 2 && (
          <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-800">
            <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
            <p className="text-xs text-amber-700 dark:text-amber-400">
              <strong>Level the bid:</strong> A lower-priced bid with exclusions may cost more once you add back missing scope items. Compare what's included before accepting.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
