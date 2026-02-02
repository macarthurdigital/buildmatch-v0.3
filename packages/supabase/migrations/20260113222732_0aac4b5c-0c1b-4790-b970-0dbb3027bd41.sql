-- Create conversations table
CREATE TABLE public.conversations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  builder_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subcontractor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  job_id UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(builder_id, subcontractor_id, job_id)
);

-- Create messages table
CREATE TABLE public.messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  read_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Conversations policies: users can only see their own conversations
CREATE POLICY "Users can view their own conversations"
ON public.conversations FOR SELECT
USING (
  auth.uid() IN (
    SELECT user_id FROM public.profiles WHERE id = builder_id
    UNION
    SELECT user_id FROM public.profiles WHERE id = subcontractor_id
  )
);

CREATE POLICY "Users can create conversations they're part of"
ON public.conversations FOR INSERT
WITH CHECK (
  auth.uid() IN (
    SELECT user_id FROM public.profiles WHERE id = builder_id
    UNION
    SELECT user_id FROM public.profiles WHERE id = subcontractor_id
  )
);

CREATE POLICY "Users can update their own conversations"
ON public.conversations FOR UPDATE
USING (
  auth.uid() IN (
    SELECT user_id FROM public.profiles WHERE id = builder_id
    UNION
    SELECT user_id FROM public.profiles WHERE id = subcontractor_id
  )
);

-- Messages policies: users can only see messages in their conversations
CREATE POLICY "Users can view messages in their conversations"
ON public.messages FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE c.id = conversation_id
    AND auth.uid() IN (
      SELECT user_id FROM public.profiles WHERE id = c.builder_id
      UNION
      SELECT user_id FROM public.profiles WHERE id = c.subcontractor_id
    )
  )
);

CREATE POLICY "Users can send messages in their conversations"
ON public.messages FOR INSERT
WITH CHECK (
  auth.uid() = (SELECT user_id FROM public.profiles WHERE id = sender_id)
  AND EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE c.id = conversation_id
    AND auth.uid() IN (
      SELECT user_id FROM public.profiles WHERE id = c.builder_id
      UNION
      SELECT user_id FROM public.profiles WHERE id = c.subcontractor_id
    )
  )
);

CREATE POLICY "Users can update messages they sent"
ON public.messages FOR UPDATE
USING (
  auth.uid() = (SELECT user_id FROM public.profiles WHERE id = sender_id)
);

-- Enable realtime for messages
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;

-- Create indexes for performance
CREATE INDEX idx_messages_conversation_id ON public.messages(conversation_id);
CREATE INDEX idx_messages_created_at ON public.messages(created_at);
CREATE INDEX idx_conversations_builder_id ON public.conversations(builder_id);
CREATE INDEX idx_conversations_subcontractor_id ON public.conversations(subcontractor_id);

-- Create trigger for updating conversation updated_at
CREATE TRIGGER update_conversations_updated_at
BEFORE UPDATE ON public.conversations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();