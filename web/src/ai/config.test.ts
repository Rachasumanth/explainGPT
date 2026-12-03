import { describe, expect, it } from 'vitest';
import { readConfig } from './config';

const cloud = {
  VITE_API_URL: 'https://d111111abcdef8.cloudfront.net/',
  VITE_AWS_REGION: 'us-east-1',
  VITE_IDENTITY_POOL_ID: 'us-east-1:abc',
  VITE_USER_POOL_CLIENT_ID: 'client',
};

describe('readConfig', () => {
  it('stays local without the cloud values', () => {
    expect(readConfig({})).toEqual({ apiBase: '' });
    expect(readConfig({ ...cloud, VITE_IDENTITY_POOL_ID: '' }).cognito).toBeUndefined();
  });

  it('reads the cloud values and trims the trailing slash of the API URL', () => {
    expect(readConfig(cloud)).toEqual({
      apiBase: 'https://d111111abcdef8.cloudfront.net',
      cognito: { region: 'us-east-1', identityPoolId: 'us-east-1:abc', userPoolClientId: 'client' },
    });
  });

  it('carries the host that guest requests are signed for when the API is behind CloudFront', () => {
    const c = readConfig({ ...cloud, VITE_API_SIGN_HOST: ' abc.execute-api.us-east-1.amazonaws.com ' });
    expect(c.cognito?.signHost).toBe('abc.execute-api.us-east-1.amazonaws.com');
  });
});
