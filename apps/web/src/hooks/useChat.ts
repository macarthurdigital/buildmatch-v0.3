import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { logger } from '@/lib/logger';
import { validateFile } from '@/lib/fileValidation';

export interface Conversation {
  id: string;
  builder_id: string;
  subcontractor_id: string;
  job_id: string | null;
  created_at: string;
  updated_at: string;
  other_user?: {
    id: string;
    full_name: string;
    company_name?: string;
    role: string;
  };
  job?: {
    id: string;
    title: string;
  };
  last_message?: {
    content: string;
    created_at: string;
    sender_id: string;
  };
  unread_count?: number;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  read_at: string | null;
  created_at: string;
  attachments?: string[];
}

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const { profile } = useAuth();

  const fetchConversations = useCallback(async () => {
    if (!profile?.id) return;

    try {
      // SECURITY: Only select public-safe fields from connected profiles
      // Do NOT select: email, phone, abn, referred_by (sensitive fields)
      const { data: convos, error } = await supabase
        .from('conversations')
        .select(`
          *,
          builder:profiles!conversations_builder_id_fkey(id, full_name, company_name, role),
          subcontractor:profiles!conversations_subcontractor_id_fkey(id, full_name, company_name, role),
          job:jobs(id, title)
        `)
        .order('updated_at', { ascending: false });

      if (error) throw error;

      // Get last message and unread count for each conversation
      const conversationsWithDetails = await Promise.all(
        (convos || []).map(async (conv) => {
          // Get last message
          const { data: lastMessages } = await supabase
            .from('messages')
            .select('content, created_at, sender_id')
            .eq('conversation_id', conv.id)
            .order('created_at', { ascending: false })
            .limit(1);

          // Get unread count
          const { count } = await supabase
            .from('messages')
            .select('*', { count: 'exact', head: true })
            .eq('conversation_id', conv.id)
            .neq('sender_id', profile.id)
            .is('read_at', null);

          // Determine the other user
          const isBuilder = profile.role === 'builder';
          const otherUser = isBuilder ? conv.subcontractor : conv.builder;

          return {
            ...conv,
            other_user: otherUser,
            last_message: lastMessages?.[0] || null,
            unread_count: count || 0,
          };
        })
      );

      setConversations(conversationsWithDetails);
    } catch (error) {
      logger.error('Error fetching conversations:', error);
    } finally {
      setLoading(false);
    }
  }, [profile?.id, profile?.role]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  return { conversations, loading, refetch: fetchConversations };
}

export function useMessages(conversationId: string | null) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const { profile } = useAuth();
  const { toast } = useToast();

  const fetchMessages = useCallback(async () => {
    if (!conversationId) {
      setMessages([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setMessages(data || []);

      // Mark messages as read
      if (profile?.id) {
        await supabase
          .from('messages')
          .update({ read_at: new Date().toISOString() })
          .eq('conversation_id', conversationId)
          .neq('sender_id', profile.id)
          .is('read_at', null);
      }
    } catch (error) {
      logger.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  }, [conversationId, profile?.id]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Subscribe to real-time updates for new messages and read receipts
  useEffect(() => {
    if (!conversationId) return;

    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const newMessage = payload.new as Message;
          setMessages((prev) => [...prev, newMessage]);

          // Mark as read if not from current user
          if (profile?.id && newMessage.sender_id !== profile.id) {
            supabase
              .from('messages')
              .update({ read_at: new Date().toISOString() })
              .eq('id', newMessage.id);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const updatedMessage = payload.new as Message;
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === updatedMessage.id ? updatedMessage : msg
            )
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, profile?.id]);

  const uploadAttachments = async (files: File[], convId: string): Promise<string[]> => {
    if (!profile?.id) return [];
    
    const uploadedUrls: string[] = [];
    
    for (const file of files) {
      // SECURITY: Validate file type and size before upload
      const validationResult = validateFile(file, 'attachments');
      if (!validationResult.valid) {
        logger.warn('File validation failed:', validationResult.error);
        toast({
          title: 'Invalid file',
          description: validationResult.error,
          variant: 'destructive',
        });
        continue;
      }

      const fileExt = file.name.split('.').pop()?.toLowerCase();
      // SECURITY: Use conversation_id/profile_id/filename format for proper RLS verification
      const fileName = `${convId}/${profile.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('message-attachments')
        .upload(fileName, file);
      
      if (uploadError) {
        logger.error('Error uploading attachment:', uploadError);
        continue;
      }
      
      const { data: urlData } = await supabase.storage
        .from('message-attachments')
        .createSignedUrl(fileName, 60 * 60 * 24 * 365); // 1 year expiry
      
      if (urlData?.signedUrl) {
        uploadedUrls.push(urlData.signedUrl);
      }
    }
    
    return uploadedUrls;
  };

  const sendMessage = async (content: string, files?: File[]) => {
    if (!conversationId || !profile?.id || (!content.trim() && (!files || files.length === 0))) return;

    try {
      let attachmentUrls: string[] = [];
      
      if (files && files.length > 0) {
        attachmentUrls = await uploadAttachments(files, conversationId);
      }

      const { error } = await supabase.from('messages').insert({
        conversation_id: conversationId,
        sender_id: profile.id,
        content: content.trim(),
        attachments: attachmentUrls.length > 0 ? attachmentUrls : null,
      });

      if (error) throw error;

      // Update conversation updated_at
      await supabase
        .from('conversations')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', conversationId);
    } catch (error) {
      logger.error('Error sending message:', error);
      toast({
        title: 'Error',
        description: 'Failed to send message. Please try again.',
        variant: 'destructive',
      });
    }
  };

  return { messages, loading, sendMessage, refetch: fetchMessages };
}

export function useStartConversation() {
  const { profile } = useAuth();
  const { toast } = useToast();

  const startConversation = async (
    otherProfileId: string,
    jobId?: string
  ): Promise<string | null> => {
    if (!profile?.id) return null;

    try {
      const isBuilder = profile.role === 'builder';
      const builderId = isBuilder ? profile.id : otherProfileId;
      const subcontractorId = isBuilder ? otherProfileId : profile.id;

      // Check if conversation already exists
      let query = supabase
        .from('conversations')
        .select('id')
        .eq('builder_id', builderId)
        .eq('subcontractor_id', subcontractorId);

      if (jobId) {
        query = query.eq('job_id', jobId);
      } else {
        query = query.is('job_id', null);
      }

      const { data: existing } = await query.maybeSingle();

      if (existing) {
        return existing.id;
      }

      // Create new conversation
      const { data, error } = await supabase
        .from('conversations')
        .insert({
          builder_id: builderId,
          subcontractor_id: subcontractorId,
          job_id: jobId || null,
        })
        .select('id')
        .single();

      if (error) throw error;
      return data.id;
    } catch (error) {
      logger.error('Error starting conversation:', error);
      toast({
        title: 'Error',
        description: 'Failed to start conversation. Please try again.',
        variant: 'destructive',
      });
      return null;
    }
  };

  return { startConversation };
}
