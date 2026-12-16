<?php
$host = "bfogmwvay3hyhzfq05w5-mysql.services.clever-cloud.com";
$db = "bfogmwvay3hyhzfq05w5";
$user = "ungkn8kxacyqdh90";
$pass = "LFmsvjJaR8qHcRfPVX9k";
$port = 3306;

try {
    $pdo = new PDO("mysql:host=$host;port=$port;dbname=$db;charset=utf8mb4", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    // echo "Conectado";
} catch (PDOException $e) {
    die("Error de conexión: " . $e->getMessage());
}
?>