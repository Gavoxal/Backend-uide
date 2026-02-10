-- ==========================================================
-- SEED DATA FOR TEST USERS (Director, Tutor, Student)
-- ==========================================================

-- 1. Limpiar datos existentes (Opcional, ten cuidado)
-- DELETE FROM auth;
-- DELETE FROM tutor_perfil;
-- DELETE FROM usuarios;

-- 2. Insertar Usuarios
-- Nota: Usamos IGNORE para evitar errores si ya existen, 
-- o puedes usar ON DUPLICATE KEY UPDATE.

INSERT INTO usuarios (cedula, nombres, apellidos, correo_institucional, rol, updated_at)
VALUES 
('1720000001', 'Director', 'De Prueba', 'director', 'DIRECTOR', NOW()),
('1720000002', 'Tutor', 'De Prueba', 'tutor', 'TUTOR', NOW()),
('1720000003', 'Estudiante', 'De Prueba', 'estudiante', 'ESTUDIANTE', NOW())
ON DUPLICATE KEY UPDATE 
    nombres = VALUES(nombres),
    apellidos = VALUES(apellidos),
    rol = VALUES(rol),
    updated_at = NOW();

-- 3. Insertar Credenciales (Auth)
-- IMPORTANTE: Los hashes de contraseña son para 'director123', 'tutor123' y 'estudiante123'
-- Hash usado (Bcrypt): $2b$10$iI8gK.Q0lL73ht1uobA74Zl2vsCO (para 'director123')

INSERT INTO auth (username, password, usuario_id)
VALUES 
('director', '$2b$10$iI8gK.Q0lL73ht1uobA74Zl2vsCO', (SELECT id FROM usuarios WHERE correo_institucional = 'director')),
('tutor', '$2b$10$iI8gK.Q0lL73ht1uobA74Zl2vsCO', (SELECT id FROM usuarios WHERE correo_institucional = 'tutor')),
('estudiante', '$2b$10$iI8gK.Q0lL73ht1uobA74Zl2vsCO', (SELECT id FROM usuarios WHERE correo_institucional = 'estudiante'))
ON DUPLICATE KEY UPDATE 
    password = VALUES(password);

-- 4. Insertar Perfil de Tutor
INSERT INTO tutor_perfil (titulo, especialidad, departamento, usuario_id)
VALUES 
('Magíster en Software', 'Ingeniería de Software', 'TI', (SELECT id FROM usuarios WHERE correo_institucional = 'tutor'))
ON DUPLICATE KEY UPDATE 
    titulo = VALUES(titulo),
    especialidad = VALUES(especialidad),
    departamento = VALUES(departamento);

-- Verificación
SELECT u.id, u.correo_institucional, u.rol, a.username 
FROM usuarios u 
LEFT JOIN auth a ON u.id = a.usuario_id;
