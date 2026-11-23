DROP DATABASE IF EXISTS dineflow;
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

-- =====================================================================
--  DỮ LIỆU MẪU (SEED) - lấy từ frontend/src/data/duLieuKhoiTao.ts
-- =====================================================================
--  Mật khẩu demo của mọi tài khoản nhân sự: 12345678 (bcrypt, chỉ dùng để thử nghiệm)
--  Dữ liệu vận hành (orders, reviews, audit_logs...) để trống, giống app: ghi nhận từ đơn thực tế.

SET FOREIGN_KEY_CHECKS = 0;

-- =====================================================================
--  1. CHI NHÁNH
-- =====================================================================
INSERT INTO branches (id, name, address, phone, open_hours, status) VALUES
  ('b-q1', 'Chi nhánh Quận 1 (Trụ sở)', '88 Nguyễn Huệ, P. Bến Nghé, Quận 1, TP. Hồ Chí Minh', '028 3822 9999', '07:00 - 23:00', 'open'),
  ('b-q3', 'Chi nhánh Quận 3', '214 Nam Kỳ Khởi Nghĩa, P. Võ Thị Sáu, Quận 3, TP. Hồ Chí Minh', '028 3930 8888', '08:00 - 22:30', 'open'),
  ('b-bt', 'Chi nhánh Bình Thạnh', '152 Điện Biên Phủ, Phường 25, Q. Bình Thạnh, TP. Hồ Chí Minh', '028 3512 7777', '08:00 - 22:00', 'open');

