CREATE DATABASE IF NOT EXISTS segoro401_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE segoro401_db;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  username VARCHAR(50) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('pemilik', 'kasir') NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NOT NULL,
  nama VARCHAR(120) NOT NULL UNIQUE,
  harga DECIMAL(12, 2) NOT NULL,
  stok INT NOT NULL DEFAULT 0,
  stok_aman INT NOT NULL DEFAULT 5,
  satuan VARCHAR(30) NOT NULL DEFAULT 'gelas',
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  kode_transaksi VARCHAR(64) NOT NULL UNIQUE,
  user_id INT NULL,
  total DECIMAL(12, 2) NOT NULL,
  bayar DECIMAL(12, 2) NOT NULL,
  kembalian DECIMAL(12, 2) NOT NULL,
  payment_method VARCHAR(30) NOT NULL DEFAULT 'Tunai',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_transactions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS transaction_details (
  id INT AUTO_INCREMENT PRIMARY KEY,
  transaction_id INT NOT NULL,
  product_id INT NOT NULL,
  qty INT NOT NULL,
  harga_satuan DECIMAL(12, 2) NOT NULL,
  subtotal DECIMAL(12, 2) NOT NULL,
  CONSTRAINT fk_td_transaction FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
  CONSTRAINT fk_td_product FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  user_id INT NULL,
  transaction_id INT NULL,
  tipe ENUM('masuk', 'keluar') NOT NULL,
  jumlah INT NOT NULL,
  keterangan VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sm_product FOREIGN KEY (product_id) REFERENCES products(id),
  CONSTRAINT fk_sm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_sm_transaction FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL
);

INSERT IGNORE INTO categories (id, nama) VALUES
  (1, 'Minuman Panas'),
  (2, 'Minuman Dingin'),
  (3, 'Mie Instan'),
  (4, 'Nasi Segoro');

INSERT IGNORE INTO products (id, category_id, nama, harga, stok, stok_aman, satuan) VALUES
  (1,  1, 'White Kopi',            5000,  40, 16, 'gelas'),
  (2,  1, 'Kapal Api',             5000,  37, 15, 'gelas'),
  (3,  1, 'Tora Moka',             5000,  38, 16, 'gelas'),
  (4,  1, 'Tora Susu',             5000,  37, 15, 'gelas'),
  (5,  1, 'Luak Hitam',            5000,  39, 16, 'gelas'),
  (6,  1, 'ABC Moka',              5000,  37, 15, 'gelas'),
  (7,  1, 'ABC Susu',              5000,  37, 15, 'gelas'),
  (8,  1, 'Energen',               5000,  39, 16, 'gelas'),
  (9,  1, 'Susu Jahe',             5000,  37, 15, 'gelas'),
  (10, 1, 'Nescafe',               5000,  36, 15, 'gelas'),
  (11, 2, 'Aneka Good Day',        7000,  38, 16, 'gelas'),
  (12, 2, 'Americano',             7000,  36, 15, 'gelas'),
  (13, 2, 'Drink Beng-Beng',       7000,  37, 15, 'gelas'),
  (14, 2, 'Aneka Cokolatos',       7000,  66, 27, 'gelas'),
  (15, 2, 'Susu Es',               7000,  64, 26, 'gelas'),
  (16, 2, 'Milo',                  7000,  68, 27, 'gelas'),
  (17, 2, 'Hilo',                  5000,  68, 27, 'gelas'),
  (18, 2, 'Minuman Dingin Botol',  5000,  66, 27, 'botol'),
  (19, 2, 'Josua',                 7000,  68, 28, 'gelas'),
  (20, 2, 'Kuku Bima Susu',        7000,  66, 27, 'gelas'),
  (21, 2, 'Hemaviton Susu',        7000,  69, 28, 'gelas'),
  (22, 2, 'Aneka Pop Ice',         5000,  67, 27, 'gelas'),
  (23, 2, 'Aneka Uyu',             5000,  70, 28, 'gelas'),
  (24, 2, 'Aneka Nutrisari',       5000,  68, 27, 'gelas'),
  (25, 2, 'Segar Dingin',          5000,  68, 27, 'gelas'),
  (26, 2, 'Adem Sari',             5000,  68, 27, 'gelas'),
  (27, 2, 'Kuku Bima',             5000,  67, 27, 'gelas'),
  (28, 3, 'Mi Goreng Telur',      12000,  62, 25, 'porsi'),
  (29, 3, 'Mi Kuah Telur',        12000,  72, 29, 'porsi'),
  (30, 4, 'Nasi Lodeh Telur Tempe', 13000, 67, 27, 'porsi');
