<?php
header('Content-Type: application/json; charset=utf-8');

function respond($success, $message, $extra = [])
{
    http_response_code($success ? 200 : 500);
    echo json_encode(array_merge([
        'success' => $success,
        'message' => $message
    ], $extra));
    exit;
}

// Allow POST only
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    respond(false, 'Method not allowed');
}

// Read .env from the parent directory of public_html
$envPath = dirname(__DIR__) . '/.env';

if (!file_exists($envPath)) {
    respond(false, 'Server configuration not found');
}

$env = parse_ini_file($envPath, false, INI_SCANNER_RAW);

if (!$env) {
    respond(false, 'Unable to read server configuration');
}

$accessKey = trim($env['LSQ_ACCESS_KEY'] ?? '', "\"'");
$secretKey = trim($env['LSQ_SECRET_KEY'] ?? '', "\"'");
$apiUrl = trim($env['LSQ_API_URL'] ?? '', "\"'");

if (!$accessKey || !$secretKey || !$apiUrl) {
    respond(false, 'LeadSquared configuration is incomplete');
}

// Read incoming form data
$input = json_decode(file_get_contents('php://input'), true);

if (!is_array($input)) {
    respond(false, 'Invalid form data');
}

// Basic validation
$fullName = trim($input['fullName'] ?? '');
$mobile = preg_replace('/\D/', '', $input['mobile'] ?? '');
$email = trim($input['email'] ?? '');

if (
    $fullName === '' || !preg_match('/^[6-9]\d{9}$/', $mobile) ||
    !filter_var($email, FILTER_VALIDATE_EMAIL)
) {
    respond(false, 'Please provide valid contact details');
}

// LeadSquared field mapping
$leadData = [
    ['Attribute' => 'FirstName', 'Value' => $fullName],
    ['Attribute' => 'Phone', 'Value' => $mobile],
    ['Attribute' => 'EmailAddress', 'Value' => $email]
];

// Send request to LeadSquared
$ch = curl_init($apiUrl);

curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => json_encode($leadData),
    CURLOPT_HTTPHEADER => [
        'Content-Type: application/json',
        'x-LSQ-AccessKey: ' . $accessKey,
        'x-LSQ-SecretKey: ' . $secretKey
    ],
    CURLOPT_TIMEOUT => 30
]);

$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$curlError = curl_error($ch);

if ($response === false) {
    respond(false, 'LeadSquared connection failed');
}

$result = json_decode($response, true);

if ($httpCode < 200 || $httpCode >= 300) {
    respond(false, 'LeadSquared rejected the request', [
        'httpCode' => $httpCode
    ]);
}

echo json_encode([
    'success' => true,
    'message' => 'Lead submitted',
    'leadSquaredResponse' => $result
]);
