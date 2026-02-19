import { FastifyReply, FastifyRequest } from 'fastify';
import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream';
import util from 'util';
import { fileURLToPath } from 'url';
const pump = util.promisify(pipeline);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const createPropuesta = async (request: FastifyRequest, reply: FastifyReply) => {
    const prisma = request.server.prisma;
    // Modificación para soportar multipart/form-data
    let fields: any = {};
    let uploadedFileUrl: string | null = null;
    let usuario: any = request.user; // Default from JWT

    // Verificar si es multipart
    if (request.isMultipart()) {
        const parts = request.parts();
        for await (const part of parts) {
            if (part.type === 'file') {
                // Guardar archivo
                const uploadDir = path.join(__dirname, '../../uploads/propuestas');
                if (!fs.existsSync(uploadDir)) {
                    fs.mkdirSync(uploadDir, { recursive: true });
                }
                const filename = `${Date.now()}-${part.filename.replace(/\s/g, '_')}`;
                const filepath = path.join(uploadDir, filename);
                await pump(part.file, fs.createWriteStream(filepath));
                uploadedFileUrl = `/api/v1/propuestas/file/${filename}`;
            } else {
                // Guardar campo
                fields[part.fieldname] = part.value;
            }
        }
    } else {
        // Fallback JSON (si se enviara como JSON puro)
        fields = request.body;
    }

    const {
        titulo,
        objetivos,
        areaConocimientoId,
        problematica,
        alcance,
        carrera,
        malla
    } = fields;

    // Priorizar archivo subido, sino usar URL enviada
    const archivoUrl = uploadedFileUrl || fields.archivoUrl;


    try {
        // 1. Validar Prerrequisitos - Usar nueva estructura
        const totalRequisitos = await prisma.catalogoPrerequisito.count({
            where: { activo: true }
        });

        const requisitosCumplidos = await prisma.estudiantePrerequisito.count({
            where: {
                fkEstudiante: usuario.id,
                cumplido: true
            }
        });

        if (requisitosCumplidos < totalRequisitos) {
            return reply.code(403).send({
                message: `No puedes crear una propuesta hasta que la Dirección valide todos tus prerrequisitos. Cumplidos: ${requisitosCumplidos}/${totalRequisitos}`
            });
        }

        // 2. Limitar a 3 propuestas máximo por estudiante
        const propCount = await prisma.propuesta.count({
            where: { fkEstudiante: usuario.id }
        });

        if (propCount >= 3) {
            return reply.code(403).send({
                message: 'No puedes crear más de 3 propuestas. Ya has alcanzado el límite permitido.'
            });
        }


        const nuevaPropuesta = await prisma.propuesta.create({
            data: {
                titulo,
                objetivos,
                areaConocimientoId: Number(areaConocimientoId),
                archivoUrl,
                problematica,
                alcance,
                fkEstudiante: usuario.id,
                estado: 'PENDIENTE',
                // Nuevos campos
                carrera,
                malla
            },
            include: {
                areaConocimiento: true
            }
        });

        // NOTIFICACIÓN: Verificar si completó las 3 propuestas
        const finalCount = await prisma.propuesta.count({
            where: { fkEstudiante: usuario.id }
        });

        if (finalCount === 3) {
            // Buscar Directores y Coordinadores (incluir multi-rol)
            const byPrimaryRole = await prisma.usuario.findMany({
                where: {
                    rol: { in: ['DIRECTOR', 'COORDINADOR', 'TUTOR', 'DOCENTE_INTEGRACION'] }
                }
            });

            const allUsersWithRoles = await prisma.usuario.findMany({
                // @ts-ignore - roles is a Json field defined in schema
                select: { id: true, roles: true, nombres: true, apellidos: true, correoInstitucional: true }
            });
            const byJsonRoles = allUsersWithRoles.filter((u: any) => {
                if (!u.roles || !Array.isArray(u.roles)) return false;
                return u.roles.some((r: string) => ['DIRECTOR', 'COORDINADOR', 'TUTOR', 'DOCENTE_INTEGRACION'].includes(r));
            });

            // Deduplicar por ID
            const seenIds = new Set<number>();
            const autoridades: any[] = [];
            [...byPrimaryRole, ...byJsonRoles].forEach((u: any) => {
                if (!seenIds.has(u.id)) {
                    seenIds.add(u.id);
                    autoridades.push(u);
                }
            });

            // Obtener nombre completo del estudiante desde la BD para mayor precisión
            const estudianteFull = await prisma.usuario.findUnique({
                where: { id: usuario.id },
                select: { nombres: true, apellidos: true }
            });
            const nombreCompletoEstudiante = estudianteFull
                ? `${estudianteFull.nombres} ${estudianteFull.apellidos}`
                : `${usuario.nombres} ${usuario.apellidos}`;

            // Crear notificaciones en BD
            const notificacionesData = autoridades.map(auth => ({
                usuarioId: auth.id,
                mensaje: `El estudiante ${nombreCompletoEstudiante} ha completado el envío de sus 3 propuestas de titulación.`,
                leido: false
            }));

            if (notificacionesData.length > 0) {
                await prisma.notificacion.createMany({
                    data: notificacionesData
                });
            }

            // Enviar correos a autoridades
            const { sendProposalsCompletedEmail } = await import('../services/email.service.js');

            for (const auth of autoridades) {
                if (auth.correoInstitucional) {
                    await sendProposalsCompletedEmail(
                        auth.correoInstitucional,
                        `${auth.nombres} ${auth.apellidos}`,
                        nombreCompletoEstudiante
                    );
                }
            }
        }

        request.log.info({ proposalId: nuevaPropuesta.id }, 'Proposal created successfully');
        return reply.code(201).send(nuevaPropuesta);
    } catch (error) {
        request.log.error({ error, studentId: usuario?.id }, 'Error creating proposal');
        return reply.code(500).send({ message: 'Error creando propuesta. Verifique los datos e intente de nuevo.' });
    }
};

