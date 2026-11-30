import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { Role } from '../role.enum';
@Entity('users')
export class UserEntity {
 @PrimaryGeneratedColumn('uuid') id!:string;
 @Column({type:'varchar',length:254,unique:true}) email!:string;
 @Column({type:'varchar',length:60,select:false}) passwordHash!:string;
 @Column({type:'enum',enum:Role,default:Role.BUYER}) role!:Role;
 @Column({type:'varchar',length:60,nullable:true,select:false}) hashedRefreshToken!:string|null;
 @Column({type:'int',default:0,select:false}) tokenVersion!:number;
 @CreateDateColumn({type:'timestamptz'}) createdAt!:Date;
 @UpdateDateColumn({type:'timestamptz'}) updatedAt!:Date;
}
