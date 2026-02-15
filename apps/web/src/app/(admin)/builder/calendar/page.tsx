'use client'
import { useState, useCallback } from 'react';
import { Share2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import FeatureGate from '@/components/portal/FeatureGate';
import CalendarView from '@/components/calendar/CalendarView';
import SiteDiaryDialog from '@/components/calendar/SiteDiaryDialog';
import ShareSiteDiaryDialog from '@/components/calendar/ShareSiteDiaryDialog';

export default function BuilderCalendar() {
  const [showSiteDiary, setShowSiteDiary] = useState(false);
  const [siteDiaryDate, setSiteDiaryDate] = useState<Date>(new Date());
  const [calendarKey, setCalendarKey] = useState(0);
  const [showShareDialog, setShowShareDialog] = useState(false);

  const handleOpenSiteDiary = (date: Date) => {
    setSiteDiaryDate(date);
    setShowSiteDiary(true);
  };

  const handleSiteDiarySaved = useCallback(() => {
    // Force calendar to refetch by changing key
    setCalendarKey(prev => prev + 1);
  }, []);

  return (
    <FeatureGate feature="calendar">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Calendar</h1>
            <p className="text-muted-foreground">
              View site visits, job schedules, and manage your calendar
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => handleOpenSiteDiary(new Date())}>
              <Plus className="h-4 w-4 mr-2" />
              Site Diary
            </Button>
            <Button onClick={() => setShowShareDialog(true)} variant="outline">
              <Share2 className="h-4 w-4 mr-2" />
              Share Site Diary
            </Button>
          </div>
        </div>

        <CalendarView 
          key={calendarKey}
          userRole="builder" 
          onOpenSiteDiary={handleOpenSiteDiary}
        />

        <SiteDiaryDialog
          open={showSiteDiary}
          onOpenChange={setShowSiteDiary}
          date={siteDiaryDate}
          onSaved={handleSiteDiarySaved}
        />

        <ShareSiteDiaryDialog
          open={showShareDialog}
          onOpenChange={setShowShareDialog}
        />
      </div>
    </FeatureGate>
  );
}
