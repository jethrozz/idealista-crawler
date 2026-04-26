import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import http from 'http';
import moment from 'moment';
import { logger } from '../utils/logger';
import { MeituConfig } from './watermark-config';

const MEITU_SUBMIT_URL = 'https://openapi.meitu.com/api/v1/sdk/sync/push';
const MEITU_STATUS_URL = 'https://openapi.meitu.com/api/v1/sdk/status';
const MEITU_TASK = '/v1/AI_Remove2/477119';
const MEITU_TASK_TYPE = 'formula';

const BasicDateFormat = 'YYYYMMDD\\THHmmss\\Z';
const Algorithm = 'SDK-HMAC-SHA256';
const HeaderXDate = 'X-Sdk-Date';
const HeaderHost = 'Host';
const HeaderAuthorization = 'Authorization';
const HeaderContentSha256 = 'X-Sdk-Content-Sha256';

/**
 * Meitu API Signer - matches the JavaScript SDK signature algorithm
 */
class Signer {
  Key: string;
  Secret: string;

  constructor(key: string, secret: string) {
    this.Key = key;
    this.Secret = secret;
  }

  signStringToSign(stringToSign: string, signingKey: string): string {
    const hmac = crypto.createHmac('sha256', signingKey);
    hmac.update(stringToSign);
    return hmac.digest('hex');
  }

  authHeaderValue(signature: string, accessKey: string, signedHeaders: string[]): string {
    const signedHeadersStr = signedHeaders.join(';');
    const headerValue = `${Algorithm} Access=${accessKey}, SignedHeaders=${signedHeadersStr}, Signature=${signature}`;
    const encodedValue = Buffer.from(headerValue).toString('base64');
    return `Bearer ${encodedValue}`;
  }

  canonicalRequest(method: string, url: string, headers: Record<string, string>, body: string, signedHeaders: string[]): string {
    const parsedURL = new URL(url);
    const canonicalURI = this.canonicalURI(parsedURL.pathname);
    parsedURL.searchParams.sort();
    const canonicalQueryString = parsedURL.searchParams.toString();
    const canonicalHeaders = this.canonicalHeaders(headers, signedHeaders);
    const signedHeadersStr = signedHeaders.join(';');
    const hexencode = (HeaderContentSha256 in headers && headers[HeaderContentSha256] !== '')
      ? headers[HeaderContentSha256]
      : crypto.createHash('sha256').update(body).digest('hex');
    return `${method}\n${canonicalURI}\n${canonicalQueryString}\n${canonicalHeaders}\n${signedHeadersStr}\n${hexencode}`;
  }

  canonicalURI(pathname: string): string {
    if (pathname.length === 0 || !pathname.endsWith('/')) {
      pathname += '/';
    }
    return pathname;
  }

  canonicalHeaders(headers: Record<string, string>, signedHeaders: string[]): string {
    const lowheaders: Record<string, string> = {};
    for (const [key, value] of Object.entries(headers)) {
      lowheaders[key.toLowerCase()] = value.trim();
    }
    const a = signedHeaders.map(key => `${key}:${lowheaders[key]}`);
    return a.join('\n');
  }

  signedHeaders(headers: Record<string, string>): string[] {
    const signedHeaders = Object.keys(headers).map(header => header.toLowerCase());
    signedHeaders.sort();
    return signedHeaders;
  }

  sign(url: string, method: string, headers: Record<string, string>, body: string): http.RequestOptions {
    const dt = headers[HeaderXDate] || '';
    let t: string;
    if (!dt) {
      t = moment().utc().format(BasicDateFormat);
      headers[HeaderXDate] = t;
    } else {
      t = moment(dt, BasicDateFormat).utc().format(BasicDateFormat);
    }

    const signedHeaders = this.signedHeaders(headers);
    const canonicalRequest = this.canonicalRequest(method, url, headers, body, signedHeaders);
    const stringToSign = this.stringToSign(canonicalRequest, headers[HeaderXDate]);
    const signature = this.signStringToSign(stringToSign, this.Secret);
    headers[HeaderAuthorization] = this.authHeaderValue(signature, this.Key, signedHeaders);

    const parsedURL = new URL(url);
    return {
      method: method,
      hostname: parsedURL.hostname,
      path: parsedURL.pathname + parsedURL.search,
      port: parsedURL.port,
      headers: headers,
    };
  }

  stringToSign(canonicalRequest: string, timeFormat: string): string {
    const hash = crypto.createHash('sha256').update(canonicalRequest).digest('hex');
    return `${Algorithm}\n${timeFormat}\n${hash}`;
  }
}

/**
 * Read image file as base64 string
 */
function imageToBase64(imagePath: string): string {
  const buffer = fs.readFileSync(imagePath);
  return buffer.toString('base64');
}

/**
 * Submit watermark removal task to Meitu API
 */
