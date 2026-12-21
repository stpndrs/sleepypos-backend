-- Dummy data for local development. Safe to re-run: existing ids are skipped.
-- Run: docker compose exec -T db psql -U sleepypos -d sleepypos < prisma/seed.sql
-- Seed user password (all): secret123

INSERT INTO users (id, name, username, email, password, role, is_active, created_at, updated_at)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'Budi Santoso', 'budi', 'budi@sleepypos.id', '6cf31ad3f07a319220e98d36e1e98807:cb1b3d1a20e2b1e8bdb408f9bed6edb6bb2bf7414933cd9e6fdbe95c57b09dedb5afa73b9b0cd4744798d164fd7e3c7772211af73fc76695fc94cdb3f4574bdf', 'owner', true, now(), now()),
  ('10000000-0000-4000-8000-000000000002', 'Siti Aminah', 'siti', 'siti@sleepypos.id', '7ef108d3d1a9a1f809b6a98eef45c22f:cbbdca3c9dab0576719d4377aa5b0eb6fe3e6b132f554ee0ece29cfdffe5e1e1285bd3c75721f94d5a7dfb4f4054b7d58069380e83089158cab8cc8762cfb6ad', 'kasir', true, now(), now()),
  ('10000000-0000-4000-8000-000000000003', 'Andi Wijaya', 'andi', 'andi@sleepypos.id', 'c9f8bc13e013617a9e94ba6c849d30ee:c53d2ea036d23988d14bb30a8b1fc78bc6e30067562d500666218e8c76061cfe6f8ad9270fe136a72cfe506cd190205d0205c5c11e72c90d6e8c417012648f3b', 'kasir', true, now(), now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO customers (id, name, phone_number, photo, study_program, cohort_year, notes, created_at, updated_at, "deletedAt")
VALUES
  ('20000000-0000-4000-8000-000000000001', 'Rina Wulandari', '081234567801', NULL, 'Manajemen', '2023', 'Pelanggan tetap', now(), now(), NULL),
  ('20000000-0000-4000-8000-000000000002', 'Fajar Ramadhan', '081234567802', NULL, 'Teknik Informatika', '2022', NULL, now(), now(), NULL),
  ('20000000-0000-4000-8000-000000000003', 'Nadia Putri', '081234567803', NULL, 'Akuntansi', '2024', NULL, now(), now(), NULL),
  ('20000000-0000-4000-8000-000000000004', 'Dimas Prakoso', '081234567804', NULL, 'Manajemen', '2023', NULL, now(), now(), NULL),
  ('20000000-0000-4000-8000-000000000005', 'Alya Maharani', '081234567805', NULL, 'Hukum', '2021', NULL, now(), now(), NULL),
  ('20000000-0000-4000-8000-000000000006', 'Bagas Saputra', '081234567806', NULL, NULL, NULL, 'Langganan paket harian', now(), now(), NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO products (id, code, name, price, unit, category, images, notes, is_active, created_at, updated_at)
VALUES
  ('30000000-0000-4000-8000-000000000001', 'PRD-001', 'Kopi Susu Gula Aren', 18000, 'pcs', 'minuman', NULL, 'Best seller', true, now(), now()),
  ('30000000-0000-4000-8000-000000000002', 'PRD-002', 'Teh Tarik', 15000, 'pcs', 'minuman', NULL, NULL, true, now(), now()),
  ('30000000-0000-4000-8000-000000000003', 'PRD-003', 'Americano', 20000, 'pcs', 'minuman', NULL, NULL, true, now(), now()),
  ('30000000-0000-4000-8000-000000000004', 'PRD-004', 'Roti Bakar Keju', 22000, 'pcs', 'makanan', NULL, NULL, true, now(), now()),
  ('30000000-0000-4000-8000-000000000005', 'PRD-005', 'Nasi Goreng Spesial', 35000, 'pcs', 'makanan', NULL, NULL, true, now(), now()),
  ('30000000-0000-4000-8000-000000000006', 'PRD-006', 'Ayam Geprek', 32000, 'pcs', 'makanan', NULL, NULL, true, now(), now()),
  ('30000000-0000-4000-8000-000000000007', 'PRD-007', 'Keripik Kentang', 12000, 'pack', 'makanan', NULL, NULL, true, now(), now()),
  ('30000000-0000-4000-8000-000000000008', 'PRD-008', 'Air Mineral 600ml', 5000, 'pcs', 'minuman', NULL, NULL, true, now(), now()),
  ('30000000-0000-4000-8000-000000000009', 'PRD-009', 'Paket Hemat Berdua', 85000, 'pack', 'paket', NULL, '2 minuman + 2 makanan', true, now(), now()),
  ('30000000-0000-4000-8000-000000000010', 'PRD-010', 'Gula Aren 1kg', 45000, 'kg', 'makanan', NULL, 'Bahan baku', true, now(), now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO inventories (id, product_id, stock, current_stock, created_at, updated_at)
SELECT
  ('40000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
  ('30000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
  100 + n * 5,
  100 + n * 5 - n * 2,
  now(),
  now()
FROM generate_series(1, 10) AS g(n)
ON CONFLICT (id) DO NOTHING;

INSERT INTO stocks (id, inventory_id, stock, datetime, notes, created_at, updated_at)
SELECT
  ('50000000-0000-4000-8000-' || lpad(((g - 1) * 2 + k)::text, 12, '0'))::uuid,
  ('40000000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid,
  100 + g * 5 + (k - 1) * 10,
  now() - ((k * 3) || ' days')::interval,
  CASE k WHEN 1 THEN 'Stok awal' ELSE 'Penambahan stok' END,
  now(),
  now()
FROM generate_series(1, 10) AS g CROSS JOIN generate_series(1, 2) AS s(k)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sales (id, cashier_id, code, customer_name, customer_phone, total_price, proof_payment, payment_method, discount, notes, status, created_at, updated_at)
VALUES
  ('60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'TRX-20261101-001', 'Rina Wulandari', '081234567801', 33000, NULL, 'cash', 0, NULL, 'paid', now() - interval '33 days', now() - interval '33 days'),
  ('60000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'TRX-20261103-002', 'Fajar Ramadhan', '081234567802', 63000, 'bukti-002.jpg', 'transfer', 2000, NULL, 'paid', now() - interval '31 days', now() - interval '31 days'),
  ('60000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'TRX-20261105-003', NULL, NULL, 18000, NULL, 'qris', 0, 'Pelanggan walk-in', 'paid', now() - interval '29 days', now() - interval '29 days'),
  ('60000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000003', 'TRX-20261107-004', 'Bagas Saputra', '081234567806', 80000, 'bukti-004.jpg', 'transfer', 5000, NULL, 'paid', now() - interval '27 days', now() - interval '27 days'),
  ('60000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', 'TRX-20261109-005', 'Dimas Prakoso', '081234567804', 32000, NULL, 'cash', 0, 'Dibatalkan pelanggan', 'cancel', now() - interval '25 days', now() - interval '25 days'),
  ('60000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000003', 'TRX-20261111-006', 'Nadia Putri', '081234567803', 52500, NULL, 'qris', 1500, NULL, 'paid', now() - interval '23 days', now() - interval '23 days'),
  ('60000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002', 'TRX-20261113-007', 'Alya Maharani', '081234567805', 85000, NULL, 'transfer', 0, 'Menunggu konfirmasi', 'draft', now() - interval '21 days', now() - interval '21 days'),
  ('60000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000001', 'TRX-20261115-008', NULL, NULL, 45000, 'bukti-008.jpg', 'transfer', 0, NULL, 'paid', now() - interval '19 days', now() - interval '19 days')
ON CONFLICT (id) DO NOTHING;

INSERT INTO sale_details (id, sale_id, product_id, quantity, unit_price, subtotal, product_unit, created_at, updated_at)
VALUES
  ('70000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 1, 18000, 18000, 'pcs', now(), now()),
  ('70000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000008', 3, 5000, 15000, 'pcs', now(), now()),
  ('70000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000005', 1, 35000, 35000, 'pcs', now(), now()),
  ('70000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 2, 15000, 30000, 'pcs', now(), now()),
  ('70000000-0000-4000-8000-000000000005', '60000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 1, 18000, 18000, 'pcs', now(), now()),
  ('70000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000009', 1, 85000, 85000, 'pack', now(), now()),
  ('70000000-0000-4000-8000-000000000007', '60000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000006', 1, 32000, 32000, 'pcs', now(), now()),
  ('70000000-0000-4000-8000-000000000008', '60000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000003', 1, 20000, 20000, 'pcs', now(), now()),
  ('70000000-0000-4000-8000-000000000009', '60000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000004', 1, 22000, 22000, 'pcs', now(), now()),
  ('70000000-0000-4000-8000-000000000010', '60000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000007', 1, 12000, 12000, 'pack', now(), now()),
  ('70000000-0000-4000-8000-000000000011', '60000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000009', 1, 85000, 85000, 'pack', now(), now()),
  ('70000000-0000-4000-8000-000000000012', '60000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000010', 1, 45000, 45000, 'kg', now(), now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO purchases (id, code, buyer_name, total_payyed, payment_proof, date, notes, created_at, updated_at)
VALUES
  ('80000000-0000-4000-8000-000000000001', 'PO-20261101-001', 'Supplier Sumber Rejeki', 450000, 'bukti-po-001.jpg', '2026-11-01', 'Pembelian gula bulanan', now(), now()),
  ('80000000-0000-4000-8000-000000000002', 'PO-20261105-002', 'CV Maju Jaya', 180000, NULL, '2026-11-05', NULL, now(), now()),
  ('80000000-0000-4000-8000-000000000003', 'PO-20261110-003', 'Supplier Sumber Rejeki', 120000, NULL, '2026-11-10', NULL, now(), now()),
  ('80000000-0000-4000-8000-000000000004', 'PO-20261115-004', 'PT Naga Mas', 350000, 'bukti-po-004.jpg', '2026-11-15', 'Pembelian peralatan', now(), now()),
  ('80000000-0000-4000-8000-000000000005', 'PO-20261120-005', 'CV Maju Jaya', 96000, NULL, '2026-11-20', NULL, now(), now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO purchasing_details (id, purchasing_id, price, quantity, units, subtotal, "productImage", created_at, updated_at)
VALUES
  ('90000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', 45000, 10, 'kg', 450000, NULL, now(), now()),
  ('90000000-0000-4000-8000-000000000002', '80000000-0000-4000-8000-000000000002', 18000, 10, 'pcs', 180000, NULL, now(), now()),
  ('90000000-0000-4000-8000-000000000003', '80000000-0000-4000-8000-000000000003', 15000, 8, 'pcs', 120000, NULL, now(), now()),
  ('90000000-0000-4000-8000-000000000004', '80000000-0000-4000-8000-000000000004', 150000, 1, 'pack', 150000, NULL, now(), now()),
  ('90000000-0000-4000-8000-000000000005', '80000000-0000-4000-8000-000000000004', 100000, 2, 'pack', 200000, NULL, now(), now()),
  ('90000000-0000-4000-8000-000000000006', '80000000-0000-4000-8000-000000000005', 12000, 8, 'pack', 96000, NULL, now(), now())
ON CONFLICT (id) DO NOTHING;