export const getPropuestas = async (request: FastifyRequest, reply: FastifyReply) => {
    const prisma = request.server.prisma;
    const usuario = request.user as any;

    try {
        let where: any = {};

        // Use all-caps directly as defined in Rol enum
        // Limit Students to their own proposals, but allow staff (TUTOR, DIRECTOR, etc.) to see ALL.
        if (usuario.rol === 'ESTUDIANTE') {
            where = { fkEstudiante: Number(usuario.id) };
        }
        // For TUTOR, DIRECTOR, COORDINADOR, DOCENTE_INTEGRACION: Do NOT filter by assignment.
        // They should see all proposals to provide feedback (Forum style).

        // Permitir filtrar por estudianteId si es DIRECTOR o COORDINADOR
        const { estudianteId } = request.query as any;
        if (estudianteId && ['DIRECTOR', 'COORDINADOR'].includes(usuario.rol)) {
            if (estudianteId === 'undefined') {
                return reply.code(400).send({ message: 'ID de estudiante inválido (undefined)' });
            }
            const eid = Number(estudianteId);
            if (!isNaN(eid)) {
                where.fkEstudiante = eid;
            }
        }


        const propuestas = await prisma.propuesta.findMany({
            where,
            include: {
                estudiante: {
                    include: {
                        estudiantePerfil: true
                    }
                },
                areaConocimiento: true,
                votacionesTutor: {
                    include: {
                        tutor: {
                            select: { nombres: true, apellidos: true }
                        }
                    }
                },
                comentarios: {
                    include: {
                        usuario: {
                            select: {
                                nombres: true,
                                apellidos: true,
                                rol: true,
                                // @ts-ignore
                                roles: true,
                                // @ts-ignore
                                designacion: true
                            }
                        }
                    },
                    orderBy: { id: 'asc' }
                },
                trabajosTitulacion: {
                    include: {
                        tutor: {
                            select: {
                                nombres: true,
                                apellidos: true,
                                correoInstitucional: true,
                                rol: true,
                                // @ts-ignore
                                roles: true,
                                // @ts-ignore
                                designacion: true
                            }
                        }
                    }
                },
                entregablesFinales: true,
                defensaPrivada: {
                    include: {
                        participantes: {
                            include: {
                                usuario: {
                                    select: { id: true, nombres: true, apellidos: true, rol: true, correoInstitucional: true }
                                }
                            }
                        }
                    }
                },
                defensaPublica: {
                    include: {
                        participantes: {
                            include: {
                                usuario: {
                                    select: { id: true, nombres: true, apellidos: true, rol: true, correoInstitucional: true }
                                }
                            }
                        }
                    }
                }
            }
        });

        // Agregar myEvaluation a cada defensa
        const propuestasWithMyEvaluation = propuestas.map(propuesta => {
            const result: any = { ...propuesta };

            // Agregar myEvaluation a defensaPrivada
            if (result.defensaPrivada && result.defensaPrivada.participantes) {
                const myParticipacion = result.defensaPrivada.participantes.find(
                    (p: any) => p.usuario && p.usuario.id === Number(usuario.id)
                );
                result.defensaPrivada.myEvaluation = myParticipacion ? {
                    calificacion: myParticipacion.calificacion,
                    comentario: myParticipacion.comentario
                } : null;
            }

            // Agregar myEvaluation a defensaPublica
            if (result.defensaPublica && result.defensaPublica.participantes) {
                const myParticipacion = result.defensaPublica.participantes.find(
                    (p: any) => p.usuario && p.usuario.id === Number(usuario.id)
                );
                result.defensaPublica.myEvaluation = myParticipacion ? {
                    calificacion: myParticipacion.calificacion,
                    comentario: myParticipacion.comentario
                } : null;
            }

            return result;
        });


        return reply.code(200).send(propuestasWithMyEvaluation);
    } catch (error: any) {
        request.log.error(`[ERROR] getPropuestas: ${error.message}`);
        console.error("Full Error Prisma getPropuestas:", error);
        return reply.code(500).send({
            message: 'Error obteniendo propuestas',
            error: error.message,
            prismaError: error.code // Prisma error code if available
        });
    }
};

