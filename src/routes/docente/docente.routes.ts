import { FastifyInstance } from 'fastify';
import { getTodosEstudiantesNotasDocente } from '../../controllers/docente.controller.js';
import { getProfile, updateProfile } from '../../controllers/usuario.controller.js';

export default async function (fastify: FastifyInstance, opts: any) {
    fastify.addHook('onRequest', fastify.authenticate);

    // Middleware de seguridad
    fastify.addHook('preHandler', async (request: any, reply) => {
        const allowedRoles = ['DOCENTE_INTEGRACION', 'DIRECTOR', 'COORDINADOR'];
        if (!request.user || !allowedRoles.includes(request.user.rol)) {
            return reply.code(403).send({ message: 'Acceso restringido a Docentes de Integración y Personal Autorizado' });
        }
    });

    // GET /estudiantes-notas
    fastify.get('/estudiantes-notas', {
        schema: {
            tags: ['Docente'],
            description: 'Obtener notas de TODOS los estudiantes asignados (Vista Docente)',
            security: [{ bearerAuth: [] }]
        }
    }, getTodosEstudiantesNotasDocente);

    // GET /perfil
    fastify.get('/perfil', {
        schema: {
            tags: ['Docente'],
            description: 'Obtener perfil del docente de integración',
            security: [{ bearerAuth: [] }]
        }
    }, getProfile);

    // PUT /perfil
    fastify.put('/perfil', {
        schema: {
            tags: ['Docente'],
            description: 'Actualizar perfil del docente de integración',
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
