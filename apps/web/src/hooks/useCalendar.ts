import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { useSiteManager } from './useSiteManager';
import { useToast } from './use-toast';
import { startOfMonth, endOfMonth, format } from 'date-fns';

export interface CalendarEvent {
  id: string;
  profile_id: string;
  job_id: string | null;
  project_id: string | null;
  title: string;
  description: string | null;
  location: string | null;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  all_day: boolean;
  reminder_minutes: number | null;
  event_type: 'custom' | 'site_visit' | 'job_start' | 'milestone_due' | 'delivery';
  created_at: string;
  job?: { title: string; id: string } | null;
  project?: { name: string; id: string } | null;
}

export interface SiteVisitEvent {
  id: string;
  job_id: string;
  subcontractor_id: string;
  accepted_date: string;
  time_slots: Record<string, string> | null;
  status: string;
  builder_notes: string | null;
  job?: { title: string; location: string };
  subcontractor?: { full_name: string; company_name: string | null };
}

export interface JobStartEvent {
  id: string;
  title: string;
  description: string;
  start_date: string;
  location: string;
  builder_id: string;
  trade_type: string;
  accepted_subcontractor?: { full_name: string; company_name: string | null };
}

export interface SiteDiaryEntry {
  id: string;
  builder_id: string;
  project_id: string;
  entry_date: string;
  weather_conditions: string | null;
  notes: string | null;
  project?: { name: string };
  attendees?: SiteDiaryAttendee[];
}

export interface SiteDiaryAttendee {
  id: string;
  diary_entry_id: string;
  subcontractor_id: string | null;
  name: string | null;
  company: string | null;
  trade: string | null;
  notes: string | null;
  arrival_time: string | null;
  departure_time: string | null;
  subcontractor?: { full_name: string; company_name: string | null };
}

interface UseCalendarOptions {
  month?: Date;
  projectId?: string;
  viewingAs?: 'builder' | 'subcontractor';
}

