import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getBidTotalAmount } from "@/lib/bid-utils";
import { 
  MapPin, 
  DollarSign, 
  Calendar, 
  Star, 
  CheckCircle, 
  Clock,
  User,
  Building2
} from "lucide-react";

const mockBids = [
  {
    id: 1,
    name: "Mike's Electrical Services",
    rating: 4.9,
    reviews: 47,
    amount: 12500,
    days: 5,
    message: "I can start immediately and have experience with similar residential projects.",
    status: "pending",
  },
  {
    id: 2,
    name: "Pro Sparks Electrical",
    rating: 4.7,
    reviews: 32,
    amount: 14200,
    days: 7,
    message: "Fully insured with 15+ years experience. Quality workmanship guaranteed.",
    status: "pending",
  },
  {
    id: 3,
    name: "Sydney Electrical Co",
    rating: 4.8,
    reviews: 89,
    amount: 11800,
    days: 6,
    message: "Competitive pricing with premium materials included.",
    status: "pending",
  },
];

export function BuilderDashboardPreview() {
  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-2xl">
      {/* Header Bar */}
      <div className="bg-muted/50 border-b border-border px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-foreground flex items-center justify-center">
            <Building2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-background" />
          </div>
          <span className="font-semibold text-foreground text-sm sm:text-base">Builder Portal</span>
          <Badge variant="secondary" className="text-xs hidden sm:inline-flex">Preview</Badge>
        </div>
        <div className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">
          <User className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="hidden xs:inline">John Builder</span>
        </div>
      </div>

      <div className="p-4 sm:p-6">
        {/* Job Card */}
        <Card className="mb-4 sm:mb-6 p-4 sm:p-5 border-border">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between mb-3 sm:mb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <h3 className="font-bold text-base sm:text-lg text-foreground">Home Renovation Electrical</h3>
                <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs">Open</Badge>
              </div>
              <p className="text-muted-foreground text-xs sm:text-sm line-clamp-2">
                Complete electrical upgrade for kitchen and bathroom renovation including new lighting, power points, and switchboard upgrade.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:gap-4 text-xs sm:text-sm">
            <div className="flex items-center gap-1.5 sm:gap-2 text-muted-foreground">
              <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">Mosman, NSW</span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 text-muted-foreground">
              <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Start: Dec 15</span>
            </div>
          </div>
        </Card>

        {/* Bids Section */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <h4 className="font-semibold text-foreground text-sm sm:text-base">Bids Received</h4>
            <Badge variant="outline" className="text-xs">{mockBids.length} bids</Badge>
          </div>

          <div className="space-y-3">
            {mockBids.map((bid, index) => (
              <Card 
                key={bid.id} 
                className={`p-3 sm:p-4 border-border transition-all ${index === 0 ? 'ring-2 ring-accent/50 bg-accent/5' : ''}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1">
                      <span className="font-medium text-foreground text-sm sm:text-base truncate">{bid.name}</span>
                      <div className="flex items-center gap-1 text-amber-500">
                        <Star className="w-3 h-3 fill-current" />
                        <span className="text-xs">{bid.rating}</span>
                      </div>
                      <span className="text-xs text-muted-foreground">({bid.reviews})</span>
                      {index === 0 && (
                        <Badge className="bg-accent/10 text-accent border-accent/20 text-xs">Best Match</Badge>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-muted-foreground mb-2 line-clamp-1">{bid.message}</p>
                    <div className="flex items-center gap-3 sm:gap-4 text-xs sm:text-sm">
                      <span className="font-semibold text-foreground">${getBidTotalAmount(bid).toLocaleString()}</span>
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <Clock className="w-3 h-3" />
                        {bid.days} days
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2 sm:ml-4">
                    <Button size="sm" variant="outline" className="text-xs h-8 flex-1 sm:flex-none">View</Button>
                    <Button size="sm" className="text-xs h-8 flex-1 sm:flex-none bg-emerald-600 text-white hover:bg-emerald-700">
                      <CheckCircle className="w-3 h-3 mr-1" />
                      Accept
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