export const getPropuestaById = async (request: FastifyRequest, reply: FastifyReply) => {
    const prisma = request.server.prisma;
    const { id } = request.params as any;

    request.log.info({ proposalId: id }, 'Fetching proposal by ID');

    try {
        const propostaId = Number(id);
        if (isNaN(propostaId)) {
            request.log.warn({ proposalId: id }, 'Invalid proposal ID');
            return reply.code(400).send({ message: 'ID de propuesta inválido' });
        }

        const propuesta = await prisma.propuesta.findUnique({
            where: { id: propostaId },
            include: {
                estudiante: {
                    select: {
                        id: true,
                        nombres: true,
                        apellidos: true,
                        cedula: true,
                        correoInstitucional: true,
                        rol: true,
                        // @ts-ignore
                        roles: true,
                        // @ts-ignore
                        designacion: true,
                        estudiantePerfil: true
                    }
                },
                areaConocimiento: true,
                actividades: {
                    include: {
                        evidencias: true
                    }
                },
                trabajosTitulacion: {
                    include: {
                        tutor: true
                    }
                },
                comentarios: {
                    include: {
                        usuario: {
                            select: {
                                nombres: true,
                                apellidos: true,
                                rol: true,
                                // @ts-ignore
                                roles: true,
                                // @ts-ignore
                                designacion: true
                            }
                        }
                    },
                    orderBy: { id: 'asc' }
                },
                entregablesFinales: true,
                defensaPrivada: {
                    include: {
                        participantes: {
                            include: {
                                usuario: {
                                    select: { id: true, nombres: true, apellidos: true, rol: true, correoInstitucional: true }
                                }
                            }
                        }
                    }
                },
                defensaPublica: {
                    include: {
                        participantes: {
                            include: {
                                usuario: {
                                    select: { id: true, nombres: true, apellidos: true, rol: true, correoInstitucional: true }
                                }
                            }
                        }
                    }
                }
            }
        });

        if (!propuesta) {
            request.log.info({ proposalId: propostaId }, 'Proposal not found');
            return reply.code(404).send({ message: 'Propuesta no encontrada' });
        }
        return propuesta;
    } catch (error) {
        request.log.error({ error, proposalId: id }, 'Error obtaining proposal');
        return reply.code(500).send({ message: 'Error obteniendo propuesta' });
    }
};

