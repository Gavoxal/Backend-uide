import { getMisEstudiantes, getTutorProfile, updateTutorProfile, getMisEstudiantesNotas } from '../../controllers/tutor.controller.js';
import { FastifyInstance } from 'fastify';

export default async function (fastify: FastifyInstance, opts: any) {
    fastify.addHook('onRequest', fastify.authenticate);

    // Middleware para asegurar que solo roles autorizados accedan a estas rutas
    fastify.addHook('preHandler', async (request: any, reply) => {
        const allowedRoles = ['TUTOR', 'DIRECTOR', 'COORDINADOR', 'DOCENTE_INTEGRACION'];

        if (!request.user || !allowedRoles.includes(request.user.rol)) {
            return reply.code(403).send({ message: 'Acceso exclusivo para Tutores y Personal Autorizado' });
        }
    });

    // GET /mis-estudiantes
    fastify.get('/mis-estudiantes', {
        schema: {
            tags: ['Tutor'],
            description: 'Listar estudiantes asignados al tutor logueado',
            security: [{ bearerAuth: [] }]
        }
    }, getMisEstudiantes);

    // GET /perfil
    fastify.get('/perfil', {
        schema: {
            tags: ['Tutor'],
            description: 'Obtener perfil del tutor',
            security: [{ bearerAuth: [] }]
        }
    }, getTutorProfile);

    // PUT /perfil
    fastify.put('/perfil', {
        schema: {
            tags: ['Tutor'],
            description: 'Actualizar perfil del tutor',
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
                    designacion: { type: 'string' },
                }
            }
        }
    }, updateTutorProfile);

    // GET /mis-estudiantes-notas
    fastify.get('/mis-estudiantes-notas', {
        schema: {
            tags: ['Tutor'],
            description: 'Obtener notas de estudiantes asignados',
            security: [{ bearerAuth: [] }]
        }
    }, getMisEstudiantesNotas);
}
