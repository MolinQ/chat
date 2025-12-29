import "@fastify/jwt";
import "fastify";
import type { Server as SocketServer } from "socket.io";

declare module "fastify" {
  interface FastifyInstance {
    authenticate: import("fastify").preHandlerHookHandler;
    io: SocketServer;
  }
}

declare module "fastify" {
  interface FastifyReply {
    badRequest(message?: string, payload?: object): FastifyReply;
    unauthorized(message?: string, payload?: object): FastifyReply;
    forbidden(message?: string, payload?: object): FastifyReply;
    notFound(message?: string, payload?: object): FastifyReply;
    internalServerError(message?: string, payload?: object): FastifyReply;
  }
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: {
      sub: string;
    };
    user: {
      sub: string;
    };
  }
}

