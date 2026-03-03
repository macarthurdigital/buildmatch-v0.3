import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { useToast } from './use-toast';
import type { SiteDiaryEntry, SiteDiaryAttendee } from './useCalendar';

interface CreateDiaryEntryData {
  project_id: string;
  entry_date: string;
  weather_conditions?: string;
  notes?: string;
  photos?: string[];
}

interface CreateAttendeeData {
  subcontractor_id?: string;
  name?: string;
  company?: string;
  trade?: string;
  notes?: string;
  arrival_time?: string;
  departure_time?: string;
}

export function useSiteDiary() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const createDiaryEntry = useCallback(
    async (data: CreateDiaryEntryData) => {
      if (!profile?.id) return null;

      setLoading(true);
      try {
        const { data: entry, error } = await supabase
          .from('site_diary_entries')
          .insert({
            builder_id: profile.id,
            ...data,
          })
          .select()
          .single();

        if (error) throw error;

        toast({ title: 'Site diary entry created' });
        return entry;
      } catch (error: any) {
        // Handle unique constraint violation
        if (error.code === '23505') {
          toast({
            title: 'Entry already exists',
            description: 'A diary entry for this project and date already exists.',
            variant: 'destructive',
          });
        } else {
          toast({
            title: 'Error creating diary entry',
            description: error.message,
            variant: 'destructive',
          });
        }
        return null;
      } finally {
        setLoading(false);
      }
    },
    [profile?.id, toast]
  );

  const updateDiaryEntry = useCallback(
    async (entryId: string, data: Partial<CreateDiaryEntryData>) => {
      setLoading(true);
      try {
        const { error } = await supabase
          .from('site_diary_entries')
          .update(data)
          .eq('id', entryId);

        if (error) throw error;

        toast({ title: 'Site diary entry updated' });
        return true;
      } catch (error: any) {
        toast({
          title: 'Error updating diary entry',
          description: error.message,
          variant: 'destructive',
        });
        return false;
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  const deleteDiaryEntry = useCallback(
    async (entryId: string) => {
      setLoading(true);
      try {
        const { error } = await supabase
          .from('site_diary_entries')
          .delete()
          .eq('id', entryId);

        if (error) throw error;

        toast({ title: 'Site diary entry deleted' });
        return true;
      } catch (error: any) {
        toast({
          title: 'Error deleting diary entry',
          description: error.message,
          variant: 'destructive',
        });
        return false;
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  const addAttendee = useCallback(
    async (diaryEntryId: string, data: CreateAttendeeData) => {
      setLoading(true);
      try {
        const { data: attendee, error } = await supabase
          .from('site_diary_attendees')
          .insert({
            diary_entry_id: diaryEntryId,
            ...data,
          })
          .select()
          .single();

        if (error) throw error;

        toast({ title: 'Attendee added' });
        return attendee;
      } catch (error: any) {
        toast({
          title: 'Error adding attendee',
          description: error.message,
          variant: 'destructive',
        });
        return null;
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  const updateAttendee = useCallback(
    async (attendeeId: string, data: Partial<CreateAttendeeData>) => {
      setLoading(true);
      try {
        const { error } = await supabase
          .from('site_diary_attendees')
          .update(data)
          .eq('id', attendeeId);

        if (error) throw error;

        toast({ title: 'Attendee updated' });
        return true;
      } catch (error: any) {
        toast({
          title: 'Error updating attendee',
          description: error.message,
          variant: 'destructive',
        });
        return false;
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  const removeAttendee = useCallback(
    async (attendeeId: string) => {
      setLoading(true);
      try {
        const { error } = await supabase
          .from('site_diary_attendees')
          .delete()
          .eq('id', attendeeId);

        if (error) throw error;

        toast({ title: 'Attendee removed' });
        return true;
      } catch (error: any) {
        toast({
          title: 'Error removing attendee',
          description: error.message,
          variant: 'destructive',
        });
        return false;
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  const getEntryForDate = useCallback(
    async (projectId: string, date: string): Promise<SiteDiaryEntry | null> => {
      if (!profile?.id) return null;

      try {
        const { data: entry, error } = await supabase
          .from('site_diary_entries')
          .select(`
            *,
            project:builder_projects(name)
          `)
          .eq('project_id', projectId)
          .eq('entry_date', date)
          .single();

        if (error && error.code !== 'PGRST116') throw error;
        if (!entry) return null;

        // Fetch attendees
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
      } catch (error: any) {
        console.error('Error fetching diary entry:', error);
        return null;
      }
    },
    [profile?.id]
  );

  const getProjectSubcontractors = useCallback(
    async (projectId: string) => {
      try {
        // Get jobs for this project
        const { data: jobs } = await supabase
          .from('jobs')
          .select('id')
          .eq('project_id', projectId);

        if (!jobs?.length) return [];

        // Get accepted bids for these jobs
        const jobIds = jobs.map((j) => j.id);
        const { data: bids } = await supabase
          .from('bids')
          .select(`
            subcontractor:profiles(id, full_name, company_name),
            job:jobs(title, trade_type)
          `)
          .in('job_id', jobIds)
          .eq('status', 'accepted');

        const seen = new Set<string>();
        return (bids || [])
          .map((bid) => ({
            id: bid.subcontractor?.id,
            full_name: bid.subcontractor?.full_name,
            company_name: bid.subcontractor?.company_name,
            job_title: bid.job?.title,
            trade_type: bid.job?.trade_type,
          }))
          .filter((sub) => {
            if (!sub.id || seen.has(sub.id)) return false;
            seen.add(sub.id);
            return true;
          });
      } catch (error) {
        console.error('Error fetching project subcontractors:', error);
        return [];
      }
    },
    []
  );

  return {
    loading,
    createDiaryEntry,
    updateDiaryEntry,
    deleteDiaryEntry,
    addAttendee,
    updateAttendee,
    removeAttendee,
    getEntryForDate,
    getProjectSubcontractors,
  };
}
