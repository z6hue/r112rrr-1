'use strict';

const config = require('../config');
const { configDB, logsDB } = require('../database');

const RANKS = [
  ['owner', 'Owner'],
  ['governor', 'Governor'],
  ['president', 'President'],
  ['commander', 'Commander'],
  ['master', 'Master'],
  ['trial', 'Trial Sentinel'],
];

function rankIndex(key) {
  const i = RANKS.findIndex(([k]) => k === key);
  return i < 0 ? -1 : i;
}

function getRank(key) { return RANKS.find(([k]) => k === key) || null; }

async function saveStaff(data) { await configDB.set('staff', data); }
async function getStaff() { return (await configDB.get('staff', {})) || {}; }


async function ensureRoles(guild) {
  const staffConfig = { ...(await configDB.get('staff', {})), roles: { ...(config.staff.roles || {}) } };
  for (const [key, name] of RANKS) {
    if (staffConfig.roles[key]) continue;
    let role = guild.roles.cache.find(r => r.name === name);
    if (!role) role = await guild.roles.create({ name, reason: 'تهيئة رتب إدارة البوت' });
    staffConfig.roles[key] = role.id;
    config.staff.roles[key] = role.id;
  }
  await configDB.set('staff', staffConfig);
  return staffConfig.roles;
}

async function logAction(action, data) {
  await logsDB.pushLimited('admin', { at: new Date().toISOString(), action, ...data }, 1000);
}

async function assignRole(guild, userId, rankKey) {
  const roleId = config.staff.roles[rankKey];
  if (!roleId) throw new Error(`لم يتم تحديد Role ID للرتبة ${getRank(rankKey)?.[1] || rankKey}.`);
  const member = await guild.members.fetch(userId);
  const managedRoles = RANKS.map(([key]) => config.staff.roles[key]).filter(Boolean);
  for (const id of managedRoles) if (id !== roleId) await member.roles.remove(id).catch(() => {});
  await member.roles.add(roleId);
  const staff = await getStaff();
  staff[userId] = { ...(staff[userId] || {}), userId, rank: rankKey, updatedAt: new Date().toISOString() };
  await saveStaff(staff);
  return member;
}

async function removeAdminRoles(guild, userId) {
  const member = await guild.members.fetch(userId);
  for (const [key] of RANKS) {
    const id = config.staff.roles[key];
    if (id) await member.roles.remove(id).catch(() => {});
  }
  const staff = await getStaff();
  delete staff[userId];
  await saveStaff(staff);
}

async function promote(guild, userId) {
  const staff = await getStaff();
  const current = staff[userId]?.rank || 'trial';
  const idx = rankIndex(current);
  if (idx <= 1) throw new Error('لا يمكن ترقية هذه الرتبة أكثر.');
  const next = RANKS[idx - 1][0];
  await assignRole(guild, userId, next);
  return next;
}

async function demote(guild, userId) {
  const staff = await getStaff();
  const current = staff[userId]?.rank || 'trial';
  const idx = rankIndex(current);
  if (idx < 0 || idx >= RANKS.length - 1) throw new Error('لا يمكن تنزيل هذه الرتبة.');
  const next = RANKS[idx + 1][0];
  await assignRole(guild, userId, next);
  return next;
}

async function give(guild, userId, rankKey) { return assignRole(guild, userId, rankKey); }
async function remove(guild, userId) { return removeAdminRoles(guild, userId); }

module.exports = { RANKS, getRank, rankIndex, getStaff, promote, demote, give, remove, assignRole, ensureRoles, logAction };
