'use client'
import { useState, useCallback } from 'react';
import { Share2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import FeatureGate from '@/components/portal/FeatureGate';
import CalendarView from '@/components/calendar/CalendarView';
import SiteDiaryDialog from '@/components/calendar/SiteDiaryDialog';
import ShareSiteDiaryDialog from '@/components/calendar/ShareSiteDiaryDialog';
import { useFeatureAccess } from '@/hooks/useFeatureAccess';

export default function BuilderCalendar() {
  const { canCreate: canManageSiteDiary } = useFeatureAccess('site_diary');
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
        <div>
          <h1 className="text-2xl font-bold">Calendar</h1>
          <p className="text-muted-foreground">
            View site visits, job schedules, and manage your calendar
          </p>
        </div>

        <FeatureGate feature="site_diary">
          <div className="flex flex-col gap-2 sm:flex-row sm:gap-2">
            <Button onClick={() => handleOpenSiteDiary(new Date())}>
              <Plus className="h-4 w-4 mr-2" />
              Site Diary
            </Button>
            <Button onClick={() => setShowShareDialog(true)} variant="outline">
              <Share2 className="h-4 w-4 mr-2" />
              Share Site Diary
            </Button>
          </div>
        </FeatureGate>

        <CalendarView 
          key={calendarKey}
          userRole="builder" 
          onOpenSiteDiary={canManageSiteDiary ? handleOpenSiteDiary : undefined}
        />

        {canManageSiteDiary && (
          <SiteDiaryDialog
            open={showSiteDiary}
            onOpenChange={setShowSiteDiary}
            date={siteDiaryDate}
            onSaved={handleSiteDiarySaved}
          />
        )}

        {canManageSiteDiary && (
          <ShareSiteDiaryDialog
            open={showShareDialog}
            onOpenChange={setShowShareDialog}
          />
        )}
      </div>
    </FeatureGate>
  );
}
