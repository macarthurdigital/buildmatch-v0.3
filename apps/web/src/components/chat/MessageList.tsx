import { useEffect, useRef } from 'react';
import { format } from 'date-fns';
import { Check, CheckCheck, FileText, Image as ImageIcon, Download } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Message } from '@/hooks/useChat';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';

interface MessageListProps {
  messages: Message[];
  currentUserId: string;
  loading?: boolean;
}

function AttachmentPreview({ url, fileName }: { url: string; fileName?: string }) {
  const isImage = url.match(/\.(jpg|jpeg|png|gif|webp)$/i);
  const name = fileName || url.split('/').pop() || 'file';

  if (isImage) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="block mt-2">
        <img
          src={url}
          alt="Attachment"
          className="max-w-[200px] max-h-[150px] rounded-lg object-cover"
        />
      </a>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 mt-2 p-2 bg-background/50 rounded-lg hover:bg-background/80 transition-colors"
    >
      <FileText className="h-4 w-4" />
      <span className="text-sm truncate max-w-[150px]">{name}</span>
      <Download className="h-3 w-3 ml-auto" />
    </a>
  );
}

export default function MessageList({
  messages,
  currentUserId,
  loading,
}: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (loading) {
    return (
      <div className="flex-1 p-4 space-y-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className={cn('flex', i % 2 === 0 ? 'justify-end' : 'justify-start')}
          >
            <Skeleton className="h-16 w-2/3 rounded-lg" />
          </div>
        ))}
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-center p-4">
        <div>
          <p className="text-muted-foreground">No messages yet</p>
          <p className="text-sm text-muted-foreground/70 mt-1">
            Send a message to start the conversation
          </p>
        </div>
      </div>
    );
  }

  // Group messages by date
  const groupedMessages: { date: string; messages: Message[] }[] = [];
  let currentDate = '';

  messages.forEach((msg) => {
    const msgDate = format(new Date(msg.created_at), 'yyyy-MM-dd');
    if (msgDate !== currentDate) {
      currentDate = msgDate;
      groupedMessages.push({
        date: msgDate,
        messages: [msg],
      });
    } else {
      groupedMessages[groupedMessages.length - 1].messages.push(msg);
    }
  });

  return (
    <ScrollArea className="flex-1 p-4">
      <div className="space-y-4">
        {groupedMessages.map((group) => (
          <div key={group.date}>
            <div className="flex justify-center mb-4">
              <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded">
                {format(new Date(group.date), 'EEEE, MMMM d, yyyy')}
              </span>
            </div>
            <div className="space-y-2">
              {group.messages.map((msg) => {
                const isOwn = msg.sender_id === currentUserId;
                const hasAttachments = msg.attachments && msg.attachments.length > 0;
                
                return (
                  <div
                    key={msg.id}
                    className={cn('flex', isOwn ? 'justify-end' : 'justify-start')}
                  >
                    <div
                      className={cn(
                        'max-w-[75%] rounded-lg px-4 py-2',
                        isOwn
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-foreground'
                      )}
                    >
                      {msg.content && (
                        <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                      )}
                      
                      {hasAttachments && (
                        <div className="space-y-1">
                          {msg.attachments!.map((url, i) => (
                            <AttachmentPreview key={i} url={url} />
                          ))}
                        </div>
                      )}
                      
                      <div
                        className={cn(
                          'flex items-center gap-1 mt-1',
                          isOwn ? 'justify-end' : ''
                        )}
                      >
                        <span
                          className={cn(
                            'text-xs',
                            isOwn
                              ? 'text-primary-foreground/70'
                              : 'text-muted-foreground'
                          )}
                        >
                          {format(new Date(msg.created_at), 'h:mm a')}
                        </span>
                        {isOwn && (
                          msg.read_at ? (
                            <CheckCheck 
                              className={cn(
                                'h-3 w-3',
                                'text-primary-foreground/70'
                              )} 
                            />
                          ) : (
                            <Check 
                              className={cn(
                                'h-3 w-3',
                                'text-primary-foreground/70'
                              )} 
                            />
                          )
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </ScrollArea>
  );
}
