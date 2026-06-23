import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Clearing database...');
  await prisma.securityAlert.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.attendanceLog.deleteMany();
  await prisma.accessLog.deleteMany();
  await prisma.cCTVSnapshot.deleteMany();
  await prisma.cCTVCamera.deleteMany();
  await prisma.leaveRequest.deleteMany();
  await prisma.device.deleteMany();
  await prisma.qRSession.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.user.deleteMany();
  await prisma.department.deleteMany();
  await prisma.shift.deleteMany();

  console.log('Seeding departments...');
  const itDept = await prisma.department.create({ data: { name: 'IT' } });
  const newsroomDept = await prisma.department.create({ data: { name: 'Newsroom' } });
  const productionDept = await prisma.department.create({ data: { name: 'Production' } });
  const anchorDept = await prisma.department.create({ data: { name: 'Anchor' } });
  const editorialDept = await prisma.department.create({ data: { name: 'Editorial' } });
  const creativeDept = await prisma.department.create({ data: { name: 'Creative' } });

  console.log('Seeding shifts...');
  const morningShift = await prisma.shift.create({
    data: {
      name: 'Morning Shift',
      startTime: '09:00',
      endTime: '18:00',
      gracePeriod: 15
    }
  });

  console.log('Seeding CCTV Security Cameras...');
  await prisma.cCTVCamera.create({
    data: {
      name: 'Camera 1: Main entrance',
      rtspUrl: 'rtsp://192.168.1.100/stream/main_entrance',
      location: 'Lobby Entrance',
      isOnline: true
    }
  });

  await prisma.cCTVCamera.create({
    data: {
      name: 'Camera 2: Studio wide view',
      rtspUrl: 'rtsp://192.168.1.100/stream/studio_wide',
      location: 'Studio Room A',
      isOnline: true
    }
  });

  const passwordHash = await bcrypt.hash('password123', 10);

  console.log('Seeding users...');
  
  // 1. Super Admin
  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@gntv.com',
      passwordHash,
      role: 'SUPER_ADMIN',
      employee: {
        create: {
          firstName: 'Super',
          lastName: 'Admin',
          employeeCode: 'GNTV-001',
          departmentId: itDept.id,
          shiftId: morningShift.id
        }
      }
    }
  });

  // 2. HR Manager
  const hrUser = await prisma.user.create({
    data: {
      email: 'hr@gntv.com',
      passwordHash,
      role: 'HR_MANAGER',
      employee: {
        create: {
          firstName: 'Sarah',
          lastName: 'HR',
          employeeCode: 'GNTV-002',
          departmentId: itDept.id,
          shiftId: morningShift.id
        }
      }
    }
  });

  // 3. Security Officer
  const securityUser = await prisma.user.create({
    data: {
      email: 'security@gntv.com',
      passwordHash,
      role: 'SECURITY_OFFICER',
      employee: {
        create: {
          firstName: 'Officer',
          lastName: 'Bob',
          employeeCode: 'GNTV-003',
          departmentId: itDept.id,
          shiftId: morningShift.id
        }
      }
    }
  });

  // 4. IT Employee
  const itUser = await prisma.user.create({
    data: {
      email: 'john@gntv.com',
      passwordHash,
      role: 'EMPLOYEE',
      employee: {
        create: {
          firstName: 'John',
          lastName: 'Doe',
          employeeCode: 'GNTV-101',
          departmentId: itDept.id,
          shiftId: morningShift.id
        }
      }
    }
  });

  // Pre-seed a trusted device fingerprint for John to test successful login
  const johnEmployee = await prisma.employee.findFirst({
    where: { userId: itUser.id }
  });
  if (johnEmployee) {
    await prisma.device.create({
      data: {
        employeeId: johnEmployee.id,
        fingerprint: 'browser-default-fingerprint',
        deviceName: 'Chrome Work Station',
        isTrusted: true
      }
    });
  }

  // 5. Production Employee
  const prodUser = await prisma.user.create({
    data: {
      email: 'emma@gntv.com',
      passwordHash,
      role: 'EMPLOYEE',
      employee: {
        create: {
          firstName: 'Emma',
          lastName: 'Watson',
          employeeCode: 'GNTV-102',
          departmentId: productionDept.id,
          shiftId: morningShift.id
        }
      }
    }
  });

  console.log('Database seeded successfully with CCTV cameras & Device links!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
