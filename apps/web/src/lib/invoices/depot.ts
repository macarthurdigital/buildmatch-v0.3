/**
 * Server-only: ensure a file appears in the job document depot for the given owner types.
 * Used by Stripe invoice flow (builder + subcontractor) and any future server-side depot uploads.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

const INVOICES_FOLDER_NAME = "Invoices & Payments";

export type DepotOwnerType = "builder" | "subcontractor";

export interface EnsureDepotFileParams {
  jobId: string;
  folderName?: string;
  fileUrl: string;
  fileName: string;
  uploadedByProfileId: string;
  ownerTypes: DepotOwnerType[];
  /** Optional: profile id for creating subcontractor folder (defaults to uploadedByProfileId) */
  subFolderCreatedBy?: string;
}

/**
 * Resolves or creates the depot folder for the job and owner type, then inserts
 * one job_depot_files row per owner type (same url/name) so each side sees the file.
 * Skips insert if a file with this url already exists in that folder for that owner_type.
 */
export async function ensureDepotFileForJob(
  admin: SupabaseClient,
  params: EnsureDepotFileParams
): Promise<void> {
  const {
    jobId,
    folderName = INVOICES_FOLDER_NAME,
    fileUrl,
    fileName,
    uploadedByProfileId,
    ownerTypes,
    subFolderCreatedBy,
  } = params;

  const subCreatedBy = subFolderCreatedBy ?? uploadedByProfileId;

  for (const ownerType of ownerTypes) {
    const folderCreatedBy = ownerType === "builder" ? uploadedByProfileId : subCreatedBy;

    // Get or create folder
    const { data: existingFolder } = await admin
      .from("job_depot_folders")
      .select("id")
      .eq("job_id", jobId)
      .eq("owner_type", ownerType)
      .eq("name", folderName)
      .is("parent_folder_id", null)
      .limit(1)
      .maybeSingle();

    let folderId: string;
    if (existingFolder?.id) {
      folderId = existingFolder.id;
    } else {
      const { data: inserted, error: insertFolderError } = await admin
        .from("job_depot_folders")
        .insert({
          job_id: jobId,
          name: folderName,
          parent_folder_id: null,
          created_by: folderCreatedBy,
          owner_type: ownerType,
        })
        .select("id")
        .single();
      if (insertFolderError) throw new Error(`Failed to create depot folder: ${insertFolderError.message}`);
      folderId = inserted!.id;
    }

    // Avoid duplicate file row
    const { data: existingFile } = await admin
      .from("job_depot_files")
      .select("id")
      .eq("job_id", jobId)
      .eq("folder_id", folderId)
      .eq("url", fileUrl)
      .eq("owner_type", ownerType)
      .maybeSingle();

    if (existingFile) continue;

    const { error: fileError } = await admin.from("job_depot_files").insert({
      job_id: jobId,
      folder_id: folderId,
      name: fileName,
      url: fileUrl,
      uploaded_by: uploadedByProfileId,
      owner_type: ownerType,
    });

    if (fileError) throw new Error(`Failed to insert depot file: ${fileError.message}`);
  }
}
