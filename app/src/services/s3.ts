import {
  S3Client,
  HeadObjectCommand,
  GetObjectCommand,
  type HeadObjectCommandOutput,
  type GetObjectCommandOutput,
} from '@aws-sdk/client-s3';
import { config } from '../config.js';

const s3 = new S3Client({
  endpoint: config.s3Endpoint,
  region: config.s3Region,
  credentials: {
    accessKeyId: config.s3AccessKey,
    secretAccessKey: config.s3SecretKey,
  },
  forcePathStyle: config.s3ForcePathStyle,
  maxAttempts: 2,
  requestHandler: {
    requestTimeout: config.requestTimeoutMs,
    connectionTimeout: 5000,
  },
});

export class S3NotFoundError extends Error {
  constructor(key: string) {
    super(`Object not found: ${key}`);
    this.name = 'S3NotFoundError';
  }
}

export class S3AccessDeniedError extends Error {
  constructor(key: string) {
    super(`Access denied: ${key}`);
    this.name = 'S3AccessDeniedError';
  }
}

export class S3TimeoutError extends Error {
  constructor(key: string) {
    super(`Timeout reading: ${key}`);
    this.name = 'S3TimeoutError';
  }
}

interface S3LikeError {
  Code?: string;
  name?: string;
  message?: string;
  $metadata?: {
    httpStatusCode?: number;
  };
}

function mapS3Error(err: unknown, key: string): never {
  if (err instanceof Error) {
    const s3Err = err as S3LikeError;
    const code = s3Err.Code ?? s3Err.name ?? err.name;
    const status = s3Err.$metadata?.httpStatusCode;
    const message = s3Err.message ?? err.message;
    const lowerMessage = message.toLowerCase();

    if (code === 'NoSuchBucket') throw err;
    if (code === 'NoSuchKey' || code === 'NotFound' || code === '404' || status === 404) {
      throw new S3NotFoundError(key);
    }
    if (code === 'AccessDenied' || code === 'Forbidden' || code === '403' || status === 403) {
      throw new S3AccessDeniedError(key);
    }

    if (
      code === 'AbortError' ||
      code === 'TimeoutError' ||
      code === 'RequestTimeout' ||
      status === 408 ||
      lowerMessage.includes('timeout')
    ) {
      throw new S3TimeoutError(key);
    }
  }
  throw err;
}

export async function headObject(key: string, signal?: AbortSignal): Promise<HeadObjectCommandOutput> {
  try {
    return await s3.send(
      new HeadObjectCommand({ Bucket: config.s3Bucket, Key: key }),
      { abortSignal: signal ? AbortSignal.any([signal, AbortSignal.timeout(config.headTimeoutMs)]) : AbortSignal.timeout(config.headTimeoutMs) }
    );
  } catch (err) {
    mapS3Error(err, key);
  }
}

export interface GetObjectOptions {
  rangeHeader?: string;
  ifMatch?: string;
  signal?: AbortSignal;
}

export async function getObject(
  key: string,
  opts: GetObjectOptions = {}
): Promise<GetObjectCommandOutput> {
  const params: { Bucket: string; Key: string; Range?: string; IfMatch?: string } = {
    Bucket: config.s3Bucket,
    Key: key,
  };

  if (opts.rangeHeader) {
    params.Range = opts.rangeHeader;
  }

  if (opts.ifMatch) params.IfMatch = opts.ifMatch;
  try {
    return await s3.send(
      new GetObjectCommand(params),
      { abortSignal: opts.signal ?? AbortSignal.timeout(config.streamTimeoutMs) }
    );
  } catch (err) {
    mapS3Error(err, key);
  }
}
