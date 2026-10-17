
DROP DATABASE dineflow;
CREATE DATABASE IF NOT EXISTS dineflow
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
 
USE dineflow;
 
SET NAMES utf8mb4;
 
-- =====================================================================
--  1. CHI NHÁNH
-- =====================================================================
CREATE TABLE branches (
  id          VARCHAR(50)  NOT NULL,
  name        VARCHAR(150) NOT NULL,
  address     VARCHAR(255) NOT NULL,
  phone       VARCHAR(20)  NOT NULL,
  open_hours  VARCHAR(30)  NOT NULL COMMENT 'Ví dụ: 07:00 - 23:00',
  status      ENUM('open','closed','maintenance') NOT NULL DEFAULT 'open',
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id)
) ENGINE=InnoDB;
 
-- =====================================================================
--  2. TÀI KHOẢN NHÂN SỰ (admin / quản lý / phục vụ / bếp)
--     Vai trò "customer" trong app chỉ là chế độ giao diện, không phải tài khoản.
-- =====================================================================
CREATE TABLE users (
  id             VARCHAR(50)  NOT NULL,
  name           VARCHAR(150) NOT NULL,
  email          VARCHAR(190) NOT NULL,
  phone          VARCHAR(20)  NOT NULL,
  role           ENUM('admin','manager','staff','kitchen') NOT NULL,
  branch_id      VARCHAR(50)  NULL COMMENT 'NULL = toàn hệ thống (admin)',
  status         ENUM('active','locked') NOT NULL DEFAULT 'active',
  avatar         VARCHAR(500) NULL,
  password_hash  VARCHAR(255) NULL COMMENT 'App hiện chưa có mật khẩu; dành cho backend sau này (bcrypt/argon2)',
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_branch (branch_id),
  CONSTRAINT fk_users_branch FOREIGN KEY (branch_id) REFERENCES branches (id) ON DELETE SET NULL
) ENGINE=InnoDB;
 
-- =====================================================================
--  3. HỘI VIÊN (DineFlow Club) - đăng nhập bằng số điện thoại
-- =====================================================================
CREATE TABLE members (
  id          VARCHAR(50)  NOT NULL,
  name        VARCHAR(150) NOT NULL,
  phone       VARCHAR(20)  NOT NULL,
  email       VARCHAR(190) NULL,
  points      INT UNSIGNED NOT NULL DEFAULT 0,
  tier        ENUM('Bronze','Silver','Gold','Diamond') NOT NULL DEFAULT 'Bronze',
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_members_phone (phone)
) ENGINE=InnoDB;
 
