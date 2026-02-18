import { FastifyInstance } from 'fastify';
import { getProfile, updateProfile } from '../../controllers/usuario.controller.js';

export default async function (fastify: FastifyInstance, opts: any) {
    fastify.addHook('onRequest', fastify.authenticate);

    // Middleware de seguridad exclusivo para coordinadores y superiores
    fastify.addHook('preHandler', async (request: any, reply) => {
        const allowedRoles = ['COORDINADOR', 'DIRECTOR'];
        if (!request.user || !allowedRoles.includes(request.user.rol)) {
            return reply.code(403).send({ message: 'Acceso restringido a Coordinadores y Directores' });
        }
    });

    // GET /perfil
    fastify.get('/perfil', {
        schema: {
            tags: ['Coordinador'],
            description: 'Obtener perfil del coordinador',
            security: [{ bearerAuth: [] }]
        }
    }, getProfile);

    // PUT /perfil
    fastify.put('/perfil', {
        schema: {
            tags: ['Coordinador'],
            description: 'Actualizar perfil del coordinador',
            security: [{ bearerAuth: [] }],
            body: {
                type: 'object',
                properties: {
                    cedula: { type: 'string' },
                    nombres: { type: 'string' },
                    apellidos: { type: 'string' },
                    titulo: { type: 'string' },
                    celular: { type: 'string' },
                    sede: { type: 'string' },
                    departamento: { type: 'string' },
                    especialidad: { type: 'string' },
                    designacion: { type: 'string' }
                }
            }
        }
    }, updateProfile);
}
