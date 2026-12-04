<?php
/**
 * Receptor PHP sin dependencias (sin Composer) para los formularios del Club Deportivo Gedeones.
 * Funciona en cualquier hosting PHP 8+ (cPanel, Hostinger, DonWeb, SiteGround, VPS).
 *
 * INSTRUCCIONES RÁPIDAS:
 * 1. Sube este archivo a tu hosting, por ejemplo:
 *    https://tudominio.cl/api/enviar-formulario.php
 * 2. Abre https://tudominio.cl/api/enviar-formulario.php?ping=1 en el navegador:
 *    debe responder {"ok":true,"service":"gedeones-forms-php",...}.
 * 3. Configura $FROM_EMAIL y $ALLOWED_ORIGINS abajo.
 *    - Si tu hosting permite mail() nativo, funciona sin llenar SMTP.
 *    - Si Gmail marca el correo como spam o tu hosting bloquea mail(), completa la sección SMTP
 *      (con los datos SMTP de tu cPanel o con smtp.gmail.com + Contraseña de aplicación).
 * 4. Pega la URL pública de este archivo en `src/config/site.ts` -> `FORM_CONFIG.externalEndpointUrl`
 *    (o en la variable de entorno `VITE_FORM_ENDPOINT_URL`).
 */

declare(strict_types=1);

// ============================================================
// 1. CONFIGURACIÓN PRINCIPAL (edita estos valores antes de subir)
// ============================================================
$TO_EMAIL = 'academiagedeonescl@gmail.com';
$FROM_EMAIL = 'notificaciones@tudominio.cl'; // Reemplaza por un correo real de tu hosting (o tu Gmail si usas SMTP Gmail)
$FROM_NAME = 'Club Deportivo Gedeones';

// Dominios desde los cuales se permitirá enviar formularios (CORS)
$ALLOWED_ORIGINS = [
    'https://gedeones-clubhouse-live.lovable.app',
    'https://tudominio.cl',
    'https://www.tudominio.cl',
    'http://localhost:5173',
];

// Opcional: si usas reenvío servidor-a-servidor (SUBMISSIONS_WEBHOOK_TOKEN)
$SHARED_TOKEN = '';

// ============================================================
// 2. SMTP AUTENTICADO OPCIONAL (recomendado si mail() cae en spam)
//    Déjalo vacío ('') para usar mail() nativo del hosting.
//    Ejemplo Gmail:  $SMTP_HOST = 'smtp.gmail.com'; $SMTP_PORT = 465; $SMTP_ENCRYPTION = 'ssl';
//                    $SMTP_USER = 'academiagedeonescl@gmail.com'; $SMTP_PASS = 'xxxx xxxx xxxx xxxx'; (App Password)
//    Ejemplo cPanel: $SMTP_HOST = 'mail.tudominio.cl'; $SMTP_PORT = 465; $SMTP_ENCRYPTION = 'ssl';
// ============================================================
$SMTP_HOST = '';
$SMTP_PORT = 465;        // 465 para 'ssl', 587 para 'tls' (STARTTLS)
$SMTP_ENCRYPTION = 'ssl'; // 'ssl' o 'tls'
$SMTP_USER = '';
$SMTP_PASS = '';