export const updatePropuesta = async (request: FastifyRequest, reply: FastifyReply) => {
    const prisma = request.server.prisma;
    const { id } = request.params as any;

    try {
        const parts = request.parts();
        const data: any = {};
        let fileUrl = null;

        for await (const part of parts) {
            if (part.type === 'file') {
                const uploadDir = path.join(__dirname, '../../uploads/propuestas');
                if (!fs.existsSync(uploadDir)) {
                    fs.mkdirSync(uploadDir, { recursive: true });
                }

                const timestamp = Date.now();
                const filename = `${timestamp}-${part.filename.replace(/\s/g, '_')}`;
                const filepath = path.join(uploadDir, filename);

                await pump(part.file, fs.createWriteStream(filepath));
                fileUrl = `/api/v1/propuestas/file/${filename}`;
            } else {
                // part.type === 'field'
                data[part.fieldname] = part.value;
            }
        }

        // Limpiar campos que no deben actualizarse directamente o necesitan conversión
        delete data.estado;
        delete data.fkEstudiante;

        if (data.areaConocimientoId) {
            data.areaConocimientoId = Number(data.areaConocimientoId);
        }

        if (fileUrl) {
            data.archivoUrl = fileUrl;
        }

        // Mapear campos si vienen con nombres del frontend diferentes
        if (data.objetivos === undefined && data.objetivo !== undefined) {
            data.objetivos = data.objetivo;
            delete data.objetivo;
        }

        const propuestaIdNum = Number(id);
        if (isNaN(propuestaIdNum)) {
            request.log.warn({ proposalId: id }, 'Invalid proposal ID for update');
            return reply.code(400).send({ message: 'ID de propuesta inválido' });
        }

        const propuestaActualizada = await prisma.propuesta.update({
            where: { id: propuestaIdNum },
            data: {
                ...data
            },
            include: {
                areaConocimiento: true
            }
        });

        request.log.info({ proposalId: propuestaIdNum }, 'Proposal updated successfully');
        return propuestaActualizada;
    } catch (error) {
        request.log.error({ error, proposalId: id }, 'Error updating proposal');
        const errorMessage = (error as any).code === 'P2025'
            ? 'La propuesta no existe'
            : 'Error actualizando propuesta. Verifique los datos e intente de nuevo.';
        return reply.code(500).send({ message: errorMessage });
    }
};

export const deletePropuesta = async (request: FastifyRequest, reply: FastifyReply) => {
    const prisma = request.server.prisma;
    const { id } = request.params as any;

    try {
        await prisma.propuesta.delete({
            where: { id: Number(id) }
        });
        return reply.code(204).send();
    } catch (error) {
        request.log.error(error);
        return reply.code(500).send({ message: 'Error eliminando propuesta' });
    }
};

export const updateEstadoPropuesta = async (request: FastifyRequest, reply: FastifyReply) => {
    const prisma = request.server.prisma;
    const { id } = request.params as any;
    const { estado } = request.body as any;

    try {
        const propId = Number(id);
        if (estado === 'APROBADA') {
            // Obtener la propuesta para saber a qué estudiante pertenece
            const currentProp = await prisma.propuesta.findUnique({
                where: { id: propId }
            });
            if (!currentProp) return reply.code(404).send({ message: 'Propuesta no encontrada' });

            // Verificar si el estudiante ya tiene una propuesta aprobada (distinta a esta)
            const approvedExists = await prisma.propuesta.findFirst({
                where: {
                    fkEstudiante: currentProp.fkEstudiante,
                    estado: 'APROBADA',
                    id: { not: propId }
                }
            });

            if (approvedExists) {
                return reply.code(409).send({ message: 'El estudiante ya tiene una propuesta aprobada. No se puede aprobar otra.' });
            }
        }

        const propuestaActualizada = await prisma.propuesta.update({
            where: { id: propId },
            data: {
                estado
            }
        });
        return propuestaActualizada;
    } catch (error) {
        request.log.error(error);
        return reply.code(500).send({ message: 'Error actualizando propuesta' });
    }
};

/**
 * Revisar propuesta (DIRECTOR/COORDINADOR)
 * Acceso: DIRECTOR, COORDINADOR
 */
