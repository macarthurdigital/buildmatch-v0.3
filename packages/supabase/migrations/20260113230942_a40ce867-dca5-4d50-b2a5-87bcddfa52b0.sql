-- Add 'work_complete' and 'disputed' statuses to job_milestones
-- Update the status column to support the full workflow

-- First, let's ensure the status column can hold the new statuses
-- The current statuses are: pending, requested, approved, paid
-- New workflow: pending → work_complete → approved/disputed → paid

COMMENT ON COLUMN public.job_milestones.status IS 'Milestone status: pending (awaiting work), work_complete (sub marked complete, awaiting approval), approved (builder approved), disputed (builder disputed), paid (payment released)';