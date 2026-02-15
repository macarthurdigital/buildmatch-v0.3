import { useState } from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, isToday, addMonths, subMonths } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, Calendar as CalendarIcon, MapPin, Clock, Briefcase, Eye, ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useCalendar } from '@/hooks/useCalendar';
import EventDialog from './EventDialog';
import EventDetailSheet from './EventDetailSheet';

interface CalendarViewProps {
  userRole: 'builder' | 'subcontractor';
  onOpenSiteDiary?: (date: Date) => void;
}

const eventTypeColors: Record<string, string> = {
  custom: 'bg-primary/20 text-primary border-primary/30',
  site_visit: 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-300',
  job_start: 'bg-green-100 text-green-700 border-green-200 dark:bg-green-950 dark:text-green-300',
  diary: 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300',
  delivery: 'bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-950 dark:text-purple-300',
};

export default function CalendarView({ userRole, onOpenSiteDiary }: CalendarViewProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showEventDialog, setShowEventDialog] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [editingEvent, setEditingEvent] = useState<any>(null);

  const { loading, getEventsForDate, createEvent, updateEvent, deleteEvent, refetch } = useCalendar({
    month: currentMonth,
    viewingAs: userRole,
  });

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Add padding days for the calendar grid
  const startDay = monthStart.getDay();
  const paddingDays = Array(startDay).fill(null);

  const handlePrevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const handleNextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const handleToday = () => setCurrentMonth(new Date());

  const handleDateClick = (date: Date) => {
    setSelectedDate(date);
    const events = getEventsForDate(date);
    if (events.length === 0) {
      setEditingEvent(null);
      setShowEventDialog(true);
    }
  };

  const handleEventClick = (event: any) => {
    setSelectedEvent(event);
  };

  const handleCreateEvent = async (eventData: any) => {
    const success = await createEvent({
      ...eventData,
      event_date: selectedDate ? format(selectedDate, 'yyyy-MM-dd') : eventData.event_date,
    });
    if (success) {
      setShowEventDialog(false);
      setEditingEvent(null);
    }
  };

  const handleEditEvent = (event: any) => {
    setEditingEvent(event.data);
    setSelectedDate(new Date(event.data.event_date));
    setSelectedEvent(null);
    setShowEventDialog(true);
  };

  const handleUpdateEvent = async (eventData: any) => {
    if (!editingEvent) return;
    const success = await updateEvent(editingEvent.id, eventData);
    if (success) {
      setShowEventDialog(false);
      setEditingEvent(null);
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    const success = await deleteEvent(eventId);
    if (success) {
      setSelectedEvent(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Calendar Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={handlePrevMonth}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h2 className="text-xl font-semibold min-w-[180px] text-center">
            {format(currentMonth, 'MMMM yyyy')}
          </h2>
          <Button variant="outline" size="icon" onClick={handleNextMonth}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={handleToday}>
            Today
          </Button>
        </div>
        <Button onClick={() => { setSelectedDate(new Date()); setEditingEvent(null); setShowEventDialog(true); }}>
          <Plus className="h-4 w-4 mr-2" />
          Add Event
        </Button>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-sm">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-primary/20 border border-primary/30" />
          <span className="text-muted-foreground">Custom Events</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-purple-100 border border-purple-200" />
          <span className="text-muted-foreground">Deliveries</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-blue-100 border border-blue-200" />
          <span className="text-muted-foreground">Site Visits</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-green-100 border border-green-200" />
          <span className="text-muted-foreground">Job Starts</span>
        </div>
        {userRole === 'builder' && (
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-amber-100 border border-amber-200" />
            <span className="text-muted-foreground">Site Diary</span>
          </div>
        )}
      </div>

      {/* Calendar Grid */}
      <Card>
        <CardContent className="p-0">
          {/* Day Headers */}
          <div className="grid grid-cols-7 border-b">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div
                key={day}
                className="p-3 text-center text-sm font-medium text-muted-foreground"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Days */}
          <div className="grid grid-cols-7">
            {/* Padding days */}
            {paddingDays.map((_, index) => (
              <div key={`padding-${index}`} className="min-h-[120px] p-2 border-b border-r bg-muted/20" />
            ))}

            {/* Actual days */}
            {days.map((day) => {
              const events = getEventsForDate(day);
              const isCurrentMonth = isSameMonth(day, currentMonth);
              const isSelected = selectedDate && isSameDay(day, selectedDate);
              const isTodayDate = isToday(day);

              return (
                <div
                  key={day.toISOString()}
                  className={cn(
                    'min-h-[120px] p-2 border-b border-r cursor-pointer transition-colors hover:bg-muted/50',
                    !isCurrentMonth && 'bg-muted/20 text-muted-foreground',
                    isSelected && 'bg-primary/5 ring-2 ring-primary ring-inset'
                  )}
                  onClick={() => handleDateClick(day)}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={cn(
                        'text-sm font-medium w-7 h-7 flex items-center justify-center rounded-full',
                        isTodayDate && 'bg-primary text-primary-foreground'
                      )}
                    >
                      {format(day, 'd')}
                    </span>
                    {userRole === 'builder' && onOpenSiteDiary && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenSiteDiary(day);
                        }}
                        title="Site Diary"
                      >
                        <ClipboardList className="h-3 w-3" />
                      </Button>
                    )}
                  </div>

                  {/* Events */}
                  <div className="space-y-1">
                    {events.slice(0, 3).map((event) => (
                      <div
                        key={`${event.type}-${event.id}`}
                        className={cn(
                          'text-xs px-1.5 py-0.5 rounded truncate border cursor-pointer hover:opacity-80',
                          eventTypeColors[event.type]
                        )}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEventClick(event);
                        }}
                        title={event.title}
                      >
                        {event.time && (
                          <span className="font-medium mr-1">
                            {event.time.substring(0, 5)}
                          </span>
                        )}
                        {event.title}
                      </div>
                    ))}
                    {events.length > 3 && (
                      <div className="text-xs text-muted-foreground pl-1">
                        +{events.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Event Creation/Edit Dialog */}
      <EventDialog
        open={showEventDialog}
        onOpenChange={setShowEventDialog}
        date={selectedDate}
        event={editingEvent}
        onSave={editingEvent ? handleUpdateEvent : handleCreateEvent}
      />

      {/* Event Detail Sheet */}
      <EventDetailSheet
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onEdit={handleEditEvent}
        onDelete={handleDeleteEvent}
        userRole={userRole}
      />
    </div>
  );
}
