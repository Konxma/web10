import { Logger } from '@nestjs/common';
import {
  ConnectedSocket, MessageBody, OnGatewayConnection, OnGatewayDisconnect, SubscribeMessage,
  WebSocketGateway, WebSocketServer, WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

export const petIdPattern = /^[a-zA-Z0-9-]{1,40}$/;

@WebSocketGateway({ cors: { origin: '*' } })
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  private server!: Server;

  private readonly logger = new Logger(EventsGateway.name);

  handleConnection(client: Socket) {
    this.logger.log('Підключення: ' + client.id);
  }

  handleDisconnect(client: Socket) {
    this.logger.log('Відключення: ' + client.id);
  }

  @SubscribeMessage('ping')
  ping(@ConnectedSocket() client: Socket) {
    client.emit('pong', { timestamp: new Date().toISOString() });
  }

  @SubscribeMessage('broadcastNotification')
  broadcast(@MessageBody() message: unknown) {
    if (typeof message !== 'string' || !message.trim() || message.length > 300) {
      throw new WsException('Потрібен текст від 1 до 300 символів');
    }
    this.server.emit('globalAlert', { message: message.trim() });
  }

  @SubscribeMessage('joinRoom')
  async join(@ConnectedSocket() client: Socket, @MessageBody() room: unknown) {
    this.validateRoom(room);
    await client.join(room);
    return { room, joined: true };
  }

  @SubscribeMessage('leaveRoom')
  async leave(@ConnectedSocket() client: Socket, @MessageBody() room: unknown) {
    this.validateRoom(room);
    await client.leave(room);
    return { room, joined: false };
  }

  emitToRoom(room: string, event: string, data: object) {
    this.server.to(room).emit(event, data);
  }

  connectionCount() {
    return this.server.sockets.sockets.size;
  }

  private validateRoom(room: unknown): asserts room is string {
    if (typeof room !== 'string' || !room.startsWith('reminder_') || !petIdPattern.test(room.slice(9))) {
      throw new WsException('Формат кімнати: reminder_<petId>');
    }
  }
}