-- =====================================================================
--  4. DANH MỤC & THỰC ĐƠN
-- =====================================================================
CREATE TABLE categories (
  id             VARCHAR(50)  NOT NULL,
  name           VARCHAR(100) NOT NULL,
  icon_name      VARCHAR(50)  NOT NULL COMMENT 'Tên icon lucide-react',
  display_order  INT          NOT NULL DEFAULT 0,
  active         TINYINT(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (id)
) ENGINE=InnoDB;
 
CREATE TABLE menu_items (
  id               VARCHAR(50)  NOT NULL,
  category_id      VARCHAR(50)  NOT NULL,
  name             VARCHAR(200) NOT NULL,
  price            INT UNSIGNED NOT NULL COMMENT 'Giá gốc (VNĐ)',
  description      TEXT         NULL,
  image            VARCHAR(500) NULL,
  is_available     TINYINT(1)   NOT NULL DEFAULT 1,
  is_best_seller   TINYINT(1)   NOT NULL DEFAULT 0,
  is_new           TINYINT(1)   NOT NULL DEFAULT 0,
  discount_percent TINYINT UNSIGNED NULL,
  created_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_menu_category (category_id),
  CONSTRAINT fk_menu_category FOREIGN KEY (category_id) REFERENCES categories (id),
  CONSTRAINT chk_menu_discount CHECK (discount_percent IS NULL OR discount_percent <= 100)
) ENGINE=InnoDB;
 
CREATE TABLE menu_item_ingredients (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  menu_item_id  VARCHAR(50)  NOT NULL,
  name          VARCHAR(150) NOT NULL,
  sort_order    SMALLINT     NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_ing_item (menu_item_id),
  CONSTRAINT fk_ing_item FOREIGN KEY (menu_item_id) REFERENCES menu_items (id) ON DELETE CASCADE
) ENGINE=InnoDB;
 
-- Size/topping thuộc riêng từng món (cùng mã 'sz-m' nhưng khác tên/giá giữa các món)
CREATE TABLE menu_item_sizes (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  menu_item_id  VARCHAR(50)  NOT NULL,
  name          VARCHAR(150) NOT NULL,
  price         INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Phụ thu so với giá gốc',
  sort_order    SMALLINT     NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_size_item (menu_item_id),
  CONSTRAINT fk_size_item FOREIGN KEY (menu_item_id) REFERENCES menu_items (id) ON DELETE CASCADE
) ENGINE=InnoDB;
 
CREATE TABLE menu_item_toppings (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  menu_item_id  VARCHAR(50)  NOT NULL,
  name          VARCHAR(150) NOT NULL,
  price         INT UNSIGNED NOT NULL DEFAULT 0,
  sort_order    SMALLINT     NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_top_item (menu_item_id),
  CONSTRAINT fk_top_item FOREIGN KEY (menu_item_id) REFERENCES menu_items (id) ON DELETE CASCADE
) ENGINE=InnoDB;
 
CREATE TABLE member_favorites (
  member_id     VARCHAR(50) NOT NULL,
  menu_item_id  VARCHAR(50) NOT NULL,
  PRIMARY KEY (member_id, menu_item_id),
  CONSTRAINT fk_fav_member FOREIGN KEY (member_id)    REFERENCES members (id)    ON DELETE CASCADE,
  CONSTRAINT fk_fav_item   FOREIGN KEY (menu_item_id) REFERENCES menu_items (id) ON DELETE CASCADE
) ENGINE=InnoDB;
 
-- =====================================================================
--  5. BÀN ĂN
--     current_order_id được thêm FK sau (vì orders cũng trỏ ngược về bàn)
-- =====================================================================
CREATE TABLE dining_tables (
  id                VARCHAR(50)  NOT NULL,
  branch_id         VARCHAR(50)  NOT NULL,
  name              VARCHAR(100) NOT NULL,
  capacity          TINYINT UNSIGNED NOT NULL,
  zone              VARCHAR(50)  NOT NULL COMMENT 'Tầng 1 - Sảnh chính / Tầng 2 - Ban công / Phòng VIP',
  status            ENUM('available','occupied','ordering','serving','pending_payment','maintenance')
                    NOT NULL DEFAULT 'available',
  current_order_id  VARCHAR(50)  NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_table_branch_name (branch_id, name),
  KEY idx_table_status (branch_id, status),
  CONSTRAINT fk_table_branch FOREIGN KEY (branch_id) REFERENCES branches (id) ON DELETE CASCADE
) ENGINE=InnoDB;
 
-- =====================================================================
--  6. VOUCHER
-- =====================================================================
CREATE TABLE vouchers (
  id               VARCHAR(50)  NOT NULL,
  code             VARCHAR(50)  NOT NULL,
  description      VARCHAR(255) NOT NULL,
  discount_type    ENUM('percent','fixed') NOT NULL,
  discount_value   INT UNSIGNED NOT NULL,
  min_order_value  INT UNSIGNED NOT NULL DEFAULT 0,
  max_discount     INT UNSIGNED NULL COMMENT 'Chỉ dùng cho loại percent',
  valid_from       DATE         NOT NULL,
  valid_to         DATE         NOT NULL,
  usage_limit      INT UNSIGNED NOT NULL,
  used_count       INT UNSIGNED NOT NULL DEFAULT 0,
  is_active        TINYINT(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_voucher_code (code),
  CONSTRAINT chk_voucher_dates   CHECK (valid_to >= valid_from),
  CONSTRAINT chk_voucher_percent CHECK (discount_type <> 'percent' OR discount_value <= 100)
) ENGINE=InnoDB;
 
-- =====================================================================
--  7. ĐƠN HÀNG
-- =====================================================================
CREATE TABLE orders (
  id               VARCHAR(50)  NOT NULL,
  sequence_number  INT UNSIGNED NOT NULL COMMENT 'STT hiển thị cho khách, ví dụ #025',
  branch_id        VARCHAR(50)  NOT NULL,
  table_id         VARCHAR(50)  NULL COMMENT 'NULL = mang về / bàn đã bị xóa',
  table_name       VARCHAR(100) NOT NULL COMMENT 'Lưu lại tên bàn tại thời điểm đặt',
  member_id        VARCHAR(50)  NULL,
  customer_name    VARCHAR(150) NULL,
  subtotal         INT UNSIGNED NOT NULL DEFAULT 0,
  discount_amount  INT UNSIGNED NOT NULL DEFAULT 0,
  voucher_id       VARCHAR(50)  NULL,
  voucher_code     VARCHAR(50)  NULL COMMENT 'Lưu lại mã tại thời điểm dùng',
  surcharge        INT UNSIGNED NOT NULL DEFAULT 0,
  total            INT UNSIGNED NOT NULL DEFAULT 0,
  status           ENUM('pending_confirm','received','preparing','item_completed','serving',
                        'served','pending_payment','paid','cancelled')
                   NOT NULL DEFAULT 'received',
  cancel_reason    VARCHAR(255) NULL,
  payment_method   ENUM('cash','vietqr','banking') NULL,
  payment_status   ENUM('unpaid','paid') NOT NULL DEFAULT 'unpaid',
  created_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  completed_at     DATETIME(3)  NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_order_branch_seq (branch_id, sequence_number),
  KEY idx_order_status   (branch_id, status),
  KEY idx_order_table    (table_id),
  KEY idx_order_created  (created_at),
  KEY idx_order_member   (member_id),
  CONSTRAINT fk_order_branch  FOREIGN KEY (branch_id)  REFERENCES branches (id),
  CONSTRAINT fk_order_table   FOREIGN KEY (table_id)   REFERENCES dining_tables (id) ON DELETE SET NULL,
  CONSTRAINT fk_order_member  FOREIGN KEY (member_id)  REFERENCES members (id)      ON DELETE SET NULL,
  CONSTRAINT fk_order_voucher FOREIGN KEY (voucher_id) REFERENCES vouchers (id)     ON DELETE SET NULL,
  CONSTRAINT chk_order_paid   CHECK (payment_status = 'unpaid' OR payment_method IS NOT NULL)
) ENGINE=InnoDB;
 
-- Khép vòng tham chiếu bàn <-> đơn
ALTER TABLE dining_tables
  ADD CONSTRAINT fk_table_current_order
  FOREIGN KEY (current_order_id) REFERENCES orders (id) ON DELETE SET NULL;
 
CREATE TABLE order_items (
  id                  VARCHAR(50)  NOT NULL,
  order_id            VARCHAR(50)  NOT NULL,
  menu_item_id        VARCHAR(50)  NULL COMMENT 'NULL nếu món đã bị xóa khỏi thực đơn',
  name                VARCHAR(200) NOT NULL COMMENT 'Tên món tại thời điểm đặt',
  unit_price          INT UNSIGNED NOT NULL COMMENT 'Đơn giá đã gồm size + topping (đúng như app đang tính)',
  quantity            SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  selected_size_name  VARCHAR(150) NULL,
  selected_size_price INT UNSIGNED NULL,
  note                VARCHAR(500) NOT NULL DEFAULT '',
  status              ENUM('pending','preparing','ready','served','cancelled') NOT NULL DEFAULT 'pending',
  prep_started_at     DATETIME(3)  NULL,
  ready_at            DATETIME(3)  NULL,
  PRIMARY KEY (id),
  KEY idx_oi_order  (order_id),
  KEY idx_oi_kds    (status, prep_started_at),
  KEY idx_oi_menu   (menu_item_id),
  CONSTRAINT fk_oi_order FOREIGN KEY (order_id)     REFERENCES orders (id)     ON DELETE CASCADE,
  CONSTRAINT fk_oi_menu  FOREIGN KEY (menu_item_id) REFERENCES menu_items (id) ON DELETE SET NULL,
  CONSTRAINT chk_oi_qty  CHECK (quantity > 0)
) ENGINE=InnoDB;
 
CREATE TABLE order_item_toppings (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_item_id  VARCHAR(50)  NOT NULL,
  name           VARCHAR(150) NOT NULL,
  price          INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_oit_item (order_item_id),
  CONSTRAINT fk_oit_item FOREIGN KEY (order_item_id) REFERENCES order_items (id) ON DELETE CASCADE
) ENGINE=InnoDB;
 
CREATE TABLE order_item_removed_ingredients (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_item_id  VARCHAR(50)  NOT NULL,
  ingredient     VARCHAR(150) NOT NULL,
  PRIMARY KEY (id),
  KEY idx_oir_item (order_item_id),
  CONSTRAINT fk_oir_item FOREIGN KEY (order_item_id) REFERENCES order_items (id) ON DELETE CASCADE
) ENGINE=InnoDB;
 
-- =====================================================================
--  8. GỌI PHỤC VỤ
-- =====================================================================
CREATE TABLE staff_calls (
  id            VARCHAR(50)  NOT NULL,
  branch_id     VARCHAR(50)  NOT NULL,
  table_id      VARCHAR(50)  NOT NULL,
  table_name    VARCHAR(100) NOT NULL,
  type          ENUM('call_waiter','request_water','request_utensils','request_bill','other') NOT NULL,
  note          VARCHAR(255) NULL,
  status        ENUM('pending','fulfilled') NOT NULL DEFAULT 'pending',
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  fulfilled_at  DATETIME(3)  NULL,
  PRIMARY KEY (id),
  KEY idx_call_pending (branch_id, status, created_at),
  CONSTRAINT fk_call_branch FOREIGN KEY (branch_id) REFERENCES branches (id) ON DELETE CASCADE,
  CONSTRAINT fk_call_table  FOREIGN KEY (table_id)  REFERENCES dining_tables (id) ON DELETE CASCADE
) ENGINE=InnoDB;
 
-- =====================================================================
--  9. ĐÁNH GIÁ
-- =====================================================================
CREATE TABLE reviews (
  id              VARCHAR(50)  NOT NULL,
  order_id        VARCHAR(50)  NOT NULL,
  table_name      VARCHAR(100) NOT NULL,
  customer_name   VARCHAR(150) NOT NULL,
  overall_rating  TINYINT UNSIGNED NOT NULL,
  service_rating  TINYINT UNSIGNED NOT NULL,
  food_rating     TINYINT UNSIGNED NOT NULL,
  comment         TEXT         NULL,
  created_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_review_order (order_id),
  CONSTRAINT fk_review_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
  CONSTRAINT chk_review_overall CHECK (overall_rating BETWEEN 1 AND 5),
  CONSTRAINT chk_review_service CHECK (service_rating BETWEEN 1 AND 5),
  CONSTRAINT chk_review_food    CHECK (food_rating    BETWEEN 1 AND 5)
) ENGINE=InnoDB;
 
-- =====================================================================
--  10. NHẬT KÝ HOẠT ĐỘNG (audit log)
-- =====================================================================
CREATE TABLE audit_logs (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  branch_id   VARCHAR(50)  NULL,
  user_id     VARCHAR(50)  NULL COMMENT 'NULL = khách hàng / hệ thống',
  user_name   VARCHAR(150) NOT NULL,
  role        VARCHAR(30)  NOT NULL,
  action      VARCHAR(150) NOT NULL,
  details     TEXT         NULL,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_audit_branch_time (branch_id, created_at),
  KEY idx_audit_user (user_id),
  CONSTRAINT fk_audit_branch FOREIGN KEY (branch_id) REFERENCES branches (id) ON DELETE SET NULL,
  CONSTRAINT fk_audit_user   FOREIGN KEY (user_id)   REFERENCES users (id)    ON DELETE SET NULL
) ENGINE=InnoDB;
 
-- =====================================================================
--  VIEWS cho màn hình Báo cáo doanh thu (hiện app đang để số cứng)
-- =====================================================================
CREATE VIEW v_revenue_by_day AS
SELECT branch_id,
       DATE(completed_at) AS day,
       COUNT(*)           AS order_count,
       SUM(total)         AS revenue
FROM orders
WHERE payment_status = 'paid'
GROUP BY branch_id, DATE(completed_at);
 
CREATE VIEW v_top_selling_items AS
SELECT o.branch_id,
       oi.menu_item_id,
       oi.name,
       SUM(oi.quantity)                AS total_quantity,
       SUM(oi.quantity * oi.unit_price) AS revenue
FROM order_items oi
JOIN orders o ON o.id = oi.order_id
WHERE o.payment_status = 'paid' AND oi.status <> 'cancelled'
GROUP BY o.branch_id, oi.menu_item_id, oi.name;
 
CREATE VIEW v_orders_by_hour AS
SELECT branch_id,
       HOUR(created_at) AS hour_of_day,
       COUNT(*)         AS order_count
FROM orders
WHERE status <> 'cancelled'
GROUP BY branch_id, HOUR(created_at);
 