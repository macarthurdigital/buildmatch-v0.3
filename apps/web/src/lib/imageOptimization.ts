/**
 * Client-side image optimization for profile logos / avatars.
 * Keeps uploads lightweight for avatar and invoice use.
 */

import imageCompression from "browser-image-compression";

const DEFAULT_MAX_DIMENSION = 512;
const DEFAULT_MAX_SIZE_MB = 0.2; // 200KB
const DEFAULT_INITIAL_QUALITY = 0.85;

export interface ProfileImageOptimizationOptions {
	/** Max width or height in pixels (default 512) */
	maxWidthOrHeight?: number;
	/** Max file size in MB (default 0.2 = 200KB) */
	maxSizeMB?: number;
	/** Initial compression quality 0–1 (default 0.85) */
	initialQuality?: number;
	/** Use web worker for compression (default true) */
	useWebWorker?: boolean;
}

/**
 * Resizes and compresses an image file for profile/logo use.
 * Returns a new File suitable for upload to storage.
 */
export async function optimizeProfileImage(
	file: File,
	options: ProfileImageOptimizationOptions = {},
): Promise<File> {
	const {
		maxWidthOrHeight = DEFAULT_MAX_DIMENSION,
		maxSizeMB = DEFAULT_MAX_SIZE_MB,
		initialQuality = DEFAULT_INITIAL_QUALITY,
		useWebWorker = true,
	} = options;

	const compressed = await imageCompression(file, {
		maxSizeMB,
		maxWidthOrHeight,
		initialQuality,
		useWebWorker,
	});

	// imageCompression can return Blob; ensure we return a File for Supabase upload
	if (compressed instanceof File) {
		return compressed;
	}
	const ext = file.name.split(".").pop() ?? "jpg";
	const name = file.name.replace(/\.[^.]+$/, "") || "logo";
	return new File([compressed], `${name}.${ext}`, {
		type: compressed.type || file.type,
		lastModified: Date.now(),
	});
}
