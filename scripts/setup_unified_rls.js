
import mysql from 'mysql2/promise';

const DB_CONFIG = {
    host: 'localhost',
    user: 'root',
    password: 'root',
    database: 'proyect_titulacion_db',
    multipleStatements: true
};

async function setupUnifiedRLS() {
    console.log('--- Configuración Unificada de RLS (Row-Level Security) ---');
    const connection = await mysql.createConnection(DB_CONFIG);

    try {
        // 1. Funciones Auxiliares para Sesión
        console.log('1. Creando funciones de sesión...');
        await connection.query(`DROP FUNCTION IF EXISTS get_app_role;`);
        await connection.query(`
            CREATE FUNCTION get_app_role() RETURNS VARCHAR(50) 
            CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
            DETERMINISTIC READS SQL DATA
            BEGIN RETURN @app_current_role; END;
        `);

        await connection.query(`DROP FUNCTION IF EXISTS get_app_user_id;`);
        await connection.query(`
            CREATE FUNCTION get_app_user_id() RETURNS INT DETERMINISTIC READS SQL DATA
            BEGIN RETURN @app_current_user_id; END;
        `);

        // 2. Vistas Seguras (RLS)
        console.log('2. Creando vistas seguras...');

        // 2.1 Usuarios
        await connection.query(`DROP VIEW IF EXISTS v_usuarios_rls;`);
        await connection.query(`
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
        `);

        // 2.2 Propuestas
        await connection.query(`DROP VIEW IF EXISTS v_propuestas_rls;`);
        await connection.query(`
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
        `);

        // 2.3 Actividades
        await connection.query(`DROP VIEW IF EXISTS v_actividades_rls;`);
        await connection.query(`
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
        `);

        // 2.4 Bitácora de Reuniones
        await connection.query(`DROP VIEW IF EXISTS v_bitacora_rls;`);
        await connection.query(`
            CREATE VIEW v_bitacora_rls AS
            SELECT b.*, e.nombres as estudiante_nombres, t.nombres as tutor_nombres
            FROM bitacora_reuniones b
            INNER JOIN usuarios e ON b.estudiante_id = e.id
            INNER JOIN usuarios t ON b.tutor_id = t.id
            WHERE 
                get_app_role() COLLATE utf8mb4_unicode_ci IN ('DIRECTOR', 'COORDINADOR')
                OR b.estudiante_id = get_app_user_id()
                OR b.tutor_id = get_app_user_id();
        `);

        // 2.5 Notificaciones
        await connection.query(`DROP VIEW IF EXISTS v_notificaciones_rls;`);
        await connection.query(`
            CREATE VIEW v_notificaciones_rls AS
            SELECT * FROM notificaciones
            WHERE usuario_id = get_app_user_id();
        `);

        // 3. Permisos
        console.log('3. Asignando permisos a mcp_agent...');
        await connection.query(`CREATE USER IF NOT EXISTS 'mcp_agent'@'%' IDENTIFIED BY 'Agent_Secret_Pass_123!';`);

        const vistas = [
            'v_usuarios_rls',
            'v_propuestas_rls',
            'v_actividades_rls',
            'v_bitacora_rls',
            'v_notificaciones_rls'
        ];

        for (const v of vistas) {
            await connection.query(`GRANT SELECT ON \`proyect_titulacion_db\`.${v} TO 'mcp_agent'@'%';`);
        }
        await connection.query(`GRANT EXECUTE ON FUNCTION \`proyect_titulacion_db\`.get_app_role TO 'mcp_agent'@'%';`);
        await connection.query(`GRANT EXECUTE ON FUNCTION \`proyect_titulacion_db\`.get_app_user_id TO 'mcp_agent'@'%';`);
        await connection.query(`GRANT SELECT ON \`proyect_titulacion_db\`.usuarios TO 'mcp_agent'@'%';`);
        await connection.query(`GRANT SELECT, INSERT, UPDATE ON \`proyect_titulacion_db\`.mcp_auth TO 'mcp_agent'@'%';`);

        await connection.query('FLUSH PRIVILEGES;');

        console.log('✅ RLS Configurado Exitosamente.');

    } catch (error) {
        console.error('❌ Error configurando RLS:', error);
    } finally {
        await connection.end();
    }
}

setupUnifiedRLS();
