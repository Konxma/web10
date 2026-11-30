import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UserEntity } from '../../users/entities/user.entity';
export const CurrentUser=createParamDecorator((field:keyof UserEntity|undefined,context:ExecutionContext)=>{
 const user=context.switchToHttp().getRequest().user;return field?user?.[field]:user;
});
