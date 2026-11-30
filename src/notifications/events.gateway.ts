import { Logger } from '@nestjs/common';
import {
  ConnectedSocket, MessageBody, OnGatewayConnection, OnGatewayDisconnect,
  SubscribeMessage, WebSocketGateway, WebSocketServer, WsException,
} from '@nestjs/websockets';
import { isUUID } from 'class-validator';
import { Server, Socket } from 'socket.io';

export const dropRoom = (id: string) => 'drop_' + id.toLowerCase();

@WebSocketGateway({ cors: { origin: '*' } })
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() private server!: Server;
  private readonly logger = new Logger(EventsGateway.name);

  handleConnection(client: Socket) {
    this.logger.log('Підключення ' + client.id);
  }

  handleDisconnect(client: Socket) {
    this.logger.log('Відключення ' + client.id);
  }

  @SubscribeMessage('ping')
  ping(@ConnectedSocket() client: Socket) {
    client.emit('pong', { timestamp: new Date().toISOString() });
  }

  @SubscribeMessage('broadcastNotification')
  broadcast(@MessageBody() value: unknown) {
    if (typeof value !== 'string' || !value.trim() || value.length > 300) {
      throw new WsException('Введіть повідомлення до 300 символів');
    }
    this.server.emit('globalAlert', { message: value.trim() });
  }

  @SubscribeMessage('joinRoom')
  async join(@ConnectedSocket() client: Socket, @MessageBody() value: unknown) {
    const room = this.parseRoom(value);
    await client.join(room);
    return { room, joined: true };
  }

  @SubscribeMessage('leaveRoom')
  async leave(@ConnectedSocket() client: Socket, @MessageBody() value: unknown) {
    const room = this.parseRoom(value);
    await client.leave(room);
    return { room, joined: false };
  }

  emitToRoom(room: string, event: string, data: object) {
    this.server.to(room).emit(event, data);
  }

  connectionCount() {
    return this.server.sockets.sockets.size;
  }

  private parseRoom(value: unknown) {
    if (typeof value !== 'string' || !value.startsWith('drop_') || !isUUID(value.slice(5))) {
      throw new WsException('Формат кімнати: drop_<UUID колекції>');
    }
    return dropRoom(value.slice(5));
  }
}
