-- ============================================================================
--  migration_pfe.sql  —  PFE NJ Pieces Automobile (Abir Omri, ISET Sidi Bouzid)
--  Extension ADDITIVE et NON DESTRUCTIVE de l'ERP NJ Pieces Automobile.
--  A executer APRES init.sql :  mysql -u root -p nj_pieces_auto < migration_pfe.sql
--  Idempotent : peut etre rejoue sans erreur.
-- ============================================================================
USE nj_pieces_auto;

-- ----------------------------------------------------------------------------
-- 0. Outil : ajout de colonne idempotent (compatible MySQL 8 / MariaDB)
-- ----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS pfe_add_col;
DELIMITER $$
CREATE PROCEDURE pfe_add_col(IN p_tbl VARCHAR(64), IN p_col VARCHAR(64), IN p_ddl TEXT)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = p_tbl AND COLUMN_NAME = p_col
  ) THEN
    SET @sql = CONCAT('ALTER TABLE `', p_tbl, '` ADD COLUMN ', p_ddl);
    PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
  END IF;
END$$
DELIMITER ;

-- ----------------------------------------------------------------------------
-- 1. Nouveau role "stock_manager" (Gestionnaire de stock)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO roles (name) VALUES ('stock_manager');

-- ----------------------------------------------------------------------------
-- 2. Extension des tables existantes (colonnes additives)
-- ----------------------------------------------------------------------------
-- products : prix d'achat, reference, fournisseur, marge specifique, override
CALL pfe_add_col('products', 'reference',       "`reference` VARCHAR(50) NULL AFTER name");
CALL pfe_add_col('products', 'purchase_price',  "`purchase_price` DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER price");
CALL pfe_add_col('products', 'supplier_name',   "`supplier_name` VARCHAR(150) NULL AFTER purchase_price");
CALL pfe_add_col('products', 'margin_specific', "`margin_specific` DECIMAL(5,2) NULL AFTER supplier_name");
CALL pfe_add_col('products', 'price_is_manual', "`price_is_manual` BOOLEAN NOT NULL DEFAULT FALSE AFTER margin_specific");

-- clients : fidelite
CALL pfe_add_col('clients', 'client_type',  "`client_type` ENUM('Standard','Fidele','VIP') NOT NULL DEFAULT 'Standard' AFTER name");
CALL pfe_add_col('clients', 'discount_rate',"`discount_rate` DECIMAL(5,2) NOT NULL DEFAULT 0 AFTER client_type");
CALL pfe_add_col('clients', 'cin_mf',       "`cin_mf` VARCHAR(50) NULL AFTER discount_rate");
CALL pfe_add_col('clients', 'join_date',    "`join_date` DATE NULL AFTER cin_mf");
CALL pfe_add_col('clients', 'birthday',     "`birthday` DATE NULL AFTER join_date");

-- invoices : facture personnalisee (TVA, remise, conditions)
CALL pfe_add_col('invoices', 'subtotal',      "`subtotal` DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER total");
CALL pfe_add_col('invoices', 'discount_total',"`discount_total` DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER subtotal");
CALL pfe_add_col('invoices', 'tva_rate',      "`tva_rate` DECIMAL(5,2) NOT NULL DEFAULT 19 AFTER discount_total");
CALL pfe_add_col('invoices', 'tva_amount',    "`tva_amount` DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER tva_rate");
CALL pfe_add_col('invoices', 'notes',         "`notes` TEXT NULL AFTER tva_amount");
CALL pfe_add_col('invoices', 'conditions',    "`conditions` TEXT NULL AFTER notes");
CALL pfe_add_col('invoices', 'payment_method',"`payment_method` VARCHAR(50) NULL AFTER conditions");

-- invoice_items : remise par ligne
CALL pfe_add_col('invoice_items', 'discount', "`discount` DECIMAL(5,2) NOT NULL DEFAULT 0 AFTER price");

