CREATE DATABASE IF NOT EXISTS nj_pieces_auto;
USE nj_pieces_auto;

-- Roles table
CREATE TABLE IF NOT EXISTS roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) UNIQUE NOT NULL
);

INSERT INTO roles (name) VALUES ('superadmin'), ('admin'), ('user');

-- Users table with roles
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role_id INT DEFAULT 3,
  avatar VARCHAR(255) DEFAULT NULL,
  is_locked BOOLEAN DEFAULT FALSE,
  login_attempts INT DEFAULT 0,
  last_login TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (role_id) REFERENCES roles(id)
);

-- Refresh tokens
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token VARCHAR(500) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Activity log
CREATE TABLE IF NOT EXISTS activity_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  action VARCHAR(100) NOT NULL,
  entity VARCHAR(50) NOT NULL,
  entity_id INT,
  details TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- Product categories
CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Auto-parts categories (NJ Pieces Automobile)
INSERT INTO categories (name) VALUES
('Filtration'), ('Freinage'), ('Distribution'), ('Moteur'), ('Electricite'), ('Suspension'), ('Embrayage');

-- Products with categories and images
CREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  description TEXT,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  quantity INT NOT NULL DEFAULT 0,
  category_id INT,
  image VARCHAR(255) DEFAULT NULL,
  stock_alert_threshold INT DEFAULT 10,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

-- Clients with extra fields
CREATE TABLE IF NOT EXISTS clients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(100),
  phone VARCHAR(20),
  address TEXT,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Invoices with status and invoice number
CREATE TABLE IF NOT EXISTS invoices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  invoice_number VARCHAR(20) UNIQUE NOT NULL,
  client_id INT,
  total DECIMAL(10,2) NOT NULL DEFAULT 0,
  status ENUM('pending', 'paid', 'cancelled') DEFAULT 'pending',
  created_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Invoice items
CREATE TABLE IF NOT EXISTS invoice_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  invoice_id INT NOT NULL,
  product_id INT,
  quantity INT NOT NULL DEFAULT 1,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  type ENUM('stock_alert', 'invoice_unpaid', 'system') NOT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT,
  is_read BOOLEAN DEFAULT FALSE,
  user_id INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Default superadmin (password: Admin@123)
INSERT INTO users (name, email, password, role_id) VALUES
('Super Admin', 'admin@erp.com', '$2b$12$F4Zkg0wn.UtVeRk.JIF3UuWzaN/lVPCI96ZjHudOgpzckqSJPmrUC', 1);

-- Sample data
-- Auto-parts catalogue (sale price = purchase price + 50% global margin; enriched by migration_pfe.sql)
INSERT INTO products (name, description, price, quantity, category_id, stock_alert_threshold) VALUES
('Filtre a huile Bosch P7023', 'Filtre a huile vissable', 12.75, 60, 1, 10),
('Plaquettes de frein avant Valeo', 'Jeu de plaquettes avant', 67.50, 24, 2, 8),
('Courroie de distribution Gates', 'Courroie crantee renforcee', 90.00, 15, 3, 5),
('Bougie allumage NGK x4', 'Jeu de 4 bougies', 42.00, 40, 5, 10),
('Amortisseur avant Monroe', 'Amortisseur a gaz', 142.50, 6, 6, 5),
('Filtre a air Mann C25', 'Filtre a air moteur', 21.00, 35, 1, 10),
('Disque de frein Brembo', 'Disque ventile avant', 105.00, 12, 2, 6),
('Kit embrayage LUK', 'Kit complet embrayage', 330.00, 4, 7, 5),
('Batterie 60Ah Varta', 'Batterie demarrage 60Ah', 270.00, 10, 5, 5),
('Courroie accessoire Dayco', 'Courroie striee multi-nervures', 27.00, 25, 3, 8);

INSERT INTO clients (name, email, phone, address) VALUES
('Garage Slim Auto', 'contact@slimauto.tn', '74 200 300', 'Sfax, Tunisie'),
('Ahmed Ben Salah', 'ahmed.bensalah@gmail.com', '98 123 456', 'Sidi Bouzid, Tunisie'),
('STAM Pieces Auto', 'achat@stam.tn', '71 800 900', 'Tunis, Tunisie'),
('Karim Trabelsi', 'karim.trabelsi@gmail.com', '22 555 777', 'Sousse, Tunisie'),
('Auto Service Gabes', 'info@autogabes.tn', '75 400 500', 'Gabes, Tunisie');
