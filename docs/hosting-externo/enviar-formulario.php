<?php
/**
 * Receptor de formularios del Club Deportivo Gedeones para hosting externo (PHP / cPanel / Hostinger / DonWeb).
 *
 * INSTRUCCIONES:
 * 1. Sube este archivo a tu otro hosting, por ejemplo:
 *    https://tudominio.cl/api/enviar-formulario.php
 * 2. Ajusta $FROM_EMAIL con una cuenta real de ese hosting (ej. notificaciones@tudominio.cl)
 *    para que Gmail no lo marque como spam.
 * 3. Ajusta $ALLOWED_ORIGINS con el dominio desde donde corre la web de Gedeones.
 * 4. (Opcional) Si usas el modo servidor (`SUBMISSIONS_WEBHOOK_URL`), define $SHARED_TOKEN
 *    igual al valor de `SUBMISSIONS_WEBHOOK_TOKEN`.
 */

declare(strict_types=1);

// ============================================================
// CONFIGURACIÓN (edita estos valores antes de subir)
// ============================================================
$TO_EMAIL = 'academiagedeonescl@gmail.com';
$FROM_EMAIL = 'notificaciones@tudominio.cl'; // Reemplaza por un correo creado en tu hosting
$FROM_NAME = 'Club Deportivo Gedeones';
$ALLOWED_ORIGINS = [
    'https://gedeones-clubhouse-live.lovable.app',
    'https://tudominio.cl',
    'https://www.tudominio.cl',
    // Agrega aquí tu dominio final si es distinto
];
$SHARED_TOKEN = ''; // Opcional: solo si envías desde servidor con SUBMISSIONS_WEBHOOK_TOKEN

// ============================================================
// CORS y método HTTP
// ============================================================
header('Content-Type: application/json; charset=utf-8');

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && in_array($origin, $ALLOWED_ORIGINS, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept, X-Gedeones-Token');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Método no permitido']);
    exit;
}

if ($SHARED_TOKEN !== '') {
    $receivedToken = $_SERVER['HTTP_X_GEDEONES_TOKEN'] ?? '';
    if (!hash_equals($SHARED_TOKEN, $receivedToken)) {
        http_response_code(401);
        echo json_encode(['success' => false, 'error' => 'No autorizado']);
        exit;
    }
}

// ============================================================
// Lectura y validación del JSON
// ============================================================
$raw = file_get_contents('php://input');
if ($raw === false || strlen($raw) > 10000) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Solicitud inválida']);
    exit;
}

$body = json_decode($raw, true);
if (!is_array($body)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'JSON inválido']);
    exit;
}

$kind = $body['kind'] ?? '';
$payload = $body['payload'] ?? null;

if (!in_array($kind, ['enrollment', 'sponsor'], true) || !is_array($payload)) {
    http_response_code(422);
    echo json_encode(['success' => false, 'error' => 'Tipo o datos de formulario inválidos']);
    exit;
}

function clean_header_value(string $value): string {
    return trim(str_replace(["\r", "\n"], ' ', $value));
}

function clean_text(mixed $value, int $maxLen = 500): string {
    if (!is_string($value)) {
        return '';
    }
    return mb_substr(trim($value), 0, $maxLen, 'UTF-8');
}

$replyEmail = clean_header_value(clean_text($payload['email'] ?? '', 255));
if (!filter_var($replyEmail, FILTER_VALIDATE_EMAIL)) {
    http_response_code(422);
    echo json_encode(['success' => false, 'error' => 'Email inválido']);
    exit;
}

date_default_timezone_set('America/Santiago');
$timestamp = date('d/m/Y H:i');

if ($kind === 'enrollment') {
    $apoderado = clean_text($payload['apoderado'] ?? '', 100);
    $telefono = clean_text($payload['telefono'] ?? '', 30);
    $disciplina = clean_text($payload['disciplina'] ?? '', 60);
    $hijo = clean_text($payload['hijo'] ?? '', 100);
    $edad = clean_text($payload['edad'] ?? '', 10);
    $planFamilia = clean_text($payload['planFamilia'] ?? '', 10);

    if ($apoderado === '' || $telefono === '' || $disciplina === '') {
        http_response_code(422);
        echo json_encode(['success' => false, 'error' => 'Faltan campos obligatorios']);
        exit;
    }

    $subject = clean_header_value("Nueva inscripción · {$disciplina} — {$apoderado}");
    $lines = [
        "Nueva inscripción desde la web del Club Deportivo Gedeones",
        "Recibido: {$timestamp} (hora de Chile)",
        "",
        "Disciplina: {$disciplina}",
        "Apoderado / Participante: {$apoderado}",
        "Teléfono: {$telefono}",
        "Email: {$replyEmail}",
    ];
    if ($hijo !== '') {
        $lines[] = "Hijo o hija: {$hijo}";
    }
    if ($edad !== '') {
        $lines[] = "Edad: {$edad} años";
    }
    $lines[] = "Plan Familia: {$planFamilia}";
} else {
    $empresa = clean_text($payload['empresa'] ?? '', 100);
    $contacto = clean_text($payload['contacto'] ?? '', 100);
    $telefono = clean_text($payload['telefono'] ?? '', 30);
    $mensaje = clean_text($payload['mensaje'] ?? '', 1000);

    if ($empresa === '' || $contacto === '' || $telefono === '') {
        http_response_code(422);
        echo json_encode(['success' => false, 'error' => 'Faltan campos obligatorios']);
        exit;
    }

    $subject = clean_header_value("Nuevo patrocinador · {$empresa} — {$contacto}");
    $lines = [
        "Nueva solicitud de patrocinio desde la web del Club Deportivo Gedeones",
        "Recibido: {$timestamp} (hora de Chile)",
        "",
        "Empresa: {$empresa}",
        "Nombre de contacto: {$contacto}",
        "Teléfono: {$telefono}",
        "Email: {$replyEmail}",
    ];
    if ($mensaje !== '') {
        $lines[] = "Mensaje:\n{$mensaje}";
    }
}

$lines[] = "";
$lines[] = "Responde directamente a este correo para contactar al remitente.";
$messageBody = implode("\n", $lines);

// ============================================================
// Envío del correo
// ============================================================
$encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
$headers = [
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'From: ' . clean_header_value($FROM_NAME) . ' <' . clean_header_value($FROM_EMAIL) . '>',
    'Reply-To: ' . $replyEmail,
    'X-Mailer: Gedeones-PHP',
];

$sent = mail($TO_EMAIL, $encodedSubject, $messageBody, implode("\r\n", $headers));

if (!$sent) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'No se pudo enviar el correo desde el hosting']);
    exit;
}

http_response_code(200);
echo json_encode(['success' => true]);