-- ----------------------------------------------------------------------------
-- 3. Nouvelles tables
-- ----------------------------------------------------------------------------
-- F1 : historique des prix d'achat
CREATE TABLE IF NOT EXISTS product_price_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  purchase_price DECIMAL(10,2) NOT NULL,
  supplier_name VARCHAR(150) NULL,
  user_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_pph_product (product_id),
  INDEX idx_pph_date (created_at)
);

-- F5 : configuration des marges
CREATE TABLE IF NOT EXISTS margin_config (
  id INT AUTO_INCREMENT PRIMARY KEY,
  scope ENUM('global','category') NOT NULL,
  category_id INT NULL,
  margin_rate DECIMAL(5,2) NOT NULL,
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  user_id INT NULL,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_margin_scope (scope, category_id)
);

-- F4 : compatibilite piece <-> vehicule
CREATE TABLE IF NOT EXISTS part_vehicle_compat (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  brand VARCHAR(50) NOT NULL,
  model VARCHAR(50) NOT NULL,
  year_start INT NULL,
  year_end INT NULL,
  engine VARCHAR(50) NULL,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  INDEX idx_compat_product (product_id),
  INDEX idx_compat_vehicle (brand, model)
);

-- F2 : parametres societe (singleton id=1) pour la facture personnalisee
CREATE TABLE IF NOT EXISTS company_settings (
  id INT PRIMARY KEY DEFAULT 1,
  name VARCHAR(150) NOT NULL,
  address TEXT NULL,
  phone VARCHAR(50) NULL,
  email VARCHAR(100) NULL,
  tax_id VARCHAR(50) NULL,
  logo VARCHAR(255) NULL,
  footer_conditions TEXT NULL,
  default_payment_method VARCHAR(50) NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- F6 : rapports mensuels consolides (snapshots)
CREATE TABLE IF NOT EXISTS monthly_report (
  id INT AUTO_INCREMENT PRIMARY KEY,
  month INT NOT NULL,
  year INT NOT NULL,
  total_sales DECIMAL(12,2) NOT NULL DEFAULT 0,
  total_purchases DECIMAL(12,2) NOT NULL DEFAULT 0,
  gross_margin DECIMAL(12,2) NOT NULL DEFAULT 0,
  generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  user_id INT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE KEY uniq_report_period (month, year)
);

-- ----------------------------------------------------------------------------
-- 4. Seed des nouvelles fonctionnalites
-- ----------------------------------------------------------------------------
-- Marge globale par defaut : 50%
INSERT INTO margin_config (scope, category_id, margin_rate, user_id)
SELECT 'global', NULL, 50.00, 1
WHERE NOT EXISTS (SELECT 1 FROM margin_config WHERE scope = 'global');

-- Parametres societe NJ Pieces Automobile
INSERT INTO company_settings (id, name, address, phone, email, tax_id, logo, footer_conditions, default_payment_method)
VALUES (1, 'NJ Pieces Automobile',
  'Route de Tunis Km 2, Sidi Bouzid, Tunisie',
  '+216 76 000 000', 'contact@njpieces.tn', 'MF 1234567/A/M/000',
  '/uploads/nj-logo.png',
  'Marchandise vendue ne peut etre ni reprise ni echangee. Garantie selon conditions du fabricant.',
  'Especes')
ON DUPLICATE KEY UPDATE logo = COALESCE(logo, VALUES(logo));

-- Enrichissement du catalogue : reference, prix d'achat, fournisseur (par nom)
UPDATE products SET reference='FIL-P7023',    purchase_price=8.50,   supplier_name='Bosch Tunisie'      WHERE name='Filtre a huile Bosch P7023';
UPDATE products SET reference='FRN-PLQ-AV',    purchase_price=45.00,  supplier_name='Valeo Distribution' WHERE name='Plaquettes de frein avant Valeo';
UPDATE products SET reference='DIS-GATES-01',  purchase_price=60.00,  supplier_name='Gates MENA'         WHERE name='Courroie de distribution Gates';
UPDATE products SET reference='ELE-NGK-4',     purchase_price=28.00,  supplier_name='NGK'                WHERE name='Bougie allumage NGK x4';
UPDATE products SET reference='SUS-MON-AV',    purchase_price=95.00,  supplier_name='Monroe'             WHERE name='Amortisseur avant Monroe';
UPDATE products SET reference='FIL-MANN-C25',  purchase_price=14.00,  supplier_name='Mann Filter'        WHERE name='Filtre a air Mann C25';
UPDATE products SET reference='FRN-BRE-DSQ',   purchase_price=70.00,  supplier_name='Brembo'             WHERE name='Disque de frein Brembo';
UPDATE products SET reference='EMB-LUK-KIT',   purchase_price=220.00, supplier_name='LUK'                WHERE name='Kit embrayage LUK';
UPDATE products SET reference='ELE-VAR-60',    purchase_price=180.00, supplier_name='Varta'              WHERE name='Batterie 60Ah Varta';
UPDATE products SET reference='DIS-DAYCO-AC',  purchase_price=18.00,  supplier_name='Dayco'              WHERE name='Courroie accessoire Dayco';

-- Clients : niveaux de fidelite
UPDATE clients SET client_type='VIP',    discount_rate=10.00, cin_mf='MF 7788990/B/M/000', join_date='2022-03-01' WHERE name='Garage Slim Auto';
UPDATE clients SET client_type='Fidele', discount_rate=5.00,  cin_mf='MF 4455667/C/M/000', join_date='2023-01-15' WHERE name='STAM Pieces Auto';
UPDATE clients SET client_type='Fidele', discount_rate=5.00,  join_date='2023-09-10', birthday='1990-06-18'       WHERE name='Karim Trabelsi';

-- Historique de prix d'achat (exemple d'evolution pour le filtre Bosch)
INSERT INTO product_price_history (product_id, purchase_price, supplier_name, user_id, created_at)
SELECT p.id, x.pa, 'Bosch Tunisie', 1, x.dt FROM products p
JOIN (
  SELECT 8.00 AS pa, '2025-01-15 09:00:00' AS dt
  UNION ALL SELECT 8.20, '2025-03-22 10:30:00'
  UNION ALL SELECT 8.50, '2025-06-01 08:15:00'
) x
WHERE p.name='Filtre a huile Bosch P7023'
  AND NOT EXISTS (SELECT 1 FROM product_price_history);

