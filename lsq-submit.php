<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function respond(int $statusCode, bool $success, string $message, array $extra = []): never
{
    http_response_code($statusCode);

    echo json_encode(
        array_merge([
            'success' => $success,
            'message' => $message
        ], $extra),
        JSON_UNESCAPED_SLASHES
    );

    exit;
}

// Only accept POST requests
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    respond(405, false, 'Method not allowed');
}

// Basic JSON content validation
$contentType = $_SERVER['CONTENT_TYPE'] ?? '';

if (stripos($contentType, 'application/json') === false) {
    respond(415, false, 'Content-Type must be application/json');
}

// Read environment configuration
$envPath = dirname(__DIR__) . '/.env';

if (!is_readable($envPath)) {
    respond(500, false, 'Server configuration not found');
}

$env = parse_ini_file($envPath, false, INI_SCANNER_RAW);

if (!is_array($env)) {
    respond(500, false, 'Unable to read server configuration');
}

$accessKey = trim($env['LSQ_ACCESS_KEY'] ?? '', "\"'");
$secretKey = trim($env['LSQ_SECRET_KEY'] ?? '', "\"'");
$apiUrl = trim($env['LSQ_API_URL'] ?? '', "\"'");

if ($accessKey === '' || $secretKey === '' || $apiUrl === '') {
    respond(500, false, 'LeadSquared configuration is incomplete');
}

// Validate configured API URL
if (
    !filter_var($apiUrl, FILTER_VALIDATE_URL) ||
    strtolower((string) parse_url($apiUrl, PHP_URL_SCHEME)) !== 'https'
) {
    respond(500, false, 'Invalid LeadSquared API URL');
}

// Read incoming JSON
$rawInput = file_get_contents('php://input');
$input = json_decode($rawInput ?: '', true);

if (!is_array($input) || json_last_error() !== JSON_ERROR_NONE) {
    respond(400, false, 'Invalid JSON data');
}

// Validate contact details
$fullName = trim((string) ($input['fullName'] ?? ''));
$mobile = preg_replace('/\D/', '', (string) ($input['mobile'] ?? ''));
$email = trim((string) ($input['email'] ?? ''));

if (
    $fullName === '' ||
    !preg_match('/^[6-9]\d{9}$/', $mobile) ||
    !filter_var($email, FILTER_VALIDATE_EMAIL)
) {
    respond(422, false, 'Please provide valid contact details');
}

// Prepare LeadSquared payload
$leadData = [
    ['Attribute' => 'FirstName', 'Value' => $fullName],
    ['Attribute' => 'Phone', 'Value' => $mobile],
    ['Attribute' => 'EmailAddress', 'Value' => $email],
];

// All academic and entrance exam fields
$fieldMapping = [
    'class10' => 'mx_10th_Details',
    'class12' => 'mx_12th_Details',
    'graduation' => 'mx_Graduation_Percentage',
    'cat' => 'mx_Percentile_CAT',
    'xat' => 'mx_Percentile_XAT',
    'mat' => 'mx_Percentile_MAT',
    'cmat' => 'mx_Percentile_CMAT',
    'gmat' => 'mx_GMAT_Percentile',
    'utm_source' => 'mx_UTM_Source',
    'utm_medium' => 'mx_UTM_Medium',
    'utm_campaign' => 'mx_UTM_Campaign',
    'utm_term' => 'mx_UTM_Term',
    'utm_content' => 'mx_UTM_Content'
];

$numericFields = [
    'class10',
    'class12',
    'graduation',
    'cat',
    'xat',
    'mat',
    'cmat',
    'gmat'
];

foreach ($fieldMapping as $formField => $lsqField) {
    if (!array_key_exists($formField, $input)) {
        continue;
    }

    $value = trim((string) $input[$formField]);

    if ($value === '') {
        continue;
    }

    if (
        in_array($formField, $numericFields, true) &&
        !is_numeric($value)
    ) {
        respond(422, false, 'Invalid value for ' . $formField);
    }

    $leadData[] = [
        'Attribute' => $lsqField,
        'Value' => $value
    ];
}

// Encode payload
$jsonPayload = json_encode($leadData);

if ($jsonPayload === false) {
    respond(500, false, 'Unable to prepare lead data');
}

// Check cURL availability
if (!function_exists('curl_init')) {
    respond(500, false, 'PHP cURL extension is not enabled');
}

// Send request to LeadSquared
$ch = curl_init($apiUrl);

curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => $jsonPayload,
    CURLOPT_HTTPHEADER => [
        'Content-Type: application/json',
        'Accept: application/json',
        'x-LSQ-AccessKey: ' . $accessKey,
        'x-LSQ-SecretKey: ' . $secretKey
    ],
    CURLOPT_CONNECTTIMEOUT => 10,
    CURLOPT_TIMEOUT => 30,
    CURLOPT_SSL_VERIFYPEER => true,
    CURLOPT_SSL_VERIFYHOST => 2
]);

$response = curl_exec($ch);
$httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);

if ($response === false) {
    $curlError = curl_error($ch);
    error_log('LeadSquared cURL error: ' . $curlError);

    unset($ch);

    respond(502, false, 'Unable to connect to LeadSquared');
}

unset($ch);

// Parse LeadSquared response
$lsqResult = json_decode($response, true);

if ($httpCode < 200 || $httpCode >= 300) {
    error_log(
        'LeadSquared API error. HTTP: ' . $httpCode .
        ' Response: ' . substr($response, 0, 2000)
    );

    respond(502, false, 'LeadSquared rejected the request', [
        'httpCode' => $httpCode
    ]);
}

// HTTP 200 alone does not guarantee successful lead capture
if (
    !is_array($lsqResult) ||
    ($lsqResult['Status'] ?? '') !== 'Success'
) {
    error_log(
        'LeadSquared unsuccessful response: ' .
        substr($response, 0, 2000)
    );

    respond(502, false, 'LeadSquared did not confirm lead submission');
}

// Success
respond(200, true, 'Lead submitted successfully', [
    'leadId' => $lsqResult['Message']['Id'] ?? null,
    'isCreated' => $lsqResult['Message']['IsCreated'] ?? null
]);
