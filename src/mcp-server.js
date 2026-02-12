import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import mysql from "mysql2/promise";
import dotenv from "dotenv";
import crypto from "crypto";
import { sendEmail } from "./services/email.service.js";
import path from "path";
import { fileURLToPath } from "url";

// Configurar dotenv para buscar en la raíz del proyecto
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
// Asumiendo que mcp-server.js está en src/, root es ..
// Intentar cargar desde la raíz explicita si no se ha cargado
dotenv.config({ path: path.join(rootDir, ".env") });

console.error(`[MCP] Iniciando desde: ${process.cwd()}`);
console.error(`[MCP] DATABASE_URL loaded: ${!!process.env.DATABASE_URL}`);
console.error(`[MCP] GMAIL_USER loaded: ${!!process.env.GMAIL_USER}`);
console.error(`[MCP] GMAIL_PASS loaded: ${!!process.env.GMAIL_PASS}`);
if (process.env.GMAIL_USER) {
    console.error(`[MCP] GMAIL_USER value: ${process.env.GMAIL_USER.substring(0, 5)}***`);
}



// ==========================================
// 1. CONFIGURACIÓN DE CONEXIÓN
// ==========================================
// Función para obtener configuración de la base de datos desde DATABASE_URL
function getDbConfigFromUrl() {
    if (!process.env.DATABASE_URL) {
        console.error("DATABASE_URL no definida, usando fallback.");
        return {
            host: 'localhost',
            user: 'mcp_agent',
            password: 'Agent_Secret_Pass_123!',
            database: 'db-proyecto-titulacion'
        };
    }
    try {
        const url = new URL(process.env.DATABASE_URL);
        const config = {
            host: url.hostname,
            user: url.username,
            password: url.password,
            database: url.pathname.substring(1),
            port: url.port ? parseInt(url.port) : 3306,
            multipleStatements: true
        };

        // Soporte para SSL en Aurora RDS
        if (process.env.DATABASE_URL.includes('sslmode=REQUIRED')) {
            config.ssl = { rejectUnauthorized: false };
        }

        return config;
    } catch (e) {
        console.error("Error parseando DATABASE_URL", e);
        return {
            host: 'localhost',
            user: 'mcp_agent',
            password: 'Agent_Secret_Pass_123!',
            database: 'db-proyecto-titulacion'
        };
    }
}

const DB_CONFIG = getDbConfigFromUrl();

// ==========================================
// 2. UTILIDADES DE AUTENTICACIÓN
// ==========================================
function generateCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

function generateToken() {
    return crypto.randomBytes(32).toString('hex');
}

// ==========================================
// 3. INICIALIZACIÓN DEL SERVIDOR MCP
// ==========================================
const server = new Server({
    name: "API Titulacion MCP",
    version: "1.0.0",
}, {
    capabilities: {
        tools: {}
    }
});

// ==========================================
// 3.5 UTILIDADES DE SESION Y RLS
// ==========================================
async function setDbContext(connection, userId, role, cedula = null) {
    console.error(`[MCP] Setting context: UserID=${userId}, Role=${role}, Cedula=${cedula}`);
    await connection.execute("SET @app_current_user_id = ?", [userId]);
    await connection.execute("SET @app_current_role = ?", [role]);
    if (cedula) {
        await connection.execute("SET @student_cedula = ?", [cedula]);
    }
}