-- Compatibilites vehicules (exemples)
INSERT INTO part_vehicle_compat (product_id, brand, model, year_start, year_end, engine)
SELECT p.id, v.brand, v.model, v.ys, v.ye, v.eng FROM products p
JOIN (
  SELECT 'Filtre a huile Bosch P7023' AS pname, 'Renault' AS brand, 'Clio'   AS model, 2010 AS ys, 2019 AS ye, '1.5 dCi' AS eng
  UNION ALL SELECT 'Filtre a huile Bosch P7023', 'Peugeot', '208',   2012, 2019, '1.6 HDi'
  UNION ALL SELECT 'Plaquettes de frein avant Valeo', 'Volkswagen', 'Golf', 2008, 2016, '1.6 TDI'
  UNION ALL SELECT 'Plaquettes de frein avant Valeo', 'Renault', 'Megane', 2009, 2016, '1.5 dCi'
  UNION ALL SELECT 'Courroie de distribution Gates', 'Renault', 'Clio', 2005, 2014, '1.5 dCi'
  UNION ALL SELECT 'Amortisseur avant Monroe', 'Peugeot', '301', 2012, 2020, '1.6 HDi'
  UNION ALL SELECT 'Bougie allumage NGK x4', 'Volkswagen', 'Polo', 2009, 2017, '1.4 TSI'
) v ON p.name = v.pname
WHERE NOT EXISTS (SELECT 1 FROM part_vehicle_compat);

-- Nettoyage
DROP PROCEDURE IF EXISTS pfe_add_col;

-- Fin de migration_pfe.sql
