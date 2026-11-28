export interface Config {
  nodeEnv: string;
  port: number;
  logLevel: string;
  trustProxyHops: number;

  mediaPublicBaseUrl: string;
  mediaAllowedPrefixes: string[];
  mediaCacheControl: string;
  mediaEnableEtag: boolean;
  mediaEnableRange: boolean;

  s3Endpoint: string;
  s3Region: string;
  s3AccessKey: string;
  s3SecretKey: string;
  s3Bucket: string;
  s3Prefix: string;
  s3ForcePathStyle: boolean;
  s3HealthKey?: string;

  requestTimeoutMs: number;
  headTimeoutMs: number;
  streamTimeoutMs: number;
}
