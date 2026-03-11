"use client";

import { Plus, Share2 } from "lucide-react";
import { useCallback, useState } from "react";
import CalendarView from "@/components/calendar/CalendarView";
import ShareSubSiteDiaryDialog from "@/components/calendar/ShareSubSiteDiaryDialog";
import SubSiteDiaryDialog from "@/components/calendar/SubSiteDiaryDialog";
import FeatureGate from "@/components/portal/FeatureGate";
import { Button } from "@/components/ui/button";

export default function SubcontractorCalendarPage() {
	const [showSiteDiary, setShowSiteDiary] = useState(false);
	const [siteDiaryDate, setSiteDiaryDate] = useState<Date>(new Date());
	const [calendarKey, setCalendarKey] = useState(0);
	const [showShareDialog, setShowShareDialog] = useState(false);

	const handleOpenSiteDiary = useCallback((date: Date) => {
		setSiteDiaryDate(date);
		setShowSiteDiary(true);
	}, []);

	const handleSiteDiarySaved = useCallback(() => {
		setCalendarKey((prev) => prev + 1);
	}, []);

	return (
		<FeatureGate feature="calendar">
			<div className="space-y-6">
				<div className="flex items-center justify-between">
					<div>
						<h1 className="font-bold text-2xl">Calendar</h1>
						<p className="text-muted-foreground">
							View your job schedules and site visits
						</p>
					</div>
					<div className="flex gap-2">
						<Button onClick={() => handleOpenSiteDiary(new Date())}>
							<Plus className="mr-2 h-4 w-4" />
							Site Diary
						</Button>
						<Button onClick={() => setShowShareDialog(true)} variant="outline">
							<Share2 className="mr-2 h-4 w-4" />
							Share Site Diary
						</Button>
					</div>
				</div>

				<CalendarView
					key={calendarKey}
					userRole="subcontractor"
					onOpenSiteDiary={handleOpenSiteDiary}
				/>

				<SubSiteDiaryDialog
					open={showSiteDiary}
					onOpenChange={setShowSiteDiary}
					date={siteDiaryDate}
					onSaved={handleSiteDiarySaved}
				/>

				<ShareSubSiteDiaryDialog
					open={showShareDialog}
					onOpenChange={setShowShareDialog}
				/>
			</div>
		</FeatureGate>
	);
}
