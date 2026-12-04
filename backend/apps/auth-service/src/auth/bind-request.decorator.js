import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';

export function BindRequest() {
  return (target, propertyKey) => {
    const metadata =
      Reflect.getMetadata(ROUTE_ARGS_METADATA, target.constructor, propertyKey) ?? {};

    Reflect.defineMetadata(
      ROUTE_ARGS_METADATA,
      {
        ...metadata,
        [`${RouteParamtypes.REQUEST}:0`]: {
          index: 0,
          data: undefined,
          pipes: [],
        },
      },
      target.constructor,
      propertyKey,
    );
  };
}
