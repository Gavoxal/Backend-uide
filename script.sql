-- BASE SCHEMA (TABLES AND RELATIONSHIPS)
-- Generated from Prisma Schema

-- CreateTable
CREATE TABLE `usuarios` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `cedula` VARCHAR(15) NOT NULL,
    `nombres` VARCHAR(191) NOT NULL,
    `apellidos` VARCHAR(191) NOT NULL,
    `correo_institucional` VARCHAR(191) NOT NULL,
    `rol` ENUM('ESTUDIANTE', 'TUTOR', 'DIRECTOR', 'COORDINADOR', 'COMITE', 'DOCENTE_INTEGRACION') NOT NULL DEFAULT 'ESTUDIANTE',
    `designacion` VARCHAR(100) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `usuarios_cedula_key`(`cedula`),
    UNIQUE INDEX `usuarios_correo_institucional_key`(`correo_institucional`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `auth` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `username` VARCHAR(191) NOT NULL,
    `password` VARCHAR(191) NOT NULL,
    `usuario_id` INTEGER NOT NULL,

    UNIQUE INDEX `auth_username_key`(`username`),
    UNIQUE INDEX `auth_usuario_id_key`(`usuario_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `areas_conocimiento` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `codigo` VARCHAR(50) NOT NULL,
    `nombre` VARCHAR(191) NOT NULL,
    `descripcion` TEXT NULL,

    UNIQUE INDEX `areas_conocimiento_codigo_key`(`codigo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `propuestas` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `titulo` VARCHAR(191) NOT NULL,
    `objetivos` TEXT NOT NULL,
    `problematica` TEXT NULL,
    `area_conocimiento_id` INTEGER NOT NULL,
    `alcance` VARCHAR(191) NULL,
    `archivo_url` VARCHAR(191) NULL,
    `fecha_publicacion` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `estado` ENUM('PENDIENTE', 'APROBADA', 'APROBADA_CON_COMENTARIOS', 'RECHAZADA') NOT NULL DEFAULT 'PENDIENTE',
    `fk_estudiante` INTEGER NOT NULL,
    `fecha_defensa` DATETIME(3) NULL,
    `resultado_defensa` ENUM('APROBADO', 'REPROBADO', 'PENDIENTE') NULL DEFAULT 'PENDIENTE',
    `carrera` VARCHAR(191) NULL,
    `malla` VARCHAR(100) NULL,
    `comentario_revision` TEXT NULL,
    `fecha_revision` DATETIME(3) NULL,
    `revisado_por` INTEGER NULL,

    INDEX `propuestas_area_conocimiento_id_fkey`(`area_conocimiento_id`),
    INDEX `propuestas_fk_estudiante_fkey`(`fk_estudiante`),
    INDEX `propuestas_revisado_por_fkey`(`revisado_por`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trabajo_titulacion` (
    `propuestas_id` INTEGER NOT NULL,
    `fk_tutor_id` INTEGER NOT NULL,
    `fecha_asignacion` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `estado_asignacion` ENUM('ACTIVO', 'REASIGNADO', 'FINALIZADO') NOT NULL DEFAULT 'ACTIVO',
    `observaciones` TEXT NULL,

    INDEX `trabajo_titulacion_fk_tutor_id_fkey`(`fk_tutor_id`),
    PRIMARY KEY (`propuestas_id`, `fk_tutor_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `actividades` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nombre` VARCHAR(191) NOT NULL,
    `descripcion` TEXT NULL,
    `propuesta_id` INTEGER NOT NULL,
    `tipo` ENUM('DOCENCIA', 'TUTORIA') NOT NULL DEFAULT 'DOCENCIA',
    `fecha_asignacion` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `fecha_activacion` DATETIME(3) NULL,
    `fecha_entrega` DATETIME(3) NULL,
    `semana` INTEGER NULL,
    `requisitos` JSON NULL,
    `estado` ENUM('ENTREGADO', 'NO_ENTREGADO') NOT NULL DEFAULT 'NO_ENTREGADO',

    INDEX `actividades_propuesta_id_fkey`(`propuesta_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `evidencias` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `semana` INTEGER NOT NULL,
    `contenido` TEXT NOT NULL,
    `archivo_url` VARCHAR(191) NULL,
    `fecha_entrega` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `estado` ENUM('ENTREGADO', 'NO_ENTREGADO') NOT NULL DEFAULT 'ENTREGADO',
    `actividad_id` INTEGER NOT NULL,
    `calificacion_tutor` DECIMAL(4, 2) NULL,
    `feedback_tutor` TEXT NULL,
    `fecha_calificacion_tutor` DATETIME(3) NULL,
    `estado_revision_tutor` ENUM('PENDIENTE', 'APROBADO', 'RECHAZADO', 'REQUIERE_CAMBIOS') NULL DEFAULT 'PENDIENTE',
    `calificacion_docente` DECIMAL(4, 2) NULL,
    `feedback_docente` TEXT NULL,
    `fecha_calificacion_docente` DATETIME(3) NULL,
    `estado_revision_docente` ENUM('PENDIENTE', 'APROBADO', 'RECHAZADO', 'REQUIERE_CAMBIOS') NULL DEFAULT 'PENDIENTE',
    `calificacion_final` DECIMAL(4, 2) NULL,
    `ponderacion_tutor` DECIMAL(3, 2) NOT NULL DEFAULT 0.40,
    `ponderacion_docente` DECIMAL(3, 2) NOT NULL DEFAULT 0.60,

    INDEX `evidencias_actividad_id_fkey`(`actividad_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `comentarios` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `evidencia_id` INTEGER NULL,
    `propuesta_id` INTEGER NULL,
    `usuario_id` INTEGER NOT NULL,
    `descripcion` TEXT NULL,

    INDEX `comentarios_evidencia_id_fkey`(`evidencia_id`),
    INDEX `comentarios_propuesta_id_fkey`(`propuesta_id`),
    INDEX `comentarios_usuario_id_fkey`(`usuario_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalogo_prerequisitos` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nombre` VARCHAR(191) NOT NULL,
    `descripcion` TEXT NULL,
    `orden` INTEGER NOT NULL DEFAULT 1,
    `activo` BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `estudiante_prerequisitos` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `prerequisito_id` INTEGER NOT NULL,
    `cumplido` BOOLEAN NOT NULL DEFAULT false,
    `archivo_url` VARCHAR(191) NULL,
    `fecha_cumplimiento` DATETIME(3) NULL,
    `fecha_actualizacion` DATETIME(3) NULL,
    `fk_estudiante` INTEGER NOT NULL,

    INDEX `estudiante_prerequisitos_prerequisito_id_fkey`(`prerequisito_id`),
    UNIQUE INDEX `estudiante_prerequisitos_fk_estudiante_prerequisito_id_key`(`fk_estudiante`, `prerequisito_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notificaciones` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `mensaje` TEXT NOT NULL,
    `leido` BOOLEAN NOT NULL DEFAULT false,
    `fecha_creacion` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `usuario_id` INTEGER NOT NULL,

    INDEX `notificaciones_usuario_id_fkey`(`usuario_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `entregables_finales` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `tipo` ENUM('TESIS', 'MANUAL_USUARIO', 'REPOSITORIO', 'ARTICULO') NOT NULL,
    `url_archivo` VARCHAR(255) NOT NULL,
    `fecha_subida` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `propuestas_id` INTEGER NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    INDEX `entregables_finales_propuestas_id_fkey`(`propuestas_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `comite` (
    `usuario_id` INTEGER NOT NULL,
    `trabajo_titulacion_propuestas_id` INTEGER NOT NULL,
    `rol` ENUM('Jurado 1', 'Jurado 2', 'Presidente') NOT NULL,
    `calificacion` DECIMAL(4, 2) NULL,
    `fecha_asignada` DATE NULL,
    `hora_defensa` TIME(0) NULL,
    `aula_defensa` VARCHAR(50) NULL,
    `comentarios` TEXT NULL,
    `estado` ENUM('ACTIVO', 'INACTIVO') NOT NULL DEFAULT 'ACTIVO',

    INDEX `comite_trabajo_titulacion_propuestas_id_fkey`(`trabajo_titulacion_propuestas_id`),
    PRIMARY KEY (`usuario_id`, `trabajo_titulacion_propuestas_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `estudiantes_perfil` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `sexo` VARCHAR(20) NULL,
    `estado_escuela` VARCHAR(50) NULL,
    `sede` VARCHAR(100) NULL,
    `escuela` VARCHAR(100) NULL,
    `codigo_malla` VARCHAR(50) NULL,
    `malla` VARCHAR(100) NULL,
    `periodo_lectivo` VARCHAR(100) NULL,
    `ciudad` VARCHAR(100) NULL,
    `provincia` VARCHAR(100) NULL,
    `pais` VARCHAR(100) NULL,
    `usuario_id` INTEGER NOT NULL,

    UNIQUE INDEX `estudiantes_perfil_usuario_id_key`(`usuario_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tutor_perfil` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `titulo` VARCHAR(100) NULL,
    `celular` VARCHAR(20) NULL,
    `sede` VARCHAR(100) NULL,
    `departamento` VARCHAR(100) NULL,
    `especialidad` VARCHAR(100) NULL,
    `usuario_id` INTEGER NOT NULL,

    UNIQUE INDEX `tutor_perfil_usuario_id_key`(`usuario_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mcp_auth` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(191) NOT NULL,
    `codigo` VARCHAR(6) NOT NULL,
    `token` VARCHAR(64) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expires_at` DATETIME(3) NOT NULL,

    INDEX `mcp_auth_email_idx`(`email`),
    INDEX `mcp_auth_token_idx`(`token`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bitacora_reuniones` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `tutor_id` INTEGER NOT NULL,
    `estudiante_id` INTEGER NOT NULL,
    `propuesta_id` INTEGER NOT NULL,
    `fecha` DATE NOT NULL,
    `hora_inicio` TIME(0) NOT NULL,
    `hora_fin` TIME(0) NOT NULL,
    `modalidad` ENUM('PRESENCIAL', 'VIRTUAL', 'HIBRIDA') NOT NULL,
    `motivo` VARCHAR(191) NOT NULL,
    `resumen` TEXT NULL,
    `compromisos` JSON NULL,
    `asistio` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `bitacora_reuniones_tutor_id_estudiante_id_idx`(`tutor_id`, `estudiante_id`),
    INDEX `bitacora_reuniones_propuesta_id_idx`(`propuesta_id`),
    INDEX `bitacora_reuniones_estudiante_id_fkey`(`estudiante_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `votacion_tutores` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `estudiante_id` INTEGER NOT NULL,
    `tutor_id` INTEGER NOT NULL,
    `propuesta_id` INTEGER NOT NULL,
    `prioridad` INTEGER NOT NULL,
    `justificacion` TEXT NULL,
    `fecha_votacion` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `votacion_tutores_propuesta_id_idx`(`propuesta_id`),
    INDEX `votacion_tutores_tutor_id_fkey`(`tutor_id`),
    UNIQUE INDEX `votacion_tutores_estudiante_id_propuesta_id_prioridad_key`(`estudiante_id`, `propuesta_id`, `prioridad`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `evaluacion_defensa_privada` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `propuesta_id` INTEGER NOT NULL,
    `fecha_defensa` DATE NULL,
    `hora_defensa` TIME(0) NULL,
    `aula` VARCHAR(50) NULL,
    `estado` ENUM('PENDIENTE', 'PROGRAMADA', 'APROBADA', 'RECHAZADA') NOT NULL DEFAULT 'PENDIENTE',
    `calificacion` DECIMAL(4, 2) NULL,
    `comentarios` TEXT NULL,
    `fecha_evaluacion` DATETIME(3) NULL,

    UNIQUE INDEX `evaluacion_defensa_privada_propuesta_id_key`(`propuesta_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `participante_defensa_privada` (
    `evaluacion_id` INTEGER NOT NULL,
    `usuario_id` INTEGER NOT NULL,
    `tipo_participante` ENUM('TUTOR', 'COMITE', 'DIRECTOR', 'COORDINADOR') NOT NULL,
    `rol` VARCHAR(50) NULL,
    `comentario` TEXT NULL,
    `calificacion` DECIMAL(4, 2) NULL,

    INDEX `participante_defensa_privada_usuario_id_fkey`(`usuario_id`),
    PRIMARY KEY (`evaluacion_id`, `usuario_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `evaluacion_defensa_publica` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `propuesta_id` INTEGER NOT NULL,
    `fecha_defensa` DATE NULL,
    `hora_defensa` TIME(0) NULL,
    `aula` VARCHAR(50) NULL,
    `estado` ENUM('BLOQUEADA', 'PENDIENTE', 'PROGRAMADA', 'APROBADA', 'RECHAZADA') NOT NULL DEFAULT 'BLOQUEADA',
    `calificacion` DECIMAL(4, 2) NULL,
    `comentarios` TEXT NULL,
    `fecha_evaluacion` DATETIME(3) NULL,

    UNIQUE INDEX `evaluacion_defensa_publica_propuesta_id_key`(`propuesta_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `participante_defensa_publica` (
    `evaluacion_id` INTEGER NOT NULL,
    `usuario_id` INTEGER NOT NULL,
    `tipo_participante` ENUM('TUTOR', 'COMITE', 'DIRECTOR', 'COORDINADOR') NOT NULL,
    `rol` VARCHAR(50) NULL,
    `comentario` TEXT NULL,
    `calificacion` DECIMAL(4, 2) NULL,

    INDEX `participante_defensa_publica_usuario_id_fkey`(`usuario_id`),
    PRIMARY KEY (`evaluacion_id`, `usuario_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `auth` ADD CONSTRAINT `auth_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `propuestas` ADD CONSTRAINT `propuestas_area_conocimiento_id_fkey` FOREIGN KEY (`area_conocimiento_id`) REFERENCES `areas_conocimiento`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `propuestas` ADD CONSTRAINT `propuestas_fk_estudiante_fkey` FOREIGN KEY (`fk_estudiante`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `propuestas` ADD CONSTRAINT `propuestas_revisado_por_fkey` FOREIGN KEY (`revisado_por`) REFERENCES `usuarios`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `trabajo_titulacion` ADD CONSTRAINT `trabajo_titulacion_fk_tutor_id_fkey` FOREIGN KEY (`fk_tutor_id`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `trabajo_titulacion` ADD CONSTRAINT `trabajo_titulacion_propuestas_id_fkey` FOREIGN KEY (`propuestas_id`) REFERENCES `propuestas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `actividades` ADD CONSTRAINT `actividades_propuesta_id_fkey` FOREIGN KEY (`propuesta_id`) REFERENCES `propuestas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `evidencias` ADD CONSTRAINT `evidencias_actividad_id_fkey` FOREIGN KEY (`actividad_id`) REFERENCES `actividades`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `comentarios` ADD CONSTRAINT `comentarios_evidencia_id_fkey` FOREIGN KEY (`evidencia_id`) REFERENCES `evidencias`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `comentarios` ADD CONSTRAINT `comentarios_propuesta_id_fkey` FOREIGN KEY (`propuesta_id`) REFERENCES `propuestas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `comentarios` ADD CONSTRAINT `comentarios_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `estudiante_prerequisitos` ADD CONSTRAINT `estudiante_prerequisitos_fk_estudiante_fkey` FOREIGN KEY (`fk_estudiante`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `estudiante_prerequisitos` ADD CONSTRAINT `estudiante_prerequisitos_prerequisito_id_fkey` FOREIGN KEY (`prerequisito_id`) REFERENCES `catalogo_prerequisitos`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notificaciones` ADD CONSTRAINT `notificaciones_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `entregables_finales` ADD CONSTRAINT `entregables_finales_propuestas_id_fkey` FOREIGN KEY (`propuestas_id`) REFERENCES `propuestas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `comite` ADD CONSTRAINT `comite_trabajo_titulacion_propuestas_id_fkey` FOREIGN KEY (`trabajo_titulacion_propuestas_id`) REFERENCES `propuestas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `comite` ADD CONSTRAINT `comite_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `estudiantes_perfil` ADD CONSTRAINT `estudiantes_perfil_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tutor_perfil` ADD CONSTRAINT `tutor_perfil_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bitacora_reuniones` ADD CONSTRAINT `bitacora_reuniones_estudiante_id_fkey` FOREIGN KEY (`estudiante_id`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bitacora_reuniones` ADD CONSTRAINT `bitacora_reuniones_propuesta_id_fkey` FOREIGN KEY (`propuesta_id`) REFERENCES `propuestas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bitacora_reuniones` ADD CONSTRAINT `bitacora_reuniones_tutor_id_fkey` FOREIGN KEY (`tutor_id`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `votacion_tutores` ADD CONSTRAINT `votacion_tutores_estudiante_id_fkey` FOREIGN KEY (`estudiante_id`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `votacion_tutores` ADD CONSTRAINT `votacion_tutores_propuesta_id_fkey` FOREIGN KEY (`propuesta_id`) REFERENCES `propuestas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `votacion_tutores` ADD CONSTRAINT `votacion_tutores_tutor_id_fkey` FOREIGN KEY (`tutor_id`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `evaluacion_defensa_privada` ADD CONSTRAINT `evaluacion_defensa_privada_propuesta_id_fkey` FOREIGN KEY (`propuesta_id`) REFERENCES `propuestas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `participante_defensa_privada` ADD CONSTRAINT `participante_defensa_privada_evaluacion_id_fkey` FOREIGN KEY (`evaluacion_id`) REFERENCES `evaluacion_defensa_privada`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `participante_defensa_privada` ADD CONSTRAINT `participante_defensa_privada_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `evaluacion_defensa_publica` ADD CONSTRAINT `evaluacion_defensa_publica_propuesta_id_fkey` FOREIGN KEY (`propuesta_id`) REFERENCES `propuestas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `participante_defensa_publica` ADD CONSTRAINT `participante_defensa_publica_evaluacion_id_fkey` FOREIGN KEY (`evaluacion_id`) REFERENCES `evaluacion_defensa_publica`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `participante_defensa_publica` ADD CONSTRAINT `participante_defensa_publica_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;


-- ==========================================================
-- 2. ROW-LEVEL SECURITY (RLS) & VIEWS
-- ==========================================================

-- 2.1 SESSION FUNCTIONS
DROP FUNCTION IF EXISTS get_app_role;
DELIMITER //
CREATE FUNCTION get_app_role() RETURNS VARCHAR(50) 
CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
DETERMINISTIC READS SQL DATA
BEGIN RETURN @app_current_role; END //
DELIMITER ;

DROP FUNCTION IF EXISTS get_app_user_id;
DELIMITER //
CREATE FUNCTION get_app_user_id() RETURNS INT DETERMINISTIC READS SQL DATA
BEGIN RETURN @app_current_user_id; END //
DELIMITER ;

-- 2.2 SECURE VIEWS

-- Users View
DROP VIEW IF EXISTS v_usuarios_rls;
CREATE VIEW v_usuarios_rls AS
SELECT id, cedula, nombres, apellidos, correo_institucional, rol, designacion, created_at, updated_at
FROM usuarios u
WHERE 
    get_app_role() COLLATE utf8mb4_unicode_ci IN ('DIRECTOR', 'COORDINADOR', 'DOCENTE_INTEGRACION')
    OR u.id = get_app_user_id()
    OR (get_app_role() COLLATE utf8mb4_unicode_ci = 'TUTOR' AND u.id IN (
        SELECT p.fk_estudiante 
        FROM propuestas p 
        INNER JOIN trabajo_titulacion tt ON p.id = tt.propuestas_id 
        WHERE tt.fk_tutor_id = get_app_user_id()
    ));

-- Proposals View
DROP VIEW IF EXISTS v_propuestas_rls;
CREATE VIEW v_propuestas_rls AS
SELECT p.*, e.nombres as estudiante_nombres, e.apellidos as estudiante_apellidos
FROM propuestas p
INNER JOIN usuarios e ON p.fk_estudiante = e.id
WHERE 
    get_app_role() COLLATE utf8mb4_unicode_ci IN ('DIRECTOR', 'COORDINADOR', 'DOCENTE_INTEGRACION')
    OR p.fk_estudiante = get_app_user_id()
    OR (get_app_role() COLLATE utf8mb4_unicode_ci = 'TUTOR' AND p.id IN (
        SELECT tt.propuestas_id 
        FROM trabajo_titulacion tt 
        WHERE tt.fk_tutor_id = get_app_user_id()
    ));

-- Activities View
DROP VIEW IF EXISTS v_actividades_rls;
CREATE VIEW v_actividades_rls AS
SELECT a.*
FROM actividades a
INNER JOIN propuestas p ON a.propuesta_id = p.id
WHERE 
    get_app_role() COLLATE utf8mb4_unicode_ci IN ('DIRECTOR', 'COORDINADOR', 'DOCENTE_INTEGRACION')
    OR p.fk_estudiante = get_app_user_id()
    OR (get_app_role() COLLATE utf8mb4_unicode_ci = 'TUTOR' AND p.id IN (
        SELECT tt.propuestas_id 
        FROM trabajo_titulacion tt 
        WHERE tt.fk_tutor_id = get_app_user_id()
    ));

-- Meetings View
DROP VIEW IF EXISTS v_bitacora_rls;
CREATE VIEW v_bitacora_rls AS
SELECT b.*, e.nombres as estudiante_nombres, t.nombres as tutor_nombres
FROM bitacora_reuniones b
INNER JOIN usuarios e ON b.estudiante_id = e.id
INNER JOIN usuarios t ON b.tutor_id = t.id
WHERE 
    get_app_role() COLLATE utf8mb4_unicode_ci IN ('DIRECTOR', 'COORDINADOR')
    OR b.estudiante_id = get_app_user_id()
    OR b.tutor_id = get_app_user_id();

-- Notifications View
DROP VIEW IF EXISTS v_notificaciones_rls;
CREATE VIEW v_notificaciones_rls AS
SELECT * FROM notificaciones
WHERE usuario_id = get_app_user_id();

-- ==========================================================
-- 3. PERMISSIONS (MCP AGENT)
-- ==========================================================

CREATE USER IF NOT EXISTS 'mcp_agent'@'%' IDENTIFIED BY 'Agent_Secret_Pass_123!';
GRANT SELECT ON v_usuarios_rls TO 'mcp_agent'@'%';
GRANT SELECT ON v_propuestas_rls TO 'mcp_agent'@'%';
GRANT SELECT ON v_actividades_rls TO 'mcp_agent'@'%';
GRANT SELECT ON v_bitacora_rls TO 'mcp_agent'@'%';
GRANT SELECT ON v_notificaciones_rls TO 'mcp_agent'@'%';
GRANT EXECUTE ON FUNCTION get_app_role TO 'mcp_agent'@'%';
GRANT EXECUTE ON FUNCTION get_app_user_id TO 'mcp_agent'@'%';
GRANT SELECT ON usuarios TO 'mcp_agent'@'%';
GRANT SELECT, INSERT, UPDATE ON mcp_auth TO 'mcp_agent'@'%';

FLUSH PRIVILEGES;