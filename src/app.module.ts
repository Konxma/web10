import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationsModule } from './notifications/notifications.module';
import { PetProductsModule } from './pet-products/pet-products.module';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        const common = { autoLoadEntities: true, synchronize: true };
        if (process.env.DATABASE_URL) {
          return { ...common, type: 'postgres', url: process.env.DATABASE_URL };
        }
        if (process.env.NODE_ENV === 'test') {
          return { ...common, type: 'sqljs' };
        }
        return { ...common, type: 'sqljs', location: 'web10.sqlite', autoSave: true };
      },
    }),
    AuthModule,
    PetProductsModule,
    NotificationsModule,
  ],
})
export class AppModule {}
