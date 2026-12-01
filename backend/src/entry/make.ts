import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { createDeps } from '../lib/deps';
import { dispatch, type RouteGroup } from '../routes';

export function makeHandler(group: RouteGroup) {
  let deps: ReturnType<typeof createDeps> | undefined;
  return async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> => {
    return dispatch(() => (deps ??= createDeps()), event, group);
  };
}
