import type { Role } from '@stella/shared/admin';
import type { IncomingMessage } from 'node:http';
export type Principal = {
  id: string;
  email: string;
  name: string;
  role: Role;
  sessionId: string;
  mfaPassed: boolean;
  reauthAt: Date | null;
};
export type ApiEnv = {
  Bindings: { incoming?: IncomingMessage; remoteAddress?: string };
  Variables: { principal: Principal; revisionIds: string[] };
};
