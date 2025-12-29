import type { FastifyInstance, FastifyReply } from "fastify";
import fp from "fastify-plugin";

type ErrorMethod =
  | "badRequest"
  | "unauthorized"
  | "forbidden"
  | "notFound"
  | "internalServerError";

const defaultMessages: Record<ErrorMethod, string> = {
  badRequest: "Bad Request",
  unauthorized: "Unauthorized",
  forbidden: "Forbidden",
  notFound: "Not Found",
  internalServerError: "Internal Server Error",
};

declare module "fastify" {
  interface FastifyReply {
    badRequest(message?: string, payload?: object): FastifyReply;
    unauthorized(message?: string, payload?: object): FastifyReply;
    forbidden(message?: string, payload?: object): FastifyReply;
    notFound(message?: string, payload?: object): FastifyReply;
    internalServerError(message?: string, payload?: object): FastifyReply;
  }
}

async function httpErrors(fastify: FastifyInstance) {
  const decorate = (name: ErrorMethod, statusCode: number) => {
    fastify.decorateReply(name, function (
      this: FastifyReply,
      message?: string,
      payload?: object,
    ) {
      this.code(statusCode);
      this.send({
        message: message ?? defaultMessages[name],
        ...(payload ?? {}),
      });
      return this;
    });
  };

  decorate("badRequest", 400);
  decorate("unauthorized", 401);
  decorate("forbidden", 403);
  decorate("notFound", 404);
  decorate("internalServerError", 500);
}

export default fp(httpErrors);

