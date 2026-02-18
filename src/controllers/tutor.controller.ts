import { FastifyReply, FastifyRequest } from 'fastify';

export const getMisEstudiantes = async (request: FastifyRequest, reply: FastifyReply) => {
    const prisma = request.server.prisma;
    const usuario = request.user as any; // From JWT

    try {
        // Obtenemos las propuestas donde el tutor está asignado en TrabajoTitulacion
        const propuestas = await (prisma.propuesta.findMany({
            where: {
                trabajosTitulacion: {
                    some: {
                        fkTutorId: Number(usuario.id)
                    }
                }
            },
            include: {
                estudiante: {
                    select: {
                        id: true,
                        cedula: true,
                        nombres: true,
                        apellidos: true,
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
                trabajosTitulacion: true // Para info extra si se requiere
            },
            orderBy: {
                fechaPublicacion: 'desc'
            }
        }) as any);

        // Transformamos para que el frontend vea una lista de "Estudiantes Asignados"
        // con su respectiva información de propuesta y actividad
        const estudiantesAsignados = await Promise.all(propuestas.map(async (p: any) => {
            // Buscamos info de actividades para este estudiante (vía propuesta)
            const actividades = await prisma.actividad.findMany({
                where: { propuestaId: p.id },
                include: {
                    evidencias: {
                        orderBy: { fechaEntrega: 'desc' },
                        take: 1
                    }
                }
            });

            // Contar evidencias totales
            const countEvidencias = await prisma.evidencia.count({
                where: { actividad: { propuestaId: p.id } }
            });

            // Contar actividades de tipo TUTORIA para el contador de semanas
            const countActividadesTutoria = await prisma.actividad.count({
                where: {
                    propuestaId: p.id,
                    tipo: 'TUTORIA'
                }
            });

            const ultimaEvidencia = actividades
                .flatMap(a => a.evidencias)
                .sort((a, b) => b.fechaEntrega.getTime() - a.fechaEntrega.getTime())[0];

            // Calcular semana actual basado en fecha de asignación del trabajo de titulación
            // Buscamos el trabajo de titulación donde este tutor está asignado a este estudiante (via propuesta)
            const trabajoTitulacion = p.trabajosTitulacion.find((tt: any) => tt.fkTutorId === Number(usuario.id));
            let semanaActual = 0;

            if (trabajoTitulacion?.fechaAsignacion) {
                const fechaInicio = new Date(trabajoTitulacion.fechaAsignacion);
                const fechaActual = new Date();
                const diffTime = Math.abs(fechaActual.getTime() - fechaInicio.getTime());
                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                semanaActual = Math.floor(diffDays / 7) + 1;
            }

            return {
                id: p.estudiante.id,
                nombres: p.estudiante.nombres,
                apellidos: p.estudiante.apellidos,
                cedula: p.estudiante.cedula,
                correo: p.estudiante.correoInstitucional,
                perfil: p.estudiante.estudiantePerfil,
                propuesta: {
                    id: p.id,
                    titulo: p.titulo,
                    estado: p.estado,
                    area: p.areaConocimiento?.nombre,
                    fechaPublicacion: p.fechaPublicacion,
                    // Nuevos campos para revisión
                    descripcion: p.objetivos, // Mapeamos objetivos como descripción principal
                    problematica: p.problematica,
                    archivoUrl: p.archivoUrl,
                    comentarioRevision: p.comentarioRevision
                },
                actividadResumen: {
                    totalEvidencias: countEvidencias,
                    totalActividadesTutoria: countActividadesTutoria, // Nuevo contador vinculado
                    ultimaFecha: ultimaEvidencia?.fechaEntrega || p.fechaPublicacion,
                    ultimoContenido: ultimaEvidencia?.contenido || 'Sin entregas aún'
                },
                semanaActual: semanaActual,
                totalSemanas: 16 // Estandarizado a 16
            };
        }));

        return estudiantesAsignados;
    } catch (error) {
        request.log.error(error);
        return reply.code(500).send({ message: 'Error recuperando estudiantes asignados' });
    }
};

export const getTutorProfile = async (request: FastifyRequest, reply: FastifyReply) => {
    const prisma = request.server.prisma;
    const usuario = request.user as any;

    try {
        const tutor = await prisma.usuario.findUnique({
            where: { id: Number(usuario.id) },
            include: {
                tutorPerfil: true
            }
        });

        if (!tutor) {
            return reply.code(404).send({ message: 'Tutor no encontrado' });
        }

        return tutor;
    } catch (error) {
        request.log.error(error);
        return reply.code(500).send({ message: 'Error obteniendo perfil del tutor' });
    }
};

export const updateTutorProfile = async (request: FastifyRequest, reply: FastifyReply) => {
    const prisma = request.server.prisma;
    const usuario = request.user as any;
    const { cedula, nombres, apellidos, titulo, celular, sede, departamento, especialidad, designacion } = request.body as any;

    try {
        const updatedTutor = await prisma.usuario.update({
            where: { id: Number(usuario.id) },
            data: {
                cedula: cedula || undefined,
                nombres: nombres || undefined,
                apellidos: apellidos || undefined,
                designacion: designacion || undefined,
                tutorPerfil: {
                    upsert: {
                        create: {
                            titulo,
                            celular,
                            sede,
                            departamento,
                            especialidad
                        },
                        update: {
                            titulo,
                            celular,
                            sede,
                            departamento,
                            especialidad
                        }
                    }
                }
            },
            include: {
                tutorPerfil: true
            }
        });

        return updatedTutor;
    } catch (error) {
        request.log.error(error);
        return reply.code(500).send({ message: 'Error actualizando perfil del tutor' });
    }
};

export const getMisEstudiantesNotas = async (request: FastifyRequest, reply: FastifyReply) => {
    const prisma = request.server.prisma;
    const usuario = request.user as any;

    try {
        const propuestas = await (prisma.propuesta.findMany({
            where: {
                trabajosTitulacion: {
                    some: {
                        fkTutorId: Number(usuario.id)
                    }
                }
            },
            include: {
                estudiante: {
                    select: {
                        id: true,
                        nombres: true,
                        apellidos: true,
                        cedula: true
                    }
                },
                actividades: {
                    include: {
                        evidencias: {
                            orderBy: { semana: 'asc' }
                        }
                    }
                }
            }
        }) as any);

        const estudiantesNotas = propuestas.map((p: any) => {
            // Inicializar array de 16 semanas con objetos { grade, evidenceId }
            const notasSemanales: any[] = new Array(16).fill(null).map((_, i) => ({
                week: i + 1,
                grade: null,
                evidenceId: null
            }));

            let suma = 0;
            let count = 0;

            p.actividades.forEach((act: any) => {
                // Filtro estricto: El tutor solo ve y califica sus actividades de TUTORIA
                if (act.tipo !== 'TUTORIA') return;

                act.evidencias.forEach((ev: any) => {
                    const semana = Number(ev.semana);
                    if (semana >= 1 && semana <= 16) {
                        const calif = ev.calificacionTutor ? Number(ev.calificacionTutor) : null;

                        if (!notasSemanales[semana - 1].evidences) {
                            notasSemanales[semana - 1].evidences = [];
                        }

                        notasSemanales[semana - 1].evidences.push({
                            id: ev.id,
                            grade: calif,
                            activityName: act.nombre,
                            tipo: act.tipo
                        });

                        // Fallback para UI actual
                        notasSemanales[semana - 1].grade = notasSemanales[semana - 1].evidences[0].grade;
                        notasSemanales[semana - 1].evidenceId = notasSemanales[semana - 1].evidences[0].id;

                        if (calif !== null) {
                            suma += calif;
                            count++;
                        }
                    }
                });
            });

            const promedio = count > 0 ? (suma / count).toFixed(2) : "0.00";

            return {
                studentId: p.estudiante.id,
                studentName: `${p.estudiante.nombres} ${p.estudiante.apellidos}`,
                cedula: p.estudiante.cedula,
                notas: notasSemanales,
                promedio: Number(promedio)
            };
        });

        return estudiantesNotas;
    } catch (error) {
        request.log.error(error);
        return reply.code(500).send({ message: 'Error recuperando notas de estudiantes' });
    }
};
