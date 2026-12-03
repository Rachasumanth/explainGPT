import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { createDeps, type Deps } from '../lib/deps';
import { dispatch, type RouteGroup } from '../routes';

export function makeHandler(group: RouteGroup, overrides: Partial<Deps> = {}) {
  let deps: ReturnType<typeof createDeps> | undefined;
  return async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> => {
    return dispatch(() => (deps ??= createDeps(process.env, overrides)), event, group);
  };
}
