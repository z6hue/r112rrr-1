'use strict';
const { applicationDB, logsDB } = require('../database');

async function create(data) {
  const id = `app:${data.userId}`;
  const existing = await applicationDB.get(id);
  if (existing?.status === 'pending') throw new Error('لديك طلب إدارة قيد المراجعة بالفعل.');
  const record = { ...data, status: 'pending', createdAt: new Date().toISOString() };
  await applicationDB.set(id, record);
  return record;
}
async function get(userId) { return applicationDB.get(`app:${userId}`); }
async function decide(userId, status, decidedBy) {
  const record = await get(userId);
  if (!record) throw new Error('الطلب غير موجود.');
  record.status = status;
  record.decidedBy = decidedBy;
  record.decidedAt = new Date().toISOString();
  await applicationDB.set(`app:${userId}`, record);
  await logsDB.pushLimited('applications', record, 500);
  return record;
}
module.exports = { create, get, decide };