export const revisarPropuesta = async (request: FastifyRequest, reply: FastifyReply) => {
    const prisma = request.server.prisma;
    const { id } = request.params as any;
    const { estadoRevision, comentariosRevision } = request.body as any;
    const usuario = request.user as any;

    try {
        const propId = Number(id);
        // Verificar que sea DIRECTOR, COORDINADOR, TUTOR o DOCENTE_INTEGRACION
        if (!['DIRECTOR', 'COORDINADOR', 'TUTOR', 'DOCENTE_INTEGRACION'].includes(usuario.rol)) {
            return reply.code(403).send({ message: 'No tienes permisos para revisar propuestas' });
        }

        // Roles que PUEDEN cambiar el estado (Aprobar/Rechazar)
        const rolesConAutoridad = ['DIRECTOR', 'COORDINADOR', 'ADMIN'];
        const tieneAutoridad = rolesConAutoridad.includes(usuario.rol);

        // Fetch proposal to check current status and student
        let currentProp: any = await prisma.propuesta.findUnique({
            where: { id: propId },
            include: { estudiante: true }
        });
        if (!currentProp) return reply.code(404).send({ message: 'Propuesta no encontrada' });

        // Si no tiene autoridad y el estado enviado es diferente al actual, rechazar
        if (!tieneAutoridad && estadoRevision !== currentProp.estado) {
            return reply.code(403).send({ message: 'Tu rol no tiene permisos para cambiar el estado de la propuesta, solo puedes enviar comentarios.' });
        }

        if (estadoRevision === 'APROBADA') {
            // Verificar si el estudiante ya tiene una propuesta aprobada (distinta a esta)
            const approvedExists = await prisma.propuesta.findFirst({
                where: {
                    fkEstudiante: currentProp.fkEstudiante,
                    estado: 'APROBADA',
                    id: { not: propId }
                }
            });

            if (approvedExists) {
                return reply.code(409).send({ message: 'El estudiante ya tiene una propuesta aprobada. No se puede aprobar otra.' });
            }
        }


        // Save comment in Comentarios table if provided
        if (comentariosRevision) {
            await prisma.comentario.create({
                data: {
                    propuestaId: propId,
                    usuarioId: usuario.id,
                    descripcion: comentariosRevision
                }
            });
        }

        const propuestaActualizada = await prisma.propuesta.update({
            where: { id: propId },
            data: {
                estado: estadoRevision,
                comentarioRevision: comentariosRevision,
                fechaRevision: new Date()
            }
        });

        // NOTIFICACIÓN: Si se aprueba, notificar al estudiante
        if (estadoRevision === 'APROBADA') {
            try {
                await prisma.notificacion.create({
                    data: {
                        usuarioId: propuestaActualizada.fkEstudiante,
                        mensaje: `Tu propuesta "${propuestaActualizada.titulo}" ha sido aprobada.`,
                        leido: false
                    }
                });
            } catch (notifErr) {
                request.log.error(`Error creando notificación: ${notifErr}`);
                // No bloqueamos la respuesta principal por error en notificación
            }
        } else if (estadoRevision === 'RECHAZADA' || estadoRevision === 'APROBADA_CON_COMENTARIOS') {
            try {
                const tipo = estadoRevision === 'RECHAZADA' ? 'rechazada' : 'observada';
                await prisma.notificacion.create({
                    data: {
                        usuarioId: propuestaActualizada.fkEstudiante,
                        mensaje: `Tu propuesta "${propuestaActualizada.titulo}" ha sido ${tipo}. Por favor revisa los comentarios.`,
                        leido: false
                    }
                });
            } catch (notifErr) {
                request.log.error(`Error creando notificación: ${notifErr}`);
            }
        }

        return propuestaActualizada;
    } catch (error) {
        request.log.error(error);
        return reply.code(500).send({ message: 'Error revisando propuesta' });
    }
};

export const uploadPropuestaFile = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
        const data = await request.file();
        if (!data) {
            return reply.code(400).send({ message: 'No se subió ningún archivo' });
        }

        const uploadDir = path.join(__dirname, '../../uploads/propuestas');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }

        const timestamp = Date.now();
        const filename = `${timestamp}-${data.filename.replace(/\s/g, '_')}`;
        const filepath = path.join(uploadDir, filename);

        await pump(data.file, fs.createWriteStream(filepath));

        const fileUrl = `/api/v1/propuestas/file/${filename}`;

        return reply.code(200).send({ url: fileUrl });
    } catch (error) {
        request.log.error(error);
        return reply.code(500).send({ message: 'Error subiendo archivo' });
    }
};

export const servePropuestaFile = async (request: FastifyRequest, reply: FastifyReply) => {
    const { filename } = request.params as any;
    const uploadDir = path.join(__dirname, '../../uploads/propuestas');
    const filePath = path.join(uploadDir, filename);

    if (!filePath.startsWith(uploadDir)) {
        return reply.code(403).send({ message: 'Acceso denegado' });
    }

    if (!fs.existsSync(filePath)) {
        return reply.code(404).send({ message: 'Archivo no encontrado' });
    }

    const stream = fs.createReadStream(filePath);
    const ext = path.extname(filename).toLowerCase();
    let contentType = 'application/octet-stream';
    if (ext === '.pdf') contentType = 'application/pdf';
    else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
    else if (ext === '.png') contentType = 'image/png';

    reply.header('Content-Type', contentType);
    return reply.send(stream);
};