async function submitMeituTask(
  imageBase64: string,
  maskBase64: string,
  config: MeituConfig
): Promise<string> {
  const signer = new Signer(config.apiKey, config.apiSecret);

  const body = JSON.stringify({
    init_images: [
      {
        profile: {
          media_profiles: {
            media_data_type: 'jpg',
          },
          version: 'v1',
        },
        url: imageBase64,
      },
      {
        profile: {
          media_profiles: {
            media_data_type: 'jpg',
          },
          version: 'v1',
        },
        url: maskBase64,
      },
    ],
    params: '{"parameter": {"rsp_media_type":"url","text_remove_param":{"is_text":false,"is_translucent_watermark":false}}}',
    task: MEITU_TASK,
    task_type: MEITU_TASK_TYPE,
  });

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    [HeaderHost]: new URL(MEITU_SUBMIT_URL).host,
  };

  const requestOptions = signer.sign(MEITU_SUBMIT_URL, 'POST', headers, body);

  logger.info('Submitting Meitu task', { task: MEITU_TASK, imageLength: imageBase64.length, maskLength: maskBase64.length });

  return new Promise((resolve, reject) => {
    const req = http.request(requestOptions, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode !== 200) {
          reject(new Error(`Meitu submit error: ${res.statusCode} - ${data}`));
          return;
        }
        try {
          const json = JSON.parse(data);
          if (json.code !== 0 || !json.data?.task_id) {
            reject(new Error(`Meitu submit failed: ${data}`));
            return;
          }
          logger.info('Meitu task submitted', { taskId: json.data.task_id });
          resolve(json.data.task_id);
        } catch (e) {
          reject(new Error(`Failed to parse Meitu response: ${data}`));
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(config.submitTimeout, () => { req.destroy(); reject(new Error('Meitu submit timeout')); });
    req.write(body);
    req.end();
  });
}

/**
 * Poll Meitu task status until completion
 */
async function pollMeituTaskStatus(
  taskId: string,
  config: MeituConfig
): Promise<string> {
  const signer = new Signer(config.apiKey, config.apiSecret);
  const url = `${MEITU_STATUS_URL}?task_id=${taskId}`;

  const headers: Record<string, string> = {
    [HeaderHost]: new URL(MEITU_STATUS_URL).host,
  };

  for (let attempt = 0; attempt < config.pollMaxAttempts; attempt++) {
    const requestOptions = signer.sign(url, 'GET', headers, '');

    try {
      const result = await new Promise<string>((resolve, reject) => {
        const req = http.request(requestOptions, (res) => {
          let data = '';
          res.on('data', chunk => { data += chunk; });
          res.on('end', () => {
            if (res.statusCode !== 200) {
              reject(new Error(`Meitu status error: ${res.statusCode} - ${data}`));
              return;
            }
            try {
              const json = JSON.parse(data);
              if (json.code === 0 && json.data) {
                const resultUrl = json.data.result || json.data.media_url;
                if (resultUrl) {
                  resolve(resultUrl);
                  return;
                }
              }
              if (json.code === 0 || json.code === 1001) {
                reject(new Error('RETRY'));
                return;
              }
              reject(new Error(`Meitu task failed: ${data}`));
            } catch (e) {
              reject(new Error(`Failed to parse Meitu status: ${data}`));
            }
          });
        });
        req.on('error', reject);
        req.setTimeout(10000, () => { req.destroy(); reject(new Error('Status poll timeout')); });
        req.end();
      });
      return result;
    } catch (e) {
      if (e instanceof Error && e.message === 'RETRY') {
        logger.info('Meitu task status', { taskId, attempt, status: 'processing' });
        await new Promise(r => setTimeout(r, config.pollInterval));
        continue;
      }
      logger.warn('Meitu status poll failed, retrying', { attempt, error: String(e) });
      await new Promise(r => setTimeout(r, config.pollInterval));
    }
  }

  throw new Error(`Meitu task timed out after ${config.pollMaxAttempts} attempts`);
}

/**
 * Remove watermark using Meitu AI Smart Remove 2.0 API
 * Both images sent as base64
 */
export async function removeWatermarkWithMeitu(
  imagePath: string,
  outputPath: string,
  _watermarkUrls: string[],
  config: MeituConfig
): Promise<void> {
  const watermarkPath = path.join(process.cwd(), 'idealista-watermark1.png');
  logger.info('Starting Meitu watermark removal', { imagePath, watermarkPath });

  // Read images as base64
  if (!fs.existsSync(watermarkPath)) {
    throw new Error(`Watermark image not found: ${watermarkPath}`);
  }
  const maskBase64 = imageToBase64(watermarkPath);
  const imageBase64 = imageToBase64(imagePath);
  logger.info('Images loaded as base64', { imageLength: imageBase64.length, maskLength: maskBase64.length });

  // Submit task
  const taskId = await submitMeituTask(imageBase64, maskBase64, config);

  // Poll for result
  logger.info('Polling for result', { taskId });
  const resultUrl = await pollMeituTaskStatus(taskId, config);

  // Download result image
  logger.info('Downloading result image', { url: resultUrl });
  const imageResponse = await fetch(resultUrl, {
    signal: AbortSignal.timeout(30000),
  });

  if (!imageResponse.ok) {
    throw new Error(`Failed to download result image: ${imageResponse.status}`);
  }

  const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());

  // Ensure output directory exists
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, imageBuffer);

  logger.info('Meitu watermark removal complete', { outputPath });
}
