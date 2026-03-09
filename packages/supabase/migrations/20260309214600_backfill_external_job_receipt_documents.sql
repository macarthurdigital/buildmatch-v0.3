INSERT INTO public.external_job_documents (
  external_job_id,
  external_time_log_id,
  subcontractor_id,
  name,
  url,
  category,
  created_at
)
SELECT
  time_log.external_job_id,
  time_log.id,
  time_log.subcontractor_id,
  format('Timesheet %s - Receipt %s', time_log.work_date, attachment.ordinality),
  attachment.url,
  'receipt',
  time_log.created_at
FROM public.external_time_logs AS time_log
CROSS JOIN LATERAL unnest(COALESCE(time_log.attachment_urls, '{}'::text[])) WITH ORDINALITY AS attachment(url, ordinality)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.external_job_documents AS existing_doc
  WHERE existing_doc.external_time_log_id = time_log.id
    AND existing_doc.url = attachment.url
    AND existing_doc.category = 'receipt'
);
