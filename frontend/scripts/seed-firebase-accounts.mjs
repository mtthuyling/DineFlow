import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_PASSWORD = process.env.DINEFLOW_SEED_PASSWORD || '12345678';

/**
 * Danh sách 12 tài khoản khớp với TAI_KHOAN_PHAN_QUYEN.md và duLieuKhoiTao.ts
 */
const ACCOUNTS = [
  {
    name: 'Nguyễn Văn Quản Trị (Admin)',
    email: 'admin@dineflow.vn',
    phone: '0901234567',
    role: 'admin',
    status: 'active',
  },
  {
    name: 'Trần Thị Thu Hà (Quản lý Q1)',
    email: 'manager@dineflow.vn',
    phone: '0908765432',
    role: 'manager',
    branchId: 'b-q1',
    status: 'active',
  },
  {
    name: 'Đặng Quốc Bảo (Quản lý Q3)',
    email: 'manager.q3@dineflow.vn',
    phone: '0908111222',
    role: 'manager',
    branchId: 'b-q3',
    status: 'active',
  },
  {
    name: 'Lê Hoàng Nam (Phục vụ Q1 - Ca Sáng)',
    email: 'waiter@dineflow.vn',
    phone: '0912348888',
    role: 'staff',
    branchId: 'b-q1',
    status: 'active',
  },
  {
    name: 'Võ Ngọc Ánh (Phục vụ Q1 - Ca Tối)',
    email: 'ngocanh.waiter@dineflow.vn',
    phone: '0912349999',
    role: 'staff',
    branchId: 'b-q1',
    status: 'active',
  },
  {
    name: 'Phan Minh Khôi (Phục vụ Q3)',
    email: 'waiter.q3@dineflow.vn',
    phone: '0915667788',
    role: 'staff',
    branchId: 'b-q3',
    status: 'active',
  },
  {
    name: 'Hoàng Thảo Vy (Phục vụ Bình Thạnh)',
    email: 'waiter.bt@dineflow.vn',
    phone: '0919223344',
    role: 'staff',
    branchId: 'b-bt',
    status: 'active',
  },
  {
    name: 'Phạm Văn Bếp (Bếp trưởng Q1)',
    email: 'chef@dineflow.vn',
    phone: '0933557799',
    role: 'kitchen',
    branchId: 'b-q1',
    status: 'active',
  },
  {
    name: 'Trương Gia Huy (Bếp KDS Q3)',
    email: 'chef.q3@dineflow.vn',
    phone: '0933889900',
    role: 'kitchen',
    branchId: 'b-q3',
    status: 'active',
  },
  {
    name: 'Nguyễn Tuấn Minh',
    email: 'tuanminh@gmail.com',
    phone: '0988112233',
    role: 'customer',
    status: 'active',
  },
  {
    name: 'Trần Thị Mai Lan',
    email: 'mailan@gmail.com',
    phone: '0977445566',
    role: 'customer',
    status: 'active',
  },
  {
    name: 'Lê Quốc Hùng',
    email: 'quochung@gmail.com',
    phone: '0911889900',
    role: 'customer',
    status: 'active',
  },
];

function resolveServiceAccountPath() {
  const keyFlagIndex = process.argv.indexOf('--key');
  const fromArg = keyFlagIndex !== -1 ? process.argv[keyFlagIndex + 1] : undefined;
  const candidate = fromArg || process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (!candidate) {
    console.error('Thiếu đường dẫn tệp Service Account JSON của Firebase.');
    console.error('Cách chạy:');
    console.error('  node scripts/seed-firebase-accounts.mjs --key "C:\\duong\\dan\\toi\\service-account.json"');
    process.exit(1);
  }

  const resolved = path.resolve(candidate);
  if (!fs.existsSync(resolved)) {
    console.error(`Không tìm thấy tệp Service Account tại: ${resolved}`);
    process.exit(1);
  }
  return resolved;
}

async function main() {
  const keyPath = resolveServiceAccountPath();
  const serviceAccount = JSON.parse(fs.readFileSync(keyPath, 'utf8'));

  if (!getApps().length) {
    initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.project_id,
    });
  }

  const auth = getAuth();
  const db = getFirestore();
  const exportedProfiles = [];

  console.log(`Đang khởi tạo ${ACCOUNTS.length} tài khoản trên project Firebase "${serviceAccount.project_id}"...\n`);

  for (const account of ACCOUNTS) {
    let userRecord;
    let action = 'cập nhật';

    try {
      const existing = await auth.getUserByEmail(account.email);
      userRecord = await auth.updateUser(existing.uid, {
        password: DEFAULT_PASSWORD,
        displayName: account.name,
        emailVerified: true,
        disabled: false,
      });
    } catch (error) {
      if (error?.code === 'auth/user-not-found') {
        action = 'tạo mới';
        userRecord = await auth.createUser({
          email: account.email,
          password: DEFAULT_PASSWORD,
          displayName: account.name,
          emailVerified: true,
          disabled: false,
        });
      } else {
        throw error;
      }
    }

    const firestoreDoc = {
      name: account.name,
      email: account.email,
      phone: account.phone,
      role: account.role,
      status: account.status,
      branchId: account.branchId ?? FieldValue.delete(),
    };

    await db.collection('users').doc(userRecord.uid).set(firestoreDoc, { merge: true });

    exportedProfiles.push({
      uid: userRecord.uid,
      name: account.name,
      email: account.email,
      role: account.role,
      status: account.status,
      branchId: account.branchId ?? null,
    });

    console.log(`✓ [${action.padEnd(8)}] ${account.email.padEnd(28)} | role=${account.role.padEnd(8)} | branch=${(account.branchId ?? '-').padEnd(5)} | uid=${userRecord.uid}`);
  }

  // Xuất tệp JSON hỗ trợ đồng bộ sang Laravel (backend/storage/app/private nằm trong .gitignore)
  const privateDir = path.resolve(__dirname, '../../backend/storage/app/private');
  fs.mkdirSync(privateDir, { recursive: true });
  const exportPath = path.join(privateDir, 'legacy-profiles.json');
  fs.writeFileSync(exportPath, JSON.stringify(exportedProfiles, null, 2), 'utf8');

  console.log(`\nHoàn tất! Đã tạo/cập nhật đủ ${ACCOUNTS.length} tài khoản trên Firebase Auth & Firestore.`);
  console.log(`Đã xuất danh sách hồ sơ để đồng bộ Laravel tại: ${exportPath}`);
}

main().catch((error) => {
  console.error('\nLỗi khi tạo tài khoản Firebase:', error?.message || error);
  process.exit(1);
});
