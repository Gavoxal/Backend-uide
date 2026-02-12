import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../../.env') });

// Configuración de la base de datos desde el .env
const db_url = process.env.DATABASE_URL;
let DB_CONFIG;

if (db_url) {
    // Parsear DATABASE_URL simple (mysql://user:pass@host:port/db)
    const matches = db_url.match(/mysql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/([^?]+)/);
    if (matches) {
        DB_CONFIG = {
            user: matches[1],
            password: matches[2],
            host: matches[3],
            port: matches[4],
            database: matches[5],
            multipleStatements: true,
            ssl: db_url.includes('sslmode=REQUIRED') ? { rejectUnauthorized: false } : undefined
        };
    }
}

// Fallback a config local si no hay URL o falla el parseo
if (!DB_CONFIG) {
    DB_CONFIG = {
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || 'root',
        database: process.env.DB_NAME || 'gradex',
        multipleStatements: true
    };
}

async function setupGlobalRLS() {
    console.log(`🚀 Conectando a ${DB_CONFIG.host} para configurar RLS Global...\n`);

    const connection = await mysql.createConnection(DB_CONFIG);

    try {
        // 1. Funciones auxiliares para obtener contexto
        console.log('📝 Creando funciones de contexto...');
        await connection.query(`DROP FUNCTION IF EXISTS get_current_user_id;`);
        await connection.query(`
            CREATE FUNCTION get_current_user_id() RETURNS INT DETERMINISTIC READS SQL DATA
            BEGIN RETURN @app_current_user_id; END;
        `);

        await connection.query(`DROP FUNCTION IF EXISTS get_current_role;`);
        await connection.query(`
            CREATE FUNCTION get_current_role() RETURNS VARCHAR(50) 
            CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
            DETERMINISTIC READS SQL DATA
            BEGIN RETURN @app_current_role; END;
        `);

        // 2. VISTA: v_mcp_estudiantes
        // El Director ve todos. El Tutor ve los que tiene asignados. El Estudiante se ve a sí mismo.
        console.log('📊 Creando vista v_mcp_estudiantes...');
        await connection.query(`DROP VIEW IF EXISTS v_mcp_estudiantes;`);
        await connection.query(`
            CREATE VIEW v_mcp_estudiantes AS
            SELECT u.id, u.cedula, u.nombres, u.apellidos, u.correo_institucional, u.rol,
                   ep.sede, ep.escuela, ep.malla, ep.periodo_lectivo
            FROM usuarios u
            LEFT JOIN estudiantes_perfil ep ON u.id = ep.usuario_id
            WHERE 
                get_current_role() COLLATE utf8mb4_unicode_ci IN ('DIRECTOR', 'COORDINADOR')
                OR (get_current_role() COLLATE utf8mb4_unicode_ci = 'ESTUDIANTE' AND u.id = get_current_user_id())
                OR (get_current_role() COLLATE utf8mb4_unicode_ci IN ('TUTOR', 'DOCENTE_INTEGRACION') AND u.id IN (
                    SELECT p.fk_estudiante FROM propuestas p
                    INNER JOIN trabajo_titulacion tt ON p.id = tt.propuestas_id
                    WHERE tt.fk_tutor_id = get_current_user_id()
                ));
        `);

        // 3. VISTA: v_mcp_propuestas
        console.log('📊 Creando vista v_mcp_propuestas...');
        await connection.query(`DROP VIEW IF EXISTS v_mcp_propuestas;`);
        await connection.query(`
            CREATE VIEW v_mcp_propuestas AS
            SELECT p.*, 
                   CONCAT(e.nombres, ' ', e.apellidos) as estudiante_nombre,
                   ac.nombre as area_nombre
            FROM propuestas p
            INNER JOIN usuarios e ON p.fk_estudiante = e.id
            LEFT JOIN areas_conocimiento ac ON p.area_conocimiento_id = ac.id
            WHERE 
                get_current_role() COLLATE utf8mb4_unicode_ci IN ('DIRECTOR', 'COORDINADOR')
                OR (get_current_role() COLLATE utf8mb4_unicode_ci = 'ESTUDIANTE' AND p.fk_estudiante = get_current_user_id())
                OR (get_current_role() COLLATE utf8mb4_unicode_ci IN ('TUTOR', 'DOCENTE_INTEGRACION') AND p.id IN (
                    SELECT tt.propuestas_id FROM trabajo_titulacion tt WHERE tt.fk_tutor_id = get_current_user_id()
                ));
        `);

        // 4. VISTA: v_mcp_prerequisitos
        console.log('📊 Creando vista v_mcp_prerequisitos...');
        await connection.query(`DROP VIEW IF EXISTS v_mcp_prerequisitos;`);
        await connection.query(`
            CREATE VIEW v_mcp_prerequisitos AS
            SELECT ep.*, cp.nombre as requisito_nombre, u.nombres as estudiante_nombres, u.apellidos as estudiante_apellidos
            FROM estudiante_prerequisitos ep
            INNER JOIN catalogo_prerequisitos cp ON ep.prerequisito_id = cp.id
            INNER JOIN usuarios u ON ep.fk_estudiante = u.id
            WHERE 
                get_current_role() COLLATE utf8mb4_unicode_ci IN ('DIRECTOR', 'COORDINADOR')
                OR (get_current_role() COLLATE utf8mb4_unicode_ci = 'ESTUDIANTE' AND ep.fk_estudiante = get_current_user_id());
        `);

        // 5. VISTA: v_mcp_actividades_avances
        console.log('📊 Creando vista v_mcp_actividades_avances...');
        await connection.query(`DROP VIEW IF EXISTS v_mcp_actividades_avances;`);
        await connection.query(`
            CREATE VIEW v_mcp_actividades_avances AS
            SELECT a.id as actividad_id, a.nombre as actividad_nombre, a.tipo as actividad_tipo,
                   e.id as evidencia_id, e.semana, e.contenido, e.calificacion_tutor, e.calificacion_docente,
                   p.titulo as propuesta_titulo, p.fk_estudiante
            FROM actividades a
            LEFT JOIN evidencias e ON a.id = e.actividad_id
            INNER JOIN propuestas p ON a.propuesta_id = p.id
            WHERE 
                get_current_role() COLLATE utf8mb4_unicode_ci IN ('DIRECTOR', 'COORDINADOR')
                OR (get_current_role() COLLATE utf8mb4_unicode_ci IN ('TUTOR', 'DOCENTE_INTEGRACION') AND p.id IN (
                    SELECT tt.propuestas_id FROM trabajo_titulacion tt WHERE tt.fk_tutor_id = get_current_user_id()
                ))
                OR (get_current_role() COLLATE utf8mb4_unicode_ci = 'ESTUDIANTE' AND p.fk_estudiante = get_current_user_id());
        `);

        // 6. VISTA: v_mcp_reuniones
        console.log('📊 Creando vista v_mcp_reuniones...');
        await connection.query(`DROP VIEW IF EXISTS v_mcp_reuniones;`);
        await connection.query(`
            CREATE VIEW v_mcp_reuniones AS
            SELECT br.*, 
                   CONCAT(t.nombres, ' ', t.apellidos) as tutor_nombre,
                   CONCAT(e.nombres, ' ', e.apellidos) as estudiante_nombre
            FROM bitacora_reuniones br
            INNER JOIN usuarios t ON br.tutor_id = t.id
            INNER JOIN usuarios e ON br.estudiante_id = e.id
            WHERE 
                get_current_role() COLLATE utf8mb4_unicode_ci IN ('DIRECTOR', 'COORDINADOR')
                OR br.tutor_id = get_current_user_id()
                OR br.estudiante_id = get_current_user_id();
        `);

        // 7. Permisos para mcp_agent
        console.log('🔑 Asignando permisos a mcp_agent...');
        const views = [
            'v_mcp_estudiantes',
            'v_mcp_propuestas',
            'v_mcp_prerequisitos',
            'v_mcp_actividades_avances',
            'v_mcp_reuniones'
        ];

        for (const view of views) {
            await connection.query(`GRANT SELECT ON gradex.${view} TO 'mcp_agent'@'%';`);
        }
        await connection.query(`GRANT EXECUTE ON FUNCTION gradex.get_current_user_id TO 'mcp_agent'@'%';`);
        await connection.query(`GRANT EXECUTE ON FUNCTION gradex.get_current_role TO 'mcp_agent'@'%';`);

        await connection.query('FLUSH PRIVILEGES;');

        console.log('\n✅ Configuración RLS Global completada con éxito!');

    } catch (error) {
        console.error('❌ Error configurando RLS:', error);
    } finally {
        await connection.end();
    }
}

setupGlobalRLS();
