import { formatDistanceToNow } from 'date-fns';
import { MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Conversation } from '@/hooks/useChat';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

interface ConversationListProps {
  conversations: Conversation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  loading?: boolean;
}

export default function ConversationList({
  conversations,
  selectedId,
  onSelect,
  loading,
}: ConversationListProps) {
  if (loading) {
    return (
      <div className="space-y-2 p-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="p-3 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-center p-4">
        <MessageSquare className="h-10 w-10 text-muted-foreground/50 mb-2" />
        <p className="text-sm text-muted-foreground">No conversations yet</p>
        <p className="text-xs text-muted-foreground/70 mt-1">
          Start a conversation from a job or bid
        </p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="space-y-1 p-2">
        {conversations.map((conv) => (
          <button
            key={conv.id}
            onClick={() => onSelect(conv.id)}
            className={cn(
              'w-full text-left p-3 rounded-lg transition-colors',
              'hover:bg-accent',
              selectedId === conv.id && 'bg-accent'
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium truncate">
                    {conv.other_user?.full_name || 'Unknown User'}
                  </span>
                  {(conv.unread_count ?? 0) > 0 && (
                    <Badge variant="default" className="h-5 px-1.5 text-xs">
                      {conv.unread_count}
                    </Badge>
                  )}
                </div>
                {conv.other_user?.company_name && (
                  <p className="text-xs text-muted-foreground truncate">
                    {conv.other_user.company_name}
                  </p>
                )}
                {conv.job && (
                  <p className="text-xs text-primary truncate mt-0.5">
                    Re: {conv.job.title}
                  </p>
                )}
              </div>
              {conv.last_message && (
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {formatDistanceToNow(new Date(conv.last_message.created_at), {
                    addSuffix: false,
                  })}
                </span>
              )}
            </div>
            {conv.last_message && (
              <p className="text-sm text-muted-foreground truncate mt-1">
                {conv.last_message.content}
              </p>
            )}
          </button>
        ))}
      </div>
    </ScrollArea>
  );
}
