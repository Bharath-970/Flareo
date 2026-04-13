import * as crypto from 'crypto';
import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import axios from 'axios';

// ─── Provider Config ──────────────────────────────────────────────────────────

interface ProviderConfig {
  authUrl: string;
  tokenUrl: string;
  scopes: string;
  clientIdEnv: string;
  clientSecretEnv: string;
}

const OAUTH_CONFIG: Record<string, ProviderConfig> = {
  GCP: {
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes:
      'https://www.googleapis.com/auth/cloud-billing.readonly ' +
      'https://www.googleapis.com/auth/cloudplatformprojects.readonly',
    clientIdEnv: 'GCP_OAUTH_CLIENT_ID',
    clientSecretEnv: 'GCP_OAUTH_CLIENT_SECRET',
  },
  AZURE: {
    authUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    scopes: 'https://management.azure.com/user_impersonation offline_access',
    clientIdEnv: 'AZURE_OAUTH_CLIENT_ID',
    clientSecretEnv: 'AZURE_OAUTH_CLIENT_SECRET',
  },
  DIGITALOCEAN: {
    authUrl: 'https://cloud.digitalocean.com/v1/oauth/authorize',
    tokenUrl: 'https://cloud.digitalocean.com/v1/oauth/token',
    scopes: 'read',
    clientIdEnv: 'DO_OAUTH_CLIENT_ID',
    clientSecretEnv: 'DO_OAUTH_CLIENT_SECRET',
  },
};

// ─── State JWT (HMAC-signed, no external dependency) ─────────────────────────

export interface OAuthState {
  userId: string;
  orgId: string;
  accountName: string;
  projectId?: string;
  subscriptionId?: string;
  exp: number; // epoch ms
}

function getStateSecret(): string {
  const secret = process.env['OAUTH_STATE_SECRET'];
  if (!secret) throw new Error('OAUTH_STATE_SECRET env var is required');
  return secret;
}

function signState(payload: OAuthState): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getStateSecret())
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifyState(state: string): OAuthState {
  const dot = state.lastIndexOf('.');
  if (dot === -1) throw new BadRequestException('Malformed OAuth state');
  const data = state.slice(0, dot);
  const sig = state.slice(dot + 1);
  const expected = crypto
    .createHmac('sha256', getStateSecret())
    .update(data)
    .digest('base64url');
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    throw new BadRequestException('Invalid OAuth state signature');
  }
  const payload = JSON.parse(Buffer.from(data, 'base64url').toString()) as OAuthState;
  if (payload.exp < Date.now()) throw new BadRequestException('OAuth state expired');
  return payload;
}

// ─── Token response shape ─────────────────────────────────────────────────────

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: Date;
}

// ─── Service ─────────────────────────────────────────────────────────────────

@Injectable()
export class OAuthService {
  private readonly logger = new Logger(OAuthService.name);

  private getConfig(provider: string): ProviderConfig {
    const cfg = OAUTH_CONFIG[provider.toUpperCase()];
    if (!cfg) throw new BadRequestException(`Unsupported OAuth provider: ${provider}`);
    return cfg;
  }

  private getClientId(provider: string): string {
    const cfg = this.getConfig(provider);
    const id = process.env[cfg.clientIdEnv];
    if (!id) throw new Error(`${cfg.clientIdEnv} is not set`);
    return id;
  }

  private getClientSecret(provider: string): string {
    const cfg = this.getConfig(provider);
    const secret = process.env[cfg.clientSecretEnv];
    if (!secret) throw new Error(`${cfg.clientSecretEnv} is not set`);
    return secret;
  }

  private getCallbackUrl(provider: string): string {
    const base = process.env['API_BASE_URL'] ?? 'https://api.flareo.in';
    return `${base}/api/v1/cloud-accounts/oauth/${provider.toUpperCase()}/callback`;
  }

  /** Build the signed state token (call from authorize handler) */
  buildStateToken(payload: Omit<OAuthState, 'exp'>): string {
    return signState({ ...payload, exp: Date.now() + 5 * 60 * 1000 });
  }

  /** Verify state token (call from callback handler) */
  verifyStateToken(state: string): OAuthState {
    return verifyState(state);
  }

  /** Build the full OAuth authorize URL for the provider */
  buildAuthorizeUrl(provider: string, state: string): string {
    const cfg = this.getConfig(provider);
    const params = new URLSearchParams({
      client_id: this.getClientId(provider),
      redirect_uri: this.getCallbackUrl(provider),
      response_type: 'code',
      scope: cfg.scopes,
      state,
      access_type: 'offline', // GCP: request refresh_token
      prompt: 'consent',      // GCP: force consent to get refresh_token every time
    });
    return `${cfg.authUrl}?${params.toString()}`;
  }

  /** Exchange authorization code for tokens */
  async exchangeCode(provider: string, code: string): Promise<OAuthTokens> {
    const cfg = this.getConfig(provider);
    const params = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: this.getCallbackUrl(provider),
      client_id: this.getClientId(provider),
      client_secret: this.getClientSecret(provider),
    });

    const response = await axios.post<{
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    }>(cfg.tokenUrl, params.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      timeout: 15000,
    });

    const { access_token, refresh_token, expires_in } = response.data;
    return {
      accessToken: access_token,
      refreshToken: refresh_token,
      expiresAt: new Date(Date.now() + (expires_in ?? 3600) * 1000),
    };
  }

  /** Refresh an expired access token using the refresh token */
  async refreshAccessToken(provider: string, refreshToken: string): Promise<OAuthTokens> {
    const cfg = this.getConfig(provider);
    const params = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: this.getClientId(provider),
      client_secret: this.getClientSecret(provider),
    });

    const response = await axios.post<{
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    }>(cfg.tokenUrl, params.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      timeout: 15000,
    });

    const { access_token, refresh_token, expires_in } = response.data;
    this.logger.log(`Token refreshed for provider: ${provider}`);
    return {
      accessToken: access_token,
      refreshToken: refresh_token ?? refreshToken, // keep old if not rotated
      expiresAt: new Date(Date.now() + (expires_in ?? 3600) * 1000),
    };
  }

  /**
   * Get the provider account ID using the access token.
   * Returns a human-identifiable string (project ID, subscription ID, account UUID).
   */
  async getAccountId(
    provider: string,
    accessToken: string,
    meta: { projectId?: string; subscriptionId?: string },
  ): Promise<string> {
    switch (provider.toUpperCase()) {
      case 'GCP':
        // projectId is required for GCP — user entered it; verify it exists
        if (meta.projectId) return meta.projectId;
        throw new BadRequestException('GCP requires a project ID');

      case 'AZURE':
        if (meta.subscriptionId) return meta.subscriptionId;
        throw new BadRequestException('Azure requires a subscription ID');

      case 'DIGITALOCEAN': {
        const response = await axios.get<{ account: { uuid: string } }>(
          'https://api.digitalocean.com/v2/account',
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            timeout: 10000,
          },
        );
        return response.data.account.uuid;
      }

      default:
        throw new BadRequestException(`Unsupported OAuth provider: ${provider}`);
    }
  }
}
