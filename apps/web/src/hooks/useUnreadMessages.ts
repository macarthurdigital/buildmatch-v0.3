import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

export function useUnreadMessages() {
  const { user, profile } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user || !profile) return;

    fetchUnreadCount();

    // Subscribe to realtime updates for new messages
    const channel = supabase
      .channel('unread-messages-channel')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          // If the message is not from us, increment count
          if (payload.new && (payload.new as any).sender_id !== profile.id) {
            setUnreadCount(prev => prev + 1);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
        },
        () => {
          // Refetch on updates (messages marked as read)
          fetchUnreadCount();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, profile]);

  const fetchUnreadCount = async () => {
    if (!profile) return;

    // Get conversations the user is part of
    const { data: conversations } = await supabase
      .from('conversations')
      .select('id')
      .or(`builder_id.eq.${profile.id},subcontractor_id.eq.${profile.id}`);

    if (!conversations || conversations.length === 0) {
      setUnreadCount(0);
      return;
    }

    const conversationIds = conversations.map(c => c.id);

    // Count unread messages in those conversations (not sent by us and not read)
    const { count } = await supabase
      .from('messages')
      .select('*', { count: 'exact', head: true })
      .in('conversation_id', conversationIds)
      .neq('sender_id', profile.id)
      .is('read_at', null);

    setUnreadCount(count || 0);
  };

  const refreshUnreadCount = () => {
    fetchUnreadCount();
  };

  return { unreadCount, refreshUnreadCount };
}
