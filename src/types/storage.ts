export interface QiniuConfig {
  accessKey: string;
  secretKey: string;
  bucket: string;
  domain: string;
}

export function loadQiniuConfig(): QiniuConfig {
  const accessKey = process.env.QINIU_ACCESS_KEY;
  const secretKey = process.env.QINIU_SECRET_KEY;
  const bucket = process.env.QINIU_BUCKET;
  const domain = process.env.QINIU_DOMAIN;

  // Validate required fields
  if (!accessKey) {
    throw new Error('QINIU_ACCESS_KEY is required');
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
    accessKey,
    secretKey,
    bucket,
    domain: normalizedDomain,
  };
}