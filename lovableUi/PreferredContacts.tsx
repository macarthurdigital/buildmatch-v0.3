import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import PortalLayout from '@/components/portal/PortalLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Star, Trash2, Search, UserPlus, Briefcase, Plus, Send, Filter, X } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { TRADE_TYPE_LABELS, TradeType } from '@/lib/types';

import ProfileRatingBadge from '@/components/reviews/ProfileRatingBadge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Checkbox } from '@/components/ui/checkbox';

interface PreferredContact {
  id: string;
  builder_id: string;
  subcontractor_id: string;
  notes: string | null;
  created_at: string;
  subcontractor: {
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
    company_name: string | null;
  };
  rating?: {
    avgRating: number;
    totalReviews: number;
  };
  trades?: TradeType[];
}

interface RecommendedSubcontractor {
  id: string;
  full_name: string;
  company_name: string | null;
  email: string;
  phone: string | null;
  jobs_completed: number;
  trades: TradeType[];
  avg_rating: number | null;
}

export default function PreferredContacts() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [contacts, setContacts] = useState<PreferredContact[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendedSubcontractor[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingRecs, setLoadingRecs] = useState(true);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTrades, setSelectedTrades] = useState<TradeType[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      fetchContacts();
      fetchRecommendations();
    }
  }, [profile]);

  const fetchContacts = async () => {
    if (!profile) return;

    try {
      const { data, error } = await supabase
        .from('preferred_contacts')
        .select(`
          *,
          subcontractor:profiles!preferred_contacts_subcontractor_id_fkey(
            id,
            full_name,
            email,
            phone,
            company_name
          )
        `)
        .eq('builder_id', profile.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      // Fetch ratings and trades for all contacts
      const subIds = data?.map(c => c.subcontractor_id) || [];
      let ratingsMap: Record<string, { avgRating: number; totalReviews: number }> = {};
      let tradesMap: Record<string, TradeType[]> = {};
      
      if (subIds.length > 0) {
        // Fetch ratings
        const { data: ratings } = await supabase
          .from('reviews')
          .select('reviewee_id, rating')
          .in('reviewee_id', subIds)
          .eq('is_visible', true);
        
        if (ratings) {
          const grouped: Record<string, number[]> = {};
          ratings.forEach(r => {
            if (!grouped[r.reviewee_id]) grouped[r.reviewee_id] = [];
            grouped[r.reviewee_id].push(r.rating);
          });
          
          for (const [id, ratingList] of Object.entries(grouped)) {
            const avg = ratingList.reduce((a, b) => a + b, 0) / ratingList.length;
            ratingsMap[id] = {
              avgRating: Math.round(avg * 10) / 10,
              totalReviews: ratingList.length
            };
          }
        }
        
        // Fetch trades from subcontractor_profiles
        const { data: subProfiles } = await supabase
          .from('subcontractor_profiles')
          .select('profile_id, trades')
          .in('profile_id', subIds);
        
        if (subProfiles) {
          subProfiles.forEach(sp => {
            tradesMap[sp.profile_id] = sp.trades as TradeType[];
          });
        }
      }
      
      // Add ratings and trades to contacts
      const contactsWithDetails = (data || []).map(c => ({
        ...c,
        rating: ratingsMap[c.subcontractor_id] || { avgRating: 0, totalReviews: 0 },
        trades: tradesMap[c.subcontractor_id] || []
      }));
      
      setContacts(contactsWithDetails as any);
    } catch (error) {
      logger.error('Error fetching preferred contacts:', error);
      toast.error('Failed to load preferred contacts');
    } finally {
      setLoading(false);
    }
  };

  const fetchRecommendations = async () => {
    if (!profile) return;

    try {
      // Get subcontractors who have completed jobs with this builder
      // but are NOT already in preferred contacts
      const { data: completedJobs, error: jobsError } = await supabase
        .from('jobs')
        .select(`
          id,
          bids!inner(
            subcontractor_id,
            status
          )
        `)
        .eq('builder_id', profile.id)
        .eq('status', 'completed')
        .eq('bids.status', 'accepted');

      if (jobsError) throw jobsError;

      // Get existing preferred contact IDs
      const { data: existingContacts, error: contactsError } = await supabase
        .from('preferred_contacts')
        .select('subcontractor_id')
        .eq('builder_id', profile.id);

      if (contactsError) throw contactsError;

      const existingIds = new Set(existingContacts?.map(c => c.subcontractor_id) || []);

      // Count jobs per subcontractor and filter out existing contacts
      const subContractorJobCounts: Record<string, number> = {};
      completedJobs?.forEach(job => {
        job.bids?.forEach((bid: any) => {
          if (!existingIds.has(bid.subcontractor_id)) {
            subContractorJobCounts[bid.subcontractor_id] = 
              (subContractorJobCounts[bid.subcontractor_id] || 0) + 1;
          }
        });
      });

      const subIds = Object.keys(subContractorJobCounts);
      if (subIds.length === 0) {
        setRecommendations([]);
        setLoadingRecs(false);
        return;
      }

      // Fetch subcontractor details
      const { data: subProfiles, error: profilesError } = await supabase
        .from('profiles')
        .select(`
          id,
          full_name,
          company_name,
          email,
          phone
        `)
        .in('id', subIds);

      if (profilesError) throw profilesError;

      // Fetch subcontractor profiles for trades
      const { data: subDetails, error: detailsError } = await supabase
        .from('subcontractor_profiles')
        .select('profile_id, trades')
        .in('profile_id', subIds);

      if (detailsError) throw detailsError;

      // Fetch average ratings for these subcontractors
      const { data: ratings, error: ratingsError } = await supabase
        .from('reviews')
        .select('reviewee_id, overall_rating')
        .in('reviewee_id', subIds)
        .eq('is_visible', true);

      if (ratingsError) throw ratingsError;

      // Calculate average ratings per subcontractor
      const avgRatings: Record<string, { total: number; count: number }> = {};
      ratings?.forEach(r => {
        if (r.overall_rating) {
          if (!avgRatings[r.reviewee_id]) {
            avgRatings[r.reviewee_id] = { total: 0, count: 0 };
          }
          avgRatings[r.reviewee_id].total += Number(r.overall_rating);
          avgRatings[r.reviewee_id].count += 1;
        }
      });

      // Build trades map
      const tradesMap: Record<string, TradeType[]> = {};
      subDetails?.forEach(s => {
        tradesMap[s.profile_id] = s.trades as TradeType[];
      });

      // Build recommendations
      const recs: RecommendedSubcontractor[] = (subProfiles || []).map(p => ({
        id: p.id,
        full_name: p.full_name,
        company_name: p.company_name,
        email: p.email,
        phone: p.phone,
        jobs_completed: subContractorJobCounts[p.id] || 0,
        trades: tradesMap[p.id] || [],
        avg_rating: avgRatings[p.id] 
          ? avgRatings[p.id].total / avgRatings[p.id].count 
          : null
      }));

      // Sort by jobs completed (most first)
      recs.sort((a, b) => b.jobs_completed - a.jobs_completed);

      setRecommendations(recs);
    } catch (error) {
      logger.error('Error fetching recommendations:', error);
    } finally {
      setLoadingRecs(false);
    }
  };

  const addToPreferred = async (subcontractor: RecommendedSubcontractor) => {
    if (!profile) return;
    setAddingId(subcontractor.id);

    try {
      const { error } = await supabase
        .from('preferred_contacts')
        .insert({
          builder_id: profile.id,
          subcontractor_id: subcontractor.id
        });

      if (error) throw error;

      // Refresh both lists
      await Promise.all([fetchContacts(), fetchRecommendations()]);
      toast.success(`${subcontractor.full_name} added to preferred contacts`);
    } catch (error) {
      logger.error('Error adding to preferred:', error);
      toast.error('Failed to add contact');
    } finally {
      setAddingId(null);
    }
  };

  const removeContact = async (contactId: string) => {
    try {
      const { error } = await supabase
        .from('preferred_contacts')
        .delete()
        .eq('id', contactId);

      if (error) throw error;
      
      setContacts(contacts.filter(c => c.id !== contactId));
      // Refresh recommendations to show the removed contact
      fetchRecommendations();
      toast.success('Contact removed from preferred list');
    } catch (error) {
      logger.error('Error removing contact:', error);
      toast.error('Failed to remove contact');
    }
  };

  const handleWorkWithAgain = (subcontractorId: string) => {
    // Navigate to post job with pre-selected private invite
    navigate('/builder/post-job', { 
      state: { 
        inviteSubcontractorId: subcontractorId,
        isPrivate: true 
      } 
    });
  };

  // Get all unique trades from contacts for filter options
  const availableTrades = useMemo(() => {
    const tradesSet = new Set<TradeType>();
    contacts.forEach(contact => {
      contact.trades?.forEach(trade => tradesSet.add(trade));
    });
    return Array.from(tradesSet).sort((a, b) => 
      TRADE_TYPE_LABELS[a].localeCompare(TRADE_TYPE_LABELS[b])
    );
  }, [contacts]);

  const toggleTradeFilter = (trade: TradeType) => {
    setSelectedTrades(prev => 
      prev.includes(trade) 
        ? prev.filter(t => t !== trade)
        : [...prev, trade]
    );
  };

  const clearTradeFilters = () => {
    setSelectedTrades([]);
  };

  const filteredContacts = contacts.filter(contact => {
    const searchLower = searchTerm.toLowerCase();
    const nameMatch = contact.subcontractor?.full_name?.toLowerCase().includes(searchLower);
    const companyMatch = contact.subcontractor?.company_name?.toLowerCase().includes(searchLower);
    const tradeMatch = contact.trades?.some(trade => 
      TRADE_TYPE_LABELS[trade]?.toLowerCase().includes(searchLower)
    );
    const searchMatches = nameMatch || companyMatch || tradeMatch;
    
    // If no trade filters selected, only apply search filter
    if (selectedTrades.length === 0) {
      return searchMatches;
    }
    
    // Check if contact has any of the selected trades
    const hasSelectedTrade = contact.trades?.some(trade => 
      selectedTrades.includes(trade)
    );
    
    return searchMatches && hasSelectedTrade;
  });

  return (
    <PortalLayout type="builder">
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Preferred Contacts</h1>
            <p className="text-muted-foreground">Your favourite subcontractors for quick access</p>
          </div>
        </div>

        {/* Recommendations Section */}
        {!loadingRecs && recommendations.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold text-foreground">Recommended for You</h2>
              <Badge variant="secondary" className="ml-2">
                {recommendations.length} subbie{recommendations.length !== 1 ? 's' : ''} you've worked with
              </Badge>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recommendations.slice(0, 6).map((sub) => (
                <Card key={sub.id} className="border-dashed border-primary/30 bg-primary/5">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            onClick={() => navigate(`/builder/subcontractor/${sub.id}`)}
                            className="text-lg font-semibold hover:text-primary transition-colors truncate text-left"
                          >
                            {sub.full_name}
                          </button>
                          <ProfileRatingBadge
                            avgRating={sub.avg_rating || 0}
                            totalReviews={0}
                            size="sm"
                            showCount={false}
                            profileId={sub.id}
                            clickable={false}
                          />
                        </div>
                        {sub.company_name && (
                          <p className="text-sm text-muted-foreground truncate">
                            {sub.company_name}
                          </p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        onClick={() => addToPreferred(sub)}
                        disabled={addingId === sub.id}
                        className="ml-2 shrink-0"
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Add
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-4 text-sm">
                      <span className="text-muted-foreground">
                        <span className="font-medium text-foreground">{sub.jobs_completed}</span> job{sub.jobs_completed !== 1 ? 's' : ''} together
                      </span>
                    </div>
                    {sub.trades.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {sub.trades.slice(0, 2).map(trade => (
                          <Badge key={trade} variant="outline" className="text-xs">
                            {TRADE_TYPE_LABELS[trade]}
                          </Badge>
                        ))}
                        {sub.trades.length > 2 && (
                          <Badge variant="outline" className="text-xs">
                            +{sub.trades.length - 2} more
                          </Badge>
                        )}
                      </div>
                    )}
                    <Button
                      size="sm"
                      onClick={() => handleWorkWithAgain(sub.id)}
                      className="w-full"
                    >
                      <Send className="h-4 w-4 mr-1" />
                      Work With Again
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
            {recommendations.length > 6 && (
              <p className="text-sm text-muted-foreground text-center">
                And {recommendations.length - 6} more subcontractors you've worked with
              </p>
            )}
          </div>
        )}

        {/* Search and Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search contacts..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          
          {availableTrades.length > 0 && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <Filter className="h-4 w-4" />
                  Filter by Trade
                  {selectedTrades.length > 0 && (
                    <Badge variant="secondary" className="ml-1 h-5 px-1.5">
                      {selectedTrades.length}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-72 p-3 bg-popover" align="start">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Filter by Trade</span>
                    {selectedTrades.length > 0 && (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={clearTradeFilters}
                        className="h-auto py-1 px-2 text-xs"
                      >
                        Clear all
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {availableTrades.map(trade => (
                      <label
                        key={trade}
                        className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 p-1.5 rounded-md transition-colors"
                      >
                        <Checkbox
                          checked={selectedTrades.includes(trade)}
                          onCheckedChange={() => toggleTradeFilter(trade)}
                        />
                        <span className="text-sm">{TRADE_TYPE_LABELS[trade]}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          )}
        </div>

        {/* Active Trade Filters */}
        {selectedTrades.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {selectedTrades.map(trade => (
              <Badge 
                key={trade} 
                variant="secondary" 
                className="gap-1 pr-1"
              >
                {TRADE_TYPE_LABELS[trade]}
                <button
                  onClick={() => toggleTradeFilter(trade)}
                  className="ml-1 hover:bg-muted rounded-full p-0.5"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={clearTradeFilters}
              className="h-6 text-xs text-muted-foreground"
            >
              Clear all
            </Button>
          </div>
        )}

        {/* Contacts Grid */}
        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-48 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        ) : filteredContacts.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <UserPlus className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-2">
                {searchTerm ? 'No contacts found' : 'No preferred contacts yet'}
              </h3>
              <p className="text-muted-foreground text-center max-w-md">
                {searchTerm 
                  ? 'Try adjusting your search terms'
                  : recommendations.length > 0
                    ? 'Add subcontractors from your recommendations above to get started.'
                    : 'When you find subcontractors you love working with, add them to your preferred list for quick access on future jobs.'
                }
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredContacts.map((contact) => (
              <Card key={contact.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          onClick={() => navigate(`/builder/subcontractor/${contact.subcontractor_id}`)}
                          className="text-lg font-semibold hover:text-primary transition-colors truncate text-left"
                        >
                          {contact.subcontractor?.full_name}
                        </button>
                        <ProfileRatingBadge
                          avgRating={contact.rating?.avgRating || 0}
                          totalReviews={contact.rating?.totalReviews || 0}
                          size="sm"
                          profileId={contact.subcontractor_id}
                          profileName={contact.subcontractor?.full_name}
                        />
                      </div>
                      {contact.subcontractor?.company_name && (
                        <p className="text-sm text-muted-foreground truncate">
                          {contact.subcontractor.company_name}
                        </p>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeContact(contact.id)}
                      className="text-muted-foreground hover:text-destructive shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {contact.trades && contact.trades.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {contact.trades.slice(0, 2).map(trade => (
                        <Badge key={trade} variant="outline" className="text-xs">
                          {TRADE_TYPE_LABELS[trade]}
                        </Badge>
                      ))}
                      {contact.trades.length > 2 && (
                        <Badge variant="outline" className="text-xs">
                          +{contact.trades.length - 2} more
                        </Badge>
                      )}
                    </div>
                  )}
                  {contact.notes && (
                    <p className="text-sm text-muted-foreground italic">
                      "{contact.notes}"
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Added {formatDistanceToNow(new Date(contact.created_at), { addSuffix: true })}
                  </p>
                  <Button
                    size="sm"
                    onClick={() => handleWorkWithAgain(contact.subcontractor_id)}
                    className="w-full mt-2"
                  >
                    <Send className="h-4 w-4 mr-1" />
                    Work With Again
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

    </PortalLayout>
  );
}