-- =====================================================================
--  2. TÀI KHOẢN NHÂN SỰ
-- =====================================================================
INSERT INTO users (id, name, email, phone, role, branch_id, status, avatar, password_hash) VALUES
  ('u-admin', 'Nguyễn Văn Quản Trị (Admin)', 'admin@dineflow.vn', '0901234567', 'admin', NULL, 'active', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80', '$2b$12$MpQY/qcE37oBZFf.T57yBenC6D7290JvyFpEheo1RGqcek/RKLENa'),
  ('u-manager-q1', 'Trần Thị Thu Hà (Quản lý Q1)', 'manager@dineflow.vn', '0908765432', 'manager', 'b-q1', 'active', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80', '$2b$12$MpQY/qcE37oBZFf.T57yBenC6D7290JvyFpEheo1RGqcek/RKLENa'),
  ('u-manager-q3', 'Đặng Quốc Bảo (Quản lý Q3)', 'manager.q3@dineflow.vn', '0908111222', 'manager', 'b-q3', 'active', 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&q=80', '$2b$12$MpQY/qcE37oBZFf.T57yBenC6D7290JvyFpEheo1RGqcek/RKLENa'),
  ('u-waiter-q1', 'Lê Hoàng Nam (Phục vụ Q1 - Ca Sáng)', 'waiter@dineflow.vn', '0912348888', 'staff', 'b-q1', 'active', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80', '$2b$12$MpQY/qcE37oBZFf.T57yBenC6D7290JvyFpEheo1RGqcek/RKLENa'),
  ('u-waiter-q1-2', 'Võ Ngọc Ánh (Phục vụ Q1 - Ca Tối)', 'ngocanh.waiter@dineflow.vn', '0912349999', 'staff', 'b-q1', 'active', 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80', '$2b$12$MpQY/qcE37oBZFf.T57yBenC6D7290JvyFpEheo1RGqcek/RKLENa'),
  ('u-waiter-q3', 'Phan Minh Khôi (Phục vụ Q3)', 'waiter.q3@dineflow.vn', '0915667788', 'staff', 'b-q3', 'active', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80', '$2b$12$MpQY/qcE37oBZFf.T57yBenC6D7290JvyFpEheo1RGqcek/RKLENa'),
  ('u-waiter-bt', 'Hoàng Thảo Vy (Phục vụ Bình Thạnh)', 'waiter.bt@dineflow.vn', '0919223344', 'staff', 'b-bt', 'active', 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80', '$2b$12$MpQY/qcE37oBZFf.T57yBenC6D7290JvyFpEheo1RGqcek/RKLENa'),
  ('u-chef-q1', 'Phạm Văn Bếp (Bếp trưởng Q1)', 'chef@dineflow.vn', '0933557799', 'kitchen', 'b-q1', 'active', 'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?auto=format&fit=crop&w=200&q=80', '$2b$12$MpQY/qcE37oBZFf.T57yBenC6D7290JvyFpEheo1RGqcek/RKLENa'),
  ('u-chef-q3', 'Trương Gia Huy (Bếp KDS Q3)', 'chef.q3@dineflow.vn', '0933889900', 'kitchen', 'b-q3', 'active', 'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=200&q=80', '$2b$12$MpQY/qcE37oBZFf.T57yBenC6D7290JvyFpEheo1RGqcek/RKLENa');

-- =====================================================================
--  3. HỘI VIÊN
-- =====================================================================
INSERT INTO members (id, name, phone, email, points, tier) VALUES
  ('c-1', 'Nguyễn Tuấn Minh', '0988112233', 'tuanminh@gmail.com', 450, 'Gold'),
  ('c-2', 'Trần Thị Mai Lan', '0977445566', 'mailan@gmail.com', 120, 'Silver'),
  ('c-3', 'Lê Quốc Hùng', '0911889900', 'quochung@gmail.com', 85, 'Bronze');

-- =====================================================================
--  4. DANH MỤC
-- =====================================================================
INSERT INTO categories (id, name, icon_name, display_order, active) VALUES
  ('cat-all', 'Tất cả món', 'UtensilsCrossed', 0, 1),
  ('cat-appetizer', 'Khai vị', 'Salad', 2, 1),
  ('cat-1795209062843', 'Gỏi & Salad', 'Utensils', 3, 1),
  ('cat-1795209072402', 'Súp & Canh', 'Utensils', 4, 1),
  ('cat-1795209099594', 'Cơm, Mì & Bún', 'Utensils', 5, 1),
  ('cat-1795209107014', 'Món Chính', 'Utensils', 6, 1),
  ('cat-1795209117538', 'Lẩu ( 2-4 người )', 'Utensils', 7, 1),
  ('cat-1795209124273', 'Thực đơn chay', 'Utensils', 8, 1),
  ('cat-1795209137169', 'Combo tiết kiệm', 'Utensils', 9, 1),
  ('cat-1795209141640', 'Tráng miệng', 'Utensils', 10, 1),
  ('cat-1795209148392', 'Đồ uống', 'Utensils', 11, 1);

-- =====================================================================
--  5. THỰC ĐƠN
-- =====================================================================
INSERT INTO menu_items (id, category_id, name, price, description, image, is_available, is_best_seller, is_new, discount_percent) VALUES
  ('item-1795265050173', 'cat-appetizer', 'Trứng non cháy tỏi', 89000, 'Trứng non lòng đào bùi béo, xóc chảo cùng tỏi cháy thơm lừng mặn ngọt.', NULL, 1, 0, 0, NULL),
  ('item-1795265833906', 'cat-appetizer', 'Sụn gà chiên nước mắm', 79000, 'Sụn gà giòn rụm sần sật, áo lớp sốt nước mắm mặn ngọt tốn bia.', NULL, 1, 1, 0, NULL),
  ('item-1795265990559', 'cat-1795209062843', 'Gỏi tôm sống sốt Thái', 119000, 'Tôm tươi sống giòn sần sật tắm trong sốt Thái chua cay xé lưỡi', NULL, 1, 1, 0, NULL),
  ('item-1795266355494', 'cat-1795209062843', 'Gỏi bò bóp thấu bánh phồng', 109000, 'Thịt bò mềm bóp thấu chua ngọt cùng khế, chuối chát, ăn kèm bánh phồng.', NULL, 1, 0, 0, NULL),
  ('item-1795266928195', 'cat-1795209107014', 'Bò tảng nướng đá phô mai', 169000, 'Lõi vai bò Mỹ cắt tảng, nướng xèo xèo trên đá nóng tại bàn cùng phô mai béo ngậy.', NULL, 1, 0, 0, NULL),
  ('item-1795270629387', 'cat-appetizer', 'Chả giò tôm thịt (6 cuốn)', 89000, 'Vỏ bánh tráng rế giòn rụm, nhân tôm thịt mộc nhĩ đậm đà, chấm nước mắm chua ngọt.', NULL, 1, 0, 1, NULL),
  ('item-1795270710015', 'cat-1795209062843', 'Gỏi ngó sen tôm thịt', 119000, 'Ngó sen giòn sần sật bóp thấu chua ngọt cùng tôm sú, thịt ba chỉ và rau thơm.', NULL, 1, 0, 0, NULL),
  ('item-1795270789622', 'cat-1795209107014', 'Thịt ba chỉ luộc chấm tôm chua', 129000, 'Ba chỉ heo luộc chín tới mọng nước, cuộn rau rừng chấm mắm tôm chua đặc sản Huế.', NULL, 1, 0, 0, NULL),
  ('item-1795270876486', 'cat-1795209107014', 'Cá lóc kho tộ', 119000, 'Cá lóc đồng kho keo quánh trong thố đất, thơm nức mùi tiêu sọ và nước mắm nhỉ.', NULL, 1, 1, 0, NULL),
  ('item-1795271004518', 'cat-1795209072402', 'Canh chua cá lóc (Tô)', 99000, 'Nước canh chua thanh từ me, thơm mát từ bạc hà, cà chua, giá đỗ và cá lóc đồng.', NULL, 1, 0, 0, NULL),
  ('item-1795271073447', 'cat-1795209072402', 'Canh sườn non nấu sấu', 109000, 'Vị chua thanh tao của quả sấu Hà Nội kết hợp với nước hầm sườn non ngọt xương.', NULL, 1, 1, 0, NULL),
  ('item-1795271188843', 'cat-1795209099594', 'Thố cơm tấm / Cơm trắng', 19000, 'Cơm trắng hạt dài hoặc cơm tấm nấu thố gang giữ nóng lâu, thơm mùi lá dứa.', NULL, 1, 0, 0, NULL),
  ('item-1795271523879', 'cat-1795209117538', 'Lẩu cá lăng măng chua', 249000, 'Cá lăng sông thịt chắc, béo ngậy nấu cùng măng chua giòn giòn, nước lẩu chua cay đậm đà.', NULL, 1, 0, 0, NULL),
  ('item-1795271725952', 'cat-1795209117538', 'Lẩu gà lá giang', 249000, 'Thịt gà ta dai ngon hòa quyện cùng vị chua thanh đặc trưng của lá giang, ăn rất bắt vị.', NULL, 1, 0, 0, NULL),
  ('item-1795271798065', 'cat-1795209124273', 'Đậu hũ non sốt nấm đông cô', 79000, 'Đậu hũ lụa mềm mịn sốt dầu hào chay cùng nấm đông cô dày dặn, thanh đạm.', NULL, 1, 0, 1, NULL),
  ('item-1795271939896', 'cat-1795209141640', 'Chè trôi nước ngũ sắc', 45000, 'Viên chè dẻo nhân đậu xanh bùi béo, chan nước cốt dừa và nước đường gừng ấm nóng', NULL, 1, 0, 0, NULL),
  ('item-1795271978580', 'cat-1795209137169', 'Combo "Mâm Cơm Gia Đình"', 349000, 'Gồm: 1 Cá lóc kho tộ + 1 Thịt luộc chấm tôm chua + 1 Canh chua cá lóc + 1 Thố cơm trắng lớn.', NULL, 1, 0, 0, NULL),
  ('item-1795272243553', 'cat-1795209148392', 'Trà sen vàng macchiato', 45000, 'Hồng trà thơm lừng kết hợp hạt sen bùi béo và lớp kem macchiato mặn ngọt phía trên.', NULL, 1, 0, 0, NULL),
  ('item-1795272610202', 'cat-1795209148392', 'Nước sấu ngâm đá', 35000, 'Thức uống giải khát truyền thống, vị chua ngọt cân bằng, rất hợp ăn cùng món Việt.', NULL, 1, 0, 0, NULL),
  ('item-1795273045535', 'cat-1795209141640', 'Bánh flan lá dứa sữa dừa', 35000, 'Bánh flan mềm mịn tan trong miệng, thơm lừng mùi lá dứa tự nhiên, chan cốt dừa béo ngậy.', NULL, 1, 1, 0, NULL),
  ('item-1795273124653', 'cat-1795209141640', 'Chè bắp cốt dừa', 29000, 'Bắp nếp non bào mỏng nấu dẻo mịn, vị ngọt thanh mát hòa quyện cùng nước cốt dừa mằn mặn.', NULL, 1, 0, 0, NULL),
  ('item-1795282722770', 'cat-1795209107014', 'Bánh xèo miền Tây', 69000, 'Vỏ vàng giòn béo cốt dừa, nhân tôm, thịt ba rọi, giá đỗ & rau rừng', 'https://mia.vn/media/uploads/blog-du-lich/thuong-thuc-banh-xeo-mien-tay-1713968410.jpg', 1, 0, 0, NULL),
  ('item-1795282779568', 'cat-1795209107014', 'Bánh khọt Vũng Tàu – 8 cái', 79000, 'Bánh giòn nhân tôm tươi, mỡ hành, ăn kèm đu đủ chua ngọt', 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT9YdBRd6kKUd37xk1gNMI-QA4YoB3uqvvI7nsAe9a3f1RnmF3Sd1R3Vr8&s=10', 1, 0, 0, NULL),
  ('item-1795282838530', 'cat-1795209099594', 'Bún bò Huế chuẩn vị', 79000, 'Đậm đà hương sả ruốc, bắp bò, chả cua, giò heo', 'https://cdn.mediamart.vn/images/news/hc-cach-nu-bun-bo-hu-thom-ngon-dung-chun-huong-v_519e659c.jpg', 1, 0, 0, NULL),
  ('item-1795282919416', 'cat-1795209099594', 'Mì Quảng tôm thịt gà', 69000, 'Sợi mì nghệ mềm, nước nhân đậm đà, bánh tráng mè nướng', 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRT_VfmrEcutntNgQaJIMG615UNMPawhXABMal34xdoztgjW-nNHIfMwW4&s=10', 1, 0, 0, NULL),
  ('item-1795283001384', 'cat-1795209099594', 'Cơm Tấm Sườn Bì Chả', 89000, 'Sườn cốt lết nướng mật ong, bì, chả trứng, mỡ hành & canh chua', 'https://i-giadinh.vnecdn.net/2024/03/07/7Honthinthnhphm1-1709800144-8583-1709800424.jpg', 1, 0, 0, NULL);

-- Nguyên liệu
INSERT INTO menu_item_ingredients (menu_item_id, name, sort_order) VALUES
  ('item-1795265050173', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795265833906', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795265990559', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795266355494', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795266928195', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795270629387', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795270710015', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795270789622', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795270876486', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795271004518', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795271073447', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795271188843', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795271523879', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795271725952', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795271798065', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795271939896', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795271978580', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795272243553', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795272610202', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795273045535', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795273124653', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795282722770', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795282779568', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795282838530', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795282919416', 'Nguyên liệu tươi sạch chọn lọc', 0),
  ('item-1795283001384', 'Nguyên liệu tươi sạch chọn lọc', 0);

-- Size (phụ thu so với giá gốc)
INSERT INTO menu_item_sizes (menu_item_id, name, price, sort_order) VALUES
  ('item-1795265050173', 'M', 0, 0),
  ('item-1795265050173', 'L', 15000, 1),
  ('item-1795265833906', 'M', 0, 0),
  ('item-1795265833906', 'L', 15000, 1),
  ('item-1795265990559', 'M', 0, 0),
  ('item-1795265990559', 'L', 15000, 1),
  ('item-1795266355494', 'M', 0, 0),
  ('item-1795266355494', 'L', 15000, 1),
  ('item-1795266928195', 'M', 0, 0),
  ('item-1795266928195', 'L', 15000, 1),
  ('item-1795270629387', 'M', 0, 0),
  ('item-1795270629387', 'L', 15000, 1),
  ('item-1795270710015', 'M', 0, 0),
  ('item-1795270710015', 'L', 15000, 1),
  ('item-1795270789622', 'M', 0, 0),
  ('item-1795270789622', 'L', 15000, 1),
  ('item-1795270876486', 'M', 0, 0),
  ('item-1795270876486', 'L', 15000, 1),
  ('item-1795271004518', 'M', 0, 0),
  ('item-1795271004518', 'L', 15000, 1),
  ('item-1795271073447', 'M', 0, 0),
  ('item-1795271073447', 'L', 15000, 1),
  ('item-1795271188843', 'M', 0, 0),
  ('item-1795271188843', 'L', 15000, 1),
  ('item-1795271523879', 'M', 0, 0),
  ('item-1795271523879', 'L', 15000, 1),
  ('item-1795271725952', 'M', 0, 0),
  ('item-1795271725952', 'L', 15000, 1),
  ('item-1795271798065', 'M', 0, 0),
  ('item-1795271798065', 'L', 15000, 1),
  ('item-1795271939896', 'M', 0, 0),
  ('item-1795271939896', 'L', 15000, 1),
  ('item-1795271978580', 'M', 0, 0),
  ('item-1795271978580', 'L', 15000, 1),
  ('item-1795272243553', 'M', 0, 0),
  ('item-1795272243553', 'L', 15000, 1),
  ('item-1795272610202', 'M', 0, 0),
  ('item-1795272610202', 'L', 15000, 1),
  ('item-1795273045535', 'M', 0, 0),
  ('item-1795273045535', 'L', 15000, 1),
  ('item-1795273124653', 'M', 0, 0),
  ('item-1795273124653', 'L', 15000, 1),
  ('item-1795282722770', 'M', 0, 0),
  ('item-1795282722770', 'L', 15000, 1),
  ('item-1795282779568', 'M', 0, 0),
  ('item-1795282779568', 'L', 15000, 1),
  ('item-1795282838530', 'M', 0, 0),
  ('item-1795282838530', 'L', 15000, 1),
  ('item-1795282919416', 'M', 0, 0),
  ('item-1795282919416', 'L', 15000, 1),
  ('item-1795283001384', 'M', 0, 0),
  ('item-1795283001384', 'L', 15000, 1);

-- Topping
INSERT INTO menu_item_toppings (menu_item_id, name, price, sort_order) VALUES
  ('item-1795265050173', 'Bánh mì nóng', 5000, 0),
  ('item-1795265050173', 'Thêm phần trứng non', 35000, 1),
  ('item-1795265833906', '+ Lên size', 30000, 0),
  ('item-1795265990559', '+ Thêm bún tươi', 10000, 0),
  ('item-1795265990559', '+ Thêm 4 con tôm sú', 49000, 1),
  ('item-1795266355494', '+ Thêm bánh phồng tôm', 15000, 0),
  ('item-1795266928195', '+ Thêm bánh phồng tôm', 15000, 0),
  ('item-1795270629387', '+ Thêm bún tươi', 10000, 0),
  ('item-1795270629387', '+ Thêm rau sống', 5000, 1),
  ('item-1795270710015', '+ Thêm bánh phồng tôm', 15000, 0),
  ('item-1795270710015', '+ Thêm tôm', 49000, 1),
  ('item-1795270789622', '+ Thêm dĩa bánh hỏi', 20000, 0),
  ('item-1795270789622', '+ Thêm mắm tôm chua', 15000, 1),
  ('item-1795270876486', '+ Thêm tóp mỡ mắm nhĩ', 20000, 0),
  ('item-1795271004518', '+ Thêm bún tươi', 10000, 0),
  ('item-1795271523879', '+ Thêm dĩa cá lăng', 99000, 0),
  ('item-1795271523879', '+ Thêm vắt mì', 10000, 1),
  ('item-1795271523879', '+ Thêm bún tươi', 10000, 2),
  ('item-1795271725952', '+ Thêm dĩa thịt gà', 99000, 0),
  ('item-1795271725952', '+ Thêm miến dong', 10000, 1),
  ('item-1795272243553', '+ Thêm trân châu trắng', 10000, 0),
  ('item-1795273045535', '+ Thêm 1 cái bánh flan', 9000, 0),
  ('item-1795273124653', '+ Thêm trân châu trắng', 10000, 0),
  ('item-1795283001384', 'Sườn cây', 25000, 0);


-- =====================================================================
--  7. BÀN ĂN
-- =====================================================================
INSERT INTO dining_tables (id, branch_id, name, capacity, zone, status) VALUES
  ('t-01', 'b-q1', 'Bàn 01', 4, 'Tầng 1 - Sảnh chính', 'available'),
  ('t-02', 'b-q1', 'Bàn 02', 4, 'Tầng 1 - Sảnh chính', 'available'),
  ('t-03', 'b-q1', 'Bàn 03', 2, 'Tầng 1 - Sảnh chính', 'available'),
  ('t-04', 'b-q1', 'Bàn 04', 6, 'Tầng 1 - Sảnh chính', 'available'),
  ('t-05', 'b-q1', 'Bàn 05', 4, 'Tầng 2 - Ban công', 'available'),
  ('t-06', 'b-q1', 'Bàn 06', 4, 'Tầng 2 - Ban công', 'available'),
  ('t-07', 'b-q1', 'Bàn 07', 8, 'Tầng 2 - Ban công', 'available'),
  ('t-08', 'b-q1', 'Bàn 08', 4, 'Tầng 1 - Sảnh chính', 'available'),
  ('t-09', 'b-q1', 'Phòng VIP 1', 10, 'Phòng VIP', 'available'),
  ('t-10', 'b-q1', 'Phòng VIP 2', 12, 'Phòng VIP', 'available'),
  ('t-q3-01', 'b-q3', 'Bàn A1', 4, 'Tầng 1 - Sảnh chính', 'available'),
  ('t-q3-02', 'b-q3', 'Bàn A2', 4, 'Tầng 1 - Sảnh chính', 'available'),
  ('t-q3-03', 'b-q3', 'Bàn B1', 6, 'Tầng 2 - Ban công', 'available'),
  ('t-bt-01', 'b-bt', 'Bàn 01', 4, 'Tầng 1 - Sảnh chính', 'available'),
  ('t-bt-02', 'b-bt', 'Bàn 02', 4, 'Tầng 1 - Sảnh chính', 'available');

-- =====================================================================
--  8. VOUCHER
-- =====================================================================
INSERT INTO vouchers (id, code, description, discount_type, discount_value, min_order_value, max_discount, valid_from, valid_to, usage_limit, used_count, is_active) VALUES
  ('v-1', 'WELCOME20', 'Giảm 20% cho đơn hàng đầu tiên (tối đa 50.000₫)', 'percent', 20, 100000, 50000, '2026-01-01', '2026-12-31', 500, 0, 1),
  ('v-2', 'DINEFLOW10K', 'Giảm ngay 10.000₫ cho đơn từ 50.000₫', 'fixed', 10000, 50000, NULL, '2026-01-01', '2026-12-31', 1000, 0, 1),
  ('v-3', 'VIPDINE', 'Giảm 15% cho thành viên VIP, không giới hạn tối đa', 'percent', 15, 200000, NULL, '2026-01-01', '2026-12-31', 300, 0, 1);

SET FOREIGN_KEY_CHECKS = 1;

-- =====================================================================
--  KIỂM TRA NHANH SỐ DÒNG SAU KHI NẠP
-- =====================================================================
SELECT 'branches' AS tbl, COUNT(*) AS n FROM branches
UNION ALL SELECT 'users', COUNT(*) FROM users
UNION ALL SELECT 'members', COUNT(*) FROM members
UNION ALL SELECT 'categories', COUNT(*) FROM categories
UNION ALL SELECT 'menu_items', COUNT(*) FROM menu_items
UNION ALL SELECT 'menu_item_ingredients', COUNT(*) FROM menu_item_ingredients
UNION ALL SELECT 'menu_item_sizes', COUNT(*) FROM menu_item_sizes
UNION ALL SELECT 'menu_item_toppings', COUNT(*) FROM menu_item_toppings
UNION ALL SELECT 'member_favorites', COUNT(*) FROM member_favorites
UNION ALL SELECT 'dining_tables', COUNT(*) FROM dining_tables
UNION ALL SELECT 'vouchers', COUNT(*) FROM vouchers;
