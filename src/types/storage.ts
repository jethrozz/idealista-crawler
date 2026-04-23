export interface QiniuConfig {
  enabled: boolean;
  accessKey: string;
  secretKey: string;
  bucket: string;
  domain: string;
}

/**
 * Check if Qiniu upload is enabled
 */
export function isQiniuEnabled(): boolean {
  return process.env.QINIU_ENABLED === 'true';
}

export function loadQiniuConfig(): QiniuConfig {
  const enabled = isQiniuEnabled();
  const accessKey = process.env.QINIU_ACCESS_KEY || '';
  const secretKey = process.env.QINIU_SECRET_KEY || '';
  const bucket = process.env.QINIU_BUCKET || '';
  const domain = process.env.QINIU_DOMAIN || '';

  // If not enabled, return config with empty values (no validation needed)
  if (!enabled) {
    return {
      enabled: false,
      accessKey,
      secretKey,
      bucket,
      domain,
    };
  }

  // Validate required fields when enabled
  if (!accessKey) {
    throw new Error('QINIU_ACCESS_KEY is required when QINIU_ENABLED=true');
  }
  if (!secretKey) {
    throw new Error('QINIU_SECRET_KEY is required');
  }
  if (!bucket) {
    throw new Error('QINIU_BUCKET is required');
  }
  if (!domain) {
    throw new Error('QINIU_DOMAIN is required');
  }

  // Validate domain format (must be valid URL)
  try {
    new URL(domain);
  } catch {
    throw new Error('QINIU_DOMAIN must be a valid URL');
  }

  // Remove trailing slash from domain if present
  const normalizedDomain = domain.endsWith('/') ? domain.slice(0, -1) : domain;

  return {
    enabled: true,
    accessKey,
    secretKey,
    bucket,
    domain: normalizedDomain,
  };
}