// ==========================================
// 4. DEFINICIÓN DE HERRAMIENTAS (CATÁLOGO)
// ==========================================
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            {
                name: "solicitar_acceso",
                description: "Paso 1: Solicita un código de autenticación que será enviado a tu correo electrónico institucional.",
                inputSchema: {
                    type: "object",
                    properties: {
                        email: { type: "string", description: "Tu correo electrónico de la UIDE." }
                    },
                    required: ["email"]
                }
            },
            {
                name: "verificar_acceso",
                description: "Paso 2: Ingresa el código recibido en tu correo para obtener tu token de sesión seguro.",
                inputSchema: {
                    type: "object",
                    properties: {
                        email: { type: "string" },
                        codigo: { type: "string", description: "Código de 6 caracteres." }
                    },
                    required: ["email", "codigo"]
                }
            },
            {
                name: "ver_mi_estado_academico",
                description: "Muestra tu resumen personalizado según tu rol (Director, Tutor, Estudiante). Tesis, propuestas, avances y notas.",
                inputSchema: {
                    type: "object",
                    properties: {
                        auth_token: { type: "string", description: "Tu token de sesión." }
                    },
                    required: ["auth_token"]
                }
            },
            {
                name: "consultar_estudiantes",
                description: "Director/Tutor: Lista estudiantes. El Director ve todos; el Tutor ve los asignados.",
                inputSchema: {
                    type: "object",
                    properties: {
                        auth_token: { type: "string" }
                    },
                    required: ["auth_token"]
                }
            },
            {
                name: "consultar_propuestas",
                description: "Muestra las propuestas de tesis. El Director ve todas; el Estudiante ve las suyas.",
                inputSchema: {
                    type: "object",
                    properties: {
                        auth_token: { type: "string" }
                    },
                    required: ["auth_token"]
                }
            },
            {
                name: "consultar_prerrequisitos",
                description: "Muestra los requisitos subidos. El Director ve los de todos; el Estudiante los suyos.",
                inputSchema: {
                    type: "object",
                    properties: {
                        auth_token: { type: "string" }
                    },
                    required: ["auth_token"]
                }
            },
            {
                name: "consultar_avances_y_notas",
                description: "Tutor/Estudiante: Muestra el historial de avances semanales, actividades y calificaciones.",
                inputSchema: {
                    type: "object",
                    properties: {
                        auth_token: { type: "string" }
                    },
                    required: ["auth_token"]
                }
            },
            {
                name: "consultar_reuniones",
                description: "Tutor/Estudiante: Lista las reuniones asignadas y sus detalles.",
                inputSchema: {
                    type: "object",
                    properties: {
                        auth_token: { type: "string" }
                    },
                    required: ["auth_token"]
                }
            }
        ]
    };
});

