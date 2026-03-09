import { useState, useMemo } from 'react';
import {
  format,
  startOfMonth,
  endOfMonth,
  addDays,
  subDays,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
  addMonths,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import { useCalendar } from '@/hooks/useCalendar';
import EventDialog from './EventDialog';
import EventDetailSheet from './EventDetailSheet';
import {
	Combobox,
	ComboboxChips,
	ComboboxChip,
	ComboboxChipsInput,
	ComboboxContent,
	ComboboxList,
	ComboboxItem,
	ComboboxEmpty,
	useComboboxAnchor,
} from '@/components/ui/combobox';

interface CalendarViewProps {
  userRole: 'builder' | 'subcontractor';
  onOpenSiteDiary?: (date: Date) => void;
  /** Subcontractor only: filter by selected job ids (empty = all jobs) */
  selectedJobIds?: string[];
  onSelectedJobIdsChange?: (ids: string[]) => void;
}

const eventTypeColors: Record<string, string> = {
  custom: 'bg-primary/20 text-primary border-primary/30',
  site_visit: 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-300',
  job_start: 'bg-green-100 text-green-700 border-green-200 dark:bg-green-950 dark:text-green-300',
  diary: 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300',
  delivery: 'bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-950 dark:text-purple-300',
  external_job_start: 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-950 dark:text-orange-300',
  external_time_log: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300',
};

const eventTypeDotColors: Record<string, string> = {
  custom: 'bg-primary',
  site_visit: 'bg-blue-500',
  job_start: 'bg-green-500',
  diary: 'bg-amber-500',
  delivery: 'bg-purple-500',
  external_job_start: 'bg-orange-500',
  external_time_log: 'bg-slate-500',
};

export type CalendarViewMode = 'day' | 'month';

export default function CalendarView({ userRole, onOpenSiteDiary, selectedJobIds = [], onSelectedJobIdsChange }: CalendarViewProps) {
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [focusDate, setFocusDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showEventDialog, setShowEventDialog] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [editingEvent, setEditingEvent] = useState<any>(null);
  const comboboxAnchor = useComboboxAnchor();

  // Compute date range for the current view to pass to useCalendar
  const { startDate, endDate, headerTitle } = useMemo(() => {
    if (viewMode === 'day') {
      return {
        startDate: focusDate,
        endDate: focusDate,
        headerTitle: format(focusDate, 'EEEE, d MMMM yyyy'),
      };
    }
    // month
    const monthStart = startOfMonth(focusDate);
    const monthEnd = endOfMonth(focusDate);
    return {
      startDate: monthStart,
      endDate: monthEnd,
      headerTitle: format(focusDate, 'MMMM yyyy'),
    };
  }, [viewMode, focusDate]);

  const { getEventsForDate, createEvent, updateEvent, deleteEvent, calendarJobOptions } = useCalendar({
    startDate,
    endDate,
    viewingAs: userRole,
    selectedJobIds: userRole === 'subcontractor' ? selectedJobIds : undefined,
  });

  const monthStart = startOfMonth(focusDate);
  const monthEnd = endOfMonth(focusDate);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startDay = monthStart.getDay();
  const paddingDays = Array(startDay).fill(null);

  const handlePrev = () => {
    if (viewMode === 'day') setFocusDate((d) => subDays(d, 1));
    else setFocusDate((d) => subMonths(d, 1));
  };
  const handleNext = () => {
    if (viewMode === 'day') setFocusDate((d) => addDays(d, 1));
    else setFocusDate((d) => addMonths(d, 1));
  };
  const handleToday = () => setFocusDate(new Date());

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
    const dateStr = event.data.event_date ?? event.data.entry_date;
    setSelectedDate(dateStr ? new Date(dateStr) : new Date());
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

  // Build event list for mobile: all events for the month, grouped by date
  const mobileEventList = useMemo(() => {
    const grouped: Array<{ date: Date; dateStr: string; events: ReturnType<typeof getEventsForDate> }> = [];
    days.forEach((day) => {
      const events = getEventsForDate(day);
      if (events.length > 0) {
        grouped.push({
          date: day,
          dateStr: format(day, 'yyyy-MM-dd'),
          events,
        });
      }
    });
    return grouped;
  }, [days, getEventsForDate]);

  return (
    <div className="min-w-0 overflow-x-hidden space-y-6">
      {/* Calendar Header */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 sm:gap-4">
            <Button variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={handlePrev}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <h2 className="text-base sm:text-xl font-semibold min-w-0 flex-1 text-center truncate">
              {headerTitle}
            </h2>
            <Button variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={handleNext}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" className="shrink-0" onClick={handleToday}>
              Today
            </Button>
          </div>
          <Button size="sm" className="w-full sm:w-auto shrink-0" onClick={() => { setSelectedDate(focusDate); setEditingEvent(null); setShowEventDialog(true); }}>
            <Plus className="h-4 w-4 mr-2" />
            Add Event
          </Button>
        </div>

        {/* View selector */}
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup
            type="single"
            value={viewMode}
            onValueChange={(v) => v && setViewMode(v as CalendarViewMode)}
            className="justify-start"
          >
            <ToggleGroupItem value="day" size="sm" aria-label="Day view">Day</ToggleGroupItem>
            <ToggleGroupItem value="month" size="sm" aria-label="Month view">Month</ToggleGroupItem>
          </ToggleGroup>
          {userRole === 'subcontractor' && onSelectedJobIdsChange && calendarJobOptions.length > 0 && (() => {
            const jobIds = calendarJobOptions.map((j) => j.id);
            const jobMap = new Map(calendarJobOptions.map((j) => [j.id, j]));
            const getLabel = (id: string) => {
              const j = jobMap.get(id);
              return j ? `${j.title}${j.source === 'external' ? ' (External)' : ''}` : id;
            };
            return (
              <div ref={comboboxAnchor} className="w-[280px] min-w-[280px]">
                <Combobox
                  multiple
                  value={selectedJobIds}
                  onValueChange={(newValue) => onSelectedJobIdsChange(Array.isArray(newValue) ? newValue : [])}
                  items={jobIds}
                  filter={(itemValue, query) => getLabel(itemValue).toLowerCase().includes(query.toLowerCase())}
                >
                  <ComboboxChips className="min-w-0 w-full max-w-full">
                    {selectedJobIds.map((id) => (
                      <ComboboxChip key={id} value={id}>
                        {getLabel(id)}
                      </ComboboxChip>
                    ))}
                    <ComboboxChipsInput placeholder="Filter by job..." />
                  </ComboboxChips>
                  <ComboboxContent anchor={comboboxAnchor}>
                    <ComboboxList>
                      {jobIds.map((id) => (
                        <ComboboxItem key={id} value={id}>
                          {getLabel(id)}
                        </ComboboxItem>
                      ))}
                    </ComboboxList>
                    <ComboboxEmpty>No jobs found</ComboboxEmpty>
                  </ComboboxContent>
                </Combobox>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2 sm:gap-4 text-xs sm:text-sm">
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
        {userRole === 'subcontractor' && (
          <>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-orange-100 border border-orange-200 dark:bg-orange-950 dark:border-orange-800" />
              <span className="text-muted-foreground">External job start</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-slate-100 border border-slate-200 dark:bg-slate-800 dark:border-slate-700" />
              <span className="text-muted-foreground">External time (hrs)</span>
            </div>
          </>
        )}
        {(userRole === 'builder' || userRole === 'subcontractor') && (
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-amber-100 border border-amber-200" />
            <span className="text-muted-foreground">Site Diary</span>
          </div>
        )}
      </div>

      {/* Day View */}
      {viewMode === 'day' && (
        <Card className="overflow-hidden">
          <CardContent className="p-4">
            <p className="text-sm font-medium text-muted-foreground mb-3">
              {format(focusDate, 'EEEE, d MMMM yyyy')}
            </p>
            <div className="space-y-2">
              {getEventsForDate(focusDate).length === 0 ? (
                <p className="text-muted-foreground text-sm py-4 text-center">
                  No events. Click Add Event to create one.
                </p>
              ) : (
                getEventsForDate(focusDate).map((event) => (
                  <button
                    key={`${event.type}-${event.id}`}
                    type="button"
                    className={cn(
                      'w-full text-left px-3 py-2.5 rounded-lg border text-sm transition-colors hover:opacity-90',
                      eventTypeColors[event.type]
                    )}
                    onClick={() => handleEventClick(event)}
                  >
                    <div className="flex items-center gap-2">
                      {event.time && (
                        <span className="font-medium shrink-0">{event.time.substring(0, 5)}</span>
                      )}
                      <span className="truncate">{event.title}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
            {userRole === 'builder' && onOpenSiteDiary && (
              <Button
                variant="outline"
                size="sm"
                className="mt-4 w-full"
                onClick={() => onOpenSiteDiary(focusDate)}
              >
                <ClipboardList className="h-4 w-4 mr-2" />
                Site Diary
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Month View */}
      {viewMode === 'month' && (
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {/* Day Headers */}
          <div className="grid grid-cols-7 border-b">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div
                key={day}
                className="p-2 sm:p-3 text-center text-xs sm:text-sm font-medium text-muted-foreground"
              >
                <span className="hidden sm:inline">{day}</span>
                <span className="sm:hidden">{day.charAt(0)}</span>
              </div>
            ))}
          </div>

          {/* Calendar Days */}
          <div className="grid grid-cols-7">
            {/* Padding days */}
            {paddingDays.map((_, index) => (
              <div key={`padding-${index}`} className="min-h-[48px] sm:min-h-[100px] p-1.5 sm:p-2 border-b border-r bg-muted/20" />
            ))}

            {/* Actual days */}
            {days.map((day) => {
              const events = getEventsForDate(day);
              const isCurrentMonth = isSameMonth(day, focusDate);
              const isSelected = selectedDate && isSameDay(day, selectedDate);
              const isTodayDate = isToday(day);

              return (
                <div
                  key={day.toISOString()}
                  className={cn(
                    'min-h-[48px] sm:min-h-[100px] p-1.5 sm:p-2 border-b border-r cursor-pointer transition-colors hover:bg-muted/50 min-w-0 overflow-hidden',
                    !isCurrentMonth && 'bg-muted/20 text-muted-foreground',
                    isSelected && 'bg-primary/5 ring-2 ring-primary ring-inset'
                  )}
                  onClick={() => handleDateClick(day)}
                >
                  <div className="flex items-center justify-between gap-0.5 mb-0.5 sm:mb-1">
                    <span
                      className={cn(
                        'text-xs sm:text-sm font-medium w-6 h-6 sm:w-7 sm:h-7 flex shrink-0 items-center justify-center rounded-full',
                        isTodayDate && 'bg-primary text-primary-foreground'
                      )}
                    >
                      {format(day, 'd')}
                    </span>
                    {userRole === 'builder' && onOpenSiteDiary && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5 sm:h-6 sm:w-6 shrink-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenSiteDiary(day);
                        }}
                        title="Site Diary"
                      >
                        <ClipboardList className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                      </Button>
                    )}
                  </div>

                  {/* Event indicator dots - mobile only (events shown in day box on larger screens) */}
                  {events.length > 0 && (
                    <div className="flex flex-wrap gap-0.5 justify-center mt-0.5 md:hidden">
                      {[...new Set(events.slice(0, 3).map((e) => e.type))].map((type) => (
                        <div
                          key={type}
                          className={cn(
                            'w-1.5 h-1.5 rounded-full shrink-0',
                            eventTypeDotColors[type] ?? 'bg-primary'
                          )}
                        />
                      ))}
                    </div>
                  )}

                  {/* Events - hidden on mobile, shown in list below */}
                  <div className="hidden md:block space-y-0.5 sm:space-y-1 overflow-hidden">
                    {events.slice(0, 2).map((event) => (
                      <div
                        key={`${event.type}-${event.id}`}
                        className={cn(
                          'text-[10px] sm:text-xs px-1 sm:px-1.5 py-0.5 rounded truncate border cursor-pointer hover:opacity-80',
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
                    {events.length > 2 && (
                      <div className="text-[10px] sm:text-xs text-muted-foreground pl-0.5 sm:pl-1">
                        +{events.length - 2} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
      )}

      {/* Mobile-only: Event list below calendar (month view) */}
      {viewMode === 'month' && (
      <div className="md:hidden space-y-4">
        <h3 className="text-sm font-semibold text-muted-foreground">
          Events this month
        </h3>
        {mobileEventList.length === 0 ? (
          <p className="text-muted-foreground text-sm py-4 text-center">
            No events this month. Tap a day to add one.
          </p>
        ) : (
          <div className="space-y-4">
            {mobileEventList.map(({ date, dateStr, events }) => (
              <div key={dateStr}>
                <p className="text-xs font-medium text-muted-foreground mb-2 sticky top-0 bg-background py-1">
                  {format(date, 'EEEE, d MMMM')}
                </p>
                <div className="space-y-1.5">
                  {events.map((event) => (
                    <button
                      key={`${event.type}-${event.id}`}
                      type="button"
                      className={cn(
                        'w-full text-left px-3 py-2.5 rounded-lg border text-sm transition-colors hover:opacity-90',
                        eventTypeColors[event.type]
                      )}
                      onClick={() => handleEventClick(event)}
                    >
                      <div className="flex items-center gap-2">
                        {event.time && (
                          <span className="font-medium shrink-0">
                            {event.time.substring(0, 5)}
                          </span>
                        )}
                        <span className="truncate">{event.title}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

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
