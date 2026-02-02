import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Hook to generate signed URLs for private storage buckets
 * @param storageUrl - The public URL from storage (contains bucket info)
 * @param expiresIn - Expiration time in seconds (default: 1 hour)
 */
export function useSignedUrl(storageUrl: string | null | undefined, expiresIn: number = 3600) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!storageUrl) {
      setSignedUrl(null);
      return;
    }

    const generateSignedUrl = async () => {
      setLoading(true);
      setError(null);
      
      try {
        // Extract bucket and path from the public URL
        // URL format: https://{project}.supabase.co/storage/v1/object/public/{bucket}/{path}
        const urlParts = storageUrl.match(/\/storage\/v1\/object\/public\/([^\/]+)\/(.+)$/);
        
        if (!urlParts) {
          // If URL doesn't match expected format, it might be an external URL
          setSignedUrl(storageUrl);
          return;
        }

        const [, bucket, path] = urlParts;
        
        const { data, error: signError } = await supabase.storage
          .from(bucket)
          .createSignedUrl(decodeURIComponent(path), expiresIn);

        if (signError) throw signError;
        
        setSignedUrl(data?.signedUrl || null);
      } catch (err) {
        setError(err as Error);
        // Fallback to original URL on error
        setSignedUrl(storageUrl);
      } finally {
        setLoading(false);
      }
    };

    generateSignedUrl();
  }, [storageUrl, expiresIn]);

  return { signedUrl, loading, error };
}

/**
 * Utility function to generate signed URLs for multiple files
 * @param storageUrls - Array of public URLs from storage
 * @param expiresIn - Expiration time in seconds (default: 1 hour)
 */
export async function getSignedUrls(
  storageUrls: string[],
  expiresIn: number = 3600
): Promise<string[]> {
  if (!storageUrls || storageUrls.length === 0) return [];

  const signedUrls = await Promise.all(
    storageUrls.map(async (url) => {
      try {
        // Extract bucket and path from the public URL
        const urlParts = url.match(/\/storage\/v1\/object\/public\/([^\/]+)\/(.+)$/);
        
        if (!urlParts) {
          // If URL doesn't match expected format, return original
          return url;
        }

        const [, bucket, path] = urlParts;
        
        const { data, error } = await supabase.storage
          .from(bucket)
          .createSignedUrl(decodeURIComponent(path), expiresIn);

        if (error) throw error;
        
        return data?.signedUrl || url;
      } catch {
        // Fallback to original URL on error
        return url;
      }
    })
  );

  return signedUrls;
}
