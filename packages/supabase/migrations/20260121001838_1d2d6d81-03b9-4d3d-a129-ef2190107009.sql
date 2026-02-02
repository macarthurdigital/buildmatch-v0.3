-- Make job-attachments bucket public so all authenticated users can view job images
UPDATE storage.buckets 
SET public = true 
WHERE id = 'job-attachments';

-- Also make milestone-photos bucket public for viewing (subcontractors need to see approved milestones)
UPDATE storage.buckets 
SET public = true 
WHERE id = 'milestone-photos';