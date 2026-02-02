import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { logger } from '@/lib/logger';

export interface SupportTicket {
  id: string;
  user_id: string;
  profile_id: string;
  subject: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  assigned_to: string | null;
}

export interface SupportMessage {
  id: string;
  ticket_id: string;
  sender_id: string;
  sender_type: 'user' | 'admin';
  content: string;
  read_at: string | null;
  created_at: string;
}

export function useSupportTickets() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const { user, profile } = useAuth();
  const { toast } = useToast();

  const fetchTickets = useCallback(async () => {
    if (!user?.id) return;

    try {
      const { data, error } = await supabase
        .from('support_tickets')
        .select('*')
        .order('updated_at', { ascending: false });

      if (error) throw error;
      setTickets((data || []) as SupportTicket[]);
    } catch (error) {
      logger.error('Error fetching support tickets:', error);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const createTicket = async (subject: string, initialMessage: string): Promise<string | null> => {
    if (!user?.id || !profile?.id) return null;

    try {
      // Create ticket
      const { data: ticket, error: ticketError } = await supabase
        .from('support_tickets')
        .insert({
          user_id: user.id,
          profile_id: profile.id,
          subject,
        })
        .select()
        .single();

      if (ticketError) throw ticketError;

      // Create initial message
      const { error: messageError } = await supabase
        .from('support_messages')
        .insert({
          ticket_id: ticket.id,
          sender_id: profile.id,
          sender_type: 'user',
          content: initialMessage,
        });

      if (messageError) throw messageError;

      await fetchTickets();
      return ticket.id;
    } catch (error) {
      logger.error('Error creating support ticket:', error);
      toast({
        title: 'Error',
        description: 'Failed to create support ticket. Please try again.',
        variant: 'destructive',
      });
      return null;
    }
  };

  const getActiveTicket = (): SupportTicket | undefined => {
    return tickets.find(t => t.status === 'open' || t.status === 'in_progress');
  };

  return { tickets, loading, createTicket, getActiveTicket, refetch: fetchTickets };
}

export function useSupportMessages(ticketId: string | null) {
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const { profile } = useAuth();
  const { toast } = useToast();

  const fetchMessages = useCallback(async () => {
    if (!ticketId) {
      setMessages([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('support_messages')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setMessages((data || []) as SupportMessage[]);

      // Mark messages as read
      if (profile?.id) {
        await supabase
          .from('support_messages')
          .update({ read_at: new Date().toISOString() })
          .eq('ticket_id', ticketId)
          .neq('sender_id', profile.id)
          .is('read_at', null);
      }
    } catch (error) {
      logger.error('Error fetching support messages:', error);
    } finally {
      setLoading(false);
    }
  }, [ticketId, profile?.id]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Subscribe to real-time updates
  useEffect(() => {
    if (!ticketId) return;

    const channel = supabase
      .channel(`support_messages:${ticketId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'support_messages',
          filter: `ticket_id=eq.${ticketId}`,
        },
        (payload) => {
          const newMessage = payload.new as SupportMessage;
          setMessages((prev) => [...prev, newMessage]);

          // Mark as read if not from current user
          if (profile?.id && newMessage.sender_id !== profile.id) {
            supabase
              .from('support_messages')
              .update({ read_at: new Date().toISOString() })
              .eq('id', newMessage.id);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [ticketId, profile?.id]);

  const sendMessage = async (content: string) => {
    if (!ticketId || !profile?.id || !content.trim()) return;

    try {
      const { error } = await supabase.from('support_messages').insert({
        ticket_id: ticketId,
        sender_id: profile.id,
        sender_type: 'user',
        content: content.trim(),
      });

      if (error) throw error;

      // Update ticket updated_at
      await supabase
        .from('support_tickets')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', ticketId);
    } catch (error) {
      logger.error('Error sending support message:', error);
      toast({
        title: 'Error',
        description: 'Failed to send message. Please try again.',
        variant: 'destructive',
      });
    }
  };

  return { messages, loading, sendMessage, refetch: fetchMessages };
}

// Admin hook for managing all support tickets
export function useAdminSupportTickets() {
  const [tickets, setTickets] = useState<(SupportTicket & { user_name?: string; user_email?: string; unread_count?: number })[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTickets = useCallback(async () => {
    try {
      const { data: ticketsData, error: ticketsError } = await supabase
        .from('support_tickets')
        .select('*')
        .order('updated_at', { ascending: false });

      if (ticketsError) throw ticketsError;

      // Get user info and unread counts for each ticket
      const ticketsWithDetails = await Promise.all(
        (ticketsData || []).map(async (ticket) => {
          // Get user profile
          const { data: profileData } = await supabase
            .from('profiles')
            .select('full_name, email')
            .eq('id', ticket.profile_id)
            .single();

          // Get unread count
          const { count } = await supabase
            .from('support_messages')
            .select('*', { count: 'exact', head: true })
            .eq('ticket_id', ticket.id)
            .eq('sender_type', 'user')
            .is('read_at', null);

          return {
            ...ticket,
            user_name: profileData?.full_name,
            user_email: profileData?.email,
            unread_count: count || 0,
          } as SupportTicket & { user_name?: string; user_email?: string; unread_count?: number };
        })
      );

      setTickets(ticketsWithDetails);
    } catch (error) {
      logger.error('Error fetching admin support tickets:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const updateTicketStatus = async (ticketId: string, status: SupportTicket['status']) => {
    try {
      const updateData: Partial<SupportTicket> = { status };
      if (status === 'resolved' || status === 'closed') {
        updateData.resolved_at = new Date().toISOString();
      }

      const { error } = await supabase
        .from('support_tickets')
        .update(updateData)
        .eq('id', ticketId);

      if (error) throw error;
      await fetchTickets();
    } catch (error) {
      logger.error('Error updating ticket status:', error);
    }
  };

  return { tickets, loading, updateTicketStatus, refetch: fetchTickets };
}

export function useAdminSupportMessages(ticketId: string | null) {
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const { profile } = useAuth();
  const { toast } = useToast();

  const fetchMessages = useCallback(async () => {
    if (!ticketId) {
      setMessages([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('support_messages')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setMessages((data || []) as SupportMessage[]);

      // Mark user messages as read (admin reading them)
      await supabase
        .from('support_messages')
        .update({ read_at: new Date().toISOString() })
        .eq('ticket_id', ticketId)
        .eq('sender_type', 'user')
        .is('read_at', null);
    } catch (error) {
      logger.error('Error fetching admin support messages:', error);
    } finally {
      setLoading(false);
    }
  }, [ticketId]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Subscribe to real-time updates
  useEffect(() => {
    if (!ticketId) return;

    const channel = supabase
      .channel(`admin_support_messages:${ticketId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'support_messages',
          filter: `ticket_id=eq.${ticketId}`,
        },
        (payload) => {
          const newMessage = payload.new as SupportMessage;
          setMessages((prev) => [...prev, newMessage]);

          // Mark as read if from user
          if (newMessage.sender_type === 'user') {
            supabase
              .from('support_messages')
              .update({ read_at: new Date().toISOString() })
              .eq('id', newMessage.id);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [ticketId]);

  const sendMessage = async (content: string) => {
    if (!ticketId || !profile?.id || !content.trim()) return;

    try {
      const { error } = await supabase.from('support_messages').insert({
        ticket_id: ticketId,
        sender_id: profile.id,
        sender_type: 'admin',
        content: content.trim(),
      });

      if (error) throw error;

      // Update ticket updated_at and status to in_progress
      await supabase
        .from('support_tickets')
        .update({ 
          updated_at: new Date().toISOString(),
          status: 'in_progress'
        })
        .eq('id', ticketId);
    } catch (error) {
      logger.error('Error sending admin support message:', error);
      toast({
        title: 'Error',
        description: 'Failed to send message. Please try again.',
        variant: 'destructive',
      });
    }
  };

  return { messages, loading, sendMessage, refetch: fetchMessages };
}