// ============================================================
// CORS y verificación rápida (?ping=1)
// ============================================================
header('Content-Type: application/json; charset=utf-8');

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && in_array($origin, $ALLOWED_ORIGINS, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept, X-Gedeones-Token');

$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($method === 'GET' && isset($_GET['ping'])) {
    echo json_encode([
        'ok' => true,
        'service' => 'gedeones-forms-php',
        'mode' => ($SMTP_HOST !== '' && $SMTP_USER !== '' && $SMTP_PASS !== '') ? 'smtp' : 'mail',
        'php' => PHP_VERSION,
    ]);
    exit;
}

if ($method !== 'POST') {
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
    $trimmed = trim($value);
    return function_exists('mb_substr') ? mb_substr($trimmed, 0, $maxLen, 'UTF-8') : substr($trimmed, 0, $maxLen);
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
$messageBody = implode("\r\n", $lines);

// ============================================================
// Envío SMTP nativo por socket (sin Composer ni librerías)
// ============================================================
function smtp_read($socket): string {
    $data = '';
    while (($line = fgets($socket, 515)) !== false) {
        $data .= $line;
        if (isset($line[3]) && $line[3] === ' ') {
            break;
        }
    }
    return $data;
}

function smtp_cmd($socket, string $cmd, array $expectedCodes): bool {
    fwrite($socket, $cmd . "\r\n");
    $resp = smtp_read($socket);
    $code = (int) substr($resp, 0, 3);
    return in_array($code, $expectedCodes, true);
}

function send_via_smtp(
    string $host,
    int $port,
    string $encryption,
    string $user,
    string $pass,
    string $fromEmail,
    string $fromName,
    string $toEmail,
    string $replyEmail,
    string $subject,
    string $body
): bool {
    $transport = ($encryption === 'ssl') ? "ssl://{$host}:{$port}" : "tcp://{$host}:{$port}";
    $socket = @stream_socket_client($transport, $errno, $errstr, 15);
    if (!$socket) {
        return false;
    }
    stream_set_timeout($socket, 15);

    if ((int) substr(smtp_read($socket), 0, 3) !== 220) {
        fclose($socket);
        return false;
    }

    $ehloHost = $_SERVER['SERVER_NAME'] ?? 'localhost';
    if (!smtp_cmd($socket, "EHLO {$ehloHost}", [250])) {
        fclose($socket);
        return false;
    }

    if ($encryption === 'tls') {
        if (!smtp_cmd($socket, 'STARTTLS', [220])) {
            fclose($socket);
            return false;
        }
        if (!@stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
            fclose($socket);
            return false;
        }
        if (!smtp_cmd($socket, "EHLO {$ehloHost}", [250])) {
            fclose($socket);
            return false;
        }
    }

    if (!smtp_cmd($socket, 'AUTH LOGIN', [334])
        || !smtp_cmd($socket, base64_encode($user), [334])
        || !smtp_cmd($socket, base64_encode($pass), [235])
        || !smtp_cmd($socket, "MAIL FROM:<{$fromEmail}>", [250])
        || !smtp_cmd($socket, "RCPT TO:<{$toEmail}>", [250, 251])
        || !smtp_cmd($socket, 'DATA', [354])
    ) {
        fclose($socket);
        return false;
    }

    $encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
    $encodedFrom = '=?UTF-8?B?' . base64_encode($fromName) . '?=';
    $safeBody = preg_replace('/^\./m', '..', $body);

    $rawEmail = implode("\r\n", [
        'Date: ' . date('r'),
        "From: {$encodedFrom} <{$fromEmail}>",
        "To: <{$toEmail}>",
        "Reply-To: <{$replyEmail}>",
        "Subject: {$encodedSubject}",
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
        '',
        $safeBody,
        '.',
    ]);

    $ok = smtp_cmd($socket, $rawEmail, [250]);
    smtp_cmd($socket, 'QUIT', [221]);
    fclose($socket);
    return $ok;
}

// ============================================================
// Ejecución del envío (SMTP si está configurado, si no mail())
// ============================================================
$useSmtp = ($SMTP_HOST !== '' && $SMTP_USER !== '' && $SMTP_PASS !== '');

if ($useSmtp) {
    $sent = send_via_smtp(
        $SMTP_HOST,
        $SMTP_PORT,
        $SMTP_ENCRYPTION,
        $SMTP_USER,
        $SMTP_PASS,
        clean_header_value($FROM_EMAIL),
        clean_header_value($FROM_NAME),
        clean_header_value($TO_EMAIL),
        $replyEmail,
        $subject,
        $messageBody
    );
} else {
    $encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
    $encodedFrom = '=?UTF-8?B?' . base64_encode(clean_header_value($FROM_NAME)) . '?=';
    $headers = [
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'From: ' . $encodedFrom . ' <' . clean_header_value($FROM_EMAIL) . '>',
        'Reply-To: ' . $replyEmail,
        'X-Mailer: Gedeones-PHP',
    ];
    $sent = mail($TO_EMAIL, $encodedSubject, $messageBody, implode("\r\n", $headers));
}

if (!$sent) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'No se pudo enviar el correo desde el hosting PHP']);
    exit;
}

http_response_code(200);
echo json_encode(['success' => true]);
