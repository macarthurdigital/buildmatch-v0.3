'use client';
import CalendarView from '@/components/calendar/CalendarView';
import { useState } from 'react';

export default function SubcontractorCalendar() {
  const [selectedJobIds, setSelectedJobIds] = useState<string[]>([]);

  return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Calendar</h1>
          <p className="text-muted-foreground">
            View site visits, job schedules, and manage your calendar
          </p>
        </div>

        <CalendarView
          userRole="subcontractor"
          selectedJobIds={selectedJobIds}
          onSelectedJobIdsChange={setSelectedJobIds}
        />
      </div>
  );
}
