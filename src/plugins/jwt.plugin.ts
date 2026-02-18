import fp from 'fastify-plugin';
import fastifyJwt from '@fastify/jwt';
import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

export default fp(async (fastify: FastifyInstance, opts: any) => {
    const secret = process.env.JWT_SECRET;
    if (!secret && process.env.NODE_ENV === 'production') {
        throw new Error('JWT_SECRET must be defined in production environment');
    }

    fastify.register(fastifyJwt, {
        secret: process.env.JWT_SECRET || 'supersecret'
    });

    fastify.decorate('authenticate', async function (request: FastifyRequest, reply: FastifyReply) {
        try {
            await request.jwtVerify();

            // Lógica para sobrescribir el rol activo si se envía la cabecera
            const activeRole = request.headers['x-active-role'] as string;
            if (activeRole && request.user) {
                const user = request.user as any;
                // Verificar que el rol solicitado esté entre los roles permitidos del usuario
                // El campo roles fue agregado al JWT en auth.controller.ts
                const roles = user.roles || [user.rol];

                if (roles.includes(activeRole)) {
                    user.rol = activeRole;
                } else {
                    // Si intenta usar un rol que no tiene, lanzamos 403
                    return reply.code(403).send({ message: 'El rol solicitado no es válido para este usuario' });
                }
            }
        } catch (err) {
            reply.send(err);
        }
    });
});
