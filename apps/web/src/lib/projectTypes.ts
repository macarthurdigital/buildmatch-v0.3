export interface ProjectDocument {
  id: string;
  name: string;
  url: string;
  type: 'plan' | 'schedule' | 'photo' | 'receipt';
  uploaded_at: string;
  version?: number;
  supersedes_id?: string | null;
  is_current?: boolean;
}

export interface BuilderProject {
  id: string;
  builder_id: string;
  name: string;
  address: string;
  suburb: string;
  state: string;
  site_access_details: string | null;
  plans: ProjectDocument[];
  schedules: ProjectDocument[];
  photos: ProjectDocument[];
  receipts: ProjectDocument[];
  status: 'active' | 'completed' | 'archived';
  budget?: number | null;
  created_at: string;
  updated_at: string;
}

export type ProjectStatus = 'active' | 'completed' | 'archived';
