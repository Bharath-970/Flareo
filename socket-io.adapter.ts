import { INestApplication } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { ServerOptions } from 'socket.io';

export class SocketIoAdapter extends IoAdapter {
    constructor(app: INestApplication) {
        super(app);
    }

    createIOServer(port: number, options?: ServerOptions): any {
        const server = super.createIOServer(port, {
            ...options,
            path: '/api/v1/socket.io/', // CORRECT PATH: Must include the /v1/ prefix
            cors: {
                origin: true, // Allow all origins, mirroring gateway config
                credentials: true,
            },
        });
        return server;
    }
}