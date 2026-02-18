import {
    createPropuesta,
    getPropuestas,
    getPropuestaById,
    updatePropuesta,
    deletePropuesta,
    updateEstadoPropuesta,
    uploadPropuestaFile,
    servePropuestaFile,
    revisarPropuesta
} from '../../controllers/propuesta.controller.js';
import { FastifyInstance } from 'fastify';

export default async function (fastify: FastifyInstance, opts: any) {

    fastify.addHook('onRequest', async (request, reply) => {
        // Permitir acceso público a archivos
        if (request.url && request.url.includes('/file/')) {
            return;
        }
        return fastify.authenticate(request, reply);
    });

    const propuestaSchema = {
        type: 'object',
        properties: {
            id: { type: 'integer' },
            titulo: { type: 'string' },
            objetivos: { type: 'string' },
            problematica: { type: 'string', nullable: true },
            alcance: { type: 'string', nullable: true },
            archivoUrl: { type: 'string', nullable: true },
            estado: { type: 'string' },
            fkEstudiante: { type: 'integer' },
            fechaPublicacion: { type: 'string', format: 'date-time' },
            estudiante: {
                type: 'object',
                properties: {
                    id: { type: 'integer' },
                    nombres: { type: 'string' },
                    apellidos: { type: 'string' },
                    cedula: { type: 'string' },
                    correoInstitucional: { type: 'string' },
                    rol: { type: 'string' },
                    roles: { type: 'array', items: { type: 'string' }, nullable: true },
                    designacion: { type: 'string', nullable: true },
                    estudiantePerfil: {
                        type: 'object',
                        nullable: true,
                        properties: {
                            escuela: { type: 'string' },
                            carrera: { type: 'string' },
                            malla: { type: 'string', nullable: true },
                            periodoLectivo: { type: 'string', nullable: true }
                        }
                    }
                }
            },
            areaConocimiento: {
                type: 'object',
                properties: {
                    id: { type: 'integer' },
                    nombre: { type: 'string' },
                    codigo: { type: 'string' }
                }
            },
            trabajosTitulacion: {
                type: 'array',
                items: {
                    type: 'object',
                    properties: {
                        tutor: {
                            type: 'object',
                            properties: {
                                nombres: { type: 'string' },
                                apellidos: { type: 'string' },
                                correoInstitucional: { type: 'string' },
                                rol: { type: 'string' },
                                roles: { type: 'array', items: { type: 'string' }, nullable: true },
                                designacion: { type: 'string', nullable: true }
                            }
                        }
                    }
                }
            },
            comentarios: {
                type: 'array',
                items: {
                    type: 'object',
                    properties: {
                        id: { type: 'integer' },
                        descripcion: { type: 'string' },
                        usuario: {
                            type: 'object',
                            properties: {
                                nombres: { type: 'string' },
                                apellidos: { type: 'string' },
                                rol: { type: 'string' },
                                roles: { type: 'array', items: { type: 'string' }, nullable: true },
                                designacion: { type: 'string', nullable: true }
                            }
                        }
                    }
                }
            },
            entregablesFinales: {
                type: 'array',
                items: {
                    type: 'object',
                    properties: {
                        id: { type: 'integer' },
                        tipo: { type: 'string' },
                        urlArchivo: { type: 'string' },
                        fechaSubida: { type: 'string', format: 'date-time' },
                        version: { type: 'integer' },
                        isActive: { type: 'boolean' }
                    }
                }
            },
            defensaPrivada: { type: 'object', nullable: true, additionalProperties: true },
            defensaPublica: { type: 'object', nullable: true, additionalProperties: true }
        }
    };

    // GET / (Listar)
    fastify.get('/', {
        schema: {
            tags: ['Propuestas'],
            description: 'Listar propuestas (filtra por usuario si es estudiante)',
            security: [{ bearerAuth: [] }],
            response: {
                200: {
                    type: 'array',
                    items: propuestaSchema
                }
            }
        }
    }, getPropuestas);

    // GET /:id (Obtener una)
    fastify.get('/:id', {
        schema: {
            tags: ['Propuestas'],
            description: 'Obtener propuesta por ID',
            security: [{ bearerAuth: [] }],
            params: {
                type: 'object',
                properties: { id: { type: 'integer' } }
            },
            response: {
                200: propuestaSchema
            }
        }
    }, getPropuestaById);

    // POST /upload (Subir archivo primero)
    fastify.post('/upload', {
        schema: {
            tags: ['Propuestas'],
            description: 'Subir archivo de propuesta',
            consumes: ['multipart/form-data'],
            security: [{ bearerAuth: [] }]
        },
        preHandler: async (request: any, reply: any) => {
            const user = request.user;
            if (user.rol !== 'ESTUDIANTE') {
                return reply.code(403).send({ message: 'Solo los estudiantes pueden subir archivos' });
            }
        }
    }, uploadPropuestaFile);

    // GET /file/:filename (Servir archivo)
    fastify.get('/file/:filename', {
        schema: {
            tags: ['Propuestas'],
            description: 'Obtener archivo de propuesta',
            params: {
                type: 'object',
                properties: { filename: { type: 'string' } }
            }
            // No auth required for public access if needed, or add auth if private
        }
    }, servePropuestaFile);

    fastify.post('/', {
        schema: {
            tags: ['Propuestas'],
            description: 'Crear nueva propuesta (Multipart)',
            consumes: ['multipart/form-data'],
            security: [{ bearerAuth: [] }]
        },
        preHandler: async (request: any, reply: any) => {
            const user = request.user;
            if (user.rol !== 'ESTUDIANTE') {
                return reply.code(403).send({ message: 'Solo los estudiantes pueden crear propuestas' });
            }
        }
    }, createPropuesta);

    // PUT /:id (Editar info general)
    fastify.put('/:id', {
        schema: {
            tags: ['Propuestas'],
            description: 'Editar datos de la propuesta (Multipart compatible)',
            consumes: ['multipart/form-data'],
            security: [{ bearerAuth: [] }],
            params: {
                type: 'object',
                properties: { id: { type: 'integer' } }
            }
        },
        preHandler: async (request: any, reply: any) => {
            const user = request.user;
            if (user.rol === 'ESTUDIANTE') {
                // TODO: Validar que sea SU propuesta.
            }
        }
    }, updatePropuesta);

    // DELETE /:id
    fastify.delete('/:id', {
        schema: {
            tags: ['Propuestas'],
            description: 'Eliminar propuesta',
            security: [{ bearerAuth: [] }],
            params: {
                type: 'object',
                properties: { id: { type: 'integer' } }
            },
        },
        preHandler: async (request: any, reply: any) => {
            const user = request.user;
            // Solo Director o Coordinador elimina propuestas
            if (!['DIRECTOR', 'COORDINADOR'].includes(user.rol)) {
                return reply.code(403).send({ message: 'No tienes permisos para eliminar propuestas' });
            }
        }
    }, deletePropuesta);

    // PUT /:id/estado
    fastify.put('/:id/estado', {
        schema: {
            tags: ['Propuestas'],
            description: 'Actualizar estado de propuesta (Aprobación)',
            security: [{ bearerAuth: [] }],
            params: {
                type: 'object',
                properties: { id: { type: 'integer' } }
            },
            body: {
                type: 'object',
                required: ['estado'],
                properties: {
                    estado: {
                        type: 'string',
                        enum: ['PENDIENTE', 'APROBADA', 'APROBADA_CON_COMENTARIOS', 'RECHAZADA']
                    }
                }
            }
        },
        preHandler: async (request: any, reply: any) => {
            const user = request.user;
            if (['ESTUDIANTE'].includes(user.rol)) {
                return reply.code(403).send({ message: 'Estudiantes no pueden cambiar el estado' });
            }
        }
    }, updateEstadoPropuesta);

    // PUT /:id/revision
    fastify.put('/:id/revision', {
        schema: {
            tags: ['Propuestas'],
            description: 'Revisar propuesta (Director/Coordinador)',
            security: [{ bearerAuth: [] }],
            params: {
                type: 'object',
                properties: { id: { type: 'integer' } }
            },
            body: {
                type: 'object',
                required: ['estadoRevision'],
                properties: {
                    estadoRevision: { type: 'string', enum: ['APROBADA', 'RECHAZADA', 'APROBADA_CON_COMENTARIOS'] },
                    comentariosRevision: { type: 'string' }
                }
            }
        }
    }, revisarPropuesta);
}
