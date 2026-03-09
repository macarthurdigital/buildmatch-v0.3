export type ProjectInvoiceUploadMode = 'builder' | 'subcontractor';

interface BuildProjectInvoicePathParams {
  fileExt: string;
  projectId: string;
  uploadMode: ProjectInvoiceUploadMode;
  actorProfileId: string;
  actorUserId?: string | null;
  isTemp?: boolean;
}

function createProjectInvoiceFileName(fileExt: string) {
  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).slice(2, 8);

  return `${timestamp}-${randomSuffix}.${fileExt}`;
}

function getSubcontractorOwnerSegment({
  actorProfileId,
  actorUserId,
}: Pick<BuildProjectInvoicePathParams, 'actorProfileId' | 'actorUserId'>) {
  return actorUserId || actorProfileId;
}

export function buildProjectInvoiceStoragePath({
  fileExt,
  projectId,
  uploadMode,
  actorProfileId,
  actorUserId,
  isTemp = false,
}: BuildProjectInvoicePathParams) {
  const fileName = createProjectInvoiceFileName(fileExt);

  if (uploadMode === 'builder') {
    return isTemp
      ? `${projectId}/ocr-temp/${fileName}`
      : `${projectId}/${actorProfileId}/${fileName}`;
  }

  const ownerSegment = getSubcontractorOwnerSegment({
    actorProfileId,
    actorUserId,
  });

  return isTemp
    ? `${projectId}/${ownerSegment}/ocr-temp/${fileName}`
    : `${projectId}/${ownerSegment}/${fileName}`;
}