export function useCalendar(options: UseCalendarOptions = {}) {
  const { profile } = useAuth();
  const { isSiteManager, ownerProfileId } = useSiteManager();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [customEvents, setCustomEvents] = useState<CalendarEvent[]>([]);
  const [siteVisits, setSiteVisits] = useState<SiteVisitEvent[]>([]);
  const [jobStarts, setJobStarts] = useState<JobStartEvent[]>([]);
  const [siteDiaryEntries, setSiteDiaryEntries] = useState<SiteDiaryEntry[]>([]);

  const currentMonth = options.month || new Date();
  const viewingAs = options.viewingAs || profile?.role || 'subcontractor';
  const monthStart = format(startOfMonth(currentMonth), 'yyyy-MM-dd');
  const monthEnd = format(endOfMonth(currentMonth), 'yyyy-MM-dd');

  const fetchCalendarData = useCallback(async () => {
    if (!profile?.id) return;

    setLoading(true);
    try {
      // For site managers, fetch both their own events AND the owner's project-scoped events
      // RLS handles visibility, but we need to query the right profile_ids
      const profileIds = [profile.id];
      if (isSiteManager && ownerProfileId) {
        profileIds.push(ownerProfileId);
      }

      // Fetch custom calendar events
      const { data: events, error: eventsError } = await supabase
        .from('calendar_events')
        .select(`
          *,
          job:jobs(id, title),
          project:builder_projects(id, name)
        `)
        .in('profile_id', profileIds)
        .gte('event_date', monthStart)
        .lte('event_date', monthEnd)
        .order('event_date', { ascending: true });

      if (eventsError) throw eventsError;
      setCustomEvents((events as CalendarEvent[]) || []);

      // Fetch accepted site visits based on viewing role (supports dual access)
      if (viewingAs === 'builder') {
        // Builder sees site visits for their jobs
        const { data: visits, error: visitsError } = await supabase
          .from('site_visit_requests')
          .select(`
            id,
            job_id,
            subcontractor_id,
            accepted_date,
            time_slots,
            status,
            builder_notes,
            job:jobs(title, location),
            subcontractor:profiles(full_name, company_name)
          `)
          .eq('status', 'accepted')
          .not('accepted_date', 'is', null)
          .gte('accepted_date', monthStart)
          .lte('accepted_date', monthEnd);

        if (visitsError) throw visitsError;
        setSiteVisits((visits as unknown as SiteVisitEvent[]) || []);

        // Fetch job start dates for accepted jobs
        const { data: jobs, error: jobsError } = await supabase
          .from('jobs')
          .select(`
            id,
            title,
            description,
            start_date,
            location,
            builder_id,
            trade_type
          `)
          .in('builder_id', profileIds)
          .eq('status', 'in_progress')
          .not('start_date', 'is', null)
          .gte('start_date', monthStart)
          .lte('start_date', monthEnd);

        if (jobsError) throw jobsError;

        // Get accepted subcontractors for these jobs
        const jobsWithSubs = await Promise.all(
          (jobs || []).map(async (job) => {
            const { data: bid } = await supabase
              .from('bids')
              .select('subcontractor:profiles(full_name, company_name)')
              .eq('job_id', job.id)
              .eq('status', 'accepted')
              .single();

            return {
              ...job,
              accepted_subcontractor: bid?.subcontractor || null,
            } as JobStartEvent;
          })
        );
        setJobStarts(jobsWithSubs);

        // Fetch site diary entries
        const { data: diaryEntries, error: diaryError } = await supabase
          .from('site_diary_entries')
          .select(`
            *,
            project:builder_projects(name)
          `)
          .in('builder_id', profileIds)
          .gte('entry_date', monthStart)
          .lte('entry_date', monthEnd)
          .order('entry_date', { ascending: true });

        if (diaryError) throw diaryError;

        // Fetch attendees for each entry
        const entriesWithAttendees = await Promise.all(
          (diaryEntries || []).map(async (entry) => {
            const { data: attendees } = await supabase
              .from('site_diary_attendees')
              .select(`
                *,
                subcontractor:profiles(full_name, company_name)
              `)
              .eq('diary_entry_id', entry.id);

            return {
              ...entry,
              attendees: attendees || [],
            } as SiteDiaryEntry;
          })
        );
        setSiteDiaryEntries(entriesWithAttendees);
      } else {
        // Subcontractor sees their own site visits
        const { data: visits, error: visitsError } = await supabase
          .from('site_visit_requests')
          .select(`
            id,
            job_id,
            subcontractor_id,
            accepted_date,
            time_slots,
            status,
            builder_notes,
            job:jobs(title, location)
          `)
          .eq('subcontractor_id', profile.id)
          .eq('status', 'accepted')
          .not('accepted_date', 'is', null)
          .gte('accepted_date', monthStart)
          .lte('accepted_date', monthEnd);

        if (visitsError) throw visitsError;
        setSiteVisits((visits as unknown as SiteVisitEvent[]) || []);

        // Fetch job start dates for jobs they're assigned to
        const { data: acceptedBids, error: bidsError } = await supabase
          .from('bids')
          .select(`
            job:jobs(id, title, description, start_date, location, builder_id, trade_type)
          `)
          .eq('subcontractor_id', profile.id)
          .eq('status', 'accepted');

        if (bidsError) throw bidsError;

        const jobStarts = (acceptedBids || [])
          .filter((bid) => bid.job?.start_date)
          .filter((bid) => {
            const startDate = bid.job?.start_date;
            return startDate && startDate >= monthStart && startDate <= monthEnd;
          })
          .map((bid) => ({
            id: bid.job!.id,
            title: bid.job!.title,
            description: bid.job!.description,
            start_date: bid.job!.start_date!,
            location: bid.job!.location,
            builder_id: bid.job!.builder_id,
            trade_type: bid.job!.trade_type,
          }));

        setJobStarts(jobStarts);
      }
    } catch (error: any) {
      console.error('Error fetching calendar data:', error);
      toast({
        title: 'Error loading calendar',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [profile?.id, viewingAs, monthStart, monthEnd, toast, isSiteManager, ownerProfileId]);

  useEffect(() => {
    fetchCalendarData();
  }, [fetchCalendarData]);

  // CRUD operations for custom events
  const createEvent = async (eventData: Partial<CalendarEvent>) => {
    if (!profile?.id) return null;

    try {
      const insertData = {
        profile_id: profile.id,
        title: eventData.title || 'Untitled Event',
        event_date: eventData.event_date || new Date().toISOString().split('T')[0],
        description: eventData.description || null,
        location: eventData.location || null,
        start_time: eventData.start_time || null,
        end_time: eventData.end_time || null,
        all_day: eventData.all_day ?? false,
        reminder_minutes: eventData.reminder_minutes ?? null,
        event_type: eventData.event_type || 'custom',
        job_id: eventData.job_id || null,
        project_id: eventData.project_id || null,
      };

      const { data, error } = await supabase
        .from('calendar_events')
        .insert(insertData)
        .select()
        .single();

      if (error) throw error;

      toast({ title: 'Event created successfully' });
      fetchCalendarData();
      return data;
    } catch (error: any) {
      toast({
        title: 'Error creating event',
        description: error.message,
        variant: 'destructive',
      });
      return null;
    }
  };

  const updateEvent = async (eventId: string, eventData: Partial<CalendarEvent>) => {
    try {
      const { error } = await supabase
        .from('calendar_events')
        .update(eventData)
        .eq('id', eventId);

      if (error) throw error;

      toast({ title: 'Event updated successfully' });
      fetchCalendarData();
      return true;
    } catch (error: any) {
      toast({
        title: 'Error updating event',
        description: error.message,
        variant: 'destructive',
      });
      return false;
    }
  };

  const deleteEvent = async (eventId: string) => {
    try {
      const { error } = await supabase
        .from('calendar_events')
        .delete()
        .eq('id', eventId);

      if (error) throw error;

      toast({ title: 'Event deleted successfully' });
      fetchCalendarData();
      return true;
    } catch (error: any) {
      toast({
        title: 'Error deleting event',
        description: error.message,
        variant: 'destructive',
      });
      return false;
    }
  };

  // Get all events for a specific date
  const getEventsForDate = (date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');

    const events: Array<{
      id: string;
      type: 'custom' | 'site_visit' | 'job_start' | 'diary' | 'delivery';
      title: string;
      time?: string;
      location?: string;
      data: CalendarEvent | SiteVisitEvent | JobStartEvent | SiteDiaryEntry;
    }> = [];

    // Custom events (including delivery type)
    customEvents
      .filter((e) => e.event_date === dateStr)
      .forEach((e) => {
        events.push({
          id: e.id,
          type: e.event_type === 'delivery' ? 'delivery' : 'custom',
          title: e.event_type === 'delivery' ? `🚚 ${e.title}` : e.title,
          time: e.start_time || undefined,
          location: e.location || undefined,
          data: e,
        });
      });

    // Site visits
    siteVisits
      .filter((v) => v.accepted_date === dateStr)
      .forEach((v) => {
        const timeSlot = v.time_slots?.[dateStr];
        events.push({
          id: v.id,
          type: 'site_visit',
          title: `Site Visit: ${v.job?.title || 'Unknown Job'}`,
          time: timeSlot ? timeSlot.split('-')[0] : undefined,
          location: v.job?.location,
          data: v,
        });
      });

    // Job starts
    jobStarts
      .filter((j) => j.start_date === dateStr)
      .forEach((j) => {
        events.push({
          id: j.id,
          type: 'job_start',
          title: `Job Start: ${j.title}`,
          location: j.location,
          data: j,
        });
      });

    // Site diary entries (builders only)
    siteDiaryEntries
      .filter((d) => d.entry_date === dateStr)
      .forEach((d) => {
        events.push({
          id: d.id,
          type: 'diary',
          title: `Site Diary: ${d.project?.name || 'Project'}`,
          data: d,
        });
      });

    return events.sort((a, b) => {
      if (!a.time && !b.time) return 0;
      if (!a.time) return 1;
      if (!b.time) return -1;
      return a.time.localeCompare(b.time);
    });
  };

  return {
    loading,
    customEvents,
    siteVisits,
    jobStarts,
    siteDiaryEntries,
    getEventsForDate,
    createEvent,
    updateEvent,
    deleteEvent,
    refetch: fetchCalendarData,
  };
}
