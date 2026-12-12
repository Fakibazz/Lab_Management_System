require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  const code = process.env.DEMO_UNIVERSITY_CODE || 'DEMO';
  const name = process.env.DEMO_UNIVERSITY_NAME || 'Demo University';
  const university = await prisma.university.upsert({
    where: { code },
    update: { name, active: true },
    create: { code, name, active: true },
  });

  const adminId = process.env.SEED_ADMIN_ID || 'ADMIN001';
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@demo-university.edu';
  const adminName = process.env.SEED_ADMIN_NAME || 'University Main Admin';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345';
  if (process.env.NODE_ENV === 'production' && (!process.env.SEED_ADMIN_PASSWORD || adminPassword === 'Admin@12345')) throw new Error('Set a unique SEED_ADMIN_PASSWORD before production seeding.');
  const adminHash = await bcrypt.hash(adminPassword, 12);
  await prisma.user.upsert({
    where: { universityId_institutionalId: { universityId: university.id, institutionalId: adminId } },
    update: { name: adminName, email: adminEmail, role: 'admin', status: 'ACTIVE' },
    create: { universityId: university.id, institutionalId: adminId, name: adminName, email: adminEmail, role: 'admin', passwordHash: adminHash, status: 'ACTIVE', mustChangePassword: true },
  });

  const authorized = [
    { registrationId: '2023831022', role: 'student', institutionalEmail: '2023831022@demo-university.edu', displayName: 'Demo Student 01' },
    { registrationId: '2023831023', role: 'student', institutionalEmail: '2023831023@demo-university.edu', displayName: 'Demo Student 02' },
    { registrationId: '2023831024', role: 'student', institutionalEmail: '2023831024@demo-university.edu', displayName: 'Demo Student 03' },
    { registrationId: 'TCH001', role: 'teacher', institutionalEmail: 'teacher1@demo-university.edu', displayName: 'Demo Teacher 01' },
    { registrationId: 'TCH002', role: 'teacher', institutionalEmail: 'teacher2@demo-university.edu', displayName: 'Demo Teacher 02' },
    { registrationId: 'LAB001', role: 'assistant', institutionalEmail: 'lab1@demo-university.edu', displayName: 'Demo Lab Assistant 01' },
    { registrationId: 'LAB002', role: 'assistant', institutionalEmail: 'lab2@demo-university.edu', displayName: 'Demo Lab Assistant 02' },
  ];
  for (const record of authorized) {
    await prisma.authorizedRegistration.upsert({
      where: { universityId_registrationId: { universityId: university.id, registrationId: record.registrationId } },
      update: { role: record.role, institutionalEmail: record.institutionalEmail, displayName: record.displayName },
      create: { universityId: university.id, ...record, status: 'AVAILABLE' },
    });
  }

  const rooms = [
    ['130', 'Computer Lab', 20, 'Programming'],
    ['201', 'Computer Lab', 30, 'Web Lab'],
    ['203', 'General Computing Lab', 40, 'Programming'],
    ['229', 'Networking Lab', 40, 'Networking'],
    ['802', 'Computer Lab', 24, 'Database Lab'],
    ['830', 'Programming Lab', 60, 'DS Lab'],
    ['831', 'Computer Lab', 0, 'Not assigned'],
    ['132-A', 'Junior CP Lab', 30, 'Competitive programming'],
    ['132-B', 'Senior CP Lab', 30, 'Competitive programming'],
    ['832', 'Thesis Lab', 12, 'Thesis and research'],
  ];
  for (const [roomCode, roomName, seats, bestFor] of rooms) {
    await prisma.room.upsert({
      where: { universityId_code: { universityId: university.id, code: roomCode } },
      update: { name: roomName, seats, bestFor, active: roomCode !== '831', special: ['132-A', '132-B', '832'].includes(roomCode) },
      create: { universityId: university.id, code: roomCode, name: roomName, seats, bestFor, type: 'Computer lab', os: 'Windows', active: roomCode !== '831', special: ['132-A', '132-B', '832'].includes(roomCode) },
    });
  }

  const assetRows = [];
  let serial = 1;
  for (const [roomCode] of rooms.filter(x => x[2] > 0)) {
    for (let seat = 1; seat <= 3; seat++) {
      const tag = `${code}_PC_${String(serial).padStart(6, '0')}`;
      const monitorTag = `${code}_MON_${String(serial).padStart(6, '0')}`;
      assetRows.push({
        universityId: university.id, tag, type: 'PC', room: roomCode, seat,
        info: { processor: 'Intel Core i5', ram: '8 GB', storage: '256 GB SSD', os: 'Windows 11', manufacturer: 'Dell', model: 'OptiPlex demo' },
        connections: { Monitor: 'Connected', Mouse: 'Connected', Keyboard: 'Connected' }, software: [],
        serial: `DEMO-SN-PC-${String(serial).padStart(5, '0')}`, manufacturer: 'Dell', model: 'OptiPlex demo',
      });
      assetRows.push({
        universityId: university.id, tag: monitorTag, type: 'Monitor', room: roomCode, seat,
        info: { brand: 'Dell', refreshRate: '60 Hz', connection: 'HDMI' }, connections: {}, software: [],
        serial: `DEMO-SN-MON-${String(serial).padStart(5, '0')}`, manufacturer: 'Dell', model: 'P-series demo',
      });
      serial++;
    }
  }
  for (const asset of assetRows) {
    await prisma.asset.upsert({
      where: { universityId_tag: { universityId: university.id, tag: asset.tag } },
      update: {},
      create: asset,
    });
  }

  for (const type of ['PC', 'Monitor']) {
    const existingSequence = await prisma.assetSequence.findUnique({ where: { universityId_type: { universityId: university.id, type } } });
    if (!existingSequence) await prisma.assetSequence.create({ data: { universityId: university.id, type, nextNumber: 30 } });
    else if (existingSequence.nextNumber < 30) await prisma.assetSequence.update({ where: { id: existingSequence.id }, data: { nextNumber: 30 } });
  }

  const sampleTag = `${code}_PC_000001`;
  await prisma.issue.upsert({
    where: { id: 'PBLM-2026-00001' },
    update: {},
    create: {
      id: 'PBLM-2026-00001', universityId: university.id, tag: sampleTag, room: '130', seat: 1,
      title: 'Keyboard keys not responding', category: 'Peripheral', severity: 'Low',
      description: 'Some keyboard keys are not responding during normal use.', files: [],
      status: 'Awaiting verification', reporter: '2023831022', reporterName: 'Demo Student 01',
      logs: { create: { by: 'Demo Student 01', status: 'Awaiting verification', note: 'Demo ticket created by the seed script.' } },
    },
  });

  console.log('Seed completed.');
  console.log(`University: ${name} (${code})`);
  console.log(`Main Admin ID: ${adminId}`);
  console.log('Authorized demo registration IDs: 2023831022, 2023831023, 2023831024, TCH001, TCH002, LAB001, LAB002');
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => prisma.$disconnect());
