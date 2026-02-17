/**
 * File validation utilities for secure file uploads
 */

export const FILE_VALIDATION_CONFIG = {
  // Image files (for job photos, milestone photos, etc.)
  images: {
    allowedTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
    maxSize: 25 * 1024 * 1024, // 25MB
    extensions: ['.jpg', '.jpeg', '.png', '.webp', '.gif'],
  },
  // Document files (for SWMS, timesheets, etc.)
  documents: {
    allowedTypes: [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    maxSize: 25 * 1024 * 1024, // 25MB
    extensions: ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.gif', '.doc', '.docx'],
  },
  // Any attachments (more permissive, for messages)
  attachments: {
    allowedTypes: [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
      'text/csv',
    ],
    maxSize: 25 * 1024 * 1024, // 25MB
    extensions: ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.txt', '.csv'],
  },
};

export type FileValidationCategory = keyof typeof FILE_VALIDATION_CONFIG;

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validates a single file against specified category rules
 */
export function validateFile(
  file: File,
  category: FileValidationCategory
): FileValidationResult {
  const config = FILE_VALIDATION_CONFIG[category];
  
  // Check file size
  if (file.size > config.maxSize) {
    const maxMB = config.maxSize / (1024 * 1024);
    return {
      valid: false,
      error: `${file.name} exceeds the ${maxMB}MB size limit`,
    };
  }
  
  // Check file type (MIME type)
  if (!config.allowedTypes.includes(file.type)) {
    const allowedExtensions = config.extensions.join(', ');
    return {
      valid: false,
      error: `${file.name} has an unsupported file type. Allowed: ${allowedExtensions}`,
    };
  }
  
  // Check file extension
  const extension = `.${file.name.split('.').pop()?.toLowerCase()}`;
  if (!config.extensions.includes(extension)) {
    return {
      valid: false,
      error: `${file.name} has an invalid extension. Allowed: ${config.extensions.join(', ')}`,
    };
  }
  
  return { valid: true };
}

/**
 * Validates multiple files against specified category rules
 */
export function validateFiles(
  files: File[],
  category: FileValidationCategory,
  maxCount?: number
): FileValidationResult {
  // Check file count
  if (maxCount && files.length > maxCount) {
    return {
      valid: false,
      error: `Maximum ${maxCount} files allowed`,
    };
  }
  
  // Validate each file
  for (const file of files) {
    const result = validateFile(file, category);
    if (!result.valid) {
      return result;
    }
  }
  
  return { valid: true };
}

/**
 * Returns human-readable file type description for a category
 */
export function getFileTypeDescription(category: FileValidationCategory): string {
  const config = FILE_VALIDATION_CONFIG[category];
  const maxMB = config.maxSize / (1024 * 1024);
  return `Max ${maxMB}MB. Allowed: ${config.extensions.join(', ')}`;
}