// ==========================================
// 5. EJECUCIÓN DE HERRAMIENTAS (LÓGICA)
// ==========================================
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const connection = await mysql.createConnection(DB_CONFIG);
    console.error(`[MCP] Ejecutando: ${request.params.name}`);

    try {
        const { name, arguments: args } = request.params;

        // --- AUTH: SOLICITAR ACCESO ---
        if (name === "solicitar_acceso") {
            const email = args.email.trim();
            const [users] = await connection.execute("SELECT id FROM usuarios WHERE correo_institucional = ?", [email]);

            if (users.length === 0) {
                return { content: [{ type: "text", text: "Error: Correo no registrado. Usa tu cuenta institucional." }] };
            }

            // Invalida anteriores y genera nuevo
            await connection.execute("UPDATE mcp_auth SET expires_at = NOW() WHERE email = ? AND expires_at > NOW()", [email]);
            const codigo = Math.random().toString(36).substring(2, 8).toUpperCase();
            const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

            await connection.execute("INSERT INTO mcp_auth (email, codigo, expires_at) VALUES (?, ?, ?)", [email, codigo, expiresAt]);

            const emailResult = await sendEmail(email, "Código de Acceso Claude MCP", `Hola, tu código de acceso para Claude Desktop es: ${codigo}`);

            if (!emailResult.success) {
                return { content: [{ type: "text", text: `Error enviando correo: ${emailResult.message}` }] };
            }

            return { content: [{ type: "text", text: `Código enviado a ${email}. Revísalo e ingrésalo en verificar_acceso.` }] };
        }

        // --- AUTH: VERIFICAR ACCESO ---
        if (name === "verificar_acceso") {
            const { email, codigo } = args;
            const [rows] = await connection.execute(
                "SELECT id FROM mcp_auth WHERE email = ? AND codigo = ? AND expires_at > NOW() AND token IS NULL ORDER BY created_at DESC LIMIT 1",
                [email.trim(), codigo.trim()]
            );

            if (rows.length === 0) {
                return { content: [{ type: "text", text: "Código incorrecto o expirado." }] };
            }

            const token = crypto.randomBytes(24).toString('hex');
            await connection.execute("UPDATE mcp_auth SET token = ? WHERE id = ?", [token, rows[0].id]);

            return { content: [{ type: "text", text: `¡Acceso concedido! Tu TOKEN es: ${token}\nCópialo para usar las demás herramientas.` }] };
        }

        // --- VALIDACIÓN DE TOKEN GENÉRICA ---
        const [auth] = await connection.execute("SELECT email FROM mcp_auth WHERE token = ?", [args.auth_token || ""]);
        if (auth.length === 0) {
            return { content: [{ type: "text", text: "Error: Token inválido. Debes autenticarte primero." }] };
        }

        const userEmail = auth[0].email;
        const [users] = await connection.execute("SELECT id, rol, nombres, apellidos FROM usuarios WHERE correo_institucional = ?", [userEmail]);
        if (users.length === 0) return { content: [{ type: "text", text: "Usuario no encontrado." }] };

        const user = users[0];
        // Establecer Contexto RLS
        await setDbContext(connection, user.id, user.rol);

        // --- DATA TOOLS ---
        if (name === "ver_mi_estado_academico") {
            let info = { usuario: user, resumen: {} };

            if (user.rol === 'DIRECTOR') {
                const [ests] = await connection.execute("SELECT COUNT(*) as cuenta FROM v_mcp_estudiantes");
                const [props] = await connection.execute("SELECT COUNT(*) as cuenta FROM v_mcp_propuestas");
                const [dev] = await connection.execute("SELECT COUNT(*) as cuenta FROM v_mcp_propuestas WHERE estado = 'APROBADA'");
                info.resumen = { estudiantes_totales: ests[0].cuenta, propuestas_cargadas: props[0].cuenta, en_desarrollo_con_tutor: dev[0].cuenta };
            } else if (user.rol === 'TUTOR' || user.rol === 'DOCENTE_INTEGRACION') {
                const [tesis] = await connection.execute("SELECT COUNT(*) as cuenta FROM v_mcp_propuestas");
                const [reus] = await connection.execute("SELECT COUNT(*) as cuenta FROM v_mcp_reuniones WHERE fecha >= CURDATE()");
                info.resumen = { tesis_asignadas: tesis[0].cuenta, reuniones_pendientes: reus[0].cuenta };
            } else if (user.rol === 'ESTUDIANTE') {
                const [prop] = await connection.execute("SELECT titulo, estado FROM v_mcp_propuestas LIMIT 1");
                const [avs] = await connection.execute("SELECT COUNT(DISTINCT semana) as semanas FROM v_mcp_actividades_avances WHERE fk_estudiante = ? AND evidencia_id IS NOT NULL", [user.id]);
                info.resumen = { mi_propuesta: prop[0] || "Ninguna", semanas_completadas: avs[0].semanas };
            }

            return { content: [{ type: "text", text: JSON.stringify(info, null, 2) }] };
        }

        if (name === "consultar_estudiantes") {
            const [rows] = await connection.execute("SELECT * FROM v_mcp_estudiantes ORDER BY apellidos ASC");
            return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
        }

        if (name === "consultar_propuestas") {
            const [rows] = await connection.execute("SELECT * FROM v_mcp_propuestas ORDER BY fecha_publicacion DESC");
            return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
        }

        if (name === "consultar_prerrequisitos") {
            const [rows] = await connection.execute("SELECT * FROM v_mcp_prerequisitos");
            return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
        }

        if (name === "consultar_avances_y_notas") {
            const [rows] = await connection.execute("SELECT * FROM v_mcp_actividades_avances ORDER BY semana ASC");
            return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
        }

        if (name === "consultar_reuniones") {
            const [rows] = await connection.execute("SELECT * FROM v_mcp_reuniones ORDER BY fecha DESC");
            return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
        }

        throw new Error("Herramienta no implementada");

    } catch (error) {
        console.error(`[MCP Error] ${error.message}`);
        return { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true };
    } finally {
        await connection.end();
    }
});

async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("🚀 Servidor MCP de Titulación UIDE (Multi-Rol) Activo");
}

main().catch(console.error);

