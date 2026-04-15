import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Server, Socket } from 'socket.io';
import { JwtPayload } from '../auth/types/jwt-payload.type';

const configuredOrigins = process.env['ALLOWED_ORIGINS']
  ? process.env['ALLOWED_ORIGINS'].split(',').map((o) => o.trim()).filter(Boolean)
  : [];

const requiredProdOrigins = ['https://www.flareo.in', 'https://flareo.in', 'https://app.flareo.in'];
const requiredDevOrigins = ['http://localhost:3001', 'http://localhost:3000'];

const SOCKET_ALLOWED_ORIGINS = process.env['NODE_ENV'] === 'production'
  ? Array.from(new Set([...requiredProdOrigins, ...configuredOrigins]))
  : Array.from(new Set([...requiredDevOrigins, ...configuredOrigins]));

@WebSocketGateway({
  path: '/api/v1/socket.io/',
  transports: ['websocket', 'polling'],
  cors: {
    origin: (origin, callback) => {
      // Socket clients may omit Origin (native/mobile); allow those.
      if (!origin || SOCKET_ALLOWED_ORIGINS.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Socket origin not allowed: ${origin}`), false);
    },
    credentials: true,
  },
})
@Injectable()
export class CloudActionsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server!: Server;
  private readonly logger = new Logger(CloudActionsGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) { }

  async handleConnection(client: Socket): Promise<void> {
    try {
      // Accept token from socket.io auth handshake (preferred) or cookie header
      const token: string | undefined =
        (client.handshake.auth as Record<string, string>)['token'] ??
        client.handshake.headers.cookie?.match(/accessToken=([^;]+)/)?.[1];

      if (!token) throw new Error('Missing token');

      const payload = this.jwtService.verify<JwtPayload>(token, {
        secret: this.config.get<string>('jwt.secret'),
      });

      await client.join(`org:${payload.organizationId}`);
      this.logger.debug(`WS connected: ${client.id} → org:${payload.organizationId}`);
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    this.logger.debug(`WS disconnected: ${client.id}`);
  }

  // ── Internal event listeners → broadcast to org room ────────────────────────

  @OnEvent('action.created')
  onActionCreated(payload: {
    organizationId: string;
    actionId: string;
    type: string;
    severity: string;
    resourceId: string;
  }): void {
    this.server.to(`org:${payload.organizationId}`).emit('action:created', payload);
  }

  @OnEvent('action.executed')
  onActionExecuted(payload: {
    organizationId: string;
    actionId: string;
    savingsMonthly: number;
  }): void {
    this.server.to(`org:${payload.organizationId}`).emit('action:executed', payload);
  }

  @OnEvent('action.failed')
  onActionFailed(payload: {
    organizationId: string;
    actionId: string;
    error: string;
  }): void {
    this.server.to(`org:${payload.organizationId}`).emit('action:failed', payload);
  }

  @OnEvent('sync.completed')
  onSyncCompleted(payload: {
    organizationId: string;
    cloudAccountId: string;
    recordsSynced: number;
  }): void {
    this.server.to(`org:${payload.organizationId}`).emit('sync:completed', payload);
  }
}
