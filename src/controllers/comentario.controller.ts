import { FastifyReply, FastifyRequest } from 'fastify';
import { createInternalNotification } from './notificacion.controller.js';

export const createComentario = async (request: FastifyRequest, reply: FastifyReply) => {
    const prisma = request.server.prisma;
    const { descripcion, evidenciaId, propuestaId } = request.body as any;
    const usuario = request.user as any;

    try {
        const data: any = {
            descripcion,
            usuarioId: usuario.id
        };

        if (evidenciaId) data.evidenciaId = Number(evidenciaId);
        if (propuestaId) data.propuestaId = Number(propuestaId);

        const nuevoComentario = await prisma.comentario.create({
            data
        });

        // NOTIFICACIONES
        try {
            if (evidenciaId) {
                const evidencia = await prisma.evidencia.findUnique({
                    where: { id: Number(evidenciaId) },
                    include: {
                        actividad: {
                            include: {
                                propuesta: {
                                    include: {
                                        trabajosTitulacion: {
                                            where: { estadoAsignacion: 'ACTIVO' },
                                            select: { fkTutorId: true }
                                        }
                                    }
                                }
                            }
                        }
                    }
                });

                if (evidencia) {
                    const studentId = evidencia.actividad.propuesta.fkEstudiante;
                    // El tutor está en trabajosTitulacion (puede haber varios, pero usualmente uno activo)
                    const fkTutoresIds = evidencia.actividad.propuesta.trabajosTitulacion.map((t: any) => t.fkTutorId);

                    // Fetch user details from DB to ensure names are present
                    const userDb = await prisma.usuario.findUnique({
                        where: { id: usuario.id },
                        select: { nombres: true, apellidos: true }
                    });
                    const authorNombre = userDb ? `${userDb.nombres} ${userDb.apellidos}` : 'Alguien';

                    if (usuario.rol !== 'ESTUDIANTE' && studentId) {
                        await createInternalNotification(prisma, studentId, `${authorNombre} ha comentado en tu actividad "${evidencia.actividad.nombre}"`);
                    } else if (usuario.rol === 'ESTUDIANTE') {
                        for (const tutorId of fkTutoresIds) {
                            await createInternalNotification(prisma, tutorId, `El estudiante ${authorNombre} ha comentado en la actividad "${evidencia.actividad.nombre}"`);
                        }
                    }
                }
            } else if (propuestaId) {
                const propuesta = await prisma.propuesta.findUnique({
                    where: { id: Number(propuestaId) },
                    include: {
                        trabajosTitulacion: {
                            where: { estadoAsignacion: 'ACTIVO' },
                            select: { fkTutorId: true }
                        }
                    }
                });

                if (propuesta) {
                    // Fetch user details from DB to ensure names are present
                    const userDb = await prisma.usuario.findUnique({
                        where: { id: usuario.id },
                        select: { nombres: true, apellidos: true }
                    });
                    const authorNombre = userDb ? `${userDb.nombres} ${userDb.apellidos}` : 'Alguien';
                    if (usuario.rol !== 'ESTUDIANTE' && propuesta.fkEstudiante) {
                        await createInternalNotification(prisma, propuesta.fkEstudiante, `${authorNombre} ha comentado en tu propuesta de tema`);
                    } else if (usuario.rol === 'ESTUDIANTE') {
                        const fkTutoresIds = propuesta.trabajosTitulacion.map((t: any) => t.fkTutorId);
                        for (const tutorId of fkTutoresIds) {
                            await createInternalNotification(prisma, tutorId, `El estudiante ${authorNombre} ha comentado en su propuesta de tema`);
                        }
                    }
                }
            }
        } catch (err) {
            console.error('Error enviando notificación de comentario:', err);
        }

        return reply.code(201).send(nuevoComentario);
    } catch (error) {
        request.log.error(error);
        return reply.code(500).send({ message: 'Error creando comentario' });
    }
};

export const getComentariosByEvidencia = async (request: FastifyRequest, reply: FastifyReply) => {
    const prisma = request.server.prisma;
    const { evidenciaId } = request.params as any;

    try {
        const comentarios = await prisma.comentario.findMany({
            where: { evidenciaId: Number(evidenciaId) },
            include: {
                usuario: {
                    select: { nombres: true, apellidos: true, rol: true }
                }
            },
            orderBy: { id: 'asc' } // Or createdAt if available, schema doesn't have it
        });
        return comentarios;
    } catch (error) {
        request.log.error(error);
        return reply.code(500).send({ message: 'Error obteniendo comentarios' });
    }
};

export const getComentariosByPropuesta = async (request: FastifyRequest, reply: FastifyReply) => {
    const prisma = request.server.prisma;
    const { propuestaId } = request.params as any;

    try {
        const comentarios = await prisma.comentario.findMany({
            where: { propuestaId: Number(propuestaId) },
            include: {
                usuario: {
                    select: { nombres: true, apellidos: true, rol: true }
                }
            },
            orderBy: { id: 'asc' }
        });
        return comentarios;
    } catch (error) {
        request.log.error(error);
        return reply.code(500).send({ message: 'Error obteniendo comentarios de propuesta' });
    }
};

export const deleteComentario = async (request: FastifyRequest, reply: FastifyReply) => {
    const prisma = request.server.prisma;
    const { id } = request.params as any;
    const usuario = request.user as any;

    try {
        const comentario = await prisma.comentario.findUnique({ where: { id: Number(id) } });

        if (!comentario) {
            return reply.code(404).send({ message: 'Comentario no encontrado' });
        }

        // Solo el autor o un admin puede borrar
        if (comentario.usuarioId !== usuario.id && !['DIRECTOR', 'COORDINADOR'].includes(usuario.rol)) {
            return reply.code(403).send({ message: 'No tienes permiso para eliminar este comentario' });
        }

        await prisma.comentario.delete({
            where: { id: Number(id) }
        });
        return reply.code(204).send();
    } catch (error) {
        request.log.error(error);
        return reply.code(500).send({ message: 'Error eliminando comentario' });
    }
};