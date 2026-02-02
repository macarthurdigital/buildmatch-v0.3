import { useState } from 'react';
import { FileText, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface TimesheetLinkProps {
  timesheetUrl: string;
}

export function TimesheetLink({ timesheetUrl }: TimesheetLinkProps) {
  const [loading, setLoading] = useState(false);

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // The timesheet_url might be stored as just the path or as a full URL
      let bucket = 'swms-documents';
      let path = timesheetUrl;

      // Check if it's a full Supabase URL
      const urlParts = timesheetUrl.match(/\/storage\/v1\/object\/public\/([^\/]+)\/(.+)$/);
      if (urlParts) {
        bucket = urlParts[1];
        path = urlParts[2];
      } else if (timesheetUrl.startsWith('http')) {
        // If it's an external URL, just open it
        window.open(timesheetUrl, '_blank');
        return;
      }

      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(decodeURIComponent(path), 3600);

      if (error) throw error;

      if (data?.signedUrl) {
        window.open(data.signedUrl, '_blank');
      }
    } catch (error) {
      console.error('Error generating signed URL:', error);
      toast.error('Unable to open timesheet. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className="text-sm text-primary hover:underline flex items-center gap-1 mt-1 disabled:opacity-50"
    >
      {loading ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : (
        <FileText className="h-3 w-3" />
      )}
      View Timesheet
    </button>
  );
}
