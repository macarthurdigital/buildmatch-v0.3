-- Create support tickets table
CREATE TABLE public.support_tickets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  profile_id UUID NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  resolved_at TIMESTAMP WITH TIME ZONE,
  assigned_to UUID
);

-- Create support messages table
CREATE TABLE public.support_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('user', 'admin')),
  content TEXT NOT NULL,
  read_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

-- RLS policies for support_tickets
-- Users can view their own tickets
CREATE POLICY "Users can view their own support tickets"
ON public.support_tickets FOR SELECT
USING (auth.uid() = user_id);

-- Users can create their own tickets
CREATE POLICY "Users can create their own support tickets"
ON public.support_tickets FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can update their own tickets (e.g., close them)
CREATE POLICY "Users can update their own support tickets"
ON public.support_tickets FOR UPDATE
USING (auth.uid() = user_id);

-- Admins can view all tickets
CREATE POLICY "Admins can view all support tickets"
ON public.support_tickets FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- Admins can update all tickets
CREATE POLICY "Admins can update all support tickets"
ON public.support_tickets FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'));

-- RLS policies for support_messages
-- Users can view messages in their own tickets
CREATE POLICY "Users can view messages in their tickets"
ON public.support_messages FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.support_tickets
    WHERE id = support_messages.ticket_id
    AND user_id = auth.uid()
  )
);

-- Users can send messages in their own tickets
CREATE POLICY "Users can send messages in their tickets"
ON public.support_messages FOR INSERT
WITH CHECK (
  sender_type = 'user'
  AND sender_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.support_tickets
    WHERE id = support_messages.ticket_id
    AND user_id = auth.uid()
  )
);

-- Admins can view all messages
CREATE POLICY "Admins can view all support messages"
ON public.support_messages FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- Admins can send messages as admin
CREATE POLICY "Admins can send support messages"
ON public.support_messages FOR INSERT
WITH CHECK (
  sender_type = 'admin'
  AND public.has_role(auth.uid(), 'admin')
);

-- Admins can update messages (mark as read)
CREATE POLICY "Admins can update support messages"
ON public.support_messages FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'));

-- Users can update messages in their tickets (mark as read)
CREATE POLICY "Users can update messages in their tickets"
ON public.support_messages FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.support_tickets
    WHERE id = support_messages.ticket_id
    AND user_id = auth.uid()
  )
);

-- Create indexes for performance
CREATE INDEX idx_support_tickets_user_id ON public.support_tickets(user_id);
CREATE INDEX idx_support_tickets_status ON public.support_tickets(status);
CREATE INDEX idx_support_messages_ticket_id ON public.support_messages(ticket_id);

-- Create updated_at trigger
CREATE TRIGGER update_support_tickets_updated_at
BEFORE UPDATE ON public.support_tickets
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for support messages
ALTER PUBLICATION supabase_realtime ADD TABLE public.support_messages;